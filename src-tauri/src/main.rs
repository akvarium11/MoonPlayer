// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
  app_lib::run();
}

#[cfg(test)]
mod tests {
    use std::sync::Mutex;
    use app_lib::audio_engine::{prepare_pcm, AudioEngine, EngineSettings, ShareMode};

    static AUDIO_TEST_LOCK: Mutex<()> = Mutex::new(());

    #[test]
    fn test_list_devices() {
        let engine = AudioEngine::new();
        let devices = engine.list_devices();
        assert!(!devices.is_empty() || cfg!(not(windows)), "expected at least one audio device on Windows");
    }

    #[test]
    fn test_push_raw_unaligned_slices() {
        let engine = AudioEngine::new();
        let _ = engine.push_raw(&[], 48000, 2);
        let _ = engine.push_raw(&[1u8, 2, 3], 48000, 2);
        let mut bytes = Vec::with_capacity(17);
        for v in [0.1f32, -0.1f32, 0.25f32, -0.25f32] {
            bytes.extend_from_slice(&v.to_le_bytes());
        }
        bytes.push(0xAA);
        let _ = engine.push_raw(&bytes[1..], 48000, 2);
    }

    #[test]
    fn test_prepare_pcm_resampling_and_channels() {
        let input = vec![0.25f32, -0.25f32, 0.5, -0.5];
        let out = prepare_pcm(&input, 2, 48000, 2, 48000);
        assert_eq!(out, input);

        let mono = vec![0.5f32, -0.5f32];
        let stereo = prepare_pcm(&mono, 1, 48000, 2, 48000);
        assert_eq!(stereo, vec![0.5, 0.5, -0.5, -0.5]);

        let surround = vec![1.0f32, 1.0, 0.0, 0.0, 0.0, 0.0];
        let folded = prepare_pcm(&surround, 6, 48000, 2, 48000);
        assert_eq!(folded.len(), 2);
        assert!(folded[0] > 0.0 && folded[1] > 0.0);

        let src = vec![0.0f32; 441 * 2];
        let resampled = prepare_pcm(&src, 2, 44100, 2, 48000);
        assert_eq!(resampled.len(), 480 * 2);
    }

    #[test]
    fn test_shared_lifecycle_and_reconfigure() {
        let _guard = AUDIO_TEST_LOCK.lock().unwrap();
        let engine = AudioEngine::new();
        if engine.list_devices().is_empty() {
            return;
        }
        let settings = EngineSettings {
            mode: ShareMode::Shared,
            ..EngineSettings::default()
        };
        let status = engine.start(settings, 48000, 2).expect("shared start should succeed");
        assert!(status.running);
        engine.push(vec![0.0f32; 960], 48000, 2).expect("push should succeed");
        let reconf = engine.reconfigure(44100, 2).expect("reconfigure should succeed");
        assert!(reconf.running);
        engine.stop();
        assert!(!engine.snapshot().running);
    }

    #[test]
    fn test_pcm_buffer_priming_continuity() {
        use app_lib::audio_engine::PcmBuffer;
        let mut buf = PcmBuffer::new(2, 48000, 180.0);
        assert!(!buf.is_primed());
        // Push 100ms (4800 frames) -> not yet primed.
        buf.push(&vec![0.25f32; 4800 * 2]);
        assert!(!buf.is_primed());
        // Push another 100ms (4800 frames) -> total 200ms >= 180ms -> primed!
        buf.push(&vec![0.25f32; 4800 * 2]);
        assert!(buf.is_primed());
        // Pop 50ms (2400 frames): buffer drops to 150ms (< 180ms), MUST remain primed!
        let mut frame = [0.0f32; 2];
        for _ in 0..2400 {
            assert!(buf.pop_frame(&mut frame));
        }
        assert!(buf.is_primed(), "buffer must stay primed while draining below target_frames");
        assert_eq!(buf.underruns.load(std::sync::atomic::Ordering::Relaxed), 0);
        // Drain remaining 7200 frames -> still ok until empty, then underrun resets primed.
        for _ in 0..7200 {
            assert!(buf.pop_frame(&mut frame));
        }
        assert!(!buf.pop_frame(&mut frame));
        assert!(!buf.is_primed());
        assert_eq!(buf.underruns.load(std::sync::atomic::Ordering::Relaxed), 1);
    }

    #[test]
    fn test_shared_playback_pops_samples() {
        let _guard = AUDIO_TEST_LOCK.lock().unwrap();
        let engine = AudioEngine::new();
        if engine.list_devices().is_empty() {
            return;
        }
        let settings = EngineSettings {
            mode: ShareMode::Shared,
            volume: 0.0, // silent test
            ..EngineSettings::default()
        };
        let status = engine.start(settings, 48000, 2).expect("shared start should succeed");
        assert!(status.running);
        let rate = status.sample_rate.max(48000);
        let ch = status.channels.max(2) as usize;
        // Push 250ms in 4096-frame raw byte chunks (matching AudioWorklet).
        let total_frames = (rate as usize) / 4;
        let mut pushed_frames = 0usize;
        while pushed_frames < total_frames {
            let chunk_frames = 4096.min(total_frames - pushed_frames);
            let mut bytes = Vec::with_capacity(chunk_frames * ch * 4);
            for _ in 0..(chunk_frames * ch) {
                bytes.extend_from_slice(&0.1f32.to_le_bytes());
            }
            engine.push_raw(&bytes, rate, ch as u16).expect("push_raw should succeed");
            pushed_frames += chunk_frames;
        }
        std::thread::sleep(std::time::Duration::from_millis(320));
        let snap = engine.snapshot();
        engine.stop();
        assert!(snap.pushed_samples >= total_frames as u64, "expected pushed_samples >= {}, got {}", total_frames, snap.pushed_samples);
        // Must drain well past target_samples (continuous playback, not stuck at target_frames).
        assert!(snap.played_samples >= (total_frames as u64) * 3 / 4,
            "expected played_samples >= {}, got {} (buffered={}, target={}, running={}, msg={})",
            total_frames * 3 / 4, snap.played_samples, snap.buffered_samples, snap.target_samples, snap.running, snap.message);
    }

    #[cfg(windows)]
    #[test]
    fn test_exclusive_playback_pops_samples() {
        let _guard = AUDIO_TEST_LOCK.lock().unwrap();
        let engine = AudioEngine::new();
        if engine.list_devices().is_empty() {
            return;
        }
        let settings = EngineSettings {
            mode: ShareMode::Exclusive,
            volume: 0.0, // silent test
            ..EngineSettings::default()
        };
        if let Ok(status) = engine.start(settings, 48000, 2) {
            assert!(status.running);
            let rate = status.sample_rate.max(48000);
            let ch = status.channels.max(2) as usize;
            let frames = (rate as usize) / 5; // 200ms (> 60ms exclusive target)
            engine.push(vec![0.1f32; frames * ch], rate, ch as u16).expect("push should succeed");
            std::thread::sleep(std::time::Duration::from_millis(250));
            let snap = engine.snapshot();
            assert!(snap.played_samples > 0, "expected exclusive played_samples > 0, got 0; status={:?}, snap={:?}", status, snap);
            // Also verify sustained playback + rapid volume/settings + reconfigure doesn't deadlock or stall.
            for i in 0..10 {
                engine.set_volume((i as f64) * 0.1);
                let _ = engine.update_settings(EngineSettings {
                    mode: ShareMode::Exclusive,
                    volume: (i as f64) * 0.1,
                    eq_enabled: i % 2 == 0,
                    ..EngineSettings::default()
                });
                engine.push(vec![0.05f32; 4096 * ch], rate, ch as u16).expect("push should succeed");
                std::thread::sleep(std::time::Duration::from_millis(80));
            }
            let _ = engine.reconfigure(44100, 2);
            std::thread::sleep(std::time::Duration::from_millis(100));
            engine.stop();
        }
    }

    #[cfg(windows)]
    #[test]
    fn test_exclusive_from_sta_thread_rapid_reconfigure() {
        let _guard = AUDIO_TEST_LOCK.lock().unwrap();
        use windows::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_APARTMENTTHREADED};
        let hr = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) };
        let should_uninit = hr.is_ok();

        let engine = AudioEngine::new();
        if !engine.list_devices().is_empty() {
            let settings = EngineSettings {
                mode: ShareMode::Exclusive,
                ..EngineSettings::default()
            };
            if let Ok(status) = engine.start(settings, 48000, 2) {
                assert!(status.running);
                let _ = engine.reconfigure(44100, 2);
                let _ = engine.reconfigure(48000, 2);
                engine.stop();
                assert!(!engine.snapshot().running);
            }
        }
        if should_uninit {
            unsafe { CoUninitialize(); }
        }
    }
}
