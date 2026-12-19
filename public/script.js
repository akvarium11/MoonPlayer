document.addEventListener('DOMContentLoaded', () => {
    // ==========================================
    // 1. PLATFORM DETECTION & SNOWFLAKE BACKGROUND
    // ==========================================
    const isAndroidApp = !!window.AndroidBridge || /Android/i.test(navigator.userAgent);
    const snowContainer = document.getElementById('snow-container');
    const snowflakeCount = isAndroidApp ? 12 : 25;
    const savedSnowPref = localStorage.getItem('moonplayer_snow');
    // On Android/mobile, disable snow by default for silky smooth 60/120 FPS
    let isSnowEnabled = savedSnowPref !== null ? (savedSnowPref === 'true') : !isAndroidApp;

    // Background power saving & visibility tracking
    let isAppHidden = document.hidden;
    let isAppFocused = typeof document.hasFocus === 'function' ? document.hasFocus() : true;

    if (isSnowEnabled && !isAppHidden) {
        for (let i = 0; i < snowflakeCount; i++) {
            createSnowflake();
        }
    }

    function createSnowflake() {
        if (!snowContainer || !isSnowEnabled || isAppHidden || document.hidden) return;
        const snowflake = document.createElement('div');
        snowflake.classList.add('snowflake');

        const startLeft = Math.random() * 100;
        const animationDuration = 8 + Math.random() * 12;
        const animationDelay = Math.random() * 6;
        const size = Math.random() * 4 + 2;
        const opacity = Math.random() * 0.35 + 0.15;

        snowflake.style.left = `${startLeft}vw`;
        snowflake.style.animationDuration = `${animationDuration}s`;
        snowflake.style.animationDelay = `${animationDelay}s`;
        snowflake.style.width = `${size}px`;
        snowflake.style.height = `${size}px`;
        snowflake.style.backgroundColor = `rgba(255, 255, 255, ${opacity})`;
        snowflake.style.opacity = opacity;
        snowflake.style.transform = 'translate3d(0, 0, 0)';
        snowflake.style.willChange = 'transform';

        // Only apply blur on desktop with high performance GPU
        if (!isAndroidApp && window.innerWidth > 900) {
            const blurAmount = Math.random() * 1.5 + 0.5;
            snowflake.style.filter = `blur(${blurAmount}px)`;
        }

        snowContainer.appendChild(snowflake);

        snowflake.addEventListener('animationend', () => {
            snowflake.remove();
            if (!isAppHidden && !document.hidden && isSnowEnabled) {
                createSnowflake();
            }
        });
    }

    // ==========================================
    // 2. SETTINGS STATE & 3D TILT EFFECT
    // ==========================================
    let isTiltEnabled = localStorage.getItem('moonplayer_tilt') !== 'false';
    let isGlowEnabled = localStorage.getItem('moonplayer_glow') !== 'false';
    if (window.AndroidBridge || ('ontouchstart' in window && window.innerWidth <= 900)) {
        isTiltEnabled = false;
        isGlowEnabled = false;
        document.body.classList.add('is-android');
    }
    let accentColor = localStorage.getItem('moonplayer_accent') || '#ffffff';
    let cachedAccentColor = accentColor;

    // Cross-fade settings state
    let isCrossfadeEnabled = localStorage.getItem('moonplayer_crossfade') === 'true';
    let crossfadeDuration = parseInt(localStorage.getItem('moonplayer_crossfade_duration'), 10) || 3;
    let isCrossfadingTriggered = false;
    let crossfadeIntervalId = null;

    // Sleep Timer state
    let sleepTimerId = null;
    let sleepTimerTarget = null;

    // Dynamic Island scale state
    let islandScale = parseFloat(localStorage.getItem('moonplayer_island_scale')) || 1.0;
    document.documentElement.style.setProperty('--island-scale', islandScale);

    const playerCard = document.querySelector('.player-card');
    const cardShine = document.getElementById('card-shine');

    // Initial settings application
    if (!isGlowEnabled && playerCard) {
        playerCard.classList.add('glow-disabled');
    }
    updateAccentColor(accentColor);

    document.addEventListener('mousemove', (e) => {
        if (!playerCard || isAndroidApp || window.innerWidth <= 900) return;

        const rect = playerCard.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        if (isGlowEnabled) {
            playerCard.style.setProperty('--mouse-x', `${x}px`);
            playerCard.style.setProperty('--mouse-y', `${y}px`);
        }

        if (!isTiltEnabled) return;

        // Reset transitions during hover for absolute responsiveness
        playerCard.style.transition = 'transform 0.1s ease-out';
        
        // Tilt calculations (mild and premium)
        const xAxis = (window.innerWidth / 2 - e.clientX) / 95;
        const yAxis = (window.innerHeight / 2 - e.clientY) / 80;
        playerCard.style.transform = `perspective(1200px) rotateY(${xAxis}deg) rotateX(${yAxis}deg)`;
    });

    document.addEventListener('mouseleave', () => {
        if (!playerCard || isAndroidApp || window.innerWidth <= 900) return;
        playerCard.style.transition = 'transform 0.8s cubic-bezier(0.16, 1, 0.3, 1)';
        playerCard.style.transform = 'perspective(1200px) rotateY(0deg) rotateX(0deg)';
    });

    // Screen dimensions helper for stable mobile background
    function updateFixedScreenDimensions() {
        const stableHeight = Math.max(window.screen?.height || 0, window.screen?.availHeight || 0, window.innerHeight || 0);
        const stableWidth = Math.max(window.screen?.width || 0, window.screen?.availWidth || 0, window.innerWidth || 0);
        if (stableHeight > 0) document.documentElement.style.setProperty('--app-fixed-height', `${stableHeight}px`);
        if (stableWidth > 0) document.documentElement.style.setProperty('--app-fixed-width', `${stableWidth}px`);
    }
    updateFixedScreenDimensions();

    window.addEventListener('orientationchange', () => {
        setTimeout(updateFixedScreenDimensions, 150);
    });

    let lastWinWidth = window.innerWidth;
    window.addEventListener('resize', () => {
        if (Math.abs(window.innerWidth - lastWinWidth) > 50) {
            lastWinWidth = window.innerWidth;
            updateFixedScreenDimensions();
        }
        if ((isAndroidApp || window.innerWidth <= 900) && playerCard) {
            playerCard.style.transition = 'none';
            playerCard.style.transform = 'none';
        }
    });

    // Helper: Update CSS variable for accent color in real-time
    function updateAccentColor(color) {
        cachedAccentColor = color;
        document.documentElement.style.setProperty('--accent', color, 'important');
        // Parse color for glow effect
        let r = 255, g = 255, b = 255;
        if (color && color.startsWith('#')) {
            const hex = color.substring(1);
            if (hex.length === 3) {
                const pr = parseInt(hex[0] + hex[0], 16);
                const pg = parseInt(hex[1] + hex[1], 16);
                const pb = parseInt(hex[2] + hex[2], 16);
                r = Number.isNaN(pr) ? 255 : pr;
                g = Number.isNaN(pg) ? 255 : pg;
                b = Number.isNaN(pb) ? 255 : pb;
            } else if (hex.length === 6) {
                const pr = parseInt(hex.substring(0, 2), 16);
                const pg = parseInt(hex.substring(2, 4), 16);
                const pb = parseInt(hex.substring(4, 6), 16);
                r = Number.isNaN(pr) ? 255 : pr;
                g = Number.isNaN(pg) ? 255 : pg;
                b = Number.isNaN(pb) ? 255 : pb;
            }
        }
        document.documentElement.style.setProperty('--accent-glow', `rgba(${r}, ${g}, ${b}, 0.25)`, 'important');
    }
    window.updateAccentColor = updateAccentColor;
    window.applyThemeColor = updateAccentColor;

    // ==========================================
    // 3. PRELOADER & DIRECT LOAD
    // ==========================================
    const preloaderOverlay = document.getElementById('preloader-overlay');
    const mainContainer = document.querySelector('.main-container');
    if (mainContainer) {
        if (window.AndroidBridge || window.innerWidth <= 900) {
            mainContainer.classList.remove('tilt-enabled');
        } else {
            mainContainer.classList.toggle('tilt-enabled', isTiltEnabled);
        }
    }
    const islandContainer = document.querySelector('.dynamic-island-container');
    const preloaderContainer = document.getElementById('preloader-container');
    const progressBar = document.getElementById('progress-bar');
    const preloaderPct = document.getElementById('preloader-pct');

    // Simulate entry animation
    let loadingPct = 0;
    
    // Preloader Hints Rotation
    const preloaderHints = [
        "Hint: you can change background effects in settings",
        "Hint: you can pin the dynamic island using the lock icon",
        "Hint: import M3U / M3U8 files to quickly load playlists",
        "Hint: use MoonPlayer.exe to run the player silently in the background",
        "Hint: click the '+' button on any track to add it to a playlist",
        "Hint: custom playlists are preserved across site restarts",
        "Hint: compilation albums are grouped by directory to keep folders tidy",
        "Hint: use search categories to filter by Album, Artist, Song, or Playlist"
    ];

    const loadingHintEl = document.getElementById('loading-hint');
    let preloaderHintInterval = null;
    
    if (loadingHintEl) {
        // Set initial random hint
        let currentPreloaderHintIdx = Math.floor(Math.random() * preloaderHints.length);
        loadingHintEl.textContent = preloaderHints[currentPreloaderHintIdx];

        preloaderHintInterval = setInterval(() => {
            loadingHintEl.classList.add('fade-out');
            setTimeout(() => {
                currentPreloaderHintIdx = (currentPreloaderHintIdx + 1) % preloaderHints.length;
                loadingHintEl.textContent = preloaderHints[currentPreloaderHintIdx];
                loadingHintEl.classList.remove('fade-out');
            }, 300);
        }, 3000);
    }

    // Safety net: Guarantee preloader dismissal so clicks are never trapped
    setTimeout(() => {
        if (preloaderOverlay && preloaderOverlay.style.display !== 'none') {
            preloaderOverlay.classList.add('hidden');
            preloaderOverlay.style.pointerEvents = 'none';
            setTimeout(() => {
                if (preloaderOverlay) preloaderOverlay.style.display = 'none';
            }, 300);
        }
        if (mainContainer) mainContainer.classList.add('visible');
        if (islandContainer) islandContainer.classList.add('visible');
    }, 2500);

    const interval = setInterval(() => {
        loadingPct += Math.floor(Math.random() * 15) + 5;
        if (loadingPct >= 100) {
            loadingPct = 100;
            clearInterval(interval);
            if (preloaderHintInterval) {
                clearInterval(preloaderHintInterval);
            }
            setTimeout(() => {
                // Load directly
                if (preloaderOverlay) {
                    preloaderOverlay.classList.add('hidden');
                    setTimeout(() => {
                        preloaderOverlay.style.display = 'none';
                    }, 600);
                }
                if (mainContainer) mainContainer.classList.add('visible');
                if (islandContainer) islandContainer.classList.add('visible');
            }, 300);
        }
        progressBar.style.width = `${loadingPct}%`;
        if (preloaderPct) {
            preloaderPct.textContent = `${loadingPct}%`;
        }
    }, 100);

    // Resume AudioContext on first user click anywhere on the page
    document.addEventListener('click', () => {
        initAudioContext();
        if (audioContext && audioContext.state === 'suspended') {
            audioContext.resume();
        }
    }, { once: true });

    // ==========================================
    // 4. MUSIC LIBRARY DATA STRUCTURES
    // ==========================================
    let allSongs = [];   // Flattened list of all tracks
    let albums = [];     // Grouped by Album Name
    let artists = [];    // Grouped by Artist Name
    let playlists = {};  // Custom playlists: { name: [path1, path2, ...] }
    let currentSelectedPlaylistName = null; // Currently selected playlist

    const scLikedIds = new Set();
    let scLikesNextHref = null;
    let scLikesLoading = false;

    function saveScLikedIds() {
        try { localStorage.setItem('moonplayer_sc_liked_ids', JSON.stringify([...scLikedIds])); } catch {}
    }

    try {
        const savedScLikes = JSON.parse(localStorage.getItem('moonplayer_sc_liked_ids') || '[]');
        if (Array.isArray(savedScLikes)) savedScLikes.forEach(id => scLikedIds.add(String(id)));
    } catch {}

    async function loadMoreSoundCloudLikes() {
        if (scLikesLoading || !scLikesNextHref) return;
        if (searchType !== 'soundcloud') return;
        if (soundCloudSubTab !== 'all' && soundCloudSubTab !== 'tracks') return;
        const searchInputEl = document.getElementById('search-input');
        if (searchInputEl && searchInputEl.value.trim()) return;

        scLikesLoading = true;
        const href = scLikesNextHref;
        try {
            const res = await fetch('/api/soundcloud/likes?next=' + encodeURIComponent(href));
            const data = await res.json();
            if (!data.success) throw new Error(data.error || 'Failed to load likes');
            if (scLikesNextHref !== href) return;
            scLikesNextHref = data.next_href || null;
            const fresh = (data.tracks || []).filter(t => t && !activeResults.some(a => a && a.id === t.id));
            fresh.forEach(registerSoundCloudTrack);
            fresh.forEach(t => { if (t.id != null) scLikedIds.add(String(t.id)); });
            if (fresh.length) saveScLikedIds();
            activeResults.push(...fresh);
            appendMoreResults();
            updateLikeButtonState();
        } catch (err) {
            console.error('[SoundCloud] likes page failed:', err);
        } finally {
            scLikesLoading = false;
        }
    }
    
    // Navigation History Stack
    const historyStack = [];
    let isInternalNavigation = false;

    let currentPlaylist = []; // Songs currently shown in the right panel
    let currentlyPlayingIndex = -1; // Index within allSongs
    let isPlaying = false;
    let isShuffle = false;
    let isLoop = 'none'; // 'none', 'all', 'one'

    // ==========================================
    // TRACK NORMALIZATION & STREAM URL HELPERS
    // ==========================================

    // Titles that carry no information on their own. Declared here, at the top
    // of this scope, because isSameTrack() reads it during the startup cache
    // restore below - long before a later `const` would have been initialized
    // (that threw a TDZ ReferenceError and aborted the whole app script).
    const GENERIC_TITLES = new Set([
        'intro', 'outro', 'interlude', 'skit', 'untitled', 'bonus track',
        'track', 'audio', 'instrumental', 'prelude', 'intermission', 'track 1', 'track 2'
    ]);

    function normalizeTrackPath(p) {
        if (!p || typeof p !== 'string') return '';
        let norm = p.trim().replace(/\\/g, '/');
        norm = norm.replace(/\/+/g, '/');
        if (norm.endsWith('/')) norm = norm.slice(0, -1);
        if (norm.startsWith('soundcloud:')) return norm.toLowerCase();
        if (norm.includes('/api/stream') && norm.includes('path=')) {
            try {
                const urlObj = new URL(norm, 'http://localhost');
                const qPath = urlObj.searchParams.get('path');
                if (qPath) return normalizeTrackPath(qPath);
            } catch(e) {}
        }
        return norm.toLowerCase();
    }

    function normalizeTrackString(s) {
        if (!s) return '';
        try {
            return String(s).normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').trim();
        } catch (e) {
            return String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').trim();
        }
    }

    function isSoundCloudTrack(t) {
        if (!t) return false;
        return !!(
            t.isSoundCloud ||
            t.platform === 'soundcloud' ||
            (t.path && String(t.path).startsWith('soundcloud:')) ||
            (t.format && t.format === 'soundcloud')
        );
    }

    function isSameTrack(t1, t2) {
        if (!t1 || !t2) return false;
        if (t1 === t2) return true;

        const sc1 = isSoundCloudTrack(t1);
        const sc2 = isSoundCloudTrack(t2);
        // Strict platform isolation: Local track must NEVER match SoundCloud track
        if (sc1 !== sc2) return false;

        if (sc1 && sc2) {
            if (t1.id && t2.id && String(t1.id) === String(t2.id)) return true;
            if (t1.path && t2.path && t1.path === t2.path) return true;
            if (t1.permalink_url && t2.permalink_url && t1.permalink_url === t2.permalink_url) return true;
            return false;
        }

        const p1 = normalizeTrackPath(t1.path || t1.localPath || t1.src || t1.url);
        const p2 = normalizeTrackPath(t2.path || t2.localPath || t2.src || t2.url);
        if (p1 && p2 && p1 === p2) return true;
        if (t1.localPath && t2.path && normalizeTrackPath(t1.localPath) === normalizeTrackPath(t2.path)) return true;
        if (t2.localPath && t1.path && normalizeTrackPath(t2.localPath) === normalizeTrackPath(t1.path)) return true;

        if (t1.title && t2.title) {
            const rawTitle1 = String(t1.title).trim().toLowerCase();
            const rawTitle2 = String(t2.title).trim().toLowerCase();
            const rawArtist1 = String(t1.artist || '').trim().toLowerCase();
            const rawArtist2 = String(t2.artist || '').trim().toLowerCase();
            const rawAlbum1 = String(t1.album || '').trim().toLowerCase();
            const rawAlbum2 = String(t2.album || '').trim().toLowerCase();

            // If albums are specified on both and differ, they are genuinely from different albums!
            if (rawAlbum1 && rawAlbum2 && rawAlbum1 !== rawAlbum2) {
                return false;
            }
            
            const dur1 = typeof t1.duration === 'number' && !isNaN(t1.duration) ? t1.duration : 0;
            const dur2 = typeof t2.duration === 'number' && !isNaN(t2.duration) ? t2.duration : 0;
            const durMatch = (!dur1 || !dur2 || Math.abs(dur1 - dur2) <= 3);

            if (rawTitle1 === rawTitle2 && rawArtist1 === rawArtist2 && durMatch) return true;

            const title1 = normalizeTrackString(rawTitle1);
            const title2 = normalizeTrackString(rawTitle2);
            const artist1 = normalizeTrackString(rawArtist1);
            const artist2 = normalizeTrackString(rawArtist2);

            if (title1 && title2 && title1 === title2 && artist1 && artist2 && artist1 === artist2 && durMatch) return true;
        }
        return false;
    }

    function ensureTrackStreamUrl(song) {
        if (!song) return;
        const isLocal = song.path && !song.path.startsWith('soundcloud:');
        if (isLocal) {
            if (!song.src || !song.src.includes('path=') || song.src.includes('/api/soundcloud/')) {
                const fileName = song.name || song.path.replace(/^.*[\\\/]/, '') || 'track';
                song.src = `/api/stream/${encodeURIComponent(fileName)}?path=${encodeURIComponent(song.path)}`;
                song.url = song.src;
            }
            return;
        }
        if (song.src && typeof song.src === 'string' && song.src.trim() !== '') return;
        if (song.url && typeof song.url === 'string' && song.url.trim() !== '') {
            song.src = song.url;
            return;
        }
        if (song.path && song.path.startsWith('soundcloud:')) {
            const scId = song.path.replace('soundcloud:', '');
            song.src = `/api/soundcloud/stream/${scId}`;
            song.url = song.src;
            return;
        }
        if (song.id && (song.isSoundCloud || (song.format && song.format === 'soundcloud')) && (!song.path || song.path.startsWith('soundcloud:'))) {
            song.src = `/api/soundcloud/stream/${song.id}`;
            song.url = song.src;
            return;
        }
    }

    function deduplicateSongs(songList) {
        if (!Array.isArray(songList) || songList.length <= 1) return songList || [];
        const unique = [];
        const seenIds = new Set();
        const seenPaths = new Set();
        const seenMetas = new Set();

        for (const song of songList) {
            if (!song) continue;
            ensureTrackStreamUrl(song);

            const isSC = isSoundCloudTrack(song);
            const sId = (isSC && song.id) ? String(song.id) : null;
            const sPath = normalizeTrackPath(song.path || song.localPath || song.src || song.url);
            const normTitle = normalizeTrackString(song.title);
            const normArtist = normalizeTrackString(song.artist);
            const normAlbum = normalizeTrackString(song.album);
            // Deduplication key MUST include album so same song in different albums is kept!
            const sMeta = (normTitle && normArtist && normAlbum) ? `${normTitle}:::${normArtist}:::${normAlbum}` : null;

            let isDup = false;
            if (sId && seenIds.has(sId)) isDup = true;
            if (!isDup && sPath && seenPaths.has(sPath)) isDup = true;
            if (!isDup && sMeta && seenMetas.has(sMeta)) {
                const match = unique.find(u => isSameTrack(u, song));
                if (match) isDup = true;
            }

            if (isDup) {
                const existing = unique.find(u => isSameTrack(u, song));
                if (existing) {
                    if (!existing.id && song.id && isSC) existing.id = song.id;
                    if (!existing.soundCloudId && song.id && isSC) existing.soundCloudId = song.id;
                    if (!existing.duration && song.duration) existing.duration = song.duration;
                    if (song.isDownloadedLocally) existing.isDownloadedLocally = true;
                }
                continue;
            }

            if (sId) seenIds.add(sId);
            if (sPath) seenPaths.add(sPath);
            if (sMeta) seenMetas.add(sMeta);
            unique.push(song);
        }

        unique.forEach((s, i) => {
            s.globalIndex = i;
        });
        return unique;
    }

    // Load playlists from localStorage
    function loadPlaylists() {
        const stored = localStorage.getItem('moonplayer_playlists');
        if (stored) {
            try {
                playlists = JSON.parse(stored);
            } catch (e) {
                console.error("Failed to parse playlists:", e);
                playlists = {};
            }
        } else {
            playlists = {};
        }

        // Ensure "Liked" playlist exists by default
        if (!playlists['Liked']) {
            playlists['Liked'] = [];
            savePlaylists();
        }
    }

    // Save playlists to localStorage
    function savePlaylists() {
        localStorage.setItem('moonplayer_playlists', JSON.stringify(playlists));
        if (window.MoonPlayer) window.MoonPlayer.emit('playlistsChange', playlists);
    }

    // Load playlists on startup
    loadPlaylists();

    // ==========================================
    // 4.1 SOUNDCLOUD CACHE & STATE
    // ==========================================
    let isSoundCloudEnabled = false;
    let soundCloudUser = null;
    const soundCloudTracksCache = new Map();
    let soundCloudSearchTimeout = null;
    let soundCloudSubTab = 'all';

    function initSoundCloudFilterTabs() {
        const scFilterTabs = document.getElementById('soundcloud-filter-tabs');
        if (!scFilterTabs) return;
        enableHorizontalScroll(scFilterTabs);
        const tabs = scFilterTabs.querySelectorAll('.sc-filter-tab');
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const targetTab = tab.getAttribute('data-tab');
                setSoundCloudSubTab(targetTab);
            });
        });
    }

    function setSoundCloudSubTab(targetTab) {
        soundCloudSubTab = targetTab || 'all';
        const scFilterTabs = document.getElementById('soundcloud-filter-tabs');
        if (scFilterTabs) {
            scFilterTabs.querySelectorAll('.sc-filter-tab').forEach(btn => {
                if (btn.getAttribute('data-tab') === soundCloudSubTab) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            });
        }
        if (searchType === 'soundcloud') {
            updateSoundCloudPlaceholder();
            renderSoundCloudPanel(searchInput ? searchInput.value : '');
        }
    }

    function updateSoundCloudPlaceholder() {
        if (!searchInput) return;
        if (searchType !== 'soundcloud') return;
        if (soundCloudSubTab === 'tracks') {
            searchInput.placeholder = 'Search SoundCloud tracks...';
        } else if (soundCloudSubTab === 'albums') {
            searchInput.placeholder = 'Search SoundCloud albums...';
        } else if (soundCloudSubTab === 'playlists') {
            searchInput.placeholder = 'Search SoundCloud playlists...';
        } else if (soundCloudSubTab === 'artists') {
            searchInput.placeholder = 'Search SoundCloud artists...';
        } else {
            searchInput.placeholder = 'Search SoundCloud (all, artists, albums, tracks)...';
        }
    }

    function isSoundCloudPath(p) {
        if (!p || typeof p !== 'string') return false;
        const lp = p.toLowerCase();
        return lp.startsWith('soundcloud:') || lp.startsWith('sc:') || /^\d+$/.test(p) || lp.includes('soundcloud.com') || lp.includes('/api/soundcloud/');
    }

    function extractSoundCloudId(p) {
        if (!p || typeof p !== 'string') return null;
        if (p.startsWith('soundcloud:')) return p.replace('soundcloud:', '');
        if (p.startsWith('sc:')) return p.replace('sc:', '');
        if (/^\d+$/.test(p)) return p;
        const streamMatch = p.match(/(?:tracks\/|stream\/)(\d+)/);
        if (streamMatch) return streamMatch[1];
        return null;
    }

    function cleanTrackForCache(t) {
        if (!t) return null;
        const scId = t.id || (t.path ? String(t.path).replace(/^soundcloud:/, '') : '');
        return {
            id: scId,
            title: t.title || 'Untitled Track',
            artist: t.artist || 'SoundCloud Artist',
            album: t.album || 'SoundCloud',
            albumKey: t.albumKey || `sc_track_${scId}`,
            cover: t.cover || DEFAULT_COVER,
            duration: typeof t.duration === 'number' ? t.duration : 0,
            path: t.path || `soundcloud:${scId}`,
            src: t.src || `/api/soundcloud/stream/${scId}`,
            format: 'soundcloud',
            isSoundCloud: true
        };
    }

    function loadSoundCloudCache() {
        try {
            const stored = localStorage.getItem('moonplayer_sc_cache');
            if (stored) {
                const list = JSON.parse(stored);
                list.forEach(t => {
                    if (t && (t.path || t.id)) {
                        const pathKey = t.path || `soundcloud:${t.id}`;
                        t.path = pathKey;
                        soundCloudTracksCache.set(pathKey, t);
                        if (t.id) soundCloudTracksCache.set(`soundcloud:${t.id}`, t);
                    }
                });
            }
        } catch (e) {
            console.warn("Failed to load SoundCloud cache:", e);
        }
    }

    function saveSoundCloudCache() {
        try {
            const cleaned = [];
            const seenPaths = new Set();
            const entries = Array.from(soundCloudTracksCache.values());
            for (let i = entries.length - 1; i >= 0 && cleaned.length < 300; i--) {
                const c = cleanTrackForCache(entries[i]);
                if (c && c.path && !seenPaths.has(c.path)) {
                    seenPaths.add(c.path);
                    cleaned.unshift(c);
                }
            }
            localStorage.setItem('moonplayer_sc_cache', JSON.stringify(cleaned));
        } catch (e) {
            console.warn("Failed to save SoundCloud cache to localStorage:", e);
            try {
                const smaller = Array.from(soundCloudTracksCache.values()).slice(-80).map(cleanTrackForCache).filter(Boolean);
                localStorage.setItem('moonplayer_sc_cache', JSON.stringify(smaller));
            } catch (e2) {}
        }
    }

    function enableHorizontalScroll(el) {
        if (!el || el._hScrollBound) return;
        el._hScrollBound = true;

        // Mouse wheel scroll (translates vertical wheel to horizontal)
        el.addEventListener('wheel', (e) => {
            if (e.deltaY !== 0) {
                e.preventDefault();
                el.scrollLeft += e.deltaY;
            }
        }, { passive: false });

        // Drag to scroll
        let isDown = false;
        let startX = 0;
        let scrollLeft = 0;
        let hasMoved = false;

        el.addEventListener('mousedown', (e) => {
            if (e.target.closest('button, input, select, a')) return;
            isDown = true;
            hasMoved = false;
            startX = e.pageX - el.offsetLeft;
            scrollLeft = el.scrollLeft;
        });

        window.addEventListener('mouseup', () => {
            isDown = false;
        });

        el.addEventListener('mousemove', (e) => {
            if (!isDown) return;
            e.preventDefault();
            const x = e.pageX - el.offsetLeft;
            const walk = (x - startX) * 1.5;
            if (Math.abs(walk) > 4) hasMoved = true;
            el.scrollLeft = scrollLeft - walk;
        });

        el.addEventListener('click', (e) => {
            if (hasMoved) {
                e.stopPropagation();
                hasMoved = false;
            }
        }, true);
    }
    const enableHorizontalWheelScroll = enableHorizontalScroll;

    function registerSoundCloudTrack(track) {
        if (!track) return null;
        if (!track.path && track.id) {
            track.path = `soundcloud:${track.id}`;
        }
        if (!track.id && track.path && track.path.startsWith('soundcloud:')) {
            track.id = track.path.replace('soundcloud:', '');
        }
        if (!track.path) return null;
        if (!track.src) {
            track.src = `/api/soundcloud/stream/${track.id || track.path.replace('soundcloud:', '')}`;
        }
        if (!track.title) track.title = 'Untitled Track';
        if (!track.artist) track.artist = 'SoundCloud Artist';
        if (!track.album) track.album = 'SoundCloud';
        if (!track.cover) track.cover = DEFAULT_COVER;
        track.format = 'soundcloud';
        track.isSoundCloud = true;

        soundCloudTracksCache.set(track.path, track);
        if (track.id) {
            soundCloudTracksCache.set(`soundcloud:${track.id}`, track);
        }
        saveSoundCloudCache();

        // ONLY match other registered SoundCloud tracks, NEVER hijack local songs!
        let existing = allSongs.find(s => isSoundCloudTrack(s) && (s.path === track.path || (track.id && s.id && String(s.id) === String(track.id))));
        if (existing) {
            Object.assign(existing, track);
            if (existing.globalIndex === undefined || typeof existing.globalIndex !== 'number') {
                existing.globalIndex = allSongs.indexOf(existing);
            }
            track.globalIndex = existing.globalIndex;
            return existing;
        }

        track.globalIndex = allSongs.length;
        allSongs.push(track);
        return track;
    }

    function restoreSoundCloudTracksToAllSongs() {
        loadSoundCloudCache();
        soundCloudTracksCache.forEach((track) => {
            let existing = allSongs.find(s => isSameTrack(s, track));
            if (!existing) {
                track.globalIndex = allSongs.length;
                ensureTrackStreamUrl(track);
                allSongs.push(track);
            } else {
                if (!existing.id && track.id) existing.id = track.id;
                if (!existing.soundCloudId && track.id) existing.soundCloudId = track.id;
                track.globalIndex = existing.globalIndex !== undefined ? existing.globalIndex : allSongs.indexOf(existing);
            }
        });
    }

    // Load cached SoundCloud tracks on startup and populate allSongs.
    // This runs before the rest of the startup wiring, so a bad cache entry
    // must never be allowed to abort script evaluation (that left the whole
    // UI dead: every listener and window.MoonPlayer stayed unbound).
    try {
        restoreSoundCloudTracksToAllSongs();
    } catch (err) {
        console.error('[MoonPlayer] SoundCloud cache restore failed:', err);
    }

    // Playback Queue & Navigation index
    let playQueue = [];
    let playQueueIndex = -1;
    let originalQueue = []; // Keeps original order when shuffle is active

    // Lyrics State
    let currentLyrics = [];
    let currentLyricsTrackPath = null;
    let currentLyricsIndex = -2;

    // Search Mode State & Lazy Loading Results Panel
    let searchType = 'album'; // 'album', 'artist', or 'song'
    let fuse = null; // Fuse.js instance
    let activeResults = []; // stores all currently filtered results
    let renderedResultsCount = 0;
    const RESULTS_BATCH_SIZE = 30;

    // Lazy Loading Right Playlist
    let renderedSongsCount = 0;
    const SONGS_BATCH_SIZE = 40;

    // Default Cover
    const DEFAULT_COVER = '/assets/icon.png';

    // ==========================================
    // 5. AUDIO ENGINE & WEB AUDIO API VISUALIZER
    // ==========================================
    const bgAudio = document.getElementById('bg-audio');
    const playBtn = document.getElementById('play-btn');
    const playIcon = playBtn.querySelector('i');
    
    const progressSlider = document.getElementById('progress-slider');
    const currentTimeEl = document.getElementById('current-time');
    const totalTimeEl = document.getElementById('total-time');

    const prevBtn = document.getElementById('prev-btn');
    const nextBtn = document.getElementById('next-btn');
    const shuffleBtn = document.getElementById('shuffle-btn');
    const loopBtn = document.getElementById('loop-btn');
    const likeBtn = document.getElementById('like-btn');

    const volumeSlider = document.getElementById('volume-slider');
    const muteBtn = document.getElementById('mute-btn');
    const muteIcon = muteBtn.querySelector('i');

    // Equalizer Constants & Frequency Bands (10-Band ISO Graphic EQ)
    const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
    const EQ_LABELS = ['32', '64', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];

    const EQ_PRESETS = {
        'Flat': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        'Bass Boost': [7.0, 6.0, 4.5, 2.5, 1.0, 0, 0, 0, 0, 0],
        'Bass Reducer': [-7.0, -5.5, -4.0, -2.0, -1.0, 0, 0, 0, 0, 0],
        'Deep Sub-bass': [8.5, 7.0, 3.5, 0, 0, 0, 0, 0, 0, 0],
        'Mega Bass': [10.0, 8.5, 5.5, 2.0, 0, 0, 0, 1.0, 2.5, 3.5],
        'Treble Boost': [0, 0, 0, 0, 0, 1.5, 3.5, 5.5, 7.5, 9.0],
        'Treble Reducer': [0, 0, 0, 0, 0, -1.5, -3.5, -5.5, -7.5, -9.0],
        'Vocal Booster': [-2.5, -2.0, -1.0, 2.0, 4.5, 5.0, 4.0, 2.0, 0, -1.5],
        'Vocal Cut': [1.0, 1.0, 0, -2.5, -5.0, -5.0, -3.5, -1.0, 1.0, 1.0],
        'Rock': [5.5, 4.0, 2.0, -0.5, -2.0, -0.5, 2.0, 4.0, 5.0, 6.0],
        'Hard Rock / Metal': [6.5, 5.5, 2.5, -1.5, -3.0, -1.0, 3.0, 5.5, 7.0, 7.5],
        'Pop': [-1.5, 0.5, 2.5, 4.0, 4.5, 3.0, 1.5, 0.5, 1.5, 2.5],
        'Jazz': [4.0, 3.0, 1.5, 1.5, -1.0, -1.0, 0, 2.0, 3.5, 4.5],
        'Classical': [5.0, 4.0, 2.5, 1.5, -1.0, -1.0, 0, 2.5, 3.5, 4.0],
        'Electronic / EDM': [6.5, 5.5, 2.5, 0, -1.5, 2.0, 3.5, 5.0, 6.0, 6.5],
        'Hip-Hop / Rap': [7.5, 6.5, 3.5, 1.5, -1.0, -1.0, 1.5, 2.5, 3.5, 4.5],
        'Acoustic': [4.0, 3.0, 2.0, 1.0, 1.5, 2.0, 3.0, 3.5, 4.0, 3.5],
        'R&B / Soul': [4.5, 6.5, 4.0, 1.0, -1.5, 1.0, 2.5, 3.5, 4.0, 4.5],
        'Dance / Club': [6.0, 7.5, 3.5, 0, 1.0, 2.5, 4.0, 4.5, 4.0, 2.0],
        'Lounge / Chill': [3.5, 2.5, 1.0, 0, 1.0, 1.5, 2.0, 1.5, 2.5, 3.0],
        'Loudness & Clarity': [6.0, 4.5, 1.5, 0, -1.0, 0, 2.0, 4.0, 6.5, 7.5],
        'Gaming / Spatial': [4.0, 2.0, 0, -1.0, 1.0, 2.0, 3.5, 5.0, 6.0, 6.5]
    };

    let isEqEnabled = localStorage.getItem('moonplayer_eq_enabled') !== 'false';
    let currentEqPreset = localStorage.getItem('moonplayer_eq_preset') || 'Flat';
    let eqPreamp = Number.isFinite(parseFloat(localStorage.getItem('moonplayer_eq_preamp')))
        ? parseFloat(localStorage.getItem('moonplayer_eq_preamp')) : 0;
    let customEqPresets = {};
    try {
        customEqPresets = JSON.parse(localStorage.getItem('moonplayer_eq_custom_presets') || '{}');
    } catch (e) {
        customEqPresets = {};
    }

    let eqValues = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const savedEqValues = localStorage.getItem('moonplayer_eq_values');
    if (savedEqValues) {
        try {
            const parsed = JSON.parse(savedEqValues);
            if (Array.isArray(parsed) && parsed.length === 10) {
                eqValues = parsed.map(v => parseFloat(v) || 0);
            }
        } catch (e) {}
    } else if (EQ_PRESETS[currentEqPreset]) {
        eqValues = [...EQ_PRESETS[currentEqPreset]];
    }

    // The whole equalizer (bands, preset, preamp, custom presets) is one file
    // on disk. localStorage only holds the last known state so playback starts
    // with the right gains before the file round-trips.
    let eqSaveTimer = null;

    function persistEqState() {
        localStorage.setItem('moonplayer_eq_enabled', isEqEnabled);
        localStorage.setItem('moonplayer_eq_preset', currentEqPreset);
        localStorage.setItem('moonplayer_eq_preamp', eqPreamp);
        localStorage.setItem('moonplayer_eq_values', JSON.stringify(eqValues));
        localStorage.setItem('moonplayer_eq_custom_presets', JSON.stringify(customEqPresets));
        clearTimeout(eqSaveTimer);
        eqSaveTimer = setTimeout(() => {
            fetch('/api/equalizer', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    enabled: isEqEnabled,
                    preset: currentEqPreset,
                    values: eqValues,
                    preamp: eqPreamp,
                    customPresets: customEqPresets
                })
            }).catch((err) => console.error('Failed to save equalizer:', err));
        }, 300);
    }

    function applyLoadedEq(cfg) {
        if (typeof cfg.enabled === 'boolean') isEqEnabled = cfg.enabled;
        if (typeof cfg.preset === 'string' && cfg.preset) currentEqPreset = cfg.preset;
        if (Number.isFinite(Number(cfg.preamp))) eqPreamp = Number(cfg.preamp);
        if (cfg.customPresets && typeof cfg.customPresets === 'object') customEqPresets = cfg.customPresets;
        if (Array.isArray(cfg.values) && cfg.values.length === 10) {
            eqValues = cfg.values.map(v => Number.isFinite(Number(v)) ? Number(v) : 0);
        }
        persistEqState();
        initEqBandsUI();
        if (audioContext) applyEqGains();
    }

    async function loadEqConfig() {
        try {
            const res = await fetch('/api/equalizer');
            if (!res.ok) return;
            const cfg = await res.json();
            if (cfg && Array.isArray(cfg.values)) {
                applyLoadedEq(cfg);
            } else if (localStorage.getItem('moonplayer_eq_values')) {
                // First run after the move to a file: keep what was saved before.
                persistEqState();
            }
        } catch (err) {
            console.error('Failed to load equalizer:', err);
        }
    }

    let audioContext = null;
    let analyser = null;
    let dataArray = null;
    let sourceNode = null;
    let visualizerAnimationId = null;
    let preampGainNode = null;
    let eqFilterNodes = [];

    function initAudioContext() {
        if (audioContext) {
            if (audioContext.state === 'suspended') {
                audioContext.resume().catch(() => {});
            }
            return;
        }
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            const wantNative = !!(window.MoonNativeAudio && window.MoonNativeAudio.enabled);
            if (wantNative) {
                try {
                    audioContext = new AudioCtx({ sinkId: { type: 'none' } });
                } catch (_) {
                    audioContext = new AudioCtx();
                }
            } else {
                audioContext = new AudioCtx();
            }
            analyser = audioContext.createAnalyser();
            analyser.fftSize = 64; // 32 frequency bins

            preampGainNode = audioContext.createGain();
            const preampLinear = isEqEnabled ? Math.pow(10, eqPreamp / 20) : 1.0;
            preampGainNode.gain.setValueAtTime(preampLinear, audioContext.currentTime);

            eqFilterNodes = EQ_FREQUENCIES.map((freq, idx) => {
                const filter = audioContext.createBiquadFilter();
                if (idx === 0) {
                    filter.type = 'lowshelf';
                } else if (idx === EQ_FREQUENCIES.length - 1) {
                    filter.type = 'highshelf';
                } else {
                    filter.type = 'peaking';
                    filter.Q.value = 1.4;
                }
                filter.frequency.value = freq;
                filter.gain.value = isEqEnabled ? (eqValues[idx] || 0) : 0;
                return filter;
            });

            sourceNode = audioContext.createMediaElementSource(bgAudio);
            sourceNode.connect(preampGainNode);

            let lastNode = preampGainNode;
            eqFilterNodes.forEach(filter => {
                lastNode.connect(filter);
                lastNode = filter;
            });

            lastNode.connect(analyser);
            analyser.connect(audioContext.destination);

            const bufferLength = analyser.frequencyBinCount;
            dataArray = new Uint8Array(bufferLength);
            
            // Start Visualizer loop if active/expanded
            startVisualizerIfNeeded();

            if (window.MoonNativeAudio && typeof window.MoonNativeAudio.install === 'function') {
                window.MoonNativeAudio.install(audioContext, sourceNode, analyser, audioContext.destination);
            }
        } catch (e) {
            console.error("Web Audio API not supported / blocked:", e);
        }
    }

    function applyEqGains() {
        if (!audioContext) return;
        const now = audioContext.currentTime;
        if (preampGainNode) {
            const linearGain = isEqEnabled ? Math.pow(10, eqPreamp / 20) : 1.0;
            preampGainNode.gain.setTargetAtTime(linearGain, now, 0.01);
        }
        eqFilterNodes.forEach((filter, idx) => {
            const targetGain = isEqEnabled ? (eqValues[idx] || 0) : 0;
            filter.gain.setTargetAtTime(targetGain, now, 0.01);
        });
    }

    // EQ Frequency Response Curve Canvas
    const eqCurveCanvas = document.getElementById('eq-curve-canvas');
    const eqCurveCtx = eqCurveCanvas ? eqCurveCanvas.getContext('2d') : null;

    function resizeEqCurveCanvas() {
        if (!eqCurveCanvas || !eqCurveCanvas.parentElement) return;
        const targetWidth = Math.floor(eqCurveCanvas.parentElement.clientWidth * window.devicePixelRatio);
        const targetHeight = Math.floor(eqCurveCanvas.parentElement.clientHeight * window.devicePixelRatio);
        if (eqCurveCanvas.width !== targetWidth || eqCurveCanvas.height !== targetHeight) {
            eqCurveCanvas.width = targetWidth;
            eqCurveCanvas.height = targetHeight;
        }
    }

    function drawEqCurve() {
        if (!eqCurveCanvas || !eqCurveCtx) return;
        resizeEqCurveCanvas();

        const w = eqCurveCanvas.width;
        const h = eqCurveCanvas.height;
        eqCurveCtx.clearRect(0, 0, w, h);

        const padX = 24 * window.devicePixelRatio;
        const padY = 14 * window.devicePixelRatio;
        const drawW = w - padX * 2;
        const drawH = h - padY * 2;
        const centerY = padY + drawH / 2;

        // Draw horizontal grid lines (-12, -6, 0, +6, +12 dB)
        const dbLevels = [12, 6, 0, -6, -12];
        eqCurveCtx.font = `${Math.round(8 * window.devicePixelRatio)}px Unbounded, sans-serif`;
        eqCurveCtx.textAlign = 'right';
        eqCurveCtx.textBaseline = 'middle';

        dbLevels.forEach(db => {
            const y = centerY - (db / 12) * (drawH / 2);
            eqCurveCtx.beginPath();
            if (db === 0) {
                eqCurveCtx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
                eqCurveCtx.lineWidth = 1 * window.devicePixelRatio;
                eqCurveCtx.setLineDash([]);
            } else {
                eqCurveCtx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
                eqCurveCtx.lineWidth = 1 * window.devicePixelRatio;
                eqCurveCtx.setLineDash([4 * window.devicePixelRatio, 4 * window.devicePixelRatio]);
            }
            eqCurveCtx.moveTo(padX, y);
            eqCurveCtx.lineTo(w - padX, y);
            eqCurveCtx.stroke();

            // Label
            eqCurveCtx.fillStyle = db === 0 ? 'rgba(255, 255, 255, 0.4)' : 'rgba(255, 255, 255, 0.2)';
            eqCurveCtx.fillText((db > 0 ? `+${db}` : `${db}`) + 'dB', padX - 4 * window.devicePixelRatio, y);
        });
        eqCurveCtx.setLineDash([]);

        // Calculate control points for the 10 bands
        const points = [];
        const numBands = EQ_FREQUENCIES.length;
        for (let i = 0; i < numBands; i++) {
            const x = padX + (i / (numBands - 1)) * drawW;
            const gain = isEqEnabled ? (eqValues[i] || 0) : 0;
            const y = centerY - (gain / 12) * (drawH / 2);
            points.push({ x, y });
        }

        // Draw smooth interpolated curve
        if (points.length > 0) {
            const accentColor = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ffffff';

            eqCurveCtx.beginPath();
            eqCurveCtx.moveTo(points[0].x, points[0].y);

            for (let i = 0; i < points.length - 1; i++) {
                const p0 = points[Math.max(0, i - 1)];
                const p1 = points[i];
                const p2 = points[i + 1];
                const p3 = points[Math.min(points.length - 1, i + 2)];

                // Catmull-Rom spline to Bezier conversion
                const cp1x = p1.x + (p2.x - p0.x) / 6;
                const cp1y = p1.y + (p2.y - p0.y) / 6;
                const cp2x = p2.x - (p3.x - p1.x) / 6;
                const cp2y = p2.y - (p3.y - p1.y) / 6;

                eqCurveCtx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
            }

            // Fill area under the curve to center line
            const fillRegion = new Path2D();
            fillRegion.moveTo(points[0].x, centerY);
            fillRegion.lineTo(points[0].x, points[0].y);

            for (let i = 0; i < points.length - 1; i++) {
                const p0 = points[Math.max(0, i - 1)];
                const p1 = points[i];
                const p2 = points[i + 1];
                const p3 = points[Math.min(points.length - 1, i + 2)];

                const cp1x = p1.x + (p2.x - p0.x) / 6;
                const cp1y = p1.y + (p2.y - p0.y) / 6;
                const cp2x = p2.x - (p3.x - p1.x) / 6;
                const cp2y = p2.y - (p3.y - p1.y) / 6;

                fillRegion.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
            }
            fillRegion.lineTo(points[points.length - 1].x, centerY);
            fillRegion.closePath();

            const grad = eqCurveCtx.createLinearGradient(0, padY, 0, h - padY);
            grad.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
            grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
            grad.addColorStop(1, 'rgba(255, 255, 255, 0.12)');
            eqCurveCtx.fillStyle = grad;
            eqCurveCtx.fill(fillRegion);

            // Stroke the main response line
            eqCurveCtx.strokeStyle = isEqEnabled ? accentColor : 'rgba(255, 255, 255, 0.3)';
            eqCurveCtx.lineWidth = 2.5 * window.devicePixelRatio;
            eqCurveCtx.shadowColor = isEqEnabled ? (getComputedStyle(document.documentElement).getPropertyValue('--accent-glow').trim() || 'rgba(255, 255, 255, 0.4)') : 'transparent';
            eqCurveCtx.shadowBlur = 10 * window.devicePixelRatio;
            eqCurveCtx.stroke();
            eqCurveCtx.shadowBlur = 0;

            // Draw glowing control points
            points.forEach((p, idx) => {
                const gain = isEqEnabled ? (eqValues[idx] || 0) : 0;
                eqCurveCtx.beginPath();
                eqCurveCtx.arc(p.x, p.y, (Math.abs(gain) > 0.1 ? 4 : 2.5) * window.devicePixelRatio, 0, Math.PI * 2);
                eqCurveCtx.fillStyle = isEqEnabled ? accentColor : 'rgba(255, 255, 255, 0.5)';
                eqCurveCtx.fill();
                eqCurveCtx.strokeStyle = '#0d0d10';
                eqCurveCtx.lineWidth = 1.5 * window.devicePixelRatio;
                eqCurveCtx.stroke();
            });
        }
    }

    // Web Audio Canvas Visualizer
    const canvas = document.getElementById('visualizer');
    const ctx = canvas ? canvas.getContext('2d') : null;

    function resizeCanvas() {
        if (!canvas || !canvas.parentElement) return;
        const targetWidth = Math.floor(canvas.parentElement.clientWidth * (window.devicePixelRatio || 1));
        const targetHeight = Math.floor(canvas.parentElement.clientHeight * (window.devicePixelRatio || 1));
        if (targetWidth > 0 && targetHeight > 0 && (canvas.width !== targetWidth || canvas.height !== targetHeight)) {
            canvas.width = targetWidth;
            canvas.height = targetHeight;
        }
    }
    resizeCanvas();
    window.addEventListener('resize', () => {
        resizeCanvas();
        drawEqCurve();
    });

    const barCount = 32;
    const bars = [];
    for (let i = 0; i < barCount; i++) {
        bars.push({
            currentHeight: 1,
            targetHeight: 1,
            speed: 0.12 + Math.random() * 0.08
        });
    }

    let isVisualizerActive = false;
    let visualizerFadeOutTimer = null;

    function getVisualizerWrapper() {
        return document.querySelector('.island-expanded .visualizer-wrapper') || (canvas ? canvas.parentElement : null);
    }

    function startVisualizerIfNeeded() {
        if (isAppHidden || document.hidden) {
            return;
        }
        if (!isPlaying || !dynamicIsland || !dynamicIsland.classList.contains('expanded')) {
            return;
        }
        if (visualizerFadeOutTimer) {
            clearTimeout(visualizerFadeOutTimer);
            visualizerFadeOutTimer = null;
        }
        const wrapper = getVisualizerWrapper();
        if (wrapper) {
            wrapper.classList.add('active');
        }
        if (isVisualizerActive) return;
        isVisualizerActive = true;
        resizeCanvas();
        if (!visualizerAnimationId) {
            visualizerAnimationId = requestAnimationFrame(drawVisualizer);
        }
    }

    function stopVisualizer(immediate = false) {
        const wrapper = getVisualizerWrapper();
        if (wrapper) {
            wrapper.classList.remove('active');
        }
        if (visualizerFadeOutTimer) {
            clearTimeout(visualizerFadeOutTimer);
            visualizerFadeOutTimer = null;
        }

        if (immediate || !dynamicIsland || !dynamicIsland.classList.contains('expanded')) {
            isVisualizerActive = false;
            if (visualizerAnimationId) {
                cancelAnimationFrame(visualizerAnimationId);
                visualizerAnimationId = null;
            }
            if (ctx && canvas && canvas.width > 0 && canvas.height > 0) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
        } else {
            // Smooth fade-out: keep requestAnimationFrame alive while CSS opacity/transform fades out
            visualizerFadeOutTimer = setTimeout(() => {
                isVisualizerActive = false;
                if (visualizerAnimationId) {
                    cancelAnimationFrame(visualizerAnimationId);
                    visualizerAnimationId = null;
                }
                if (ctx && canvas && canvas.width > 0 && canvas.height > 0) {
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                }
                visualizerFadeOutTimer = null;
            }, 400);
        }
    }

    let lastVisualizerDrawTime = 0;

    function drawVisualizer() {
        if (isAppHidden || document.hidden) {
            isVisualizerActive = false;
            visualizerAnimationId = null;
            return;
        }
        if (!dynamicIsland || !dynamicIsland.classList.contains('expanded')) {
            stopVisualizer(true);
            return;
        }
        if (!isVisualizerActive && !visualizerFadeOutTimer) {
            return;
        }

        visualizerAnimationId = requestAnimationFrame(drawVisualizer);

        const now = performance.now();
        // Background CPU optimization: throttle from 60 FPS (16ms) to 15 FPS (66ms) when unfocused
        const minInterval = !isAppFocused ? 66 : ((isAndroidApp || window.innerWidth <= 900) ? 33 : 16);
        if (now - lastVisualizerDrawTime < minInterval) {
            return;
        }
        lastVisualizerDrawTime = now;

        if (!ctx || !canvas) return;
        const w = canvas.width;
        const h = canvas.height;
        if (w === 0 || h === 0) return;

        ctx.clearRect(0, 0, w, h);

        const barWidth = (w / barCount) * 0.7;
        const gap = (w / barCount) * 0.3;

        let hasRealData = false;
        if (isPlaying && analyser && dataArray) {
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) {
                sum += dataArray[i];
            }
            if (sum > 0) hasRealData = true;
        }

        ctx.fillStyle = cachedAccentColor || '#ffffff';

        for (let i = 0; i < barCount; i++) {
            const bar = bars[i];

            if (bgAudio && !bgAudio.paused) {
                if (hasRealData) {
                    const val = dataArray[i] || 0;
                    let frequencyBoost = 1.0;
                    if (i > 16) frequencyBoost = 1.3;
                    if (i > 24) frequencyBoost = 1.6;
                    bar.targetHeight = Math.max(1, (val / 255) * h * 1.2 * frequencyBoost);
                } else {
                    // Fallback visualizer oscillation when loaded but not fully analyzed yet
                    const time = Date.now() * 0.0035;
                    const wave1 = Math.sin(time + i * 0.35) * 0.45 + 0.55;
                    const wave2 = Math.cos(time * 0.65 - i * 0.4) * 0.35 + 0.45;
                    const randomNoise = Math.random() * 0.15;

                    let freqMultiplier = 0.85;
                    if (i < 6) freqMultiplier = 0.45 + i * 0.08;
                    else if (i > 25) freqMultiplier = 1.0 - (i - 25) * 0.1;

                    const factor = (wave1 * 0.65 + wave2 * 0.35 + randomNoise * 0.1) * freqMultiplier;
                    bar.targetHeight = Math.max(1, factor * h * 0.95);
                }
            } else {
                bar.targetHeight = 0;
            }

            bar.currentHeight += (bar.targetHeight - bar.currentHeight) * (isPlaying ? bar.speed : 0.2);

            const x = i * (barWidth + gap) + gap / 2;
            const drawHeight = Math.max(0, bar.currentHeight);
            const y = h - drawHeight;

            if (drawHeight > 0.2) {
                ctx.beginPath();
                ctx.rect(x, y, barWidth, drawHeight);
                ctx.fill();
            }
        }
    }

    // ==========================================
    // 6. DYNAMIC ISLAND & SPINNING CONTROLS
    // ==========================================
    const dynamicIsland = document.getElementById('dynamic-island');
    const islandExpanded = document.querySelector('.island-expanded');
    let isIslandPinned = false;

    if (dynamicIsland) {
        if (islandExpanded) {
            islandExpanded.addEventListener('click', (e) => {
                e.stopPropagation();
            });
        }

        let islandHoverTimer = null;

        // Expand dynamic island on hover (Desktop) with snappy responsiveness
        dynamicIsland.addEventListener('mouseenter', () => {
            if (window.innerWidth > 480) {
                if (islandHoverTimer) clearTimeout(islandHoverTimer);
                islandHoverTimer = setTimeout(() => {
                    dynamicIsland.classList.add('expanded');
                    startVisualizerIfNeeded();
                }, 50);
            }
        });

        dynamicIsland.addEventListener('mouseleave', () => {
            if (window.innerWidth > 480 && !isIslandPinned && !dynamicIsland.classList.contains('locked')) {
                if (islandHoverTimer) clearTimeout(islandHoverTimer);
                islandHoverTimer = setTimeout(() => {
                    dynamicIsland.classList.remove('expanded');
                    dynamicIsland.classList.remove('queue-expanded');
                    dynamicIsland.classList.remove('lyrics-expanded');
                    stopVisualizer(true);
                }, 50);
            }
        });

        // Toggle expand on click
        dynamicIsland.addEventListener('click', (e) => {
            e.stopPropagation();
            if (islandHoverTimer) clearTimeout(islandHoverTimer);
            if (isIslandPinned) return; // Keep it expanded when pinned
            
            if (!dynamicIsland.classList.contains('expanded')) {
                dynamicIsland.classList.add('expanded');
                dynamicIsland.classList.add('locked');
                startVisualizerIfNeeded();
            } else {
                dynamicIsland.classList.remove('expanded');
                dynamicIsland.classList.remove('locked');
                dynamicIsland.classList.remove('queue-expanded');
                dynamicIsland.classList.remove('lyrics-expanded');
                stopVisualizer(true);
            }
        });

        // Collapse when clicking elsewhere
        document.addEventListener('click', () => {
            if (isIslandPinned) return; // Keep it expanded when pinned
            if (islandHoverTimer) clearTimeout(islandHoverTimer);
            
            if (dynamicIsland.classList.contains('expanded')) {
                dynamicIsland.classList.remove('expanded');
                dynamicIsland.classList.remove('locked');
                dynamicIsland.classList.remove('queue-expanded');
                dynamicIsland.classList.remove('lyrics-expanded');
                stopVisualizer(true);
            }
        });

        // Bind Lock Button Click
        const islandLockBtn = document.getElementById('island-lock-btn');
        if (islandLockBtn) {
            islandLockBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                isIslandPinned = !isIslandPinned;
                islandLockBtn.classList.toggle('pinned', isIslandPinned);
                
                const icon = islandLockBtn.querySelector('i');
                if (icon) {
                    if (isIslandPinned) {
                        icon.className = 'fa-solid fa-lock';
                        dynamicIsland.classList.add('expanded');
                        startVisualizerIfNeeded();
                    } else {
                        icon.className = 'fa-solid fa-lock-open';
                    }
                }
            });
        }

        // Bind Close Button Click (Mobile Dynamic Island Collapse)
        const islandCloseBtn = document.getElementById('island-close-btn');
        if (islandCloseBtn) {
            islandCloseBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (islandHoverTimer) clearTimeout(islandHoverTimer);
                isIslandPinned = false;
                if (islandLockBtn) {
                    islandLockBtn.classList.remove('pinned');
                    const icon = islandLockBtn.querySelector('i');
                    if (icon) icon.className = 'fa-solid fa-lock-open';
                }
                dynamicIsland.classList.remove('expanded');
                dynamicIsland.classList.remove('locked');
                dynamicIsland.classList.remove('queue-expanded');
                dynamicIsland.classList.remove('lyrics-expanded');
                if (typeof stopVisualizer === 'function') stopVisualizer(true);
            });
        }
    }

    // Cover Spinning State
    function setCoverAnimationState(playing) {
        const miniCover = document.getElementById('mini-cover');
        const miniWaveform = document.getElementById('mini-waveform');
        const trackCover = document.getElementById('track-cover');
        
        if (playing) {
            trackCover.classList.add('spinning');
            trackCover.classList.remove('paused');
            if (miniCover) {
                miniCover.classList.add('spinning');
                miniCover.classList.remove('paused');
            }
            if (miniWaveform) {
                miniWaveform.classList.add('playing');
            }
            startVisualizerIfNeeded();
        } else {
            trackCover.classList.add('paused');
            if (miniCover) {
                miniCover.classList.add('paused');
            }
            if (miniWaveform) {
                miniWaveform.classList.remove('playing');
            }
            stopVisualizer();
        }
    }

    // ==========================================
    // 7. FOLDER PROCESSING & METADATA PARSING
    // ==========================================
    const folderPickBtn = document.getElementById('folder-pick-btn');
    const folderInput = document.getElementById('folder-input');
    const searchResults = document.getElementById('search-results');

    if (folderPickBtn) {
        folderPickBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            folderInput.click();
        });
    }

    folderInput.addEventListener('change', async (e) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;

        // Filter valid audio extensions
        const validExtensions = ['.mp3', '.flac', '.ogg', '.wav', '.m4a', '.aac', '.webm', '.opus'];
        const audioFiles = files.filter(file => {
            const name = file.name.toLowerCase();
            return validExtensions.some(ext => name.endsWith(ext));
        });

        if (audioFiles.length === 0) {
            searchResults.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-triangle-exclamation"></i>
                    <p>No audio files found</p>
                    <span>Please choose a folder containing valid files (.mp3, .flac, etc.)</span>
                </div>
            `;
            return;
        }

        // Display scanning status
        searchResults.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-spinner fa-spin"></i>
                <p>Scanning Folder...</p>
                <span id="scan-progress">Processed: 0 / ${audioFiles.length} files</span>
            </div>
        `;

        allSongs = [];
        let processedCount = 0;

        // Processing in concurrency batches
        const concurrency = 6;
        const progressSpan = document.getElementById('scan-progress');

        const processFile = async (file) => {
            try {
                const metadata = await parseFileMetadata(file);
                allSongs.push(metadata);
            } catch (err) {
                console.error("Failed parsing metadata, using fallback:", file.name, err);
                // Fail-safe manual fallback
                allSongs.push(generateFallbackMetadata(file));
            } finally {
                processedCount++;
                if (progressSpan) {
                    progressSpan.textContent = `Processed: ${processedCount} / ${audioFiles.length} files`;
                }
            }
        };

        // Batch execution
        for (let i = 0; i < audioFiles.length; i += concurrency) {
            const batch = audioFiles.slice(i, i + concurrency);
            await Promise.all(batch.map(file => processFile(file)));
        }

        // Process libraries (Group into Albums & Artists)
        buildLibraries();

        // Initialize Fuzzy Search Index
        setupFuseSearch();

        // Render initially
        renderLibraryPanel();

        // Populate currentPlaylist in memory without forcing album view
        if (!currentPlaylist || currentPlaylist.length === 0) {
            if (allSongs.length > 0) {
                currentPlaylist = [...allSongs];
            }
        }
    });

    // Parse metadata using jsmediatags, wrapped in Promise
    // Shrink an embedded cover to a small JPEG data URL. Full-size base64
    // covers kept on every song object were the bulk of the WebView2 RAM.
    const COVER_MAX_PX = 300;
    function shrinkCoverArt(bytes, mime) {
        return new Promise((resolve) => {
            const blob = new Blob([bytes], { type: mime || 'image/jpeg' });
            const url = URL.createObjectURL(blob);
            const img = new Image();
            const done = (result) => { URL.revokeObjectURL(url); resolve(result); };
            img.onload = () => {
                try {
                    const scale = Math.min(1, COVER_MAX_PX / Math.max(img.width, img.height));
                    const canvas = document.createElement('canvas');
                    canvas.width = Math.max(1, Math.round(img.width * scale));
                    canvas.height = Math.max(1, Math.round(img.height * scale));
                    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                    done(canvas.toDataURL('image/jpeg', 0.75));
                } catch (e) {
                    done(null);
                }
            };
            img.onerror = () => done(null);
            img.src = url;
        });
    }

    function parseFileMetadata(file) {
        return new Promise((resolve) => {
            // Set 5-second timeout in case parsing freezes
            const timeoutId = setTimeout(() => {
                resolve(generateFallbackMetadata(file));
            }, 5000);

            window.jsmediatags.read(file, {
                onSuccess: async function (tag) {
                    clearTimeout(timeoutId);

                    const tags = tag.tags || {};
                    let title = tags.title ? tags.title.trim() : "";
                    let artist = tags.artist ? tags.artist.trim() : "";
                    let album = tags.album ? tags.album.trim() : "";
                    let year = tags.year ? tags.year.trim() : "";
                    let cover = DEFAULT_COVER;

                    // Fallback to filename parsing if metadata is missing
                    if (!title) {
                        const filenameInfo = parseFilename(file.name);
                        title = filenameInfo.title;
                        if (!artist) artist = filenameInfo.artist;
                    }

                    if (!artist) {
                        // Fallback to directory structure
                        const pathInfo = parseRelativePath(file.webkitRelativePath);
                        artist = pathInfo.artist || "Unknown Artist";
                    }

                    if (!album) {
                        const pathInfo = parseRelativePath(file.webkitRelativePath);
                        album = pathInfo.album || "Unknown Album";
                    }

                    // Parse embedded picture, shrunk to a thumbnail
                    if (tags.picture) {
                        try {
                            cover = await shrinkCoverArt(new Uint8Array(tags.picture.data), tags.picture.format) || DEFAULT_COVER;
                        } catch (imgErr) {
                            console.error("Error reading cover art:", imgErr);
                        }
                    }

                    const ext = (file.name || '').split('.').pop().toLowerCase();
                    resolve({
                        file: file,
                        src: URL.createObjectURL(file),
                        format: ext,
                        title: title || file.name,
                        artist: artist,
                        album: album,
                        year: year,
                        cover: cover
                    });
                },
                onError: function () {
                    clearTimeout(timeoutId);
                    resolve(generateFallbackMetadata(file));
                }
            });
        });
    }

    // Helper: Escape HTML strings to prevent XSS
    function escapeHtml(str) {
        if (typeof str !== 'string') return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    // Helper: Split artist string by common separators into an array of individual artists
    function splitArtists(artistStr) {
        if (!artistStr) return ["Unknown Artist"];
        const lower = artistStr.toLowerCase().trim();
        if (lower === "various artists" || lower === "various" || lower === "unknown artist" || lower === "unknown") {
            return [artistStr.trim()];
        }
        
        // Split by commas, forward/back slashes, semicolons, pipes, or standalone words & / and / feat / ft
        const separators = /[,/;\\|]|\s+(?:&|and|feat\.?|ft\.?)\s+/i;
        const list = artistStr.split(separators)
            .map(a => a.trim())
            .filter(a => a.length > 0 && a.toLowerCase() !== 'various artists' && a.toLowerCase() !== 'various');
            
        return list.length > 0 ? list : [artistStr.trim()];
    }

    // Helper: Convert artist string to HTML containing clickable links for each artist
    function formatArtistLinks(artistStr) {
        if (!artistStr) return "Unknown Artist";
        const artistsList = splitArtists(artistStr);
        return artistsList.map(name => `<span class="artist-link" data-name="${escapeHtml(name)}">${escapeHtml(name)}</span>`).join(', ');
    }

    // Helper: Check if a track is in FLAC format
    function isFlacTrack(song) {
        if (!song) return false;
        if (song.format && typeof song.format === 'string' && song.format.toLowerCase() === 'flac') {
            return true;
        }
        if (song.file && song.file.name && typeof song.file.name === 'string' && song.file.name.toLowerCase().endsWith('.flac')) {
            return true;
        }
        if (song.path && typeof song.path === 'string' && song.path.toLowerCase().endsWith('.flac')) {
            return true;
        }
        if (song.name && typeof song.name === 'string' && song.name.toLowerCase().endsWith('.flac')) {
            return true;
        }
        const urlToCheck = song.src || song.url;
        if (urlToCheck && typeof urlToCheck === 'string') {
            const cleanUrl = urlToCheck.split('?')[0].toLowerCase();
            if (cleanUrl.endsWith('.flac') || urlToCheck.toLowerCase().includes('.flac')) {
                return true;
            }
        }
        return false;
    }

    function isSoundCloudTrack(song) {
        if (!song) return false;
        if (song.isSoundCloud || song.source === 'soundcloud') return true;
        if (song.format && (song.format.toLowerCase() === 'soundcloud' || song.format.toLowerCase() === 'sc')) return true;
        if (song.path && typeof song.path === 'string') {
            const lp = song.path.toLowerCase();
            if (lp.startsWith('soundcloud:') || lp.includes('/soundcloud/') || lp.includes('\\soundcloud\\') || lp.endsWith('soundcloud') || lp.includes('api.soundcloud.com') || lp.includes('api-v2.soundcloud.com')) {
                return true;
            }
        }
        const urlToCheck = song.src || song.url;
        if (urlToCheck && typeof urlToCheck === 'string') {
            const lu = urlToCheck.toLowerCase();
            if (lu.includes('soundcloud.com') || lu.includes('/api/soundcloud/')) {
                return true;
            }
        }
        return false;
    }

    // Helper: Return HTML for format badge (FLAC [F] or minimalist white SoundCloud cloud badge)
    function getFormatBadgeHTML(song, extraClass = '') {
        if (isSoundCloudTrack(song)) {
            const cls = extraClass ? `flac-badge sc-badge ${extraClass}` : 'flac-badge sc-badge';
            return `<span class="${cls}" title="SoundCloud Track" aria-label="SoundCloud"><svg viewBox="0 0 14 14" width="14" height="14" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="0.75" y="0.75" width="12.5" height="12.5" rx="2.5" stroke="currentColor" stroke-width="1.1"/><svg x="2.75" y="3.6" width="8.5" height="6.8" viewBox="0 0 640 512"><path fill="currentColor" d="M639.8 298.6c-1.3 23.1-11.5 44.8-28.4 60.5s-39.2 24.4-62.3 24.1h-218c-4.8 0-9.4-2-12.8-5.4s-5.3-8-5.3-12.8V130.2c-.2-4 .9-8 3.1-11.4s5.3-6.1 9-7.7c0 0 20.1-13.9 62.3-13.9c25.8 0 51.1 6.9 73.3 20.1c17.3 10.2 32.3 23.8 44.1 40.1s20 34.8 24.2 54.4c7.5-2.1 15.3-3.2 23.1-3.2c11.7-.1 23.3 2.2 34.2 6.7S606.8 226.6 615 235s14.6 18.3 18.9 29.3s6.3 22.6 5.9 34.3zm-354-153.5c.1-1 0-2-.3-2.9s-.8-1.8-1.5-2.6s-1.5-1.3-2.4-1.7s-1.9-.6-2.9-.6s-2 .2-2.9 .6s-1.7 1-2.4 1.7s-1.2 1.6-1.5 2.6s-.4 1.9-.3 2.9c-6 78.9-10.6 152.9 0 231.6c.2 1.7 1 3.3 2.3 4.5s3 1.8 4.7 1.8s3.4-.6 4.7-1.8s2.1-2.8 2.3-4.5c11.3-79.4 6.6-152 0-231.6zm-44 27.3c-.2-1.8-1.1-3.5-2.4-4.7s-3.1-1.9-5-1.9s-3.6 .7-5 1.9s-2.2 2.9-2.4 4.7c-7.9 67.9-7.9 136.5 0 204.4c.3 1.8 1.2 3.4 2.5 4.5s3.1 1.8 4.8 1.8s3.5-.6 4.8-1.8s2.2-2.8 2.5-4.5c8.8-67.8 8.8-136.5 .1-204.4zm-44.3-6.9c-.2-1.8-1-3.4-2.3-4.6s-3-1.8-4.8-1.8s-3.5 .7-4.8 1.8s-2.1 2.8-2.3 4.6c-6.7 72-10.2 139.3 0 211.1c0 1.9 .7 3.7 2.1 5s3.1 2.1 5 2.1s3.7-.7 5-2.1s2.1-3.1 2.1-5c10.5-72.8 7.3-138.2 .1-211.1zm-44 20.6c0-1.9-.8-3.8-2.1-5.2s-3.2-2.1-5.2-2.1s-3.8 .8-5.2 2.1s-2.1 3.2-2.1 5.2c-8.1 63.3-8.1 127.5 0 190.8c.2 1.8 1 3.4 2.4 4.6s3.1 1.9 4.8 1.9s3.5-.7 4.8-1.9s2.2-2.8 2.4-4.6c8.8-63.3 8.9-127.5 .3-190.8zM109 233.7c0-1.9-.8-3.8-2.1-5.1s-3.2-2.1-5.1-2.1s-3.8 .8-5.1 2.1s-2.1 3.2-2.1 5.1c-10.5 49.2-5.5 93.9 .4 143.6c.3 1.6 1.1 3.1 2.3 4.2s2.8 1.7 4.5 1.7s3.2-.6 4.5-1.7s2.1-2.5 2.3-4.2c6.6-50.4 11.6-94.1 .4-143.6zm-44.1-7.5c-.2-1.8-1.1-3.5-2.4-4.8s-3.2-1.9-5-1.9s-3.6 .7-5 1.9s-2.2 2.9-2.4 4.8c-9.3 50.2-6.2 94.4 .3 144.5c.7 7.6 13.6 7.5 14.4 0c7.2-50.9 10.5-93.8 .3-144.5zM20.3 250.8c-.2-1.8-1.1-3.5-2.4-4.8s-3.2-1.9-5-1.9s-3.6 .7-5 1.9s-2.3 2.9-2.4 4.8c-8.5 33.7-5.9 61.6 .6 95.4c.2 1.7 1 3.3 2.3 4.4s2.9 1.8 4.7 1.8s3.4-.6 4.7-1.8s2.1-2.7 2.3-4.4c7.5-34.5 11.2-61.8 .4-95.4z"/></svg></svg></span>`;
        }
        if (!isFlacTrack(song)) return '';
        const cls = extraClass ? `flac-badge ${extraClass}` : 'flac-badge';
        return `<span class="${cls}" title="FLAC Lossless Audio" aria-label="FLAC"><svg viewBox="0 0 14 14" width="14" height="14" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="0.75" y="0.75" width="12.5" height="12.5" rx="2.5" stroke="currentColor" stroke-width="1.1"/><path d="M4.75 3.75 H9.25 V5.05 H6.25 V6.45 H8.65 V7.75 H6.25 V10.25 H4.75 Z" fill="currentColor"/></svg></span>`;
    }

    // Helper: Filename parsing ("Artist - Title.mp3")
    function parseFilename(name) {
        if (!name || typeof name !== 'string') {
            return { artist: "", title: "" };
        }
        const lastDot = name.lastIndexOf('.');
        const withoutExt = (lastDot !== -1 ? name.substring(0, lastDot) : name) || name;
        const separatorIndex = withoutExt.indexOf(' - ');
        if (separatorIndex !== -1) {
            return {
                artist: withoutExt.substring(0, separatorIndex).trim(),
                title: withoutExt.substring(separatorIndex + 3).trim()
            };
        }
        return {
            artist: "",
            title: withoutExt.trim()
        };
    }

    // Helper: Relative path parsing (returns artist/album based on subfolders)
    function parseRelativePath(relPath) {
        if (!relPath) return { artist: "", album: "" };
        const parts = relPath.replace(/\\/g, '/').split('/');
        // Length 3+: ["Music", "Beatles", "Abbey Road", "song.mp3"] -> Beatles (Artist), Abbey Road (Album)
        if (parts.length >= 4) {
            return {
                album: parts[parts.length - 2],
                artist: parts[parts.length - 3]
            };
        }
        // Length 2: ["Abbey Road", "song.mp3"] -> Abbey Road (Album)
        if (parts.length >= 3) {
            return {
                album: parts[parts.length - 2],
                artist: ""
            };
        }
        return { artist: "", album: "" };
    }

    // Helper: Manual fallback generator
    function generateFallbackMetadata(file) {
        const pathInfo = parseRelativePath(file.webkitRelativePath);
        const fileInfo = parseFilename(file.name);
        const ext = (file.name || '').split('.').pop().toLowerCase();

        return {
            file: file,
            src: URL.createObjectURL(file),
            format: ext,
            title: fileInfo.title || file.name,
            artist: fileInfo.artist || pathInfo.artist || "Unknown Artist",
            album: pathInfo.album || "Unknown Album",
            year: "",
            cover: DEFAULT_COVER
        };
    }

    // ==========================================
    // 8. DATA LIBRARY BUILDERS & GROUPERS
    // ==========================================
    function getSongAlbumKey(song) {
        const rawAlbum = (song.album || '').trim();
        if (rawAlbum && rawAlbum.toLowerCase() !== 'unknown album') {
            // Use only album name for key, not artist - allows multi-artist albums to group together
            return rawAlbum.toLowerCase();
        }
        // If song has no real album metadata, isolate it so songs without tags are never bundled into one fake massive album
        if (song.path) {
            const folderPath = song.path.substring(0, song.path.lastIndexOf('\\') || song.path.lastIndexOf('/'));
            return `single:::${folderPath.toLowerCase()}`;
        }
        return `single:::${song.id || Math.random()}`;
    }

    function detectAndFixInvertedSongs(songs) {
        if (!Array.isArray(songs) || songs.length < 2) return { songs, fixedCount: 0, fixedSongs: [] };

        const folderGroups = new Map();
        songs.forEach(song => {
            const dir = getSongAlbumKey(song) || 'default';
            if (!folderGroups.has(dir)) folderGroups.set(dir, []);
            folderGroups.get(dir).push(song);
        });

        let fixedCount = 0;
        const fixedSongs = [];

        folderGroups.forEach((groupSongs) => {
            if (groupSongs.length < 2) return;

            const titleMap = new Map();
            groupSongs.forEach(song => {
                const rawTitle = (song.title || '').trim();
                const normTitle = rawTitle.toLowerCase();
                if (normTitle && !GENERIC_TITLES.has(normTitle)) {
                    if (!titleMap.has(normTitle)) titleMap.set(normTitle, []);
                    titleMap.get(normTitle).push(song);
                }
            });

            titleMap.forEach((matchingSongs) => {
                if (matchingSongs.length >= 2) {
                    const artistsList = matchingSongs.map(s => (s.artist || '').trim()).filter(a => {
                        const l = a.toLowerCase();
                        return l && l !== 'unknown artist' && l !== 'unknown';
                    });
                    const distinctArtists = new Set(artistsList.map(a => a.toLowerCase()));

                    const isSwapped = (distinctArtists.size >= 2 && distinctArtists.size >= matchingSongs.length * 0.7) ||
                                      (distinctArtists.size >= 2 && matchingSongs.length === groupSongs.length) ||
                                      (matchingSongs.length >= 3 && distinctArtists.size >= 2);

                    if (isSwapped) {
                        matchingSongs.forEach(song => {
                            const oldTitle = song.title;
                            const oldArtist = song.artist;
                            if (oldArtist && oldArtist.toLowerCase() !== 'unknown artist') {
                                song.title = oldArtist;
                                song.artist = oldTitle;
                                song._invertedFixed = true;
                                fixedSongs.push(song);
                                fixedCount++;
                            }
                        });
                    }
                }
            });
        });

        return { songs, fixedCount, fixedSongs };
    }

    function buildLibraries() {
        allSongs = deduplicateSongs(allSongs);
        const fixResult = detectAndFixInvertedSongs(allSongs);
        if (fixResult.fixedSongs && fixResult.fixedSongs.length > 0) {
            fixResult.fixedSongs.forEach(song => {
                if (song.path) {
                    cacheMetadata(song.path, song).catch(() => {});
                }
            });
        }

        const albumsMap = {};
        const artistsMap = {};

        allSongs.forEach((song, idx) => {
            // Store reference index in allSongs for global queue control
            song.globalIndex = idx;

            // Group by Album (using directory path or fallback title)
            const albumKey = getSongAlbumKey(song);
            song.albumKey = albumKey;
            
            if (!albumsMap[albumKey]) {
                albumsMap[albumKey] = {
                    albumKey: albumKey,
                    title: song.album || "Unknown Album",
                    artist: song.artist || "Unknown Artist",
                    year: song.year || "",
                    cover: song.cover !== DEFAULT_COVER ? song.cover : "",
                    tracks: []
                };
            }
            albumsMap[albumKey].tracks.push(song);

            // Group by Artist
            const artistNames = splitArtists(song.artist);
            artistNames.forEach(artistName => {
                const artistKey = artistName.toLowerCase();
                if (!artistsMap[artistKey]) {
                    artistsMap[artistKey] = {
                        artistKey: artistKey,
                        name: artistName,
                        tracks: []
                    };
                }
                artistsMap[artistKey].tracks.push(song);
            });
        });

        // Convert Maps to sorted arrays
        albums = Object.values(albumsMap).map(album => {
            // Determine best album title
            let bestTitle = "";
            const titleCounts = {};
            album.tracks.forEach(t => {
                if (t.album && t.album !== "Unknown Album") {
                    titleCounts[t.album] = (titleCounts[t.album] || 0) + 1;
                }
            });
            
            // Find the tag with the highest count
            let maxCount = 0;
            let mostFrequentTag = "";
            for (const tag in titleCounts) {
                if (titleCounts[tag] > maxCount) {
                    maxCount = titleCounts[tag];
                    mostFrequentTag = tag;
                }
            }
            
            // If we have a most frequent tag that is used by multiple tracks, use it!
            if (maxCount > 1) {
                bestTitle = mostFrequentTag;
            } else if (maxCount === 1) {
                // If there's only 1 count for tags, let's see if one of them is the folder name
                const firstTrackPath = album.tracks[0].path || (album.tracks[0].file && album.tracks[0].file.webkitRelativePath);
                const pathInfo = parseRelativePath(firstTrackPath);
                const folderName = pathInfo.album;
                if (folderName && titleCounts[folderName]) {
                    bestTitle = folderName;
                } else {
                    bestTitle = mostFrequentTag;
                }
            }
            
            // Fallback to folder name
            if (!bestTitle || bestTitle === "Unknown Album") {
                const firstTrackPath = album.tracks[0].path || (album.tracks[0].file && album.tracks[0].file.webkitRelativePath);
                const pathInfo = parseRelativePath(firstTrackPath);
                bestTitle = pathInfo.album || "Unknown Album";
            }
            
            // Update the album title
            album.title = bestTitle;

            // If it's a split/compilation album, set artist to comma-separated list of unique artists
            if (album.tracks.length > 0) {
                const albumArtistsSet = new Set();
                album.tracks.forEach(track => {
                    const trackArtists = splitArtists(track.artist);
                    trackArtists.forEach(ta => albumArtistsSet.add(ta));
                });
                
                const albumArtists = Array.from(albumArtistsSet);
                album.artists = albumArtists;
                
                if (albumArtists.length > 3) {
                    album.artist = "Various Artists";
                } else if (albumArtists.length > 1) {
                    album.artist = albumArtists.join(", ");
                } else if (albumArtists.length === 1) {
                    album.artist = albumArtists[0];
                } else {
                    album.artist = "Unknown Artist";
                }
            }

            // If album has no custom cover, find the first track that does
            if (!album.cover) {
                const coverTrack = album.tracks.find(t => t.cover !== DEFAULT_COVER);
                album.cover = coverTrack ? coverTrack.cover : DEFAULT_COVER;
            }
            return album;
        }).sort((a, b) => a.title.localeCompare(b.title));

        artists = Object.values(artistsMap).sort((a, b) => a.name.localeCompare(b.name));
        if (window.MoonPlayer) window.MoonPlayer.emit('libraryLoaded', { allSongs, albums, artists });
    }

    // ==========================================
    // 9. FUZZY SEARCH (FUSE.JS) INITIALIZATION
    // ==========================================
    let setupFuseTimeout = null;
    function setupFuseSearch() {
        if (setupFuseTimeout) clearTimeout(setupFuseTimeout);
        setupFuseTimeout = setTimeout(() => {
            setupFuseTimeout = null;
            try {
                window.albumSearchFuse = new Fuse(albums, {
                    keys: ['title', 'artist'],
                    threshold: 0.45,
                    keysWeight: { title: 0.7, artist: 0.3 }
                });
                window.artistSearchFuse = new Fuse(artists, {
                    keys: ['name'],
                    threshold: 0.45
                });
                window.songSearchFuse = new Fuse(allSongs, {
                    keys: ['title', 'artist', 'album'],
                    threshold: 0.45,
                    keysWeight: { title: 0.6, artist: 0.3, album: 0.1 }
                });
            } catch (e) {
                console.warn('[Search] Fuse init error:', e);
            }
        }, 50);
    }

    // ==========================================
    // 9a. NAVIGATION HISTORY MANAGEMENT
    // ==========================================
    function pushToHistory(viewState) {
        if (isInternalNavigation) return;
        
        // Don't push duplicate states
        const last = historyStack[historyStack.length - 1];
        if (last && last.type === viewState.type && last.key === viewState.key) {
            return;
        }
        
        historyStack.push(viewState);
        updateBackButtonVisibility();
    }

    function handleGoBack() {
        if (historyStack.length <= 1) return;
        
        historyStack.pop(); // Remove current state
        const prevState = historyStack[historyStack.length - 1];
        
        isInternalNavigation = true;
        if (prevState) {
            if (prevState.type === 'album') {
                selectAlbum(prevState.key);
            } else if (prevState.type === 'artist') {
                selectArtist(prevState.key);
            } else if (prevState.type === 'playlist') {
                selectPlaylist(prevState.key);
            } else if (prevState.type === 'home') {
                resetRightPanel();
            }
        }
        isInternalNavigation = false;
        updateBackButtonVisibility();
    }

    function updateBackButtonVisibility() {
        const navBackBtn = document.getElementById('nav-back-btn');
        if (!navBackBtn) return;
        if (historyStack.length > 1) {
            navBackBtn.classList.remove('hidden');
        } else {
            navBackBtn.classList.add('hidden');
        }
    }

    // ==========================================
    // 9b. PLAYLIST MANAGEMENT
    // ==========================================
    function resetRightPanel() {
        if (songListContainer) songListContainer.scrollTop = 0;
        pushToHistory({ type: 'home' });
        if (detailTitle) detailTitle.textContent = "Welcome to MoonPlayer";
        if (detailArtist) detailArtist.textContent = "Load your offline music files";
        if (detailMeta) detailMeta.textContent = "Select a folder to start indexing tracks";
        if (detailCover) detailCover.src = "/assets/icon.png";
        if (songListContainer) {
            songListContainer.innerHTML = `
                <div class="empty-playlist">
                    <p>Load directories to display tracks here</p>
                </div>
            `;
        }
    }

    function showCustomConfirm(title, message, isDangerous = false) {
        return new Promise((resolve) => {
            const modal = document.getElementById('confirm-modal');
            const titleEl = document.getElementById('confirm-modal-title');
            const messageEl = document.getElementById('confirm-modal-message');
            const closeBtn = document.getElementById('close-confirm-modal-btn');
            const cancelBtn = document.getElementById('confirm-modal-cancel');
            const submitBtn = document.getElementById('confirm-modal-submit');
            
            if (!modal) {
                resolve(confirm(message));
                return;
            }
            
            titleEl.textContent = title.toUpperCase();
            messageEl.textContent = message;
            
            if (isDangerous) {
                submitBtn.style.backgroundColor = '#ef4444';
                submitBtn.style.color = '#ffffff';
                submitBtn.textContent = 'Delete';
            } else {
                submitBtn.style.backgroundColor = 'var(--accent)';
                submitBtn.style.color = '#000000';
                submitBtn.textContent = 'Confirm';
            }
            
            modal.classList.add('visible');
            
            const cleanup = () => {
                modal.classList.remove('visible');
                closeBtn.removeEventListener('click', handleCancel);
                cancelBtn.removeEventListener('click', handleCancel);
                submitBtn.removeEventListener('click', handleSubmit);
                document.removeEventListener('keydown', handleKeydown);
            };
            
            const handleCancel = () => {
                cleanup();
                resolve(false);
            };
            
            const handleSubmit = () => {
                cleanup();
                resolve(true);
            };
            
            const handleKeydown = (e) => {
                if (e.key === 'Enter') {
                    handleSubmit();
                } else if (e.key === 'Escape') {
                    handleCancel();
                }
            };
            
            closeBtn.addEventListener('click', handleCancel);
            cancelBtn.addEventListener('click', handleCancel);
            submitBtn.addEventListener('click', handleSubmit);
            document.addEventListener('keydown', handleKeydown);
        });
    }

    function showCustomPrompt(title, placeholder = "", defaultValue = "") {
        return new Promise((resolve) => {
            const modal = document.getElementById('playlist-prompt-modal');
            const titleEl = document.getElementById('playlist-prompt-title');
            const input = document.getElementById('playlist-prompt-input');
            const closeBtn = document.getElementById('close-playlist-prompt-btn');
            const cancelBtn = document.getElementById('playlist-prompt-cancel');
            const submitBtn = document.getElementById('playlist-prompt-submit');
            const importBtn = document.getElementById('playlist-prompt-import-btn');
            const fileInput = document.getElementById('modal-playlist-file-input');
            
            if (!modal || !input) {
                resolve(prompt(title, defaultValue));
                return;
            }
            
            titleEl.textContent = title.toUpperCase();
            input.placeholder = placeholder;
            input.value = defaultValue;
            
            if (importBtn) {
                const isRename = title.toUpperCase().includes('RENAME');
                importBtn.style.display = isRename ? 'none' : 'inline-flex';
            }

            modal.classList.add('visible');
            input.focus();
            
            const cleanup = () => {
                modal.classList.remove('visible');
                closeBtn.removeEventListener('click', handleCancel);
                cancelBtn.removeEventListener('click', handleCancel);
                submitBtn.removeEventListener('click', handleSubmit);
                input.removeEventListener('keydown', handleKeydown);
                if (importBtn) importBtn.removeEventListener('click', handleImportClick);
                if (fileInput) fileInput.removeEventListener('change', handleFileChange);
            };
            
            const handleCancel = () => {
                cleanup();
                resolve(null);
            };
            
            const handleSubmit = () => {
                const val = input.value.trim();
                cleanup();
                resolve(val);
            };

            const handleImportClick = (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (fileInput) {
                    fileInput.value = '';
                    fileInput.click();
                }
            };

            const handleFileChange = async (e) => {
                const file = e.target.files && e.target.files[0];
                if (!file) return;
                const targetName = input.value.trim() || null;
                cleanup();
                resolve(null);
                await importM3UFile(file, targetName);
            };
            
            const handleKeydown = (e) => {
                if (e.key === 'Enter') {
                    handleSubmit();
                } else if (e.key === 'Escape') {
                    handleCancel();
                }
            };
            
            closeBtn.addEventListener('click', handleCancel);
            cancelBtn.addEventListener('click', handleCancel);
            submitBtn.addEventListener('click', handleSubmit);
            input.addEventListener('keydown', handleKeydown);
            if (importBtn) importBtn.addEventListener('click', handleImportClick);
            if (fileInput) fileInput.addEventListener('change', handleFileChange);
        });
    }

    function isTrackLiked(song) {
        if (!song) return false;
        const isSc = isSoundCloudTrack(song);
        const scId = isSc ? String(song.id || extractSoundCloudId(song.path) || '') : (song.id ? String(song.id) : null);
        if (scId && scLikedIds && scLikedIds.has(scId)) return true;

        const songPath = song.path || (scId ? `soundcloud:${scId}` : null);
        const likedList = playlists && playlists['Liked'];
        if (Array.isArray(likedList) && likedList.length > 0) {
            if (songPath && likedList.includes(songPath)) return true;
            if (scId && likedList.includes(`soundcloud:${scId}`)) return true;
            if (song.id && likedList.includes(String(song.id))) return true;
            if (song.path) {
                const normP = normalizeTrackPath(song.path);
                if (normP && likedList.some(p => normalizeTrackPath(p) === normP)) return true;
            }
        }
        return false;
    }

    function updateLikeButtonState() {
        const likeBtn = document.getElementById('like-btn');
        if (!likeBtn) return;
        
        const currentSong = (currentlyPlayingIndex >= 0 && allSongs && allSongs[currentlyPlayingIndex])
            ? allSongs[currentlyPlayingIndex]
            : (window._currentPlayingSong || (playQueue && playQueue[playQueueIndex]) || null);
        if (!currentSong) {
            likeBtn.style.opacity = '0.3';
            likeBtn.style.pointerEvents = 'none';
            likeBtn.innerHTML = '<i class="fa-regular fa-heart"></i>';
            likeBtn.classList.remove('liked');
            return;
        }
        
        likeBtn.style.opacity = '';
        likeBtn.style.pointerEvents = '';
        const isLiked = isTrackLiked(currentSong);
        if (isLiked) {
            likeBtn.innerHTML = '<i class="fa-solid fa-heart"></i>';
            likeBtn.classList.add('liked');
        } else {
            likeBtn.innerHTML = '<i class="fa-regular fa-heart"></i>';
            likeBtn.classList.remove('liked');
        }
    }

    function selectPlaylist(playlistName) {
        if (songListContainer) songListContainer.scrollTop = 0;
        currentSelectedPlaylistName = playlistName;
        pushToHistory({ type: 'playlist', key: playlistName });
        
        // Reset cover border radius to default
        if (detailCover) detailCover.style.borderRadius = '';

        // Make artist NOT clickable (since it says "Playlist")
        if (detailArtist) {
            detailArtist.classList.remove('clickable-artist');
        }

        // Toggle visibility
        if (albumsGridContainer) albumsGridContainer.classList.add('hidden');
        if (songListContainer) {
            songListContainer.classList.remove('hidden');
            songListContainer.style.display = '';
        }

        const detailDescEl = document.getElementById('detail-description');
        if (detailDescEl) {
            detailDescEl.classList.add('hidden');
            detailDescEl.innerHTML = '';
        }

        const savedPaths = playlists[playlistName] || [];
        const songPool = (allSongs && allSongs.length > 0) ? allSongs : (window.serverRawSongs ? window.serverRawSongs.map(generateServerFallbackMetadata) : []);
        const pendingScFetches = [];

        const playlistSongs = savedPaths.map(p => {
            // 1. Direct match in songPool
            const normP = typeof normalizeTrackPath === 'function' ? normalizeTrackPath(p) : String(p).toLowerCase().replace(/\\/g, '/');
            let found = songPool.find(s => {
                if (!s) return false;
                if (s.path && (s.path === p || (typeof normalizeTrackPath === 'function' && normalizeTrackPath(s.path) === normP))) return true;
                if (s.id && (`soundcloud:${s.id}` === p || String(s.id) === p)) return true;
                return false;
            });
            
            // 2. Look in SoundCloud cache
            if (!found) {
                if (soundCloudTracksCache.has(p)) {
                    found = soundCloudTracksCache.get(p);
                } else if (isSoundCloudPath(p)) {
                    const scId = extractSoundCloudId(p);
                    if (scId) {
                        found = soundCloudTracksCache.get(`soundcloud:${scId}`) || soundCloudTracksCache.get(scId);
                    }
                }
            }

            // 3. If SoundCloud track not yet in cache: create instant fallback so track is NEVER dropped!
            if (!found && isSoundCloudPath(p)) {
                const scId = extractSoundCloudId(p);
                if (scId) {
                    found = {
                        id: scId,
                        path: `soundcloud:${scId}`,
                        src: `/api/soundcloud/stream/${scId}`,
                        url: `/api/soundcloud/stream/${scId}`,
                        title: `SoundCloud Track #${scId}`,
                        artist: 'SoundCloud',
                        album: 'SoundCloud',
                        albumKey: `sc_track_${scId}`,
                        cover: DEFAULT_COVER,
                        duration: 0,
                        format: 'soundcloud',
                        isSoundCloud: true,
                        isLoadingMetadata: true
                    };
                    registerSoundCloudTrack(found);
                    pendingScFetches.push(scId);
                }
            }

            if (found) {
                let existingIdx = allSongs.findIndex(s => isSameTrack(s, found));
                if (existingIdx !== -1) {
                    found.globalIndex = existingIdx;
                } else {
                    found.globalIndex = allSongs.length;
                    ensureTrackStreamUrl(found);
                    allSongs.push(found);
                }
            }
            return found;
        }).filter(Boolean);
        
        currentPlaylist = playlistSongs;

        if (pendingScFetches.length > 0) {
            fetchMissingSoundCloudTracks(pendingScFetches, playlistName);
        }

        // Render playlist view with export/import controls
        const metaHTML = `
            ${playlistSongs.length} track${playlistSongs.length !== 1 ? 's' : ''} 
            | <a href="#" id="playlist-export" style="color: var(--accent); text-decoration: none; margin-left: 8px;"><i class="fa-solid fa-file-export"></i> Export</a>
            | <a href="#" id="playlist-import" style="color: var(--accent); text-decoration: none; margin-left: 8px;"><i class="fa-solid fa-file-import"></i> Import</a>
            <input type="file" id="playlist-file-input" accept=".m3u,.m3u8" style="display: none;">
        `;
        
        renderPlaylistView(playlistName, "Playlist", metaHTML, playlistSongs[0]?.cover || DEFAULT_COVER);

        // Bind export/import events
        setTimeout(() => {
            const expBtn = document.getElementById('playlist-export');
            const impBtn = document.getElementById('playlist-import');
            const fileInput = document.getElementById('playlist-file-input');

            if (expBtn) {
                expBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    exportToM3U(playlistName, playlistSongs);
                });
            }

            if (impBtn && fileInput) {
                impBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    fileInput.value = '';
                    fileInput.click();
                });

                fileInput.addEventListener('change', async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    await importM3UFile(file, playlistName);
                });
            }
        }, 50);
    }

    async function fetchMissingSoundCloudTracks(ids, playlistName) {
        if (!ids || ids.length === 0) return;
        const uniqueIds = [...new Set(ids)];
        let hasUpdates = false;

        const concurrency = 4;
        for (let i = 0; i < uniqueIds.length; i += concurrency) {
            const chunk = uniqueIds.slice(i, i + concurrency);
            await Promise.all(chunk.map(async (id) => {
                try {
                    const res = await fetch(`/api/soundcloud/track/${id}`);
                    if (!res.ok) return;
                    const data = await res.json();
                    if (data && data.success && data.track) {
                        const track = data.track;
                        registerSoundCloudTrack(track);
                        hasUpdates = true;

                        const inAll = allSongs.find(s => s.path === track.path || (s.id && String(s.id) === String(track.id)));
                        if (inAll) {
                            inAll.title = track.title;
                            inAll.artist = track.artist;
                            inAll.album = track.album;
                            inAll.cover = track.cover;
                            inAll.duration = track.duration;
                            inAll.isLoadingMetadata = false;
                        }

                        if (currentSelectedPlaylistName === playlistName && currentPlaylist) {
                            const inCurrent = currentPlaylist.find(s => s.path === track.path || (s.id && String(s.id) === String(track.id)));
                            if (inCurrent) {
                                inCurrent.title = track.title;
                                inCurrent.artist = track.artist;
                                inCurrent.album = track.album;
                                inCurrent.cover = track.cover;
                                inCurrent.duration = track.duration;
                                inCurrent.isLoadingMetadata = false;
                            }
                        }
                    }
                } catch (err) {
                    console.warn(`[SoundCloud] Failed to fetch track ${id}:`, err);
                }
            }));
        }

        if (hasUpdates) {
            saveSoundCloudCache();
            if (currentSelectedPlaylistName === playlistName) {
                updateCurrentPlaylistDOM();
            }
        }
    }

    function updateCurrentPlaylistDOM() {
        if (!currentPlaylist) return;
        const items = document.querySelectorAll('.song-item[data-global-index]');
        items.forEach(el => {
            const gIdx = parseInt(el.getAttribute('data-global-index'), 10);
            const song = allSongs[gIdx];
            if (song) {
                const titleTextEl = el.querySelector('.song-title-text');
                if (titleTextEl && titleTextEl.textContent !== song.title) {
                    titleTextEl.textContent = song.title;
                }
                const artistEl = el.querySelector('.song-artist');
                if (artistEl) {
                    artistEl.innerHTML = formatArtistLinks(song.artist);
                }
                const albumEl = el.querySelector('.song-album');
                if (albumEl) {
                    albumEl.textContent = song.album || '';
                }
                const durEl = el.querySelector('.song-duration');
                if (durEl && song.duration > 0) {
                    durEl.textContent = formatTime(song.duration);
                }
            }
        });

        if (detailCover && (detailCover.src.includes('default') || detailCover.src.includes('icon.png') || !detailCover.src)) {
            if (currentPlaylist.length > 0 && currentPlaylist[0].cover && !currentPlaylist[0].cover.includes('default')) {
                detailCover.src = currentPlaylist[0].cover;
            }
        }
    }

    function showToast(message) {
        let toastContainer = document.getElementById('toast-container');
        if (!toastContainer) {
            toastContainer = document.createElement('div');
            toastContainer.id = 'toast-container';
            toastContainer.style.position = 'fixed';
            toastContainer.style.bottom = '30px';
            toastContainer.style.right = '30px';
            toastContainer.style.display = 'flex';
            toastContainer.style.flexDirection = 'column';
            toastContainer.style.gap = '10px';
            toastContainer.style.zIndex = '99999';
            document.body.appendChild(toastContainer);
        }

        const toast = document.createElement('div');
        toast.className = 'custom-toast';
        toast.style.background = 'rgba(255, 255, 255, 0.08)';
        toast.style.backdropFilter = 'blur(16px)';
        toast.style.webkitBackdropFilter = 'blur(16px)';
        toast.style.border = '1px solid rgba(255, 255, 255, 0.1)';
        toast.style.borderRadius = '12px';
        toast.style.padding = '14px 20px';
        toast.style.color = '#ffffff';
        toast.style.fontSize = '0.85rem';
        toast.style.fontWeight = '500';
        toast.style.fontFamily = "'Outfit', sans-serif";
        toast.style.boxShadow = '0 8px 32px 0 rgba(0, 0, 0, 0.3)';
        toast.style.display = 'flex';
        toast.style.alignItems = 'center';
        toast.style.gap = '10px';
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(20px)';
        toast.style.transition = 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)';

        toast.innerHTML = `
            <i class="fa-solid fa-angles-right" style="color: var(--accent, #ffffff); font-size: 0.95rem;"></i>
            <span>${escapeHtml(message)}</span>
        `;

        toastContainer.appendChild(toast);

        // Trigger animation
        requestAnimationFrame(() => {
            toast.style.opacity = '1';
            toast.style.transform = 'translateY(0)';
        });

        // Remove toast after 3 seconds
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(-20px)';
            toast.style.pointerEvents = 'none';
            setTimeout(() => {
                toast.remove();
            }, 400);
        }, 2600);
    }

    function showArtistSelectionModal(artistsList) {
        return new Promise((resolve) => {
            const overlay = document.createElement('div');
            overlay.style.position = 'fixed';
            overlay.style.top = '0';
            overlay.style.left = '0';
            overlay.style.width = '100vw';
            overlay.style.height = '100vh';
            overlay.style.background = 'rgba(0, 0, 0, 0.6)';
            overlay.style.backdropFilter = 'blur(12px)';
            overlay.style.webkitBackdropFilter = 'blur(12px)';
            overlay.style.display = 'flex';
            overlay.style.alignItems = 'center';
            overlay.style.justifyContent = 'center';
            overlay.style.zIndex = '100000';
            overlay.style.opacity = '0';
            overlay.style.transition = 'opacity 0.3s ease';

            const modal = document.createElement('div');
            modal.style.background = 'rgba(25, 25, 25, 0.75)';
            modal.style.backdropFilter = 'blur(20px)';
            modal.style.webkitBackdropFilter = 'blur(20px)';
            modal.style.border = '1px solid rgba(255, 255, 255, 0.08)';
            modal.style.borderRadius = '16px';
            modal.style.padding = '24px';
            modal.style.width = '340px';
            modal.style.boxShadow = '0 12px 40px rgba(0, 0, 0, 0.6)';
            modal.style.display = 'flex';
            modal.style.flexDirection = 'column';
            modal.style.gap = '16px';
            modal.style.transform = 'scale(0.9) translateY(20px)';
            modal.style.transition = 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)';

            const title = document.createElement('div');
            title.textContent = 'SELECT ARTIST';
            title.style.fontFamily = "'Unbounded', sans-serif";
            title.style.fontSize = '0.75rem';
            title.style.fontWeight = '700';
            title.style.letterSpacing = '0.08em';
            title.style.color = 'var(--accent, #ffffff)';
            title.style.textAlign = 'center';

            const listContainer = document.createElement('div');
            listContainer.style.display = 'flex';
            listContainer.style.flexDirection = 'column';
            listContainer.style.gap = '8px';
            listContainer.style.maxHeight = '200px';
            listContainer.style.overflowY = 'auto';
            listContainer.style.paddingRight = '4px';
            listContainer.className = 'custom-scrollbar';

            artistsList.forEach(artistName => {
                const button = document.createElement('button');
                button.style.width = '100%';
                button.style.border = 'none';
                button.style.background = 'rgba(255, 255, 255, 0.03)';
                button.style.border = '1px solid rgba(255, 255, 255, 0.03)';
                button.style.borderRadius = '8px';
                button.style.padding = '12px 16px';
                button.style.color = 'var(--text-secondary, #b3b3b3)';
                button.style.fontFamily = "'Outfit', sans-serif";
                button.style.fontSize = '0.85rem';
                button.style.fontWeight = '500';
                button.style.textAlign = 'left';
                button.style.cursor = 'pointer';
                button.style.transition = 'all 0.2s ease';
                button.style.display = 'flex';
                button.style.alignItems = 'center';
                button.style.gap = '10px';

                button.innerHTML = `
                    <i class="fa-solid fa-user" style="font-size: 0.85rem; width: 14px; text-align: center; color: var(--text-secondary);"></i>
                    <span>${artistName}</span>
                `;

                button.addEventListener('mouseenter', () => {
                    button.style.background = 'rgba(255, 255, 255, 0.08)';
                    button.style.borderColor = 'rgba(255, 255, 255, 0.08)';
                    button.style.color = '#ffffff';
                    button.style.paddingLeft = '20px';
                    const icon = button.querySelector('i');
                    if (icon) {
                        icon.style.color = 'var(--accent, #ffffff)';
                        icon.style.transform = 'scale(1.15)';
                    }
                });

                button.addEventListener('mouseleave', () => {
                    button.style.background = 'rgba(255, 255, 255, 0.03)';
                    button.style.borderColor = 'rgba(255, 255, 255, 0.03)';
                    button.style.color = 'var(--text-secondary, #b3b3b3)';
                    button.style.paddingLeft = '16px';
                    const icon = button.querySelector('i');
                    if (icon) {
                        icon.style.color = 'var(--text-secondary)';
                        icon.style.transform = 'scale(1)';
                    }
                });

                button.addEventListener('click', () => {
                    cleanup(artistName);
                });

                listContainer.appendChild(button);
            });

            const cancelBtn = document.createElement('button');
            cancelBtn.textContent = 'CANCEL';
            cancelBtn.style.fontFamily = "'Outfit', sans-serif";
            cancelBtn.style.fontSize = '0.75rem';
            cancelBtn.style.fontWeight = '600';
            cancelBtn.style.letterSpacing = '0.05em';
            cancelBtn.style.color = 'var(--text-secondary, #b3b3b3)';
            cancelBtn.style.background = 'transparent';
            cancelBtn.style.border = '1px solid rgba(255, 255, 255, 0.15)';
            cancelBtn.style.borderRadius = '8px';
            cancelBtn.style.padding = '10px';
            cancelBtn.style.cursor = 'pointer';
            cancelBtn.style.transition = 'all 0.2s';

            cancelBtn.addEventListener('mouseenter', () => {
                cancelBtn.style.background = 'rgba(255, 255, 255, 0.05)';
                cancelBtn.style.borderColor = 'rgba(255, 255, 255, 0.25)';
                cancelBtn.style.color = '#ffffff';
            });

            cancelBtn.addEventListener('mouseleave', () => {
                cancelBtn.style.background = 'transparent';
                cancelBtn.style.borderColor = 'rgba(255, 255, 255, 0.15)';
                cancelBtn.style.color = 'var(--text-secondary, #b3b3b3)';
            });

            cancelBtn.addEventListener('click', () => {
                cleanup(null);
            });

            modal.appendChild(title);
            modal.appendChild(listContainer);
            modal.appendChild(cancelBtn);
            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            // Animate in
            requestAnimationFrame(() => {
                overlay.style.opacity = '1';
                modal.style.transform = 'scale(1) translateY(0)';
            });

            function cleanup(selectedValue) {
                overlay.style.opacity = '0';
                modal.style.transform = 'scale(0.9) translateY(20px)';
                setTimeout(() => {
                    overlay.remove();
                    resolve(selectedValue);
                }, 300);
            }
        });
    }

    function showTrackContextMenu(e, song) {
        // Remove existing context menus
        const existingMenus = document.querySelectorAll('.playlist-context-menu, .track-context-menu');
        existingMenus.forEach(m => m.remove());

        const menu = document.createElement('div');
        menu.className = 'playlist-context-menu track-context-menu';

        // Remove from current playlist option (if viewing a playlist)
        if (currentSelectedPlaylistName !== null) {
            const removeFromPlaylistOption = document.createElement('div');
            removeFromPlaylistOption.className = 'playlist-context-menu-item';
            removeFromPlaylistOption.innerHTML = `
                <i class="fa-solid fa-trash-can" style="color: #ef4444;"></i>
                <span style="color: #ef4444;">Remove from this playlist</span>
            `;
            removeFromPlaylistOption.addEventListener('click', () => {
                menu.remove();
                const pathToRemove = song.path;
                playlists[currentSelectedPlaylistName] = (playlists[currentSelectedPlaylistName] || []).filter(p => p !== pathToRemove);
                savePlaylists();
                selectPlaylist(currentSelectedPlaylistName);
                renderLibraryPanel();
                showToast(`Removed "${song.title}" from "${currentSelectedPlaylistName}"`);
            });
            menu.appendChild(removeFromPlaylistOption);

            const divider = document.createElement('div');
            divider.className = 'playlist-context-menu-divider';
            menu.appendChild(divider);
        }

        // Add to Playlist option. Hover opens the grouped picker: offline
        // playlists on top, the user's SoundCloud playlists below.
        const addToPlaylistOption = document.createElement('div');
        addToPlaylistOption.className = 'playlist-context-menu-item has-submenu';
        addToPlaylistOption.innerHTML = `
            <i class="fa-solid fa-list-ul"></i>
            <span>Add to playlist</span>
            <i class="fa-solid fa-chevron-right" style="margin-left: auto; font-size: 0.7rem; color: var(--text-secondary);"></i>
        `;

        const submenu = document.createElement('div');
        submenu.className = 'playlist-context-submenu';
        submenu.style.maxHeight = '70vh';
        submenu.style.overflowY = 'auto';
        // The SoundCloud list arrives after the menu opens, so re-fit once it
        // lands instead of trusting the height measured on hover.
        buildPlaylistPicker(submenu, song, () => placeSubmenu(addToPlaylistOption, submenu));
        addToPlaylistOption.appendChild(submenu);

        addToPlaylistOption.addEventListener('mouseenter', () => {
            placeSubmenu(addToPlaylistOption, submenu);
        });

        menu.appendChild(addToPlaylistOption);

        // Add to queue option
        const addToQueueOption = document.createElement('div');
        addToQueueOption.className = 'playlist-context-menu-item';
        addToQueueOption.innerHTML = `
            <i class="fa-solid fa-circle-plus"></i>
            <span>Add to queue</span>
        `;
        addToQueueOption.addEventListener('click', () => {
            menu.remove();
            
            if (playQueueIndex === -1 || playQueue.length === 0) {
                // Nothing is playing, make it the first/only song in queue and play it
                playQueue = playQueue.filter(s => s.globalIndex !== song.globalIndex);
                const queuedSong = { ...song, isQueued: true };
                playQueue.unshift(queuedSong);
                playQueueIndex = 0;
                playTrack(song.globalIndex);
                showToast(`Playing "${song.title}"`);
            } else {
                // Check if already playing
                if (playQueue[playQueueIndex].globalIndex === song.globalIndex) {
                    showToast(`"${song.title}" is already playing`);
                    return;
                }
                
                // Remove all other occurrences of this song from playQueue
                let newQueue = [];
                let newIndex = playQueueIndex;
                for (let i = 0; i < playQueue.length; i++) {
                    if (i === playQueueIndex) {
                        newQueue.push(playQueue[i]);
                        newIndex = newQueue.length - 1;
                    } else if (playQueue[i].globalIndex === song.globalIndex) {
                        // Skip
                    } else {
                        newQueue.push(playQueue[i]);
                    }
                }
                playQueue = newQueue;
                playQueueIndex = newIndex;

                const queuedSong = { ...song, isQueued: true };
                
                // Append it to the very end of playQueue
                playQueue.push(queuedSong);
                
                // Also insert it into originalQueue (for shuffle) if shuffle is active and it exists
                if (originalQueue && originalQueue.length > 0) {
                    originalQueue = originalQueue.filter(s => s.globalIndex !== song.globalIndex);
                    originalQueue.push(queuedSong);
                }
                
                showToast(`"${song.title}" added to queue`);
            }
            
            if (typeof updateIslandQueue === 'function') {
                updateIslandQueue();
            }
        });
        menu.appendChild(addToQueueOption);

        // Play next option
        const playNextOption = document.createElement('div');
        playNextOption.className = 'playlist-context-menu-item';
        playNextOption.innerHTML = `
            <i class="fa-solid fa-angles-right"></i>
            <span>Play next</span>
        `;
        playNextOption.addEventListener('click', () => {
            menu.remove();
            
            if (playQueueIndex === -1 || playQueue.length === 0) {
                // Nothing is playing, make it the first/only song in queue and play it
                playQueue = playQueue.filter(s => s.globalIndex !== song.globalIndex);
                const queuedSong = { ...song, isQueued: true };
                playQueue.unshift(queuedSong);
                playQueueIndex = 0;
                playTrack(song.globalIndex);
                showToast(`Playing "${song.title}"`);
            } else {
                // Check if already playing
                if (playQueue[playQueueIndex].globalIndex === song.globalIndex) {
                    showToast(`"${song.title}" is already playing`);
                    return;
                }
                
                // Remove all other occurrences of this song from playQueue
                let newQueue = [];
                let newIndex = playQueueIndex;
                for (let i = 0; i < playQueue.length; i++) {
                    if (i === playQueueIndex) {
                        newQueue.push(playQueue[i]);
                        newIndex = newQueue.length - 1;
                    } else if (playQueue[i].globalIndex === song.globalIndex) {
                        // Skip
                    } else {
                        newQueue.push(playQueue[i]);
                    }
                }
                playQueue = newQueue;
                playQueueIndex = newIndex;
                
                // Mark the song as queued
                const queuedSong = { ...song, isQueued: true };
                
                // Insert it right after the current playing song
                playQueue.splice(playQueueIndex + 1, 0, queuedSong);
                
                // Also insert it into originalQueue (for shuffle) if shuffle is active and it exists
                if (originalQueue && originalQueue.length > 0) {
                    originalQueue = originalQueue.filter(s => s.globalIndex !== song.globalIndex);
                    const currentSong = playQueue[playQueueIndex];
                    const currentInOrigIdx = originalQueue.findIndex(s => s.globalIndex === currentSong.globalIndex);
                    if (currentInOrigIdx !== -1) {
                        originalQueue.splice(currentInOrigIdx + 1, 0, queuedSong);
                    } else {
                        originalQueue.push(queuedSong);
                    }
                }
                
                showToast(`"${song.title}" will play next`);
            }
            
            if (typeof updateIslandQueue === 'function') {
                updateIslandQueue();
            }
        });
        menu.appendChild(playNextOption);

        // View Album option
        const viewAlbumOption = document.createElement('div');
        viewAlbumOption.className = 'playlist-context-menu-item';
        viewAlbumOption.innerHTML = `
            <i class="fa-solid fa-compact-disc"></i>
            <span>View album</span>
        `;
        
        const isUnknownAlbum = !song.album || song.album === 'Unknown Album' || song.album === 'Artist Profile';
        if (isUnknownAlbum) {
            viewAlbumOption.style.opacity = '0.5';
            viewAlbumOption.style.cursor = 'not-allowed';
            viewAlbumOption.title = 'Unknown Album';
        } else {
            viewAlbumOption.addEventListener('click', () => {
                if (window.RiffUI && typeof window.RiffUI.openAlbum === 'function' && document.body.classList.contains('mode-riff')) {
                    const normAlbum = song.album.trim().toLowerCase();
                    const normArtist = (song.artist || '').trim().toLowerCase();
                    const foundAlb = albums.find(a => (song.albumKey && a.albumKey === song.albumKey) || (a.title && a.title.toLowerCase() === normAlbum && (!normArtist || !a.artist || a.artist.toLowerCase() === normArtist)));
                    if (foundAlb) {
                        window.RiffUI.openAlbum(foundAlb);
                        menu.remove();
                        return;
                    } else if (song.album) {
                        window.RiffUI.openAlbum({
                            albumKey: song.albumKey,
                            title: song.album,
                            artist: song.artist || 'Unknown Artist',
                            cover: song.folderCoverUrl || song.cover,
                            tracks: allSongs.filter(s => s.album && s.album.trim().toLowerCase() === normAlbum && (!normArtist || !s.artist || s.artist.trim().toLowerCase() === normArtist))
                        });
                        menu.remove();
                        return;
                    }
                }
                selectAlbumByNameAndArtist(song.album, song.artist, song.albumKey);
                menu.remove();
            });
        }
        menu.appendChild(viewAlbumOption);

        // View Artist option
        const viewArtistOption = document.createElement('div');
        viewArtistOption.className = 'playlist-context-menu-item';
        viewArtistOption.innerHTML = `
            <i class="fa-solid fa-user"></i>
            <span>View artist</span>
        `;
        
        viewArtistOption.addEventListener('click', async () => {
            menu.remove();
            
            const artistsList = splitArtists(song.artist);
            if (artistsList.length === 0 || (artistsList.length === 1 && (!artistsList[0] || artistsList[0] === 'Unknown Artist'))) {
                showToast("Unknown Artist");
                return;
            }

            if (artistsList.length === 1) {
                if (window.RiffUI && typeof window.RiffUI.openArtistProfile === 'function' && document.body.classList.contains('mode-riff')) {
                    window.RiffUI.openArtistProfile(artistsList[0]);
                    return;
                }
                selectArtistByName(artistsList[0]);
            } else {
                const selectedArtist = await showArtistSelectionModal(artistsList);
                if (selectedArtist) {
                    if (window.RiffUI && typeof window.RiffUI.openArtistProfile === 'function' && document.body.classList.contains('mode-riff')) {
                        window.RiffUI.openArtistProfile(selectedArtist);
                        return;
                    }
                    selectArtistByName(selectedArtist);
                }
            }
        });
        menu.appendChild(viewArtistOption);

        // SoundCloud options: Wave and Download to Library
        if (isSoundCloudTrack(song)) {
            const waveOption = document.createElement('div');
            waveOption.className = 'playlist-context-menu-item';
            waveOption.innerHTML = `
                <i class="fa-solid fa-wave-square" style="color: var(--accent);"></i>
                <span>Запустить волну</span>
            `;
            waveOption.addEventListener('click', () => {
                menu.remove();
                startSoundCloudWave(song);
            });
            menu.appendChild(waveOption);

            const downloadOption = document.createElement('div');
            downloadOption.className = 'playlist-context-menu-item';
            downloadOption.innerHTML = `
                <i class="fa-solid fa-download"></i>
                <span>Download to Library</span>
            `;
            downloadOption.addEventListener('click', () => {
                menu.remove();
                downloadSoundCloudSong(song);
            });
            menu.appendChild(downloadOption);
        }

        document.body.appendChild(menu);
        menu.style.position = 'fixed';

        // Check placement logic
        let x = e ? e.clientX : undefined;
        let y = e ? e.clientY : undefined;
        if (x === undefined || y === undefined) {
            if (e && e.target && typeof e.target.getBoundingClientRect === 'function') {
                const rect = e.target.getBoundingClientRect();
                x = rect.left;
                y = rect.bottom + 4;
            } else {
                x = Math.max(10, (window.innerWidth - 200) / 2);
                y = Math.max(10, (window.innerHeight - 200) / 2);
            }
        }
        const menuWidth = 200;
        const menuHeight = menu.offsetHeight || 160;

        if (x + menuWidth > window.innerWidth) {
            x = window.innerWidth - menuWidth - 10;
        }
        if (y + menuHeight > window.innerHeight) {
            y = window.innerHeight - menuHeight - 10;
        }
        x = Math.max(10, x);
        y = Math.max(10, y);

        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;

        // Close context menu handler
        setTimeout(() => {
            const closeMenu = (evt) => {
                if (!menu.contains(evt.target)) {
                    menu.remove();
                    document.removeEventListener('click', closeMenu);
                    document.removeEventListener('contextmenu', closeMenu);
                }
            };
            document.addEventListener('click', closeMenu);
            document.addEventListener('contextmenu', closeMenu);
        }, 50);
    }

    function showAlbumContextMenu(e, album) {
        // Remove existing context menus
        const existingMenus = document.querySelectorAll('.playlist-context-menu, .track-context-menu');
        existingMenus.forEach(m => m.remove());

        const menu = document.createElement('div');
        menu.className = 'playlist-context-menu track-context-menu';

        // Add to Playlist option (adds all tracks of the album)
        const addToPlaylistOption = document.createElement('div');
        addToPlaylistOption.className = 'playlist-context-menu-item has-submenu';
        addToPlaylistOption.innerHTML = `
            <i class="fa-solid fa-list-ul"></i>
            <span>Add to playlist</span>
            <i class="fa-solid fa-chevron-right" style="margin-left: auto; font-size: 0.7rem; color: var(--text-secondary);"></i>
        `;

        // Create the submenu
        const submenu = document.createElement('div');
        submenu.className = 'playlist-context-submenu';

        const playlistNames = Object.keys(playlists);
        if (playlistNames.length === 0) {
            const emptyItem = document.createElement('div');
            emptyItem.className = 'playlist-context-menu-item';
            emptyItem.style.color = 'var(--text-muted)';
            emptyItem.style.cursor = 'default';
            emptyItem.textContent = 'No playlists created';
            submenu.appendChild(emptyItem);
        } else {
            playlistNames.forEach(name => {
                const item = document.createElement('div');
                item.className = 'playlist-context-menu-item';
                
                // An album's tracks are fully included if every track is in the playlist
                const allIncluded = album.tracks && album.tracks.length > 0 && album.tracks.every(track => playlists[name].includes(track.path));
                
                item.innerHTML = `
                    <i class="fa-solid ${allIncluded ? 'fa-check' : 'fa-music'}" style="${allIncluded ? 'color: var(--accent);' : ''}"></i>
                    <span>${escapeHtml(name)}</span>
                `;
                
                item.addEventListener('click', (evt) => {
                    evt.stopPropagation();
                    if (!album.tracks || album.tracks.length === 0) return;
                    
                    if (allIncluded) {
                        // Remove all tracks of this album from the playlist
                        const trackPaths = album.tracks.map(t => t.path);
                        playlists[name] = playlists[name].filter(p => !trackPaths.includes(p));
                    } else {
                        // Add all tracks of this album to the playlist (avoiding duplicates)
                        album.tracks.forEach(track => {
                            if (!playlists[name].includes(track.path)) {
                                playlists[name].push(track.path);
                            }
                        });
                    }
                    savePlaylists();
                    menu.remove();
                    if (currentSelectedPlaylistName === name) {
                        selectPlaylist(name);
                    }
                    renderLibraryPanel();
                });
                submenu.appendChild(item);
            });
        }

        const divider = document.createElement('div');
        divider.className = 'playlist-context-menu-divider';
        submenu.appendChild(divider);

        const createOption = document.createElement('div');
        createOption.className = 'playlist-context-menu-item';
        createOption.innerHTML = `
            <i class="fa-solid fa-plus"></i>
            <span>Create New Playlist...</span>
        `;
        createOption.addEventListener('click', async (evt) => {
            evt.stopPropagation();
            menu.remove();
            const name = await showCustomPrompt("New Playlist", "Playlist Name");
            if (name === null) return;
            const trimmedName = name.trim();
            if (!trimmedName) return;
            if (playlists[trimmedName]) {
                alert("Playlist already exists!");
                return;
            }
            // Add all tracks from the album to the new playlist
            playlists[trimmedName] = album.tracks ? album.tracks.map(t => t.path) : [];
            savePlaylists();
            renderLibraryPanel();
            alert(`Created playlist "${trimmedName}" and added all tracks of the album!`);
        });
        submenu.appendChild(createOption);

        addToPlaylistOption.appendChild(submenu);
        menu.appendChild(addToPlaylistOption);

        // View Artist option
        const viewArtistOption = document.createElement('div');
        viewArtistOption.className = 'playlist-context-menu-item';
        viewArtistOption.innerHTML = `
            <i class="fa-solid fa-user"></i>
            <span>View artist</span>
        `;
        
        const isUnknownArtist = !album.artist || album.artist === 'Unknown Artist' || album.artist === 'Artist Profile';
        if (isUnknownArtist) {
            viewArtistOption.style.opacity = '0.5';
            viewArtistOption.style.cursor = 'not-allowed';
            viewArtistOption.title = 'Unknown Artist';
        } else {
            viewArtistOption.addEventListener('click', () => {
                const artistKey = album.artist.toLowerCase();
                selectArtist(artistKey);
                menu.remove();
            });
        }
        menu.appendChild(viewArtistOption);

        document.body.appendChild(menu);
        menu.style.position = 'fixed';

        // Check placement logic
        let x = e.clientX;
        let y = e.clientY;
        const menuWidth = 200;
        const menuHeight = menu.offsetHeight || 120; // approximate fallback height

        if (x + menuWidth > window.innerWidth) {
            x = window.innerWidth - menuWidth - 10;
        }
        if (y + menuHeight > window.innerHeight) {
            y = window.innerHeight - menuHeight - 10;
        }

        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;

        // Position the submenu left or right dynamically
        addToPlaylistOption.addEventListener('mouseenter', () => {
            placeSubmenu(addToPlaylistOption, submenu);
        });

        // Close context menu handler
        setTimeout(() => {
            const closeMenu = (evt) => {
                if (!menu.contains(evt.target)) {
                    menu.remove();
                    document.removeEventListener('click', closeMenu);
                    document.removeEventListener('contextmenu', closeMenu);
                }
            };
            document.addEventListener('click', closeMenu);
            document.addEventListener('contextmenu', closeMenu);
        }, 50);
    }

    async function renamePlaylist(oldName) {
        const newName = await showCustomPrompt("Rename Playlist", "New Playlist Name", oldName);
        if (newName === null) return;
        const trimmedName = newName.trim();
        if (!trimmedName) return;
        if (trimmedName === oldName) return;
        if (playlists[trimmedName]) {
            alert("Playlist already exists!");
            return;
        }
        
        // Rename playlist in the playlists map
        playlists[trimmedName] = playlists[oldName];
        delete playlists[oldName];
        savePlaylists();
        
        // Update current selected playlist name
        if (currentSelectedPlaylistName === oldName) {
            currentSelectedPlaylistName = trimmedName;
            selectPlaylist(trimmedName); // reload the view
        } else {
            renderLibraryPanel();
        }
    }

    function showPlaylistContextMenu(e, playlistName) {
        // Remove existing context menus
        const existingMenus = document.querySelectorAll('.playlist-context-menu, .track-context-menu');
        existingMenus.forEach(m => m.remove());

        const menu = document.createElement('div');
        menu.className = 'playlist-context-menu track-context-menu';

        // Add to Playlist option
        const addToPlaylistOption = document.createElement('div');
        addToPlaylistOption.className = 'playlist-context-menu-item has-submenu';
        addToPlaylistOption.innerHTML = `
            <i class="fa-solid fa-list-ul"></i>
            <span>Add to playlist</span>
            <i class="fa-solid fa-chevron-right" style="margin-left: auto; font-size: 0.7rem; color: var(--text-secondary);"></i>
        `;

        // Create the submenu
        const submenu = document.createElement('div');
        submenu.className = 'playlist-context-submenu';

        const otherPlaylistNames = Object.keys(playlists).filter(name => name !== playlistName);
        if (otherPlaylistNames.length === 0) {
            const emptyItem = document.createElement('div');
            emptyItem.className = 'playlist-context-menu-item';
            emptyItem.style.color = 'var(--text-muted)';
            emptyItem.style.cursor = 'default';
            emptyItem.textContent = 'No other playlists';
            submenu.appendChild(emptyItem);
        } else {
            otherPlaylistNames.forEach(name => {
                const item = document.createElement('div');
                item.className = 'playlist-context-menu-item';
                
                // Check if all tracks of source playlist are in target playlist
                const sourceTracks = playlists[playlistName] || [];
                const targetTracks = playlists[name] || [];
                const allIncluded = sourceTracks.length > 0 && sourceTracks.every(tPath => targetTracks.includes(tPath));

                item.innerHTML = `
                    <i class="fa-solid ${allIncluded ? 'fa-check' : 'fa-music'}" style="${allIncluded ? 'color: var(--accent);' : ''}"></i>
                    <span>${escapeHtml(name)}</span>
                `;
                
                item.addEventListener('click', (evt) => {
                    evt.stopPropagation();
                    if (sourceTracks.length === 0) return;
                    
                    if (allIncluded) {
                        // Remove source playlist tracks from target playlist
                        playlists[name] = playlists[name].filter(p => !sourceTracks.includes(p));
                    } else {
                        // Add source playlist tracks to target playlist
                        sourceTracks.forEach(tPath => {
                            if (!playlists[name].includes(tPath)) {
                                playlists[name].push(tPath);
                            }
                        });
                    }
                    savePlaylists();
                    menu.remove();
                    if (currentSelectedPlaylistName === name) {
                        selectPlaylist(name);
                    }
                    renderLibraryPanel();
                });
                submenu.appendChild(item);
            });
        }

        const divider = document.createElement('div');
        divider.className = 'playlist-context-menu-divider';
        submenu.appendChild(divider);

        const createOption = document.createElement('div');
        createOption.className = 'playlist-context-menu-item';
        createOption.innerHTML = `
            <i class="fa-solid fa-plus"></i>
            <span>Create New Playlist...</span>
        `;
        createOption.addEventListener('click', async (evt) => {
            evt.stopPropagation();
            menu.remove();
            const name = await showCustomPrompt("New Playlist", "Playlist Name");
            if (name === null) return;
            const trimmedName = name.trim();
            if (!trimmedName) return;
            if (playlists[trimmedName]) {
                alert("Playlist already exists!");
                return;
            }
            // Copy all tracks to the new playlist
            playlists[trimmedName] = [...(playlists[playlistName] || [])];
            savePlaylists();
            renderLibraryPanel();
            alert(`Created playlist "${trimmedName}" and copied tracks!`);
        });
        submenu.appendChild(createOption);

        addToPlaylistOption.appendChild(submenu);
        menu.appendChild(addToPlaylistOption);

        // Rename option
        const renameOption = document.createElement('div');
        renameOption.className = 'playlist-context-menu-item';
        renameOption.innerHTML = `
            <i class="fa-solid fa-pen"></i>
            <span>Rename</span>
        `;
        renameOption.addEventListener('click', () => {
            menu.remove();
            renamePlaylist(playlistName);
        });
        menu.appendChild(renameOption);

        document.body.appendChild(menu);
        menu.style.position = 'fixed';

        // Placement logic
        let x = e.clientX;
        let y = e.clientY;
        const menuWidth = 200;
        const menuHeight = menu.offsetHeight || 120;

        if (x + menuWidth > window.innerWidth) {
            x = window.innerWidth - menuWidth - 10;
        }
        if (y + menuHeight > window.innerHeight) {
            y = window.innerHeight - menuHeight - 10;
        }

        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;

        addToPlaylistOption.addEventListener('mouseenter', () => {
            placeSubmenu(addToPlaylistOption, submenu);
        });

        setTimeout(() => {
            const closeMenu = (evt) => {
                if (!menu.contains(evt.target)) {
                    menu.remove();
                    document.removeEventListener('click', closeMenu);
                    document.removeEventListener('contextmenu', closeMenu);
                }
            };
            document.addEventListener('click', closeMenu);
            document.addEventListener('contextmenu', closeMenu);
        }, 50);
    }

    // Keeps a hover submenu inside the viewport. It sits flush against its
    // item, so the side is chosen from the item's own edge rather than the
    // submenu's measured box (that box is still on the wrong side when this
    // runs). The height is capped to the viewport and the top is shifted so
    // the whole list stays on screen, with a margin below the last row.
    function placeSubmenu(item, submenu) {
        const itemRect = item.getBoundingClientRect();
        const margin = 16;
        const width = submenu.offsetWidth || 200;

        submenu.classList.toggle('submenu-left', itemRect.right + width > window.innerWidth - margin);

        const cap = window.innerHeight - margin * 2;
        submenu.style.maxHeight = `${Math.max(120, cap)}px`;

        const height = Math.min(submenu.scrollHeight, cap);
        let top = -8;
        if (itemRect.top + top + height > window.innerHeight - margin) {
            top = window.innerHeight - margin - height - itemRect.top;
        }
        const minTop = margin - itemRect.top;
        submenu.style.top = `${Math.max(minTop, top)}px`;
    }

    // Fills a container with the grouped playlist picker: offline playlists on
    // top, the user's SoundCloud playlists below. Shared by the hover submenu
    // and the standalone "+" menu so the two can't drift apart.
    // onPlaced runs after the async SoundCloud list arrives, so the standalone
    // menu can re-measure itself.
    function buildPlaylistPicker(container, song, onPlaced) {
        const sectionLabel = (text) => {
            const el = document.createElement('div');
            el.className = 'playlist-context-menu-item';
            el.style.cssText = 'color: var(--text-muted); cursor: default; font-size: 0.68rem; letter-spacing: 0.04em; text-transform: uppercase;';
            el.textContent = text;
            return el;
        };

        container.appendChild(sectionLabel('Offline'));

        const playlistNames = Object.keys(playlists);
        if (playlistNames.length === 0) {
            const emptyItem = document.createElement('div');
            emptyItem.className = 'playlist-context-menu-item';
            emptyItem.style.color = 'var(--text-muted)';
            emptyItem.style.cursor = 'default';
            emptyItem.textContent = 'No playlists created';
            container.appendChild(emptyItem);
        } else {
            playlistNames.forEach(name => {
                const item = document.createElement('div');
                item.className = 'playlist-context-menu-item';

                const hasSong = playlists[name].includes(song.path);
                item.innerHTML = `
                    <i class="fa-solid ${hasSong ? 'fa-check' : 'fa-music'}" style="${hasSong ? 'color: var(--accent);' : ''}"></i>
                    <span>${escapeHtml(name)}</span>
                `;

                item.addEventListener('click', () => {
                    if (isSoundCloudTrack(song)) {
                        registerSoundCloudTrack(song);
                    }
                    if (hasSong) {
                        playlists[name] = playlists[name].filter(p => p !== song.path);
                    } else {
                        playlists[name].push(song.path);
                    }
                    savePlaylists();
                    container.remove();
                    if (currentSelectedPlaylistName === name) {
                        selectPlaylist(name);
                    }
                    renderLibraryPanel();
                });
                container.appendChild(item);
            });
        }

        const divider = document.createElement('div');
        divider.className = 'playlist-context-menu-divider';
        container.appendChild(divider);

        const createOption = document.createElement('div');
        createOption.className = 'playlist-context-menu-item';
        createOption.innerHTML = `
            <i class="fa-solid fa-plus"></i>
            <span>Create New Playlist...</span>
        `;
        createOption.addEventListener('click', async () => {
            container.remove();
            const name = await showCustomPrompt("New Playlist", "Playlist Name");
            if (name === null) return;
            const trimmedName = name.trim();
            if (!trimmedName) return;
            if (playlists[trimmedName]) {
                alert("Playlist already exists!");
                return;
            }
            if (isSoundCloudTrack(song)) {
                registerSoundCloudTrack(song);
            }
            playlists[trimmedName] = [song.path];
            savePlaylists();
            renderLibraryPanel();
            alert(`Created playlist "${trimmedName}" and added track!`);
        });
        container.appendChild(createOption);

        if (isSoundCloudEnabled && isSoundCloudTrack(song)) {
            const scId = song.id || extractSoundCloudId(song.path);
            if (scId) {
                const scDivider = document.createElement('div');
                scDivider.className = 'playlist-context-menu-divider';
                container.appendChild(scDivider);
                container.appendChild(sectionLabel('SoundCloud'));

                const loadingItem = document.createElement('div');
                loadingItem.className = 'playlist-context-menu-item';
                loadingItem.style.color = 'var(--text-muted)';
                loadingItem.style.cursor = 'default';
                loadingItem.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Loading...</span>';
                container.appendChild(loadingItem);

                const createSc = document.createElement('div');
                createSc.className = 'playlist-context-menu-item';
                createSc.innerHTML = '<i class="fa-brands fa-soundcloud" style="color: #ff5500;"></i><span>New SoundCloud Playlist...</span>';
                createSc.addEventListener('click', async () => {
                    container.remove();
                    const name = await showCustomPrompt("New SoundCloud Playlist", "Playlist Name");
                    if (name === null) return;
                    const trimmed = name.trim();
                    if (!trimmed) return;
                    try {
                        const res = await fetch('/api/soundcloud/playlists', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ title: trimmed, tracks: [scId] })
                        });
                        const d = await res.json();
                        if (!d.success) throw new Error(d.error || 'Failed');
                        if (typeof showToast === 'function') showToast(`Created "${trimmed}" on SoundCloud`);
                    } catch (err) {
                        if (typeof showToast === 'function') showToast(err.message || 'Failed to create SoundCloud playlist');
                    }
                });

                // Same divider the offline group has before its "create" button.
                const scCreateDivider = document.createElement('div');
                scCreateDivider.className = 'playlist-context-menu-divider';
                container.appendChild(scCreateDivider);
                container.appendChild(createSc);

                fetch('/api/soundcloud/user/playlists').then(r => r.json()).then(d => {
                    if (!loadingItem.isConnected) return;
                    loadingItem.remove();
                    const list = (d.success && d.playlists) ? d.playlists.filter(p => !p.isAlbum) : [];
                    if (list.length === 0) {
                        const empty = document.createElement('div');
                        empty.className = 'playlist-context-menu-item';
                        empty.style.color = 'var(--text-muted)';
                        empty.style.cursor = 'default';
                        empty.textContent = d.success ? 'No SoundCloud playlists' : (d.error || 'Failed to load');
                        createSc.before(empty);
                        if (typeof onPlaced === 'function') onPlaced();
                        return;
                    }
                    const scNum = Number(String(scId).replace(/^soundcloud:/i, ''));
                    list.forEach(pl => {
                        const has = (pl.tracks || []).some(t => Number(t.id) === scNum);
                        const item = document.createElement('div');
                        item.className = 'playlist-context-menu-item';
                        item.innerHTML = `
                            <i class="fa-solid ${has ? 'fa-check' : 'fa-music'}" style="${has ? 'color: #ff5500;' : ''}"></i>
                            <span>${escapeHtml(pl.title)}</span>
                        `;
                        item.addEventListener('click', async () => {
                            item.style.pointerEvents = 'none';
                            try {
                                const res = has
                                    ? await fetch(`/api/soundcloud/playlists/${encodeURIComponent(pl.id)}/tracks/${encodeURIComponent(scId)}`, { method: 'DELETE' })
                                    : await fetch(`/api/soundcloud/playlists/${encodeURIComponent(pl.id)}/tracks`, {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ trackId: scId })
                                    });
                                const rd = await res.json();
                                if (!rd.success) throw new Error(rd.error || 'Failed');
                                container.remove();
                                if (typeof showToast === 'function') {
                                    showToast(has ? `Removed from "${pl.title}"` : `Added to "${pl.title}"`);
                                }
                            } catch (err) {
                                item.style.pointerEvents = '';
                                if (typeof showToast === 'function') showToast(err.message || 'SoundCloud playlist update failed');
                            }
                        });
                        createSc.before(item);
                    });
                    if (typeof onPlaced === 'function') onPlaced();
                }).catch(err => {
                    if (!loadingItem.isConnected) return;
                    loadingItem.textContent = err.message || 'Failed to load';
                });
            }
        }
    }

    function showAddToPlaylistMenu(btn, song) {
        const existingMenu = document.querySelector('.playlist-context-menu');
        if (existingMenu) existingMenu.remove();

        const menu = document.createElement('div');
        menu.className = 'playlist-context-menu';

        document.body.appendChild(menu);
        const rect = btn.getBoundingClientRect();
        menu.style.position = 'fixed';
        menu.style.maxHeight = '70vh';
        menu.style.overflowY = 'auto';

        // The SoundCloud list loads after the menu opens, so keep the whole
        // menu inside the viewport instead of trusting the height measured now.
        const place = () => {
            const height = Math.min(menu.scrollHeight, window.innerHeight * 0.7);
            let top = rect.bottom + 5;
            if (top + height > window.innerHeight) {
                top = Math.max(8, rect.top - height - 5);
            }
            let left = rect.right - 180;
            left = Math.max(8, Math.min(left, window.innerWidth - menu.offsetWidth - 8));
            menu.style.top = `${top}px`;
            menu.style.left = `${left}px`;
        };

        buildPlaylistPicker(menu, song, place);
        place();

        setTimeout(() => {
            const closeMenu = (e) => {
                if (!menu.contains(e.target)) {
                    menu.remove();
                    document.removeEventListener('click', closeMenu);
                }
            };
            document.addEventListener('click', closeMenu);
        }, 10);
    }

    function parseM3U(content) {
        const lines = content.split(/\r?\n/);
        const entries = [];
        let currentExtInf = null;
        for (let line of lines) {
            line = line.trim();
            if (!line) continue;
            if (line.startsWith('#EXTINF:')) {
                currentExtInf = line.substring(8).trim();
            } else if (!line.startsWith('#')) {
                entries.push({
                    rawPath: line,
                    extinf: currentExtInf
                });
                currentExtInf = null;
            }
        }
        return entries;
    }

    function resolveM3USongs(entries) {
        const songPool = (allSongs && allSongs.length > 0) ? allSongs : (window.serverRawSongs || []);
        if (!entries || entries.length === 0 || songPool.length === 0) return [];

        const pathMap = new Map();
        const filenameMap = new Map();
        const baseNameMap = new Map();

        for (const s of songPool) {
            const normPath = (s.path || '').replace(/\\/g, '/').toLowerCase();
            if (normPath) pathMap.set(normPath, s);

            const fname = (s.path ? s.path.split(/[/\\]/).pop() : (s.file ? s.file.name : (s.name || ''))) || '';
            if (fname) {
                const fnameLower = fname.toLowerCase();
                if (!filenameMap.has(fnameLower)) filenameMap.set(fnameLower, s);

                const bname = fnameLower.replace(/\.[^/.]+$/, '');
                if (!baseNameMap.has(bname)) baseNameMap.set(bname, s);
            }
        }

        const matchedSongs = [];
        for (const entry of entries) {
            const rawPath = typeof entry === 'string' ? entry : (entry.rawPath || '');
            if (!rawPath) continue;

            let decodedPath = rawPath;
            try {
                decodedPath = decodeURIComponent(rawPath);
            } catch (e) {}
            decodedPath = decodedPath.replace(/\\/g, '/');
            const normDecoded = decodedPath.toLowerCase();
            const entryFilename = (decodedPath.split('/').pop() || '').toLowerCase();
            const entryExtInf = typeof entry === 'object' ? entry.extinf : null;

            // 1. Direct full path match
            let song = pathMap.get(normDecoded);

            // 2. Subpath suffix match (e.g. "Album/track.flac" or "Artist/Album/track.flac")
            if (!song) {
                const parts = decodedPath.split('/').filter(Boolean);
                if (parts.length >= 2) {
                    const subpath = (parts[parts.length - 2] + '/' + parts[parts.length - 1]).toLowerCase();
                    for (const [p, s] of pathMap.entries()) {
                        if (p.endsWith(subpath)) {
                            song = s;
                            break;
                        }
                    }
                }
            }

            // 3. Filename exact match
            if (!song && entryFilename) {
                song = filenameMap.get(entryFilename);
            }

            // 4. Filename without extension match
            if (!song && entryFilename) {
                const baseName = entryFilename.replace(/\.[^/.]+$/, '');
                song = baseNameMap.get(baseName);
            }

            // 5. EXTINF metadata match (Artist - Title)
            if (!song && entryExtInf) {
                const commaIdx = entryExtInf.indexOf(',');
                const info = (commaIdx !== -1 ? entryExtInf.substring(commaIdx + 1) : entryExtInf).trim().toLowerCase();
                if (info) {
                    song = songPool.find(s => {
                        const sTitle = (s.title || '').toLowerCase();
                        const sArtist = (s.artist || '').toLowerCase();
                        const fullArtistTitle = `${sArtist} - ${sTitle}`;
                        const fullTitleArtist = `${sTitle} - ${sArtist}`;
                        return info === fullArtistTitle || info === fullTitleArtist || info === sTitle ||
                               (sTitle && info.includes(sTitle) && sArtist && info.includes(sArtist));
                    });
                }
            }

            if (song) {
                matchedSongs.push(song);
            }
        }
        return matchedSongs;
    }

    async function importM3UFile(file, targetPlaylistName = null) {
        if (!file) return;
        try {
            const text = await file.text();
            const entries = parseM3U(text);
            if (entries.length === 0) {
                showToast("The M3U file is empty or contains no valid tracks.");
                return;
            }

            const songs = resolveM3USongs(entries);
            if (songs.length === 0) {
                showToast(`0 / ${entries.length} matching songs found in library for import.`);
                return;
            }

            let playlistName = targetPlaylistName;
            if (!playlistName) {
                const baseName = file.name.replace(/\.[^/.]+$/, '').trim();
                playlistName = baseName || "Imported Playlist";
            }

            const currentPaths = playlists[playlistName] || [];
            let addedCount = 0;
            for (const song of songs) {
                if (song.path && !currentPaths.includes(song.path)) {
                    currentPaths.push(song.path);
                    addedCount++;
                }
            }

            playlists[playlistName] = currentPaths;
            savePlaylists();
            renderLibraryPanel();
            selectPlaylist(playlistName);

            if (addedCount === songs.length && songs.length === entries.length) {
                showToast(`Imported all ${songs.length} tracks into "${playlistName}"`);
            } else {
                showToast(`Imported ${songs.length} / ${entries.length} tracks (${addedCount} new) into "${playlistName}"`);
            }
        } catch (err) {
            console.error("Error importing M3U playlist:", err);
            showToast("Error importing playlist: " + err.message);
        }
    }
    window.importM3UFile = importM3UFile;

    function exportToM3U(playlistName, playlistSongs) {
        let content = "#EXTM3U\n";
        for (const song of playlistSongs) {
            content += `#EXTINF:-1,${song.artist} - ${song.title}\n`;
            content += `${song.path}\n`;
        }
        
        const blob = new Blob([content], { type: 'audio/x-mpegurl;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${playlistName}.m3u8`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    // ==========================================
    // 10. RENDERING & UI EVENT HANDLERS
    // ==========================================
    const searchTypeDropdown = document.getElementById('search-type-dropdown');
    const selectedTypeText = document.getElementById('selected-type-text');
    const dropdownOptionsList = document.getElementById('dropdown-options-list');
    const searchInput = document.getElementById('search-input');

    // Dropdown Type Configuration & Helper
    const dropdownTypeConfig = {
        album: { icon: 'fa-solid fa-compact-disc', label: 'Album' },
        artist: { icon: 'fa-solid fa-user', label: 'Artist' },
        song: { icon: 'fa-solid fa-music', label: 'Song name' },
        playlist: { icon: 'fa-solid fa-list-ul', label: 'Playlist' },
        soundcloud: { icon: 'fa-brands fa-soundcloud', label: 'SoundCloud', iconStyle: 'color: var(--accent);' }
    };

    function updateSelectedDropdownType(val) {
        searchType = val;
        const config = dropdownTypeConfig[val] || dropdownTypeConfig.album;
        if (selectedTypeText) {
            const styleAttr = config.iconStyle ? ` style="${config.iconStyle}"` : '';
            selectedTypeText.innerHTML = `<i class="${config.icon} dropdown-type-icon"${styleAttr}></i><span class="dropdown-type-label">${config.label}</span>`;
        }

        // Toggle SoundCloud filter tabs visibility
        const scFilterTabs = document.getElementById('soundcloud-filter-tabs');
        if (scFilterTabs) {
            if (val === 'soundcloud') {
                scFilterTabs.classList.remove('hidden');
                enableHorizontalScroll(scFilterTabs);
            } else {
                scFilterTabs.classList.add('hidden');
            }
        }

        if (val === 'soundcloud') {
            updateSoundCloudPlaceholder();
        } else {
            searchInput.placeholder = `Search by ${config.label.toLowerCase()}...`;
        }
    }

    // Toggle Dropdown List
    searchTypeDropdown.addEventListener('click', (e) => {
        e.stopPropagation();
        searchTypeDropdown.classList.toggle('open');
    });

    document.addEventListener('click', () => {
        searchTypeDropdown.classList.remove('open');
    });

    // Dropdown Option Select
    document.querySelectorAll('#search-type-dropdown .dropdown-option').forEach(option => {
        option.addEventListener('click', (e) => {
            e.stopPropagation();
            const val = option.getAttribute('data-value');
            updateSelectedDropdownType(val);
            searchTypeDropdown.classList.remove('open');
            
            // Clear search field and refresh panel
            searchInput.value = "";
            renderLibraryPanel();
        });
    });

    // Initialize dropdown label and icon
    updateSelectedDropdownType(searchType || 'album');

    // Real-time Fuzzy Search (Debounced for smooth typing)
    let searchDebounceTimer = null;
    searchInput.addEventListener('input', () => {
        if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => {
            renderLibraryPanel();
        }, 120);
    });

    // Render left library panel (Fuzzy filtered if searchInput has value)
    function renderLibraryPanel() {
        const query = searchInput.value.trim();
        searchResults.innerHTML = "";

        const scFilterTabs = document.getElementById('soundcloud-filter-tabs');
        if (scFilterTabs) {
            if (searchType === 'soundcloud') {
                scFilterTabs.classList.remove('hidden');
            } else {
                scFilterTabs.classList.add('hidden');
            }
        }

        if (allSongs.length === 0 && searchType !== 'soundcloud') {
            searchResults.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-music"></i>
                    <p>No folder loaded yet</p>
                    <span>Go to SETTINGS to configure music folders on the server.</span>
                </div>
            `;
            return;
        }

        if (searchType === 'soundcloud') {
            renderSoundCloudPanel(query);
            return;
        }

        activeResults = [];
        renderedResultsCount = 0;

        if (searchType === 'album') {
            let filteredAlbums = albums;
            if (query && window.albumSearchFuse) {
                const results = window.albumSearchFuse.search(query);
                filteredAlbums = results.map(r => r.item);
            }
            activeResults = filteredAlbums;
        } else if (searchType === 'artist') {
            let filteredArtists = artists;
            if (query && window.artistSearchFuse) {
                const results = window.artistSearchFuse.search(query);
                filteredArtists = results.map(r => r.item);
            }
            activeResults = filteredArtists;
        } else if (searchType === 'song') {
            let filteredSongs = allSongs;
            if (query && window.songSearchFuse) {
                const results = window.songSearchFuse.search(query);
                filteredSongs = results.map(r => r.item);
            }
            activeResults = filteredSongs;
        } else if (searchType === 'playlist') {
            const playlistNames = Object.keys(playlists);
            let filteredNames = playlistNames;
            if (query) {
                const lowerQ = query.toLowerCase();
                filteredNames = playlistNames.filter(name => name.toLowerCase().includes(lowerQ));
            }
            activeResults = filteredNames.map(name => ({
                type: 'playlist',
                name: name,
                tracks: playlists[name]
            }));

            // Prepend create playlist row if no query
            if (!query) {
                const createRow = document.createElement('div');
                createRow.className = 'playlist-create-row';
                createRow.innerHTML = `
                    <input type="text" id="new-playlist-name" placeholder="New playlist name..." autocomplete="off">
                    <button id="create-playlist-btn" title="Create Playlist"><i class="fa-solid fa-plus"></i></button>
                    <button id="import-playlist-btn" title="Import M3U / M3U8 Playlist" style="background: rgba(255, 255, 255, 0.08); color: #ffffff; margin-left: 2px;"><i class="fa-solid fa-file-import"></i></button>
                    <input type="file" id="library-playlist-file-input" accept=".m3u,.m3u8" style="display: none;">
                `;
                searchResults.appendChild(createRow);
                
                const input = createRow.querySelector('#new-playlist-name');
                const btn = createRow.querySelector('#create-playlist-btn');
                const importBtn = createRow.querySelector('#import-playlist-btn');
                const fileInput = createRow.querySelector('#library-playlist-file-input');
                
                const createPlaylistFn = () => {
                    const name = input.value.trim();
                    if (!name) return;
                    if (playlists[name]) {
                        showToast("Playlist already exists!");
                        return;
                    }
                    playlists[name] = [];
                    savePlaylists();
                    renderLibraryPanel();
                    selectPlaylist(name);
                };
                
                btn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    createPlaylistFn();
                });
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        createPlaylistFn();
                    }
                });

                if (importBtn && fileInput) {
                    importBtn.addEventListener('click', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        fileInput.value = '';
                        fileInput.click();
                    });

                    fileInput.addEventListener('change', async (e) => {
                        const file = e.target.files[0];
                        if (!file) return;
                        const typedName = input ? input.value.trim() : '';
                        await importM3UFile(file, typedName || null);
                    });
                }
            }

            if (activeResults.length === 0) {
                if (query) {
                    renderNoResults();
                } else {
                    const info = document.createElement('div');
                    info.className = 'empty-state';
                    info.style.padding = '20px 10px';
                    info.innerHTML = `
                        <i class="fa-solid fa-list-ul"></i>
                        <p>No playlists yet</p>
                        <span>Create one above to get started!</span>
                    `;
                    searchResults.appendChild(info);
                }
                return;
            }
        }

        if (activeResults.length === 0) {
            renderNoResults();
            return;
        }

        // Render first batch
        appendMoreResults();
    }

    function appendMoreResults() {
        if (renderedResultsCount >= activeResults.length) return;

        const nextBatch = activeResults.slice(renderedResultsCount, renderedResultsCount + RESULTS_BATCH_SIZE);
        
        const isMobileDevice = isAndroidApp || window.innerWidth <= 900;
        nextBatch.forEach((item, idx) => {
            const div = document.createElement('div');
            div.className = 'result-item';
            if (!isMobileDevice) {
                div.style.animation = 'fadeInUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) both';
                div.style.animationDelay = `${idx * 25}ms`;
            }

            if (searchType === 'album') {
                div.innerHTML = `
                    <div class="result-img-wrapper">
                        <img src="${item.cover || DEFAULT_COVER}" class="result-img" alt="${escapeHtml(item.title)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${DEFAULT_COVER}';">
                    </div>
                    <div class="result-info">
                        <div class="result-title"><span class="result-title-text">${escapeHtml(item.title)}</span></div>
                        <div class="result-subtitle">${escapeHtml(item.artist)} • ${item.tracks.length} tracks</div>
                    </div>
                `;
                div.addEventListener('click', () => {
                    document.querySelectorAll('.result-item').forEach(el => el.classList.remove('active'));
                    div.classList.add('active');
                    selectAlbum(item.albumKey);
                });
                div.addEventListener('contextmenu', (e) => {
                    e.preventDefault();
                    showAlbumContextMenu(e, item);
                });
            } else if (searchType === 'artist') {
                const artistCover = item.tracks[0]?.cover || DEFAULT_COVER;
                div.innerHTML = `
                    <div class="result-img-wrapper" style="border-radius: 50%;">
                        <img src="${artistCover}" class="result-img" alt="${escapeHtml(item.name)}" loading="lazy" decoding="async">
                    </div>
                    <div class="result-info">
                        <div class="result-title"><span class="result-title-text">${escapeHtml(item.name)}</span></div>
                        <div class="result-subtitle">${item.tracks.length} songs</div>
                    </div>
                `;
                div.addEventListener('click', () => {
                    document.querySelectorAll('.result-item').forEach(el => el.classList.remove('active'));
                    div.classList.add('active');
                    if (isSoundCloudEnabled && item.tracks.every(isSoundCloudTrack)) {
                        searchAndOpenSoundCloudArtist(item.name);
                    } else {
                        selectArtist(item.artistKey);
                    }
                });
            } else if (searchType === 'soundcloud' && item.type === 'artist') {
                const avatar = item.avatar || item.cover || DEFAULT_COVER;
                const artName = item.name || item.username || 'SoundCloud Artist';
                const followers = item.followersCount ? `${Number(item.followersCount).toLocaleString()} followers` : `${item.trackCount || 0} tracks`;
                div.innerHTML = `
                    <div class="result-img-wrapper" style="border-radius: 50%;">
                        <img src="${avatar}" class="result-img" alt="${escapeHtml(artName)}" style="border-radius: 50%;" loading="lazy" decoding="async">
                    </div>
                    <div class="result-info">
                        <div class="result-title"><span class="result-title-text">${escapeHtml(artName)}</span></div>
                        <div class="result-subtitle"><i class="fa-solid fa-user" style="font-size: 0.65rem; margin-right: 4px; color: var(--accent);"></i>SoundCloud Artist • ${escapeHtml(followers)}</div>
                    </div>
                `;
                div.addEventListener('click', () => {
                    document.querySelectorAll('.result-item').forEach(el => el.classList.remove('active'));
                    div.classList.add('active');
                    openSoundCloudArtist(item);
                });
            } else if (searchType === 'soundcloud' && (item.type === 'album' || item.type === 'playlist' || item.isAlbum !== undefined)) {
                const cover = item.cover || item.artwork_url || DEFAULT_COVER;
                const isAlb = item.type === 'album' || item.isAlbum;
                const icon = isAlb ? 'compact-disc' : 'list-ul';
                const typeLabel = isAlb ? 'Album' : 'Playlist';
                const artistName = item.artist || (typeof item.user === 'string' ? item.user : item.user?.username) || 'SoundCloud';
                const trCount = item.trackCount || (item.tracks ? item.tracks.length : 0);
                div.innerHTML = `
                    <div class="result-img-wrapper">
                        <img src="${cover}" class="result-img" alt="${escapeHtml(item.title || '')}" loading="lazy" decoding="async">
                    </div>
                    <div class="result-info">
                        <div class="result-title">
                            <span class="result-title-text">${escapeHtml(item.title || '')}</span>
                        </div>
                        <div class="result-subtitle"><i class="fa-solid fa-${icon}" style="font-size: 0.65rem; margin-right: 4px; color: var(--accent);"></i>${typeLabel} • ${escapeHtml(artistName)} • ${trCount} tracks</div>
                    </div>
                `;
                div.addEventListener('click', () => {
                    document.querySelectorAll('.result-item').forEach(el => el.classList.remove('active'));
                    div.classList.add('active');
                    if (isAlb) {
                        openSoundCloudAlbum(item);
                    } else {
                        openSoundCloudPlaylist(item);
                    }
                });
            } else if (searchType === 'song' || searchType === 'soundcloud') {
                // Ensure track has valid globalIndex (auto-register if SoundCloud track)
                if (item.globalIndex === undefined) {
                    const reg = registerSoundCloudTrack(item);
                    if (reg) item.globalIndex = reg.globalIndex;
                }

                div.setAttribute('data-global-index', item.globalIndex);
                const isCurrentSong = (currentlyPlayingIndex === item.globalIndex);
                if (isCurrentSong) {
                    div.classList.add('active');
                    if (isPlaying) div.classList.add('playing');
                }
                const flacBadgeHTML = getFormatBadgeHTML(item);
                const downloadBtnHTML = (isSoundCloudTrack(item) && !item.isDownloadedLocally)
                    ? `<button class="result-action-btn download-btn" title="Download to Library"><i class="fa-solid fa-download"></i></button>`
                    : '';
                div.innerHTML = `
                    <div class="result-img-wrapper">
                        <img src="${item.cover || DEFAULT_COVER}" class="result-img" alt="${escapeHtml(item.title)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${DEFAULT_COVER}';">
                        <div class="result-play-overlay">
                            <i class="fa-solid ${isCurrentSong && isPlaying ? 'fa-pause' : 'fa-play'}"></i>
                        </div>
                    </div>
                    <div class="result-info">
                        <div class="result-title">
                            <span class="result-title-text">${escapeHtml(item.title)}</span>
                            ${flacBadgeHTML}
                        </div>
                        <div class="result-subtitle">${formatArtistLinks(item.artist)} • ${escapeHtml(item.album)}</div>
                    </div>
                    <div class="result-actions">
                        ${downloadBtnHTML}
                        <button class="result-action-btn add-btn" title="Add to Playlist">
                            <i class="fa-solid fa-plus"></i>
                        </button>
                        <button class="result-action-btn more-btn" title="More options">
                            <i class="fa-solid fa-ellipsis-vertical"></i>
                        </button>
                    </div>
                `;

                const addBtn = div.querySelector('.add-btn');
                if (addBtn) {
                    addBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        showAddToPlaylistMenu(addBtn, item);
                    });
                }

                const moreBtn = div.querySelector('.more-btn');
                if (moreBtn) {
                    moreBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        showTrackContextMenu(e, item);
                    });
                }

                const dlBtn = div.querySelector('.download-btn');
                if (dlBtn) {
                    dlBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        downloadSoundCloudSong(item, dlBtn);
                    });
                }

                div.addEventListener('contextmenu', (e) => {
                    e.preventDefault();
                    showTrackContextMenu(e, item);
                });

                div.addEventListener('click', (e) => {
                    if (e.target.closest('.result-actions')) return;

                    const artistLink = e.target.closest('.artist-link');
                    if (artistLink) {
                        e.stopPropagation();
                        selectArtistByName(artistLink.dataset.name);
                        return;
                    }

                    // Ensure track is registered and has valid globalIndex
                    if (item.globalIndex === undefined) {
                        const reg = registerSoundCloudTrack(item);
                        if (reg) item.globalIndex = reg.globalIndex;
                    }

                    // If user clicked track that is ALREADY playing/loaded: toggle play/pause directly
                    if (currentlyPlayingIndex === item.globalIndex) {
                        if (isPlaying && !bgAudio.paused && !isTrackLoading) {
                            togglePlayPause();
                            return;
                        }
                        // If paused, errored or stuck, force reload and play
                        playTrack(item, 0, true);
                        return;
                    }

                    document.querySelectorAll('.result-item').forEach(el => el.classList.remove('active', 'playing'));
                    div.classList.add('active');

                    if (searchType === 'soundcloud' || item.isSoundCloud || isSoundCloudTrack(item)) {
                        startSoundCloudWave(item);
                    } else {
                        const albumKey = item.albumKey;
                        selectAlbum(albumKey);

                        if (isShuffle) {
                            originalQueue = [...currentPlaylist];
                            const clickedIdx = currentPlaylist.findIndex(s => s.globalIndex === item.globalIndex);
                            const clickedSong = currentPlaylist[clickedIdx] || item;
                            const remainingSongs = currentPlaylist.filter((_, idx) => idx !== clickedIdx);
                            shuffleArray(remainingSongs);
                            playQueue = [clickedSong, ...remainingSongs];
                            playQueueIndex = 0;
                        } else {
                            originalQueue = [];
                            playQueue = [...currentPlaylist];
                            playQueueIndex = playQueue.findIndex(s => s.globalIndex === item.globalIndex);
                            if (playQueueIndex < 0) playQueueIndex = 0;
                        }
                        playTrack(item.globalIndex);
                    }
                });
            } else if (searchType === 'playlist') {
                const playlistTracks = item.tracks || [];
                let firstSong = null;
                if (playlistTracks.length > 0) {
                    const firstPath = playlistTracks[0];
                    firstSong = allSongs.find(s => s.path === firstPath || (s.id && (`soundcloud:${s.id}` === firstPath || String(s.id) === firstPath)));
                    if (!firstSong && soundCloudTracksCache.has(firstPath)) {
                        firstSong = soundCloudTracksCache.get(firstPath);
                    } else if (!firstSong && isSoundCloudPath(firstPath)) {
                        const scId = extractSoundCloudId(firstPath);
                        if (scId) firstSong = soundCloudTracksCache.get(`soundcloud:${scId}`);
                    }
                }
                const cover = firstSong?.cover || DEFAULT_COVER;
                div.className = 'result-item playlist-result-item';
                div.innerHTML = `
                    <div class="result-img-wrapper">
                        <img src="${cover}" class="result-img" alt="${escapeHtml(item.name)}">
                    </div>
                    <div class="result-info">
                        <div class="result-title"><span class="result-title-text">${escapeHtml(item.name)}</span></div>
                        <div class="result-subtitle">${playlistTracks.length} track${playlistTracks.length !== 1 ? 's' : ''}</div>
                    </div>
                    <button class="playlist-delete-btn" title="Delete Playlist"><i class="fa-solid fa-trash-can"></i></button>
                `;
                
                div.addEventListener('click', async (e) => {
                    if (e.target.closest('.playlist-delete-btn')) {
                        e.stopPropagation();
                        const confirmed = await showCustomConfirm("Delete Playlist", `Are you sure you want to delete the playlist "${item.name}"?`, true);
                        if (confirmed) {
                            delete playlists[item.name];
                            savePlaylists();
                            renderLibraryPanel();
                            if (currentSelectedPlaylistName === item.name) {
                                resetRightPanel();
                            }
                        }
                        return;
                    }
                    document.querySelectorAll('.result-item').forEach(el => el.classList.remove('active'));
                    div.classList.add('active');
                    selectPlaylist(item.name);
                });
                div.addEventListener('contextmenu', (e) => {
                    e.preventDefault();
                    showPlaylistContextMenu(e, item.name);
                });
            }

            searchResults.appendChild(div);
        });

        renderedResultsCount += nextBatch.length;
    }

    // Scroll listener for left results panel
    if (searchResults) {
        searchResults.addEventListener('scroll', () => {
            if (searchResults.scrollHeight - searchResults.scrollTop - searchResults.clientHeight < 60) {
                appendMoreResults();
                loadMoreSoundCloudLikes();
            }
        });
    }

    function renderNoResults() {
        searchResults.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-magnifying-glass-blur"></i>
                <p>No matches found</p>
                <span>Try searching for something else or check spelling.</span>
            </div>
        `;
    }

    // Group Selection Helpers
    function selectAlbum(albumKey) {
        if (songListContainer) songListContainer.scrollTop = 0;
        const album = albums.find(a => a.albumKey === albumKey);
        if (!album) return;

        currentSelectedPlaylistName = null;
        pushToHistory({ type: 'album', key: albumKey });

        // Reset cover border radius to default (rounded square)
        if (detailCover) detailCover.style.borderRadius = '';

        // Make artist clickable
        if (detailArtist) {
            detailArtist.classList.add('clickable-artist');
        }

        // Toggle visibility
        if (albumsGridContainer) albumsGridContainer.classList.add('hidden');
        if (songListContainer) {
            songListContainer.classList.remove('hidden');
            songListContainer.style.display = '';
        }

        currentPlaylist = [...album.tracks];
        renderPlaylistView(album.title, album.artist, album.year, album.cover);
        loadAlbumDescription(album.artist, album.title);
    }

    function selectArtist(artistKey) {
        if (albumsGridContainer) albumsGridContainer.scrollTop = 0;
        if (songListContainer) songListContainer.scrollTop = 0;
        const artist = artists.find(a => a.artistKey === artistKey);
        if (!artist) return;

        currentSelectedPlaylistName = null;
        pushToHistory({ type: 'artist', key: artistKey });

        // Trigger header animation
        const selectedDetailsView = document.getElementById('selected-details-view');
        if (selectedDetailsView) {
            selectedDetailsView.style.animation = 'none';
            selectedDetailsView.offsetHeight; // trigger reflow
            selectedDetailsView.style.animation = 'fadeInUp 0.4s cubic-bezier(0.16, 1, 0.3, 1) both';
        }

        // Group tracks by album to find unique albums
        const artistAlbums = [];
        const seenAlbums = new Set();
        artist.tracks.forEach(track => {
            const albumKey = track.albumKey;
            if (!seenAlbums.has(albumKey)) {
                seenAlbums.add(albumKey);
                const alb = albums.find(a => a.albumKey === albumKey);
                if (alb) {
                    artistAlbums.push(alb);
                }
            }
        });

        // Set artist header details
        if (detailTitle) detailTitle.textContent = artist.name;
        if (detailArtist) {
            detailArtist.textContent = "Artist Profile";
            detailArtist.classList.remove('clickable-artist');
        }
        const albumCount = artistAlbums.length;
        if (detailMeta) detailMeta.textContent = `${albumCount} Album${albumCount !== 1 ? 's' : ''} • ${artist.tracks.length} Song${artist.tracks.length !== 1 ? 's' : ''}`;
        const artistCover = artist.tracks[0]?.cover || DEFAULT_COVER;
        if (detailCover) {
            detailCover.src = artistCover;
            detailCover.style.borderRadius = '50%'; // circular cover for artist profiles
        }

        loadArtistDescription(artist.name);

        if (artistAlbums.length === 0) {
            currentPlaylist = [...artist.tracks];
            renderPlaylistView(artist.name, "Artist Profile", `${artist.tracks.length} track${artist.tracks.length !== 1 ? 's' : ''}`, artistCover);
            if (detailCover) detailCover.style.borderRadius = '50%';
            if (detailArtist) detailArtist.classList.remove('clickable-artist');
            loadArtistDescription(artist.name);
            return;
        }

        // Toggle visibility
        if (songListContainer) songListContainer.classList.add('hidden');
        if (albumsGridContainer) albumsGridContainer.classList.remove('hidden');

        // Render Albums Grid
        albumsGridContainer.innerHTML = "";
        artistAlbums.forEach((album, idx) => {
            const card = document.createElement('div');
            card.className = 'grid-album-card';
            card.style.animation = 'fadeInUp 0.4s cubic-bezier(0.16, 1, 0.3, 1) both';
            card.style.animationDelay = `${idx * 45}ms`;
            card.innerHTML = `
                <div class="grid-album-cover-wrapper">
                    <img src="${album.cover || DEFAULT_COVER}" class="grid-album-cover" alt="${escapeHtml(album.title)}" onerror="this.onerror=null;this.src='${DEFAULT_COVER}';">
                </div>
                <div class="grid-album-info">
                    <div class="grid-album-title">${escapeHtml(album.title)}</div>
                    <div class="grid-album-meta">${album.year ? escapeHtml(album.year) + ' • ' : ''}${album.tracks.length} tracks</div>
                </div>
            `;
            card.addEventListener('click', () => {
                selectAlbum(album.albumKey);
            });
            card.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                showAlbumContextMenu(e, album);
            });
            albumsGridContainer.appendChild(card);
        });
    }

    // Render right panel playlist
    const detailCover = document.getElementById('detail-cover');
    const detailTitle = document.getElementById('detail-title');
    const detailArtist = document.getElementById('detail-artist');
    const detailMeta = document.getElementById('detail-meta');
    const detailDescription = document.getElementById('detail-description');
    const songListContainer = document.getElementById('song-list');
    const albumsGridContainer = document.getElementById('albums-grid');

    let currentDescriptionAbortController = null;

    async function loadArtistDescription(artistName) {
        if (!detailDescription) return;
        if (currentDescriptionAbortController) {
            currentDescriptionAbortController.abort();
        }
        currentDescriptionAbortController = new AbortController();

        detailDescription.innerHTML = '<span class="detail-loading"><i class="fa-solid fa-spinner fa-spin"></i> Loading Last.fm bio...</span>';
        detailDescription.classList.remove('hidden');

        try {
            const res = await fetch(`/api/artist-info?artist=${encodeURIComponent(artistName)}`, {
                signal: currentDescriptionAbortController.signal
            });
            const data = await res.json();
            if (!data.success) {
                detailDescription.classList.add('hidden');
                detailDescription.innerHTML = '';
                return;
            }

            renderDescriptionContent(data.bio, data.tags, data.listeners, data.playcount, data.url);
        } catch (e) {
            if (e.name !== 'AbortError') {
                detailDescription.classList.add('hidden');
                detailDescription.innerHTML = '';
            }
        }
    }

    async function loadAlbumDescription(artistName, albumName) {
        if (!detailDescription) return;
        if (currentDescriptionAbortController) {
            currentDescriptionAbortController.abort();
        }
        currentDescriptionAbortController = new AbortController();

        detailDescription.innerHTML = '<span class="detail-loading"><i class="fa-solid fa-spinner fa-spin"></i> Loading Last.fm info...</span>';
        detailDescription.classList.remove('hidden');

        try {
            const res = await fetch(`/api/album-info?artist=${encodeURIComponent(artistName || '')}&album=${encodeURIComponent(albumName || '')}`, {
                signal: currentDescriptionAbortController.signal
            });
            const data = await res.json();
            if (!data.success) {
                detailDescription.classList.add('hidden');
                detailDescription.innerHTML = '';
                return;
            }

            renderDescriptionContent(data.wiki, data.tags, data.listeners, data.playcount, data.url);
        } catch (e) {
            if (e.name !== 'AbortError') {
                detailDescription.classList.add('hidden');
                detailDescription.innerHTML = '';
            }
        }
    }

    function cleanLastFmText(text) {
        if (!text || typeof text !== 'string') return '';
        return text
            .replace(/<a\b[^>]*>.*?read more.*?<\/a>\.?/gi, '')
            .replace(/\.?\s*read more on last\.?fm\.?/gi, '')
            .replace(/\.?\s*read more\.?$/gi, '')
            .replace(/User-contributed text is available under.*?$/gi, '')
            .trim();
    }

    function renderDescriptionContent(text, tags, listeners, playcount, url) {
        if (!detailDescription) return;

        const cleanText = cleanLastFmText(text);
        let html = '';

        // 1. Tags & stats row (ALWAYS VISIBLE whether collapsed or expanded)
        const metaBadges = [];
        if (tags && tags.length > 0) {
            const tagsHtml = tags.map(t => `<span class="detail-tag-badge">#${escapeHtml(t)}</span>`).join(' ');
            metaBadges.push(tagsHtml);
        }
        if (listeners || playcount) {
            let statsHtml = '<span class="detail-stats-badge">';
            if (listeners) statsHtml += `<i class="fa-solid fa-users"></i> ${listeners} listeners `;
            if (playcount) statsHtml += `• <i class="fa-solid fa-play"></i> ${playcount} plays`;
            statsHtml += '</span>';
            metaBadges.push(statsHtml);
        }

        if (metaBadges.length > 0) {
            html += `<div class="detail-tags-row">${metaBadges.join(' ')}</div>`;
        }

        // 2. Text row: 1 line ending with ellipsis when collapsed, full text when expanded
        if (cleanText) {
            html += `
                <div class="detail-desc-wrapper collapsed" id="detail-desc-wrapper" title="Click to expand / collapse">
                    <div class="detail-desc-text" id="detail-desc-text">${cleanText}</div>
                    <button class="detail-desc-toggle-btn" id="detail-desc-toggle-btn" title="Show more">
                        <i class="fa-solid fa-chevron-down"></i>
                    </button>
                </div>
            `;
        }

        if (!html) {
            detailDescription.classList.add('hidden');
            detailDescription.innerHTML = '';
            return;
        }

        detailDescription.innerHTML = html;
        detailDescription.classList.remove('hidden');

        // Bind expand/collapse toggle click
        const descWrapper = detailDescription.querySelector('#detail-desc-wrapper');
        if (descWrapper) {
            descWrapper.addEventListener('click', (e) => {
                // If a link was clicked, don't toggle
                if (e.target.closest('a')) return;
                
                const isCollapsed = descWrapper.classList.toggle('collapsed');
                descWrapper.classList.toggle('expanded', !isCollapsed);

                const toggleBtn = descWrapper.querySelector('#detail-desc-toggle-btn');
                if (toggleBtn) {
                    toggleBtn.innerHTML = isCollapsed 
                        ? '<i class="fa-solid fa-chevron-down"></i>' 
                        : '<i class="fa-solid fa-chevron-up"></i>';
                    toggleBtn.title = isCollapsed ? 'Show more' : 'Show less';
                }
            });
        }

        // Ensure any remaining external links open with target="_blank"
        detailDescription.querySelectorAll('a').forEach(a => {
            a.setAttribute('target', '_blank');
            a.setAttribute('rel', 'noopener noreferrer');
        });
    }

    if (detailDescription) {
        detailDescription.addEventListener('click', (e) => {
            const a = e.target.closest('a');
            if (a && a.href) {
                e.preventDefault();
                e.stopPropagation();
                if (window.require) {
                    try {
                        const { shell } = window.require('electron');
                        shell.openExternal(a.href);
                        return;
                    } catch (err) {}
                }
                window.open(a.href, '_blank');
            }
        });
    }

    function renderPlaylistView(title, artist, metaText, coverUrl) {
        if (currentDescriptionAbortController) {
            currentDescriptionAbortController.abort();
            currentDescriptionAbortController = null;
        }
        if (detailDescription) {
            detailDescription.classList.add('hidden');
            detailDescription.innerHTML = '';
        }

        if (typeof window.setMobileView === 'function' && (window.innerWidth <= 900 || window.AndroidBridge)) {
            window.setMobileView('details');
        }
        const selectedDetailsView = document.getElementById('selected-details-view');
        if (selectedDetailsView) {
            selectedDetailsView.style.animation = 'none';
            selectedDetailsView.offsetHeight; // trigger reflow
            selectedDetailsView.style.animation = 'fadeInUp 0.4s cubic-bezier(0.16, 1, 0.3, 1) both';
        }
        const maxTitleLen = 28;
        const displayTitle = (title && title.length > maxTitleLen) ? title.slice(0, maxTitleLen).trim() + '...' : (title || '');

        if (currentSelectedPlaylistName && title === currentSelectedPlaylistName) {
            detailTitle.innerHTML = `
                <span title="${escapeHtml(title)}">${escapeHtml(displayTitle)}</span>
                <span id="playlist-rename-btn" class="playlist-edit-icon" title="Rename Playlist"><i class="fa-solid fa-pen"></i></span>
            `;
            setTimeout(() => {
                const renameBtn = document.getElementById('playlist-rename-btn');
                if (renameBtn) {
                    renameBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        renamePlaylist(title);
                    });
                }
            }, 10);
        } else {
            detailTitle.textContent = displayTitle;
            detailTitle.title = title || '';
        }
        if (detailArtist) {
            if (detailArtist.classList.contains('clickable-artist') && artist) {
                detailArtist.innerHTML = formatArtistLinks(artist);
            } else {
                detailArtist.textContent = artist || "";
            }
        }
        detailMeta.innerHTML = metaText || "";
        detailCover.onerror = function() { this.onerror = null; this.src = DEFAULT_COVER; };
        detailCover.src = coverUrl || DEFAULT_COVER;

        songListContainer.innerHTML = "";
        renderedSongsCount = 0;

        if (currentPlaylist.length === 0) {
            songListContainer.innerHTML = `
                <div class="empty-playlist">
                    <p>No songs in this list</p>
                </div>
              `;
            return;
        }

        // Render first batch of songs
        appendMoreSongs();
    }

    let songListDidLongPress = false;
    let songListTouchTimer = null;
    let songListTouchStartX = 0;
    let songListTouchStartY = 0;
    let songListTouchTargetSong = null;

    function createSongRowElement(song, displayIdx, playlistContext = null, isPlaylistViewOverride = null) {
        if (song.globalIndex === undefined || typeof song.globalIndex !== 'number' || !allSongs[song.globalIndex] || !isSameTrack(allSongs[song.globalIndex], song)) {
            let existingIdx = allSongs.findIndex(s => isSameTrack(s, song));
            if (existingIdx !== -1) {
                song.globalIndex = existingIdx;
            } else {
                const reg = registerSoundCloudTrack(song);
                if (reg && typeof reg.globalIndex === 'number') {
                    song.globalIndex = reg.globalIndex;
                } else {
                    song.globalIndex = allSongs.length;
                    ensureTrackStreamUrl(song);
                    allSongs.push(song);
                }
            }
        }

        const isTrackPlaying = (currentlyPlayingIndex === song.globalIndex);
        const isMobileDevice = isAndroidApp || window.innerWidth <= 900;
        const songDiv = document.createElement('div');
        songDiv.className = `song-item ${isTrackPlaying ? 'playing' : ''}`;
        songDiv.setAttribute('data-global-index', song.globalIndex);
        if (!isMobileDevice) {
            songDiv.style.animation = 'fadeInUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) both';
            songDiv.style.animationDelay = `${((displayIdx - 1) % 20) * 20}ms`;
        }

        songDiv.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            showTrackContextMenu(e, song);
        });

        const isPlaylistView = isPlaylistViewOverride !== null ? isPlaylistViewOverride : (currentSelectedPlaylistName !== null);
        const downloadBtnHTML = (isSoundCloudTrack(song) && !song.isDownloadedLocally)
            ? `<button class="song-action-btn download-btn" title="Download to Library" data-path="${song.path}">
                   <i class="fa-solid fa-download"></i>
               </button>`
            : '';
        const moreBtnHTML = `
            <button class="song-action-btn more-btn" title="More options" data-path="${song.path}">
                <i class="fa-solid fa-ellipsis-vertical"></i>
            </button>
        `;
        const actionButtonHTML = isPlaylistView
            ? `<div class="song-actions">
                   ${downloadBtnHTML}
                   <button class="song-action-btn remove-btn" title="Remove from Playlist" data-path="${song.path}">
                       <i class="fa-solid fa-trash-can"></i>
                   </button>
                   ${moreBtnHTML}
               </div>`
            : `<div class="song-actions">
                   ${downloadBtnHTML}
                   <button class="song-action-btn add-btn" title="Add to Playlist">
                       <i class="fa-solid fa-plus"></i>
                   </button>
                   ${moreBtnHTML}
               </div>`;

        const flacBadgeHTML = getFormatBadgeHTML(song);

        const initialDur = (song.duration && !isNaN(song.duration) && song.duration > 0)
            ? formatTime(song.duration)
            : (durationCache[song.src] || '--:--');

        songDiv.innerHTML = `
            <div class="song-index">
                <span class="song-index-num">${displayIdx}</span>
                <span class="song-index-play"><i class="fa-solid ${isTrackPlaying && isPlaying ? 'fa-volume-high' : 'fa-play'}"></i></span>
            </div>
            <div class="song-main-info">
                <div class="song-title">
                    <span class="song-title-text">${escapeHtml(song.title)}</span>
                    ${flacBadgeHTML}
                </div>
                <div class="song-artist">${formatArtistLinks(song.artist)}</div>
            </div>
            <div class="song-album">${escapeHtml(song.album || '')}</div>
            <div class="song-duration" id="duration-${song.globalIndex}">${initialDur}</div>
            ${actionButtonHTML}
        `;

        songDiv.addEventListener('click', (e) => {
            if (songListDidLongPress) {
                songListDidLongPress = false;
                return;
            }
            if (e.target.closest('.song-actions') || e.target.closest('.action-btn')) return;

            const artistLink = e.target.closest('.artist-link');
            if (artistLink) {
                selectArtistByName(artistLink.dataset.name);
                return;
            }

            if (currentlyPlayingIndex !== -1 && currentlyPlayingIndex === song.globalIndex) {
                if (isPlaying && !bgAudio.paused && !isTrackLoading) {
                    togglePlayPause();
                    return;
                }
                playTrack(song, 0, true);
                return;
            }

            const activeContext = playlistContext || currentPlaylist;
            if (isShuffle) {
                originalQueue = [...activeContext];
                const remainingSongs = activeContext.filter(s => s.globalIndex !== song.globalIndex);
                shuffleArray(remainingSongs);
                playQueue = [song, ...remainingSongs];
                playQueueIndex = 0;
            } else {
                originalQueue = [];
                playQueue = [...activeContext];
                currentPlaylist = [...activeContext];
                playQueueIndex = activeContext.findIndex(s => s.globalIndex === song.globalIndex);
                if (playQueueIndex < 0) playQueueIndex = 0;
            }
            playTrack(song);
        });

        if (isPlaylistView) {
            const removeBtn = songDiv.querySelector('.remove-btn');
            if (removeBtn) {
                removeBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    const pathToRemove = removeBtn.getAttribute('data-path');
                    if (currentSelectedPlaylistName && playlists[currentSelectedPlaylistName]) {
                        playlists[currentSelectedPlaylistName] = playlists[currentSelectedPlaylistName].filter(p => p !== pathToRemove);
                        savePlaylists();
                        selectPlaylist(currentSelectedPlaylistName);
                        renderLibraryPanel();
                    }
                });
            }
        } else {
            const addBtn = songDiv.querySelector('.add-btn');
            if (addBtn) {
                addBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    showAddToPlaylistMenu(addBtn, song);
                });
            }
        }

        const moreBtn = songDiv.querySelector('.more-btn');
        if (moreBtn) {
            moreBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                e.preventDefault();
                showTrackContextMenu(e, song);
            });
        }

        const dlBtn = songDiv.querySelector('.download-btn');
        if (dlBtn) {
            dlBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                e.preventDefault();
                downloadSoundCloudSong(song, dlBtn);
            });
        }

        fetchAudioDuration(song);
        return songDiv;
    }

    function appendMoreSongs() {
        if (renderedSongsCount >= currentPlaylist.length) return;

        const nextBatch = currentPlaylist.slice(renderedSongsCount, renderedSongsCount + SONGS_BATCH_SIZE);

        nextBatch.forEach((song, batchIdx) => {
            const absoluteIdx = renderedSongsCount + batchIdx;
            const songDiv = createSongRowElement(song, absoluteIdx + 1, currentPlaylist);
            songListContainer.appendChild(songDiv);
        });

        renderedSongsCount += nextBatch.length;
        
        // Check if more songs can fit - trigger pagination if container is not yet full and visible
        if (songListContainer && songListContainer.clientHeight > 0 && renderedSongsCount < currentPlaylist.length) {
            setTimeout(() => {
                if (songListContainer && songListContainer.clientHeight > 0 && songListContainer.scrollHeight <= songListContainer.clientHeight + 100) {
                    appendMoreSongs();
                }
            }, 0);
        }
    }

    // =========== PLAYLIST SORTING HANDLER ===========
    if (typeof sortTracks !== 'undefined' && typeof window.riffUI !== 'undefined' && window.riffUI.playlistSort) {
        window.riffUI.playlistSort.addEventListener('change', (e) => {
            const sortMode = e.target.value;
            if (!currentPlaylist || currentPlaylist.length === 0) return;
            
            // Apply sort
            const sortedPlaylist = sortTracks(currentPlaylist, sortMode);
            if (sortedPlaylist && sortedPlaylist.length > 0) {
                currentPlaylist = sortedPlaylist;
                // Re-render playlist with new order
                renderedSongsCount = 0;
                songListContainer.innerHTML = '';
                appendMoreSongs();
            }
        });
    }

    // Scroll and touch listeners for right songs playlist
    if (songListContainer) {
        songListContainer.addEventListener('scroll', () => {
            if (songListTouchTimer) {
                clearTimeout(songListTouchTimer);
                songListTouchTimer = null;
            }
            if (songListContainer.scrollHeight - songListContainer.scrollTop - songListContainer.clientHeight < 60) {
                appendMoreSongs();
            }
        }, { passive: true });

        songListContainer.addEventListener('touchstart', (e) => {
            if (e.touches.length !== 1) return;
            songListDidLongPress = false;
            const songDiv = e.target.closest('.song-item');
            if (!songDiv) return;
            if (e.target.closest('.song-actions') || e.target.closest('.action-btn')) return;

            const globalIdx = parseInt(songDiv.getAttribute('data-global-index'), 10);
            if (isNaN(globalIdx) || !allSongs[globalIdx]) return;
            songListTouchTargetSong = allSongs[globalIdx];

            songListTouchStartX = e.touches[0].clientX;
            songListTouchStartY = e.touches[0].clientY;

            if (songListTouchTimer) clearTimeout(songListTouchTimer);
            songListTouchTimer = setTimeout(() => {
                songListDidLongPress = true;
                if (songListTouchTargetSong) {
                    showTrackContextMenu({
                        clientX: songListTouchStartX,
                        clientY: songListTouchStartY,
                        preventDefault: () => {}
                    }, songListTouchTargetSong);
                }
                songListTouchTimer = null;
            }, 500);
        }, { passive: true });

        songListContainer.addEventListener('touchmove', (e) => {
            if (!songListTouchTimer) return;
            const dx = Math.abs(e.touches[0].clientX - songListTouchStartX);
            const dy = Math.abs(e.touches[0].clientY - songListTouchStartY);
            if (dx > 12 || dy > 12) {
                clearTimeout(songListTouchTimer);
                songListTouchTimer = null;
            }
        }, { passive: true });

        songListContainer.addEventListener('touchend', () => {
            if (songListTouchTimer) {
                clearTimeout(songListTouchTimer);
                songListTouchTimer = null;
            }
        }, { passive: true });

        songListContainer.addEventListener('touchcancel', () => {
            if (songListTouchTimer) {
                clearTimeout(songListTouchTimer);
                songListTouchTimer = null;
            }
        }, { passive: true });
    }

    // Background duration fetch to prevent tags reading latency
    const durationCache = {};
    function fetchAudioDuration(song) {
        if (!song) return;
        const id = `duration-${song.globalIndex}`;
        if (song.duration && !isNaN(song.duration) && Number(song.duration) > 0) {
            const formatted = formatTime(Number(song.duration));
            durationCache[song.src] = formatted;
            const el = document.getElementById(id);
            if (el) el.textContent = formatted;
            return;
        }

        const cached = durationCache[song.src];
        if (cached) {
            const el = document.getElementById(id);
            if (el) el.textContent = cached;
            return;
        }

        // On Android, durations are scanned natively; avoid heavy new Audio() instances
        if (isAndroidApp || window.AndroidBridge) return;

        // Never open audio streams for SoundCloud tracks to fetch duration
        if (isSoundCloudTrack(song) || (song.path && song.path.startsWith('soundcloud:'))) {
            return;
        }

        // For local tracks without metadata duration: load safely with cleanup
        const tempAudio = new Audio();
        tempAudio.preload = 'metadata';
        tempAudio.src = song.src;
        tempAudio.addEventListener('loadedmetadata', () => {
            const formatted = formatTime(tempAudio.duration);
            durationCache[song.src] = formatted;
            const el = document.getElementById(id);
            if (el) el.textContent = formatted;
            tempAudio.src = "";
        }, { once: true });
        tempAudio.addEventListener('error', () => {
            tempAudio.src = "";
        }, { once: true });
    }

    // ==========================================
    // DISCORD RICH PRESENCE INTEGRATION HELPERS
    // ==========================================
    async function syncDiscordRpcStatus() {
        if (isAndroidApp || window.AndroidBridge) return;
        try {
            const res = await fetch('/api/discord-rpc/status');
            if (!res.ok) return;
            const status = await res.json();
            
            const toggleRpc = document.getElementById('toggle-discord-rpc');
            const togglePaused = document.getElementById('toggle-discord-show-paused');
            const statusDot = document.getElementById('discord-status-dot');
            const statusMsg = document.getElementById('discord-status-msg');
            const lastFmInput = document.getElementById('lastfm-api-key-input');

            if (toggleRpc) toggleRpc.checked = status.enabled;
            if (togglePaused) togglePaused.checked = status.showPaused;
            if (lastFmInput && !lastFmInput.value && status.lastFmApiKey) {
                lastFmInput.value = status.lastFmApiKey;
            }

            if (statusDot && statusMsg) {
                statusDot.className = 'discord-status-dot';
                if (!status.enabled) {
                    statusDot.classList.add('disabled');
                    statusMsg.textContent = 'Disabled in settings';
                } else if (status.isConnected) {
                    statusDot.classList.add('connected');
                    const uname = status.user ? status.user.username : 'Active';
                    statusMsg.textContent = `Connected as @${uname}`;
                } else if (status.isConnecting) {
                    statusDot.classList.add('connecting');
                    statusMsg.textContent = 'Connecting to Discord...';
                } else {
                    statusDot.classList.add('disconnected');
                    statusMsg.textContent = 'Discord not detected';
                }
            }
        } catch (e) {
            // Server might be busy or restarting
        }
    }

    let lastDiscordRpcSendTime = 0;
    let lastDiscordRpcSentPos = 0;
    let lastDiscordRpcTrackKey = '';
    let discordRpcThrottleTimer = null;
    let pendingDiscordRpcSong = null;
    let pendingDiscordRpcPlaying = null;

    async function sendDiscordRpcActivity(song, isPlayingState, force = false) {
        if (isAndroidApp || window.AndroidBridge) return;
        if (!song) return;

        const now = Date.now();
        const playing = isPlayingState !== undefined ? isPlayingState : isPlaying;
        const trackKey = (song.id || song.path || song.title || '') + ':' + (playing ? '1' : '0');

        // Throttle to avoid flooding Discord if called too frequently, unless forced or state changed
        if (!force && lastDiscordRpcTrackKey === trackKey && now - lastDiscordRpcSendTime < 1500) {
            pendingDiscordRpcSong = song;
            pendingDiscordRpcPlaying = playing;
            if (!discordRpcThrottleTimer) {
                discordRpcThrottleTimer = setTimeout(() => {
                    discordRpcThrottleTimer = null;
                    if (pendingDiscordRpcSong) {
                        sendDiscordRpcActivity(pendingDiscordRpcSong, pendingDiscordRpcPlaying, true);
                    }
                }, 1500 - (now - lastDiscordRpcSendTime));
            }
            return;
        }

        if (discordRpcThrottleTimer) {
            clearTimeout(discordRpcThrottleTimer);
            discordRpcThrottleTimer = null;
        }

        try {
            const title = song.title || song.name || 'Unknown Track';
            const artist = song.artist || 'Unknown Artist';
            const album = song.album || '';
            const duration = (!isNaN(bgAudio.duration) && bgAudio.duration > 0) ? bgAudio.duration : 0;
            const currentTime = (!isNaN(bgAudio.currentTime) && bgAudio.currentTime >= 0) ? bgAudio.currentTime : 0;

            let coverUrl = (typeof song.cover === 'string' && song.cover.startsWith('http')) ? song.cover : '';
            if (!coverUrl && isSoundCloudTrack(song)) {
                const cached = soundCloudTracksCache.get(song.path);
                if (cached && cached.cover && cached.cover.startsWith('http')) {
                    coverUrl = cached.cover;
                }
            }
            if (coverUrl && coverUrl.includes('sndcdn.com')) {
                coverUrl = coverUrl.replace(/-large\./, '-t500x500.').replace(/-t[0-9]+x[0-9]+\./, '-t500x500.');
            }
            const permalink = song.permalinkUrl || song.permalink || '';

            lastDiscordRpcSendTime = Date.now();
            lastDiscordRpcSentPos = currentTime;
            lastDiscordRpcTrackKey = trackKey;

            await fetch('/api/discord-rpc/activity', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: title,
                    artist: artist,
                    album: album,
                    duration: duration,
                    currentTime: currentTime,
                    isPlaying: playing,
                    coverUrl: coverUrl,
                    permalink: permalink
                })
            });
        } catch (e) {
            console.error('[Discord RPC] send activity failed:', e);
        }
    }

    async function clearDiscordRpcActivity() {
        try {
            await fetch('/api/discord-rpc/clear', { method: 'POST' });
        } catch (e) {}
    }

    // ==========================================
    // 11. AUDIO CONTROLS & EVENT BINDINGS
    // ==========================================

    let isTrackLoading = false;

    function setIsTrackLoading(loading) {
        const val = !!loading;
        if (isTrackLoading === val) return;
        isTrackLoading = val;
        if (window.MoonPlayer && typeof window.MoonPlayer.emit === 'function') {
            window.MoonPlayer.emit('loadingStateChange', isTrackLoading);
        }
    }

    // ---------------------------------------------------------------
    // Cross-fade volume handling
    // ---------------------------------------------------------------
    // playTrack() starts the incoming track at volume 0, then ramps it up. The
    // ramp used to live only inside playTrack's play().then() success branch,
    // so any other play path (the AbortError retry on a src swap, resuming
    // through the play button) left the element silent at volume 0 until the
    // user touched the volume slider. Track the pending target here and flush
    // it from the audio element's own 'playing' event, which every play path
    // goes through.
    let pendingCrossfadeIn = null;

    function stopCrossfadeRamp() {
        if (crossfadeIntervalId) {
            clearInterval(crossfadeIntervalId);
            crossfadeIntervalId = null;
        }
    }

    function rampVolumeTo(target) {
        stopCrossfadeRamp();
        const to = Math.max(0, Math.min(1, target));
        const from = bgAudio.volume;
        if (to <= 0) {
            bgAudio.volume = 0;
            return;
        }
        const stepMs = 50;
        const steps = Math.max(1, Math.round((crossfadeDuration * 1000) / stepMs));
        let step = 0;
        crossfadeIntervalId = setInterval(() => {
            step += 1;
            if (step >= steps) {
                stopCrossfadeRamp();
                bgAudio.volume = to;
            } else {
                bgAudio.volume = from + (to - from) * (step / steps);
            }
        }, stepMs);
    }

    // Called by every play path; safe to call repeatedly.
    function flushCrossfadeIn() {
        if (pendingCrossfadeIn === null) return null;
        const target = pendingCrossfadeIn;
        pendingCrossfadeIn = null;
        rampVolumeTo(target);
        return target;
    }

    if (bgAudio) {
        bgAudio.addEventListener('playing', () => {
            const target = flushCrossfadeIn();
            if (target === null || target <= 0) return;
            // Safety net: never leave a playing track stuck at volume 0 if the
            // ramp got cancelled by a pause/seek in the same tick.
            setTimeout(() => {
                if (!bgAudio.paused && bgAudio.volume === 0) bgAudio.volume = target;
            }, crossfadeDuration * 1000 + 400);
        });
        bgAudio.addEventListener('pause', () => {
            // A pause mid-ramp should not keep the volume at an intermediate
            // value; the next play flushes the pending ramp again.
            if (pendingCrossfadeIn === null) stopCrossfadeRamp();
        });
    }


    function playTrack(target, animateDirection = 0, forceReload = false) {
        let song;
        let globalIdx;

        if (typeof target === 'object' && target !== null) {
            song = target;
            let existingIdx = -1;
            if (typeof target.globalIndex === 'number' && allSongs[target.globalIndex] &&
                (allSongs[target.globalIndex].path === target.path || isSameTrack(allSongs[target.globalIndex], target))) {
                existingIdx = target.globalIndex;
            } else {
                existingIdx = allSongs.findIndex(s => isSameTrack(s, song));
            }

            if (existingIdx !== -1) {
                globalIdx = existingIdx;
                song = allSongs[globalIdx];
            } else {
                const isLocal = !!(song.path && !song.path.startsWith('soundcloud:') && !song.isSoundCloud && song.source !== 'soundcloud');
                if (isLocal) {
                    song.globalIndex = allSongs.length;
                    ensureTrackStreamUrl(song);
                    allSongs.push(song);
                    globalIdx = song.globalIndex;
                } else {
                    const reg = registerSoundCloudTrack(song);
                    if (reg && typeof reg.globalIndex === 'number') {
                        song = reg;
                        globalIdx = reg.globalIndex;
                    } else {
                        song.globalIndex = allSongs.length;
                        ensureTrackStreamUrl(song);
                        allSongs.push(song);
                        globalIdx = song.globalIndex;
                    }
                }
            }
        } else if (typeof target === 'number' && !isNaN(target) && target >= 0 && target < allSongs.length) {
            globalIdx = target;
            song = allSongs[globalIdx];
        } else {
            console.warn('[playTrack] Invalid track target:', target);
            return;
        }

        if (!song) return;

        // Ensure stream / src url exists
        ensureTrackStreamUrl(song);
        if (allSongs[globalIdx] && !allSongs[globalIdx].src) {
            allSongs[globalIdx].src = song.src;
        }

        currentlyPlayingIndex = globalIdx;
        setIsTrackLoading(true);

        // Ensure playQueue and index are in sync with what is being played
        if (playQueue.length === 0 || !playQueue.some(s => s.globalIndex === globalIdx)) {
            const baseQueue = currentPlaylist.length > 0 && currentPlaylist.some(s => s.globalIndex === globalIdx)
                ? [...currentPlaylist]
                : [...allSongs];

            if (isShuffle) {
                originalQueue = [...baseQueue];
                const clickedIdx = baseQueue.findIndex(s => s.globalIndex === globalIdx);
                const clickedSong = baseQueue[clickedIdx] || song;
                const remainingSongs = baseQueue.filter((_, idx) => idx !== clickedIdx);
                shuffleArray(remainingSongs);
                playQueue = [clickedSong, ...remainingSongs];
                playQueueIndex = 0;
            } else {
                originalQueue = [];
                playQueue = [...baseQueue];
                playQueueIndex = playQueue.findIndex(s => s.globalIndex === globalIdx);
                if (playQueueIndex < 0) playQueueIndex = 0;
            }
        } else {
            playQueueIndex = playQueue.findIndex(s => s.globalIndex === globalIdx);
            if (playQueueIndex < 0) playQueueIndex = 0;
        }

        // Init audio context on user action
        initAudioContext();
        if (audioContext && audioContext.state === 'suspended') {
            audioContext.resume();
        }

        // Cross-fade fade-out of current playing track (only for local audio to avoid extra streams)
        if (isCrossfadeEnabled && bgAudio.src && !bgAudio.paused && bgAudio.currentTime > 0 && !isSoundCloudTrack(song)) {
            const fadeAudio = new Audio();
            fadeAudio.src = bgAudio.src;
            fadeAudio.currentTime = bgAudio.currentTime;
            fadeAudio.volume = bgAudio.volume;
            
            fadeAudio.play().then(() => {
                const fadeInterval = 50; // ms
                const fadeSteps = (crossfadeDuration * 1000) / fadeInterval;
                let currentStep = 0;
                const initialVolume = fadeAudio.volume;
                
                const intervalId = setInterval(() => {
                    currentStep++;
                    const volume = initialVolume * (1 - (currentStep / fadeSteps));
                    if (volume <= 0 || isNaN(volume)) {
                        clearInterval(intervalId);
                        fadeAudio.pause();
                        fadeAudio.remove();
                    } else {
                        fadeAudio.volume = volume;
                    }
                }, fadeInterval);
            }).catch(e => {
                console.log("FadeAudio play failed", e);
                fadeAudio.remove();
            });
        }

        isCrossfadingTriggered = false;
        if (crossfadeIntervalId) {
            clearInterval(crossfadeIntervalId);
            crossfadeIntervalId = null;
        }

        // Reset times and progress slider immediately
        progressSlider.value = 0;
        progressSlider.style.setProperty('--value', '0%');
        currentTimeEl.textContent = '00:00';
        totalTimeEl.textContent = (song.duration && !isNaN(song.duration) && song.duration > 0) ? formatTime(song.duration) : '--:--';

        // Provide immediate visual feedback that track is loading
        playIcon.className = 'fa-solid fa-spinner fa-spin';
        updateHighlighting();

        // Set source and play (cache-busting timestamp for remote SoundCloud streams only; NEVER strip query on local tracks)
        const isRemoteSoundCloud = (song.path && song.path.startsWith('soundcloud:')) ||
                                   (song.src && song.src.includes('/api/soundcloud/stream/')) ||
                                   (!song.path && isSoundCloudTrack(song));

        const targetSrc = isRemoteSoundCloud ? `${(song.src || '').split('?')[0]}?t=${Date.now()}` : (song.src || '');
        const currentAbsoluteSrc = bgAudio.src || '';
        const targetAbsoluteSrc = targetSrc.startsWith('http') ? targetSrc : (window.location.origin + targetSrc);
        const isSameSource = Boolean(currentAbsoluteSrc && targetAbsoluteSrc && (currentAbsoluteSrc === targetAbsoluteSrc));

        if (isSameSource) {
            try {
                bgAudio.currentTime = 0;
            } catch (e) {}
        } else {
            if (!bgAudio.paused) {
                try { bgAudio.pause(); } catch (e) {}
            }
            try {
                bgAudio.currentTime = 0;
            } catch (e) {}
            bgAudio.src = targetSrc;
        }
        bgAudio.loop = false;

        // If crossfade, start new audio at 0 volume and let the 'playing'
        // handler ramp it up once playback really starts.
        const targetVol = parseFloat(volumeSlider.value);
        if (isCrossfadeEnabled) {
            pendingCrossfadeIn = isNaN(targetVol) ? 0.5 : targetVol;
            bgAudio.volume = 0;
        } else {
            pendingCrossfadeIn = null;
            bgAudio.volume = isNaN(targetVol) ? 0.5 : targetVol;
        }

        const miniTrackTitleEl = document.getElementById('mini-track-title');
        if (miniTrackTitleEl) {
            const miniFlacBadgeHTML = getFormatBadgeHTML(song, 'flac-badge-mini');
            miniTrackTitleEl.innerHTML = `<span class="mini-track-title-text">${escapeHtml(song.title)}</span>${miniFlacBadgeHTML}`;
        }
        const miniCoverEl = document.getElementById('mini-cover');
        if (miniCoverEl) {
            miniCoverEl.onerror = function() { this.onerror = null; this.src = DEFAULT_COVER; };
            miniCoverEl.src = song.cover || DEFAULT_COVER;
        }
        
        // Dynamic Island Cover transition animation
        const coversContainer = document.querySelector('.island-expanded .covers-container');
        const currentCoverWrapper = document.getElementById('current-cover-wrapper');
        const nextCoverSrc = song.cover || DEFAULT_COVER;

        if (animateDirection !== 0 && coversContainer) {
            const newWrapper = document.createElement('div');
            newWrapper.className = 'cover-wrapper';
            newWrapper.style.transform = `translateX(${animateDirection * 100}px)`;
            newWrapper.style.opacity = '0';

            const newImg = document.createElement('img');
            newImg.onerror = function() { this.onerror = null; this.src = DEFAULT_COVER; };
            newImg.src = nextCoverSrc;
            newImg.alt = 'Track Cover';
            newImg.className = 'track-cover spinning';
            newImg.id = 'track-cover';
            
            newWrapper.appendChild(newImg);
            coversContainer.appendChild(newWrapper);

            if (currentCoverWrapper) {
                const oldWrapper = currentCoverWrapper;
                const oldImg = oldWrapper.querySelector('.track-cover');
                if (oldImg) oldImg.removeAttribute('id');
                oldWrapper.removeAttribute('id');
                
                oldWrapper.style.transform = `translateX(${-animateDirection * 100}px)`;
                oldWrapper.style.opacity = '0';
                setTimeout(() => {
                    if (oldWrapper.parentNode) oldWrapper.parentNode.removeChild(oldWrapper);
                }, 500);
            }

            void newWrapper.offsetWidth; // trigger reflow
            newWrapper.style.transform = 'translateX(0)';
            newWrapper.style.opacity = '1';
            newWrapper.id = 'current-cover-wrapper';
        } else {
            const trackCover = document.getElementById('track-cover');
            if (trackCover) {
                trackCover.onerror = function() { this.onerror = null; this.src = DEFAULT_COVER; };
                trackCover.src = nextCoverSrc;
            }
        }

        const trackTitleEl = document.getElementById('track-title');
        if (trackTitleEl) {
            const flacBadgeHTML = getFormatBadgeHTML(song);
            trackTitleEl.innerHTML = `<span class="track-title-text">${escapeHtml(song.title)}</span>${flacBadgeHTML}`;
        }
        document.getElementById('track-artist').innerHTML = formatArtistLinks(song.artist);
        updateLikeButtonState();
        
        // Update Media Session Metadata
        updateMediaSessionMetadata(song);
        if (window.MoonPlayer) window.MoonPlayer.emit('trackChange', song);
        if (!window._playbackHistory) window._playbackHistory = [];
        if (song && !window._playbackHistory.some(h => (h.id && h.id === song.id) || (h.path && h.path === song.path))) {
            window._playbackHistory.unshift(song);
            if (window._playbackHistory.length > 50) window._playbackHistory.pop();
        }
        if (window.syncAndroidPlayback) {
            syncAndroidPlayback(song, 'playing');
        }

        // Background preload next track if it is SoundCloud
        try {
            const nextTrack = playQueue && playQueue[playQueueIndex + 1];
            if (nextTrack && isSoundCloudTrack(nextTrack) && nextTrack.id) {
                fetch('/api/soundcloud/preload/' + nextTrack.id).catch(() => {});
            }
        } catch (e) {}

        // Fetch cover from server / Last.fm if track has no embedded picture
        if (!song.cover || song.cover === DEFAULT_COVER) {
            fetch(`/api/cover-art?title=${encodeURIComponent(song.title || '')}&artist=${encodeURIComponent(song.artist || '')}&album=${encodeURIComponent(song.album || '')}`)
                .then(r => r.json())
                .then(data => {
                    if (data.success && data.coverUrl && data.coverUrl !== DEFAULT_COVER && !data.coverUrl.includes('assets/icon.png')) {
                        song.cover = data.coverUrl;
                        if (currentlyPlayingIndex === globalIdx) {
                            const miniCover = document.getElementById('mini-cover');
                            if (miniCover) miniCover.src = data.coverUrl;
                            const trackCover = document.getElementById('track-cover');
                            if (trackCover) trackCover.src = data.coverUrl;
                            updateMediaSessionMetadata(song);
                            sendDiscordRpcActivity(song, isPlaying);
                        }
                    }
                })
                .catch(() => {});
        }

        // Load lyrics
        loadLyrics(song);

        // Update Dynamic Island Queue
        if (typeof updateIslandQueue === 'function') {
            updateIslandQueue();
        }

        // Watchdog timeout to release loading lock if playback hangs
        if (window._trackLoadingTimeout) {
            clearTimeout(window._trackLoadingTimeout);
            window._trackLoadingTimeout = null;
        }
        window._trackLoadingTimeout = setTimeout(() => {
            if (isTrackLoading && currentlyPlayingIndex === globalIdx) {
                console.warn('[playTrack] Loading watchdog timeout reached, resetting loading lock');
                setIsTrackLoading(false);
                if (!bgAudio.paused) {
                    isPlaying = true;
                    playIcon.className = 'fa-solid fa-pause';
                    if (window.MoonPlayer) window.MoonPlayer.emit('playStateChange', true);
                } else {
                    isPlaying = false;
                    playIcon.className = 'fa-solid fa-play';
                    if (window.MoonPlayer) window.MoonPlayer.emit('playStateChange', false);
                }
                updateHighlighting();
            }
        }, 6000);

        const executePlay = () => {
            const playPromise = bgAudio.play();
            if (playPromise !== undefined) {
                playPromise.then(() => {
                    if (window._trackLoadingTimeout) {
                        clearTimeout(window._trackLoadingTimeout);
                        window._trackLoadingTimeout = null;
                    }
                    if (currentlyPlayingIndex !== globalIdx) return;
                    setIsTrackLoading(false);
                    isPlaying = true;
                    playIcon.className = 'fa-solid fa-pause';
                    if (window.MoonPlayer) window.MoonPlayer.emit('playStateChange', true);
                    setCoverAnimationState(true);
                    updateMediaSessionPlaybackState('playing');
                    sendDiscordRpcActivity(song, true);
                    
                    // Ramp the incoming track up from 0 (crossfade). Idempotent:
                    // the element's own 'playing' listener may already have
                    // started it, in which case this is a no-op.
                    flushCrossfadeIn();

                    // Re-render views to highlight currently playing item
                    updateHighlighting();
                }).catch(err => {
                    if (err.name === 'AbortError') {
                        console.log("[playTrack] Playback aborted. If this track is still selected, recovering cleanly...");
                        if (currentlyPlayingIndex === globalIdx) {
                            const retryPlay = () => {
                                if (currentlyPlayingIndex === globalIdx && bgAudio) {
                                    bgAudio.play().then(() => {
                                        if (window._trackLoadingTimeout) {
                                            clearTimeout(window._trackLoadingTimeout);
                                            window._trackLoadingTimeout = null;
                                        }
                                        setIsTrackLoading(false);
                                        isPlaying = true;
                                        playIcon.className = 'fa-solid fa-pause';
                                        if (window.MoonPlayer) window.MoonPlayer.emit('playStateChange', true);
                                        updateHighlighting();
                                    }).catch(retryErr => {
                                        console.warn("[playTrack] Play retry failed:", retryErr);
                                        if (currentlyPlayingIndex === globalIdx) {
                                            setIsTrackLoading(false);
                                            isPlaying = false;
                                            playIcon.className = 'fa-solid fa-play';
                                            if (window.MoonPlayer) window.MoonPlayer.emit('playStateChange', false);
                                            updateHighlighting();
                                        }
                                    });
                                }
                            };
                            if (bgAudio.readyState >= 2) {
                                setTimeout(retryPlay, 60);
                            } else {
                                bgAudio.addEventListener('canplay', retryPlay, { once: true });
                                setTimeout(retryPlay, 400);
                            }
                        }
                        return;
                    }
                    console.error("Audio playback error:", err);
                    if (window._trackLoadingTimeout) {
                        clearTimeout(window._trackLoadingTimeout);
                        window._trackLoadingTimeout = null;
                    }
                    if (currentlyPlayingIndex === globalIdx) {
                        setIsTrackLoading(false);
                        isPlaying = false;
                        playIcon.className = 'fa-solid fa-play';
                        if (window.MoonPlayer) window.MoonPlayer.emit('playStateChange', false);
                        setCoverAnimationState(false);
                        updateMediaSessionPlaybackState('paused');
                        sendDiscordRpcActivity(song, false);
                        updateHighlighting();
                    }
                });
            }
        };

        executePlay();
    }

    function togglePlayPause() {
        if (playBtn) playBtn.click();
    }

    function updateHighlighting() {
        // Highlight in left side panel if search results contain it (supports song & soundcloud)
        const resultItems = document.querySelectorAll('.result-item[data-global-index]');
        resultItems.forEach(itemEl => {
            const gIdx = parseInt(itemEl.getAttribute('data-global-index'), 10);
            const overlayIcon = itemEl.querySelector('.result-play-overlay i');
            if (gIdx === currentlyPlayingIndex) {
                itemEl.classList.add('active');
                if (isTrackLoading) {
                    itemEl.classList.add('playing');
                    if (overlayIcon) overlayIcon.className = 'fa-solid fa-spinner fa-spin';
                } else if (isPlaying) {
                    itemEl.classList.add('playing');
                    if (overlayIcon) overlayIcon.className = 'fa-solid fa-pause';
                } else {
                    itemEl.classList.remove('playing');
                    if (overlayIcon) overlayIcon.className = 'fa-solid fa-play';
                }
            } else {
                itemEl.classList.remove('active', 'playing');
                if (overlayIcon) overlayIcon.className = 'fa-solid fa-play';
            }
        });

        // Highlight in right playlist
        const songItems = document.querySelectorAll('.song-item');
        currentPlaylist.forEach((song, idx) => {
            const isPlayingSong = (song.globalIndex === currentlyPlayingIndex);
            const itemEl = songItems[idx];
            if (itemEl) {
                const iconEl = itemEl.querySelector('.song-index-play i');
                if (isPlayingSong) {
                    itemEl.classList.add('playing');
                    if (iconEl) {
                        if (isTrackLoading) {
                            iconEl.className = 'fa-solid fa-spinner fa-spin';
                        } else if (isPlaying) {
                            iconEl.className = 'fa-solid fa-volume-high';
                        } else {
                            iconEl.className = 'fa-solid fa-play';
                        }
                    }
                } else {
                    itemEl.classList.remove('playing');
                    if (iconEl) {
                        iconEl.className = 'fa-solid fa-play';
                    }
                }
            }
        });
    }

    // Playback Toggle Click
    playBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        
        if (allSongs.length === 0) return;

        if (currentlyPlayingIndex === -1) {
            // Play first song
            playTrack(0);
            return;
        }

        if (isTrackLoading) {
            // User clicked pause while track is still buffering/loading
            if (window._trackLoadingTimeout) {
                clearTimeout(window._trackLoadingTimeout);
                window._trackLoadingTimeout = null;
            }
            bgAudio.pause();
            setIsTrackLoading(false);
            isPlaying = false;
            playIcon.className = 'fa-solid fa-play';
            if (window.MoonPlayer) window.MoonPlayer.emit('playStateChange', false);
            setCoverAnimationState(false);
            updateMediaSessionPlaybackState('paused');
            updateHighlighting();
            return;
        }

        initAudioContext();
        if (audioContext && audioContext.state === 'suspended') {
            audioContext.resume();
        }

        if (isPlaying) {
            if (crossfadeIntervalId) {
                clearInterval(crossfadeIntervalId);
                crossfadeIntervalId = null;
                bgAudio.volume = parseFloat(volumeSlider.value);
            }
            bgAudio.pause();
            playIcon.className = 'fa-solid fa-play';
            setCoverAnimationState(false);
            isPlaying = false;
            if (window.MoonPlayer) window.MoonPlayer.emit('playStateChange', false);
            updateMediaSessionPlaybackState('paused');
            sendDiscordRpcActivity(allSongs[currentlyPlayingIndex], false);
        } else {
            if (crossfadeIntervalId) {
                clearInterval(crossfadeIntervalId);
                crossfadeIntervalId = null;
            }

            // If audio element is in an error, unready, or stalled state, reload via playTrack
            if (bgAudio.error || bgAudio.networkState === HTMLMediaElement.NETWORK_NO_SOURCE || (bgAudio.readyState === 0 && !bgAudio.currentTime)) {
                console.log('[playBtn] Audio element in faulted or unready state, reloading track via playTrack');
                playTrack(currentlyPlayingIndex, 0, true);
                return;
            }

            bgAudio.play().then(() => {
                playIcon.className = 'fa-solid fa-pause';
                setCoverAnimationState(true);
                isPlaying = true;
                if (window.MoonPlayer) window.MoonPlayer.emit('playStateChange', true);
                updateMediaSessionPlaybackState('playing');
                sendDiscordRpcActivity(allSongs[currentlyPlayingIndex], true);
            }).catch(err => {
                console.warn('[playBtn] Unpause play() failed, recovering via playTrack:', err.message);
                playTrack(currentlyPlayingIndex, 0, true);
            });
        }
        updateHighlighting();
    });

    // Mute controls
    let lastVolume = 0.5;
    function setVolume(val) {
        // A manual volume change overrides any in-flight cross-fade ramp.
        pendingCrossfadeIn = null;
        stopCrossfadeRamp();
        bgAudio.volume = val;
        volumeSlider.value = val;
        volumeSlider.style.setProperty('--value', `${val * 100}%`);
        localStorage.setItem('moonplayer_volume', val);

        if (val === 0) {
            muteIcon.className = 'fa-solid fa-volume-xmark fa-fw';
        } else if (val <= 0.33) {
            muteIcon.className = 'fa-solid fa-volume-off fa-fw';
        } else if (val <= 0.66) {
            muteIcon.className = 'fa-solid fa-volume-low fa-fw';
        } else {
            muteIcon.className = 'fa-solid fa-volume-high fa-fw';
        }
        if (window.MoonPlayer) {
            window.MoonPlayer.emit('volumeChange', { volume: val, muted: bgAudio.muted });
        }
    }

    // Restore saved volume
    const savedVolume = localStorage.getItem('moonplayer_volume');
    if (savedVolume !== null) {
        setVolume(parseFloat(savedVolume));
    } else {
        setVolume(0.5);
    }

    volumeSlider.addEventListener('input', (e) => {
        if (crossfadeIntervalId) {
            clearInterval(crossfadeIntervalId);
            crossfadeIntervalId = null;
        }
        setVolume(parseFloat(e.target.value));
    });

    muteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (crossfadeIntervalId) {
            clearInterval(crossfadeIntervalId);
            crossfadeIntervalId = null;
        }
        if (bgAudio.volume > 0) {
            lastVolume = bgAudio.volume;
            setVolume(0);
        } else {
            setVolume(lastVolume || 0.5);
        }
    });

    // Shuffle & Loop toggles
    shuffleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        isShuffle = !isShuffle;
        shuffleBtn.classList.toggle('active', isShuffle);

        if (playQueue.length === 0) return;

        if (isShuffle) {
            // Turning Shuffle ON: save original order and shuffle the rest
            originalQueue = [...playQueue];
            const currentSong = playQueue[playQueueIndex];
            
            // Shuffle all songs in playQueue
            const remainingSongs = playQueue.filter((_, idx) => idx !== playQueueIndex);
            shuffleArray(remainingSongs);

            // Shuffled queue starts with currently playing song, followed by the rest
            playQueue = [currentSong, ...remainingSongs];
            playQueueIndex = 0;
        } else {
            // Turning Shuffle OFF: restore original order and find current song index
            if (originalQueue.length > 0) {
                const currentSong = playQueue[playQueueIndex];
                playQueue = [...originalQueue];
                playQueueIndex = playQueue.findIndex(s => s.globalIndex === currentSong.globalIndex);
            }
        }
        updateIslandQueue();
    });

    function shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
    }

    loopBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (isLoop === 'none') {
            isLoop = 'all';
            loopBtn.classList.add('active');
            loopBtn.innerHTML = '<i class="fa-solid fa-repeat"></i>';
        } else if (isLoop === 'all') {
            isLoop = 'one';
            loopBtn.classList.add('active');
            loopBtn.style.position = 'relative';
            loopBtn.innerHTML = '<i class="fa-solid fa-repeat"></i><span class="loop-one-badge" style="font-size: 8px; font-weight: 700; position: absolute; top: -1px; right: -1px; background: var(--accent); color: #000000; border-radius: 50%; width: 11px; height: 11px; display: flex; align-items: center; justify-content: center; border: 1px solid #000000; transform: scale(0.95);">1</span>';
        } else {
            isLoop = 'none';
            loopBtn.classList.remove('active');
            loopBtn.innerHTML = '<i class="fa-solid fa-repeat"></i>';
        }
        if (bgAudio) bgAudio.loop = false;
        updateIslandQueue();
        if (window.MoonPlayer) window.MoonPlayer.emit('repeatChange', isLoop);
        if (allSongs[currentlyPlayingIndex]) {
            sendDiscordRpcActivity(allSongs[currentlyPlayingIndex], isPlaying);
        }
    });

    async function toggleTrackLike(song) {
        if (!song) return;

        if (isSoundCloudTrack(song)) {
            const scId = String(song.id || extractSoundCloudId(song.path) || '');
            if (!scId) {
                if (typeof showToast === 'function') showToast('This SoundCloud track has no id');
                return;
            }
            const willBeLiked = !scLikedIds.has(scId);
            if (willBeLiked) scLikedIds.add(scId); else scLikedIds.delete(scId);
            saveScLikedIds();
            updateLikeButtonState();
            if (window.MoonPlayer) window.MoonPlayer.emit('likedChange', song);
            try {
                const res = willBeLiked
                    ? await fetch('/api/soundcloud/like', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ trackId: scId })
                    })
                    : await fetch(`/api/soundcloud/like/${encodeURIComponent(scId)}`, { method: 'DELETE' });
                const d = await res.json().catch(() => ({}));
                if (!res.ok || d.success === false) throw new Error(d.error || `SoundCloud ${res.status}`);
                if (typeof showToast === 'function') showToast(willBeLiked ? 'Liked on SoundCloud' : 'Unliked on SoundCloud');
                refreshSoundCloudHome();
            } catch (err) {
                if (willBeLiked) scLikedIds.delete(scId); else scLikedIds.add(scId);
                saveScLikedIds();
                updateLikeButtonState();
                if (window.MoonPlayer) window.MoonPlayer.emit('likedChange', song);
                const cachedSc = (typeof soundCloudTracksCache !== 'undefined' && song.path) ? soundCloudTracksCache.get(song.path) : null;
                const scUrl = song.permalinkUrl || song.permalink_url || song.permalink || (cachedSc && (cachedSc.permalinkUrl || cachedSc.permalink_url || cachedSc.permalink)) || '';
                let copied = false;
                if (scUrl && scUrl.startsWith('http')) {
                    try {
                        if (navigator.clipboard && navigator.clipboard.writeText) {
                            await navigator.clipboard.writeText(scUrl);
                            copied = true;
                        } else {
                            const ta = document.createElement('textarea');
                            ta.value = scUrl;
                            ta.style.position = 'fixed';
                            ta.style.opacity = '0';
                            document.body.appendChild(ta);
                            ta.select();
                            copied = document.execCommand('copy');
                            document.body.removeChild(ta);
                        }
                    } catch (_) {}
                }
                if (typeof showToast === 'function') {
                    showToast(copied ? 'SoundCloud blocked like — track link copied to clipboard' : (err.message || 'SoundCloud like failed'));
                }
            }
            return;
        }

        if (!playlists['Liked']) playlists['Liked'] = [];
        const targetPath = song.path;
        if (!targetPath) return;

        const isCurrentlyLiked = playlists['Liked'].includes(targetPath);
        if (isCurrentlyLiked) {
            playlists['Liked'] = playlists['Liked'].filter(p => p !== targetPath);
        } else {
            playlists['Liked'].push(targetPath);
        }
        savePlaylists();
        updateLikeButtonState();
        if (window.MoonPlayer) {
            window.MoonPlayer.emit('likedChange', song);
            window.MoonPlayer.emit('playlistsChange', playlists);
        }

        if (currentSelectedPlaylistName === 'Liked') selectPlaylist('Liked');
        renderLibraryPanel();
        if (typeof showToast === 'function') {
            showToast(isCurrentlyLiked ? 'Removed from Liked Songs' : 'Added to Liked Songs');
        }
    }
    window.toggleLikeSongObject = (s) => toggleTrackLike(s);

    if (likeBtn) {
        likeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const currentSong = allSongs[currentlyPlayingIndex] || (playQueue && playQueue[playQueueIndex]);
            if (!currentSong) return;
            toggleTrackLike(currentSong);
        });
    }

    // Prev / Next logic
    function handleNext() {
        if (playQueue.length === 0) return;

        if (isLoop === 'one') {
            const currentSong = playQueue[playQueueIndex];
            if (currentSong) {
                playTrack(currentSong.globalIndex, 1);
            }
            return;
        }

        if (isLoop === 'all') {
            playQueueIndex = (playQueueIndex + 1) % playQueue.length;
        } else {
            if (playQueueIndex >= playQueue.length - 1) {
                if (crossfadeIntervalId) {
                    clearInterval(crossfadeIntervalId);
                    crossfadeIntervalId = null;
                    bgAudio.volume = parseFloat(volumeSlider.value);
                }
                bgAudio.pause();
                bgAudio.currentTime = 0;
                if (progressSlider) {
                    progressSlider.value = 0;
                    progressSlider.style.setProperty('--value', '0%');
                }
                if (currentTimeEl) {
                    currentTimeEl.textContent = formatTime(0);
                }
                isPlaying = false;
                playIcon.className = 'fa-solid fa-play';
                setCoverAnimationState(false);
                updateMediaSessionPlaybackState('paused');
                if (window.syncAndroidPlayback) {
                    syncAndroidPlayback(null, 'paused');
                }
                if (allSongs[currentlyPlayingIndex]) {
                    sendDiscordRpcActivity(allSongs[currentlyPlayingIndex], false);
                }
                updateHighlighting();
                return;
            }
            playQueueIndex = playQueueIndex + 1;
        }

        const nextSong = playQueue[playQueueIndex];
        if (nextSong) {
            playTrack(nextSong.globalIndex, 1);
        }
    }

    function handlePrev() {
        if (playQueue.length === 0) return;
        
        // If track progress is more than 5 seconds, rewind to the start of the current track
        if (bgAudio && bgAudio.currentTime > 5) {
            bgAudio.currentTime = 0;
            if (progressSlider) {
                progressSlider.value = 0;
                progressSlider.style.setProperty('--value', '0%');
            }
            if (currentTimeEl) {
                currentTimeEl.textContent = formatTime(0);
            }
            return;
        }

        if (isLoop === 'one') {
            const currentSong = playQueue[playQueueIndex];
            if (currentSong) {
                playTrack(currentSong.globalIndex, -1);
            }
            return;
        }

        if (isLoop === 'all') {
            playQueueIndex = (playQueueIndex - 1 + playQueue.length) % playQueue.length;
        } else {
            if (playQueueIndex <= 0) {
                playQueueIndex = 0;
            } else {
                playQueueIndex = playQueueIndex - 1;
            }
        }

        const prevSong = playQueue[playQueueIndex];
        if (prevSong) {
            playTrack(prevSong.globalIndex, -1);
        }
    }

    nextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleNext();
    });

    prevBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handlePrev();
    });

    // Audio element metadata & time update hooks
    bgAudio.addEventListener('ended', () => {
        if (isLoop === 'one') {
            try {
                bgAudio.currentTime = 0;
            } catch (e) {}
            playTrack(currentlyPlayingIndex, 0, true);
        } else {
            handleNext();
        }
    });

    bgAudio.addEventListener('loadedmetadata', () => {
        if (bgAudio.duration && !isNaN(bgAudio.duration) && bgAudio.duration > 0) {
            totalTimeEl.textContent = formatTime(bgAudio.duration);
            const cur = (window.getCurrentTrack ? window.getCurrentTrack() : null) || window._currentPlayingSong || allSongs[currentlyPlayingIndex];
            if (cur) {
                cur.duration = bgAudio.duration;
                durationCache[cur.src] = formatTime(bgAudio.duration);
                const el = document.getElementById(`duration-${cur.globalIndex}`);
                if (el) el.textContent = formatTime(bgAudio.duration);
                if (cur.path) {
                    cacheMetadata(cur.path, cur).catch(() => {});
                }
                window.dispatchEvent(new CustomEvent('moonplayer-duration-updated', { detail: { path: cur.path, id: cur.id, duration: cur.duration } }));
            }
        }
        if (allSongs[currentlyPlayingIndex]) {
            sendDiscordRpcActivity(allSongs[currentlyPlayingIndex], isPlaying);
        }
    });

    bgAudio.addEventListener('playing', () => {
        if (window._trackLoadingTimeout) {
            clearTimeout(window._trackLoadingTimeout);
            window._trackLoadingTimeout = null;
        }
        setIsTrackLoading(false);
        isPlaying = true;
        playIcon.className = 'fa-solid fa-pause';
        setCoverAnimationState(true);
        if (window.MoonPlayer) window.MoonPlayer.emit('playStateChange', true);
        updateHighlighting();
    });

    bgAudio.addEventListener('canplay', () => {
        if (!bgAudio.paused || isTrackLoading) {
            setIsTrackLoading(false);
            if (!bgAudio.paused) {
                isPlaying = true;
                playIcon.className = 'fa-solid fa-pause';
                if (window.MoonPlayer) window.MoonPlayer.emit('playStateChange', true);
            }
            updateHighlighting();
        }
    });

    bgAudio.addEventListener('loadeddata', () => {
        if (!bgAudio.paused || isTrackLoading) {
            setIsTrackLoading(false);
            if (!bgAudio.paused) {
                isPlaying = true;
                playIcon.className = 'fa-solid fa-pause';
                if (window.MoonPlayer) window.MoonPlayer.emit('playStateChange', true);
            }
            updateHighlighting();
        }
    });

    bgAudio.addEventListener('waiting', () => {
        if (isPlaying && !bgAudio.paused) {
            playIcon.className = 'fa-solid fa-spinner fa-spin';
        }
    });

    bgAudio.addEventListener('stalled', () => {
        console.warn('[Audio Engine] Playback stalled on bgAudio');
    });

    bgAudio.addEventListener('pause', () => {
        if (!isTrackLoading) {
            isPlaying = false;
            playIcon.className = 'fa-solid fa-play';
            setCoverAnimationState(false);
            updateHighlighting();
        }
    });

    bgAudio.addEventListener('error', () => {
        console.error('[Audio Engine] Media error on bgAudio:', bgAudio.error);
        if (window._trackLoadingTimeout) {
            clearTimeout(window._trackLoadingTimeout);
            window._trackLoadingTimeout = null;
        }
        setIsTrackLoading(false);
        isPlaying = false;
        playIcon.className = 'fa-solid fa-play';
        setCoverAnimationState(false);
        updateHighlighting();
    });

    let isSliderSeeking = false;
    let lastTimeupdateCurrentTime = 0;

    bgAudio.addEventListener('timeupdate', () => {
        const current = bgAudio.currentTime;
        const duration = bgAudio.duration;

        // Loop detection fallback: if currentTime wrapped from near the end to beginning
        if (duration > 0 && lastTimeupdateCurrentTime > 0) {
            if (lastTimeupdateCurrentTime >= duration - 2.0 && current < 1.5 && !isSliderSeeking) {
                if (allSongs[currentlyPlayingIndex]) {
                    sendDiscordRpcActivity(allSongs[currentlyPlayingIndex], isPlaying, true);
                }
            }
        }
        lastTimeupdateCurrentTime = current;

        // Periodic Discord RPC drift check & sync
        if (duration > 0 && isPlaying && !isSliderSeeking && lastDiscordRpcSendTime > 0) {
            const now = Date.now();
            const elapsed = (now - lastDiscordRpcSendTime) / 1000;
            const expectedPos = lastDiscordRpcSentPos + elapsed;
            const drift = Math.abs(current - expectedPos);
            // If playback drifted by 2+ seconds (buffering, lag, sample rate drift) or every 25 seconds
            if (drift >= 2.0 || elapsed >= 25) {
                if (allSongs[currentlyPlayingIndex]) {
                    sendDiscordRpcActivity(allSongs[currentlyPlayingIndex], isPlaying, true);
                }
            }
        }
        if (isTrackLoading && !bgAudio.paused && current > 0) {
            setIsTrackLoading(false);
            isPlaying = true;
            playIcon.className = 'fa-solid fa-pause';
            if (window.MoonPlayer) window.MoonPlayer.emit('playStateChange', true);
            updateHighlighting();
        }

        // Crossfade trigger near the end of the track
        if (isCrossfadeEnabled && duration > crossfadeDuration * 2) {
            if (current >= duration - crossfadeDuration && !isCrossfadingTriggered) {
                isCrossfadingTriggered = true;
                if (isLoop === 'one') {
                    playTrack(currentlyPlayingIndex);
                } else if (isLoop === 'none' && playQueueIndex >= playQueue.length - 1) {
                    // At end of queue without looping, let track finish to ended event
                } else {
                    handleNext();
                }
            }
        }

        // Background CPU optimization: skip all DOM updates when app is hidden/minimized
        if (isAppHidden || document.hidden) {
            return;
        }
        currentTimeEl.textContent = formatTime(current);

        // Update lyrics display
        updateLyricsDisplay(current);
        if (window.MoonPlayer) window.MoonPlayer.emit('timeUpdate', { currentTime: current, duration: duration });

        if (duration > 0) {
            const percent = (current / duration) * 100;
            progressSlider.value = percent;
            progressSlider.style.setProperty('--value', `${percent}%`);
        }
    });

    progressSlider.addEventListener('input', (e) => {
        isSliderSeeking = true;
        if (!bgAudio.duration) return;
        const pct = parseFloat(e.target.value);
        bgAudio.currentTime = (pct / 100) * bgAudio.duration;
        progressSlider.style.setProperty('--value', `${pct}%`);
    });

    progressSlider.addEventListener('change', () => {
        isSliderSeeking = false;
        if (allSongs[currentlyPlayingIndex]) {
            sendDiscordRpcActivity(allSongs[currentlyPlayingIndex], isPlaying);
        }
    });

    // Time formatting helper
    function formatTime(seconds) {
        if (isNaN(seconds)) return "00:00";
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }

    // Clean initial state (no files loaded)
    renderLibraryPanel();

    // Helper: Select album by name & artist
    function selectAlbumByNameAndArtist(albumName, artistName, albumKey) {
        if (albumKey) {
            selectAlbum(albumKey);
            return;
        }
        if (!albumName || albumName === 'Unknown Album' || albumName === 'Artist Profile') return;
        const normAlb = albumName.trim().toLowerCase();
        const normArt = (artistName || '').trim().toLowerCase();
        const match = albums.find(a => (a.albumKey && normArt && a.albumKey === `${normAlb}:::${normArt}`) || (a.title && a.title.toLowerCase() === normAlb && (!normArt || !a.artist || a.artist.toLowerCase() === normArt)));
        if (match) {
            selectAlbum(match.albumKey);
        }
    }

    // Helper: Search and open an artist on SoundCloud if not in local library
    async function searchAndOpenSoundCloudArtist(artistName) {
        if (!artistName) return;
        try {
            if (albumsGridContainer) albumsGridContainer.classList.add('hidden');
            if (songListContainer) {
                songListContainer.classList.remove('hidden');
                songListContainer.style.display = '';
                songListContainer.innerHTML = `
                    <div class="empty-state">
                        <i class="fa-solid fa-spinner fa-spin"></i>
                        <p>Finding Artist on SoundCloud...</p>
                        <span>${escapeHtml(artistName)}</span>
                    </div>
                `;
            }

            const res = await fetch(`/api/soundcloud/search?q=${encodeURIComponent(artistName)}&type=artists&limit=6`);
            const data = await res.json();
            if (data.success && Array.isArray(data.artists) && data.artists.length > 0) {
                const exact = data.artists.find(a => 
                    (a.name && a.name.toLowerCase() === artistName.toLowerCase()) ||
                    (a.username && a.username.toLowerCase() === artistName.toLowerCase())
                );
                const targetArtist = exact || data.artists[0];
                await openSoundCloudArtist(targetArtist);
            } else {
                if (typeof showToast === 'function') {
                    showToast(`SoundCloud artist "${artistName}" not found`);
                }
                if (songListContainer) {
                    songListContainer.innerHTML = `
                        <div class="empty-state">
                            <i class="fa-solid fa-user-slash"></i>
                            <p>Artist Not Found</p>
                            <span>Could not find "${escapeHtml(artistName)}" on SoundCloud</span>
                        </div>
                    `;
                }
            }
        } catch (e) {
            console.error('[SoundCloud] Error searching artist:', e);
            if (typeof showToast === 'function') {
                showToast(`Error searching artist: ${e.message}`);
            }
        }
    }

    // Helper: Select artist and navigate to their profile (album grid or tracks)
    async function selectArtistByName(artistName) {
        if (!artistName || artistName === 'Unknown Artist' || artistName === 'Artist Profile') return;
        const cleanName = artistName.trim();
        const artistKey = cleanName.toLowerCase();

        // 1. Check local indexed artists. An artist whose tracks are all
        //    SoundCloud is not an offline artist — the index picks them up the
        //    moment one of their tracks is played.
        const artist = artists.find(a => a.artistKey === artistKey || (a.name && a.name.toLowerCase() === artistKey));
        const artistIsOffline = artist && artist.tracks.some(t => !isSoundCloudTrack(t));
        if (artist && artistIsOffline) {
            // Highlight and switch search scope to Artist
            searchType = 'artist';
            selectedTypeText.textContent = '▼ Artist';
            searchInput.value = "";
            searchInput.placeholder = "Search by artist...";
            renderLibraryPanel();

            // Find and highlight this artist in the left list
            const resultItems = document.querySelectorAll('.result-item');
            resultItems.forEach(item => {
                const titleEl = item.querySelector('.result-title');
                if (titleEl && titleEl.textContent.trim().toLowerCase() === cleanName.toLowerCase()) {
                    item.classList.add('active');
                    item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            });

            // Trigger right panel grid render
            selectArtist(artist.artistKey);

            // Collapse expanded dynamic island if open
            if (dynamicIsland && !isIslandPinned) {
                dynamicIsland.classList.remove('expanded');
                dynamicIsland.classList.remove('locked');
                stopVisualizer(true);
            }
            return;
        }

        // 2. Check allSongs for matches by split artist name
        const matchedSongs = allSongs.filter(s => {
            const split = splitArtists(s.artist);
            return split.some(a => a.toLowerCase() === artistKey);
        });
        if (matchedSongs.length > 0) {
            const onlySoundCloud = isSoundCloudEnabled && matchedSongs.every(isSoundCloudTrack);
            if (onlySoundCloud) {
                await searchAndOpenSoundCloudArtist(cleanName);
                return;
            }
            currentSelectedPlaylistName = null;
            currentPlaylist = [...matchedSongs];
            const cover = matchedSongs[0]?.cover || DEFAULT_COVER;
            renderPlaylistView(cleanName, "Artist Profile", `${matchedSongs.length} track${matchedSongs.length !== 1 ? 's' : ''}`, cover);
            if (detailCover) detailCover.style.borderRadius = '50%';
            if (detailArtist) detailArtist.classList.remove('clickable-artist');
            loadArtistDescription(cleanName);
            if (dynamicIsland && !isIslandPinned) {
                dynamicIsland.classList.remove('expanded');
                dynamicIsland.classList.remove('locked');
                stopVisualizer(true);
            }
            return;
        }

        // 3. Fallback: Search on SoundCloud if SoundCloud is configured / enabled
        if (isSoundCloudEnabled) {
            await searchAndOpenSoundCloudArtist(cleanName);
            return;
        }

        if (typeof showToast === 'function') {
            showToast(`No tracks found for "${cleanName}"`);
        }
    }

    // Dynamic Island queue toggler and builder
    const islandQueueBtn = document.getElementById('island-queue-btn');
    const islandLyricsBtn = document.getElementById('island-lyrics-btn');

    if (islandQueueBtn && dynamicIsland) {
        islandQueueBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (dynamicIsland.classList.contains('lyrics-expanded')) {
                dynamicIsland.classList.remove('lyrics-expanded');
                dynamicIsland.classList.add('queue-expanded');
                updateIslandQueue();
            } else {
                const isOpening = dynamicIsland.classList.toggle('queue-expanded');
                if (isOpening && !dynamicIsland.classList.contains('expanded')) {
                    dynamicIsland.classList.add('expanded');
                    dynamicIsland.classList.add('locked');
                    startVisualizerIfNeeded();
                }
                if (isOpening) {
                    updateIslandQueue();
                }
            }
        });
    }

    if (islandLyricsBtn && dynamicIsland) {
        islandLyricsBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (dynamicIsland.classList.contains('queue-expanded')) {
                dynamicIsland.classList.remove('queue-expanded');
                dynamicIsland.classList.add('lyrics-expanded');
                updateLyricsDisplay(bgAudio.currentTime);
            } else {
                const isOpening = dynamicIsland.classList.toggle('lyrics-expanded');
                if (isOpening && !dynamicIsland.classList.contains('expanded')) {
                    dynamicIsland.classList.add('expanded');
                    dynamicIsland.classList.add('locked');
                    startVisualizerIfNeeded();
                }
                if (isOpening) {
                    updateLyricsDisplay(bgAudio.currentTime);
                }
            }
        });
    }

    function updateIslandQueue() {
        const queueListEl = document.getElementById('island-queue-list');
        if (!queueListEl) return;

        queueListEl.innerHTML = "";
        
        if (!playQueue || playQueue.length === 0) {
            queueListEl.innerHTML = `<div style="font-size: 0.65rem; color: var(--text-secondary); text-align: center; margin-top: 25px; font-weight: 500; letter-spacing: 0.05em;">No upcoming tracks</div>`;
            return;
        }

        // Get upcoming tracks based on playQueue and playQueueIndex, respecting isLoop === 'all'
        let upcoming = [];
        const MAX_SHOW_QUEUE = 50;
        if (isLoop === 'all') {
            for (let i = 1; i <= MAX_SHOW_QUEUE; i++) {
                const idx = (playQueueIndex + i) % playQueue.length;
                if (idx === playQueueIndex && playQueue.length > 1) {
                    break;
                }
                upcoming.push(playQueue[idx]);
                if (upcoming.length === playQueue.length - 1) {
                    break;
                }
            }
        } else {
            upcoming = playQueue.slice(playQueueIndex + 1, playQueueIndex + 1 + MAX_SHOW_QUEUE);
        }

        if (upcoming.length === 0) {
            queueListEl.innerHTML = `<div style="font-size: 0.65rem; color: var(--text-secondary); text-align: center; margin-top: 25px; font-weight: 500; letter-spacing: 0.05em;">No upcoming tracks</div>`;
            return;
        }

        const fragment = document.createDocumentFragment();
        upcoming.forEach((song, localIdx) => {
            const itemDiv = document.createElement('div');
            itemDiv.className = 'queue-item';
            if (localIdx < 8) {
                itemDiv.style.animationDelay = `${localIdx * 25}ms`;
            } else {
                itemDiv.style.animation = 'none';
                itemDiv.style.opacity = '1';
                itemDiv.style.transform = 'none';
            }
            const flacBadgeHTML = getFormatBadgeHTML(song, 'flac-badge-queue');
            itemDiv.innerHTML = `
                <div class="queue-item-title">
                    <span class="queue-item-title-text">${escapeHtml(song.title)}</span>
                    ${flacBadgeHTML}
                </div>
                <span class="queue-item-artist">${escapeHtml(song.artist)}</span>
            `;
            itemDiv.addEventListener('click', (e) => {
                e.stopPropagation();
                // When clicked, play this song. We calculate its index in playQueue:
                const queueTargetIdx = (playQueueIndex + 1 + localIdx) % playQueue.length;
                playQueueIndex = queueTargetIdx;
                playTrack(song.globalIndex);
            });
            itemDiv.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                showTrackContextMenu(e, song);
            });
            fragment.appendChild(itemDiv);
        });
        queueListEl.appendChild(fragment);
    }

    // Fetch lyrics from internet (lrclib.com API)
    async function fetchLyricsFromInternet(song) {
        try {
            if (!song.title || !song.artist) return null;
            
            // Query lrclib.com for synced lyrics
            const query = `${song.artist} ${song.title}`;
            const encQuery = encodeURIComponent(query);
            const res = await fetch(`https://lrclib.net/api/search?q=${encQuery}`, {
                method: 'GET',
                headers: { 'User-Agent': 'MoonPlayer/3.0' }
            });
            
            if (!res.ok) return null;
            const data = await res.json();
            
            // Find best match with synced lyrics
            const matches = Array.isArray(data) ? data : (data.matches || []);
            if (!matches.length) return null;
            
            let bestMatch = null;
            for (const match of matches) {
                if (match.syncedLyrics) {
                    bestMatch = match;
                    break;
                }
            }
            
            if (!bestMatch || !bestMatch.syncedLyrics) return null;
            
            return bestMatch.syncedLyrics;
        } catch (err) {
            console.log('[Lyrics] Internet fetch failed:', err.message);
            return null;
        }
    }

    function loadLyrics(song) {
        currentLyrics = [];
        currentLyricsTrackPath = song.path;
        currentLyricsIndex = -2;
        
        const currentLineEl = document.getElementById('lyrics-line-current');
        const nextLineEl = document.getElementById('lyrics-line-next');
        
        if (currentLineEl) {
            currentLineEl.textContent = 'Loading lyrics...';
            currentLineEl.classList.add('lyrics-status-message');
        }
        if (nextLineEl) {
            nextLineEl.textContent = '';
            nextLineEl.classList.remove('gap-active');
        }
        
        const progressContainer = document.getElementById('lyrics-gap-progress-container');
        if (progressContainer) progressContainer.classList.remove('visible');
        
        if (!song.path) {
            if (currentLineEl) {
                currentLineEl.textContent = 'Lyrics unavailable';
                currentLineEl.classList.add('lyrics-status-message');
            }
            return;
        }
        
        if (!song || !song.path || typeof song.path !== 'string') return;
        const lastDot = song.path.lastIndexOf('.');
        const lrcPath = (lastDot !== -1 ? song.path.substring(0, lastDot) : song.path) + '.lrc';
        
        // Priority 1: Try local .lrc file first
        fetch(`/api/stream?path=${encodeURIComponent(lrcPath)}`)
            .then(res => {
                if (!res.ok) throw new Error('Lyrics not found');
                return res.text();
            })
            .then(text => {
                if (currentLyricsTrackPath !== song.path) return;
                currentLyrics = parseLRC(text);
                if (window.MoonPlayer) {
                    window.MoonPlayer.emit('lyricsLoaded', currentLyrics);
                    window.MoonPlayer.emit('lyricsUpdate', { currentLyrics, activeLyricIndex: -1 });
                }
                if (currentLyrics.length === 0) {
                    if (currentLineEl) {
                        currentLineEl.textContent = 'Lyrics file is empty';
                        currentLineEl.classList.add('lyrics-status-message');
                    }
                } else {
                    if (currentLineEl) {
                        currentLineEl.classList.remove('lyrics-status-message');
                    }
                    updateLyricsDisplay(bgAudio.currentTime);
                }
            })
            .catch(async err => {
                // Priority 2: If local file not found, try internet
                if (currentLyricsTrackPath !== song.path) return;
                
                if (currentLineEl) {
                    currentLineEl.textContent = 'Searching lyrics online...';
                }
                
                try {
                    const internetLyrics = await fetchLyricsFromInternet(song);
                    
                    if (currentLyricsTrackPath !== song.path) return;
                    
                    if (internetLyrics) {
                        currentLyrics = parseLRC(internetLyrics);
                        if (window.MoonPlayer) {
                            window.MoonPlayer.emit('lyricsLoaded', currentLyrics);
                            window.MoonPlayer.emit('lyricsUpdate', { currentLyrics, activeLyricIndex: -1 });
                        }
                        if (currentLyrics.length > 0) {
                            if (currentLineEl) {
                                currentLineEl.classList.remove('lyrics-status-message');
                            }
                            updateLyricsDisplay(bgAudio.currentTime);
                            if (currentLineEl) {
                                currentLineEl.title = 'Lyrics from lrclib.net';
                            }
                            return;
                        }
                    }
                    
                    // No lyrics found
                    currentLyrics = [];
                    if (window.MoonPlayer) {
                        window.MoonPlayer.emit('lyricsLoaded', currentLyrics);
                        window.MoonPlayer.emit('lyricsUpdate', { currentLyrics, activeLyricIndex: -1 });
                    }
                    if (currentLineEl) {
                        currentLineEl.textContent = 'No lyrics available';
                        currentLineEl.classList.add('lyrics-status-message');
                    }
                    if (nextLineEl) nextLineEl.textContent = '';
                } catch (internetErr) {
                    console.log('[Lyrics] Internet search error:', internetErr);
                    if (currentLineEl) {
                        currentLineEl.textContent = 'No lyrics available';
                        currentLineEl.classList.add('lyrics-status-message');
                    }
                    if (nextLineEl) nextLineEl.textContent = '';
                }
            });
    }

    function parseLRC(lrcText) {
        const lines = lrcText.split(/\r?\n/);
        const lyrics = [];
        const timeReg = /\[(\d+):(\d+)(?:\.(\d+))?\]/g;
        
        let offset = 0;
        const offsetMatch = lrcText.match(/\[offset:\s*(-?\d+)\s*\]/i);
        if (offsetMatch) {
            offset = parseInt(offsetMatch[1], 10) / 1000.0;
        }

        for (const line of lines) {
            let match;
            const text = line.replace(/\[\d+:\d+(?:\.\d+)?\]/g, '').trim();
            
            timeReg.lastIndex = 0;
            while ((match = timeReg.exec(line)) !== null) {
                const minutes = parseInt(match[1], 10);
                const seconds = parseInt(match[2], 10);
                const msStr = match[3] || '0';
                let ms = parseFloat('0.' + msStr);
                const time = minutes * 60 + seconds + ms + offset;
                
                // Do not add empty timing headers (or empty tags like [ar:Artist])
                if (text || line.includes('] ')) {
                    lyrics.push({ time, text });
                }
            }
        }
        
        lyrics.sort((a, b) => a.time - b.time);

        // Heuristic: If the first line starts at the very beginning (e.g. 0.00)
        // and there is a long instrumental intro before the second line starts,
        // shift the first line's start time to just before the second line
        // so that it doesn't show immediately during the intro.
        if (lyrics.length > 1 && lyrics[0].time < 1.5) {
            const gap = lyrics[1].time - lyrics[0].time;
            if (gap > 5.0) {
                lyrics[0].time = Math.max(1.0, lyrics[1].time - 4.0);
            }
        }

        return lyrics;
    }

    function updateLyricsDisplay(currentTime) {
        if (!currentLyrics || currentLyrics.length === 0) return;
        const isIslandLyrics = dynamicIsland && dynamicIsland.classList.contains('lyrics-expanded');
        const isRiffMode = document.body.classList.contains('mode-riff');
        if (!isIslandLyrics && !isRiffMode) return;
        
        const duration = bgAudio.duration || 0;
        
        // 1. Find the active line index
        let activeIdx = -1;
        for (let i = 0; i < currentLyrics.length; i++) {
            if (currentTime >= currentLyrics[i].time) {
                activeIdx = i;
            } else {
                break;
            }
        }
        
        // 2. Update current line element
        const currentLineEl = document.getElementById('lyrics-line-current');
        const nextLineEl = document.getElementById('lyrics-line-next');
        const progressContainer = document.getElementById('lyrics-gap-progress-container');
        const progressBar = document.getElementById('lyrics-gap-progress-bar');
        
        if (activeIdx !== currentLyricsIndex) {
            currentLyricsIndex = activeIdx;
            if (window.MoonPlayer) window.MoonPlayer.emit('lyricsUpdate', { currentLyrics, activeLyricIndex: activeIdx });
            
            if (currentLineEl) {
                currentLineEl.classList.remove('lyrics-status-message');
                const currentText = activeIdx >= 0 ? currentLyrics[activeIdx].text : '•••';
                animateLyricText(currentLineEl, currentText);
            }
        }

        // 3. Determine if there is an active gap/pause for the "next line" area
        let showProgress = false;
        let ratio = 0;
        let nextLineText = '';

        if (activeIdx === -1) {
            // Before the first line of the song
            const nextLine = currentLyrics[0];
            const gap = nextLine.time;
            if (gap > 4.0) {
                showProgress = true;
                ratio = Math.min(1, Math.max(0, currentTime / nextLine.time));
            } else {
                nextLineText = nextLine.text;
            }
        } else if (activeIdx < currentLyrics.length - 1) {
            // Between lines
            const prevLine = currentLyrics[activeIdx];
            const nextLine = currentLyrics[activeIdx + 1];
            const gap = nextLine.time - prevLine.time;
            if (gap > 5.0) {
                showProgress = true;
                ratio = Math.min(1, Math.max(0, (currentTime - prevLine.time) / (nextLine.time - prevLine.time)));
            } else {
                nextLineText = nextLine.text;
            }
        } else {
            // After the last line
            const prevLine = currentLyrics[activeIdx];
            if (duration > prevLine.time) {
                const gap = duration - prevLine.time;
                if (gap > 5.0) {
                    showProgress = true;
                    ratio = Math.min(1, Math.max(0, (currentTime - prevLine.time) / (duration - prevLine.time)));
                }
            }
        }

        // 4. Update the next line and progress bar display
        if (showProgress) {
            if (progressContainer) progressContainer.classList.add('visible');
            if (nextLineEl) {
                nextLineEl.classList.add('gap-active');
                nextLineEl.textContent = '';
            }
            if (progressBar) {
                progressBar.style.transform = `scaleX(${ratio})`;
            }
        } else {
            if (progressContainer) progressContainer.classList.remove('visible');
            if (nextLineEl) {
                nextLineEl.classList.remove('gap-active');
                if (nextLineEl.textContent !== nextLineText) {
                    animateLyricText(nextLineEl, nextLineText);
                }
            }
        }
    }

    function animateLyricText(element, newText) {
        if (element.textContent === newText) return;
        element.textContent = newText;
        element.classList.remove('lyric-animate');
        void element.offsetWidth; // force reflow
        element.classList.add('lyric-animate');
    }

    // Bind click event on the right header artist name
    if (detailArtist) {
        detailArtist.addEventListener('click', (e) => {
            if (detailArtist.classList.contains('clickable-artist')) {
                const link = e.target.closest('.artist-link');
                if (link) {
                    selectArtistByName(link.dataset.name);
                } else if (e.target === detailArtist) {
                    selectArtistByName(detailArtist.textContent);
                }
            }
        });
    }

    // Bind click event on the Dynamic Island expanded artist name
    const trackArtistEl = document.getElementById('track-artist');
    if (trackArtistEl) {
        trackArtistEl.addEventListener('click', (e) => {
            e.stopPropagation();
            const link = e.target.closest('.artist-link');
            if (link) {
                selectArtistByName(link.dataset.name);
            } else {
                const currentTrack = allSongs[currentlyPlayingIndex];
                if (currentTrack) {
                    selectArtistByName(currentTrack.artist);
                }
            }
        });
    }

    // Bind click event on the Dynamic Island expanded song title
    const trackTitleEl = document.getElementById('track-title');
    if (trackTitleEl) {
        trackTitleEl.classList.add('clickable-artist');
        trackTitleEl.addEventListener('click', (e) => {
            e.stopPropagation();
            const currentTrack = allSongs[currentlyPlayingIndex];
            if (currentTrack) {
                const albumKey = currentTrack.albumKey;
                selectAlbum(albumKey);
            }
        });
    }

    // ==========================================
    // 12. SETTINGS MODAL & ACCENT COLOR EVENT BINDINGS
    // ==========================================
    const settingsBtn = document.getElementById('settings-btn');
    const settingsModal = document.getElementById('settings-modal');
    const closeSettingsBtn = document.getElementById('close-settings-btn');
    const toggleTiltCheckbox = document.getElementById('toggle-tilt');
    const toggleGlowCheckbox = document.getElementById('toggle-glow');
    const colorOptions = document.querySelectorAll('.color-option');
    const customColorPicker = document.getElementById('custom-color-picker');
    const colorPickerWrapper = document.querySelector('.color-picker-wrapper');

    const toggleCrossfadeCheckbox = document.getElementById('toggle-crossfade');
    const crossfadeDurationSlider = document.getElementById('crossfade-duration-slider');
    const crossfadeDurationVal = document.getElementById('crossfade-duration-val');
    const crossfadeDurationContainer = document.getElementById('crossfade-duration-container');

    const islandSizeSlider = document.getElementById('island-size-slider');
    const islandSizeVal = document.getElementById('island-size-val');

    // Initialize toggle states in UI
    if (toggleTiltCheckbox) toggleTiltCheckbox.checked = isTiltEnabled;
    if (toggleGlowCheckbox) toggleGlowCheckbox.checked = isGlowEnabled;
    if (toggleCrossfadeCheckbox) {
        toggleCrossfadeCheckbox.checked = isCrossfadeEnabled;
    }
    if (crossfadeDurationSlider) {
        crossfadeDurationSlider.value = crossfadeDuration;
    }
    if (crossfadeDurationVal) {
        crossfadeDurationVal.textContent = `${crossfadeDuration}s`;
    }
    if (crossfadeDurationContainer) {
        if (isCrossfadeEnabled) {
            crossfadeDurationContainer.classList.remove('hidden');
        } else {
            crossfadeDurationContainer.classList.add('hidden');
        }
    }
    if (islandSizeSlider) {
        islandSizeSlider.value = islandScale;
    }
    if (islandSizeVal) {
        islandSizeVal.textContent = `${Math.round(islandScale * 100)}%`;
    }

    // Show/Hide Modal
    if (settingsBtn && settingsModal) {
        settingsBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            settingsModal.classList.add('visible');
        });
    }

    if (closeSettingsBtn && settingsModal) {
        closeSettingsBtn.addEventListener('click', () => {
            settingsModal.classList.remove('visible');
        });
    }

    if (settingsModal) {
        settingsModal.addEventListener('click', (e) => {
            if (e.target === settingsModal) {
                settingsModal.classList.remove('visible');
            }
        });
        const settingsContent = settingsModal.querySelector('.settings-content');
        if (settingsContent) {
            settingsContent.addEventListener('click', (e) => {
                e.stopPropagation();
            });
        }
    }

    // Toggle Tilt
    if (toggleTiltCheckbox) {
        toggleTiltCheckbox.addEventListener('change', (e) => {
            isTiltEnabled = e.target.checked;
            localStorage.setItem('moonplayer_tilt', isTiltEnabled);
            if (mainContainer) {
                mainContainer.classList.toggle('tilt-enabled', isTiltEnabled);
            }
            if (!isTiltEnabled && playerCard) {
                playerCard.style.transform = 'perspective(1200px) rotateY(0deg) rotateX(0deg)';
            }
        });
    }

    // Toggle Glow
    if (toggleGlowCheckbox) {
        toggleGlowCheckbox.addEventListener('change', (e) => {
            isGlowEnabled = e.target.checked;
            localStorage.setItem('moonplayer_glow', isGlowEnabled);
            if (playerCard) {
                if (isGlowEnabled) {
                    playerCard.classList.remove('glow-disabled');
                } else {
                    playerCard.classList.add('glow-disabled');
                }
            }
        });
    }

    // Toggle Snow
    const toggleSnowCheckbox = document.getElementById('toggle-snow');
    if (toggleSnowCheckbox) {
        toggleSnowCheckbox.checked = isSnowEnabled;
        toggleSnowCheckbox.addEventListener('change', (e) => {
            toggleSnow(e.target.checked);
        });
    }

    function toggleSnow(enabled) {
        isSnowEnabled = enabled;
        localStorage.setItem('moonplayer_snow', enabled ? 'true' : 'false');
        if (!enabled) {
            if (snowContainer) snowContainer.innerHTML = "";
        } else {
            if (snowContainer) snowContainer.innerHTML = "";
            for (let i = 0; i < snowflakeCount; i++) {
                createSnowflake();
            }
        }
    }

    // Toggle Crossfade
    if (toggleCrossfadeCheckbox) {
        toggleCrossfadeCheckbox.addEventListener('change', (e) => {
            isCrossfadeEnabled = e.target.checked;
            localStorage.setItem('moonplayer_crossfade', isCrossfadeEnabled);
            if (crossfadeDurationContainer) {
                if (isCrossfadeEnabled) {
                    crossfadeDurationContainer.classList.remove('hidden');
                } else {
                    crossfadeDurationContainer.classList.add('hidden');
                }
            }
        });
    }

    // Crossfade Duration Slider
    if (crossfadeDurationSlider) {
        crossfadeDurationSlider.addEventListener('input', (e) => {
            crossfadeDuration = parseInt(e.target.value, 10);
            localStorage.setItem('moonplayer_crossfade_duration', crossfadeDuration);
            if (crossfadeDurationVal) {
                crossfadeDurationVal.textContent = `${crossfadeDuration}s`;
            }
        });
    }

    // Dynamic Island Size Slider
    if (islandSizeSlider) {
        islandSizeSlider.addEventListener('input', (e) => {
            islandScale = parseFloat(e.target.value);
            localStorage.setItem('moonplayer_island_scale', islandScale);
            document.documentElement.style.setProperty('--island-scale', islandScale);
            if (islandSizeVal) {
                islandSizeVal.textContent = `${Math.round(islandScale * 100)}%`;
            }
        });
    }

    // Initialize color active state on load
    function highlightActiveColorOption(selectedColor) {
        let matched = false;
        colorOptions.forEach(opt => {
            const colorVal = opt.getAttribute('data-color');
            if (colorVal.toLowerCase() === selectedColor.toLowerCase()) {
                opt.classList.add('active');
                matched = true;
            } else {
                opt.classList.remove('active');
            }
        });

        if (colorPickerWrapper) {
            if (!matched) {
                colorPickerWrapper.classList.add('active');
                if (customColorPicker) customColorPicker.value = selectedColor;
            } else {
                colorPickerWrapper.classList.remove('active');
            }
        }
    }
    highlightActiveColorOption(accentColor);

    // Preset color option click
    colorOptions.forEach(option => {
        option.addEventListener('click', () => {
            const color = option.getAttribute('data-color');
            accentColor = color;
            localStorage.setItem('moonplayer_accent', color);
            updateAccentColor(color);
            highlightActiveColorOption(color);
        });
    });

    // Custom color picker input
    if (customColorPicker) {
        customColorPicker.addEventListener('input', (e) => {
            const color = e.target.value;
            accentColor = color;
            localStorage.setItem('moonplayer_accent', color);
            updateAccentColor(color);
            highlightActiveColorOption(color);
        });
    }

    // ==========================================
    // EQUALIZER MODAL, PRESETS & CONTROLS BINDINGS
    // ==========================================
    const equalizerBtn = document.getElementById('equalizer-btn');
    const equalizerModal = document.getElementById('equalizer-modal');
    const closeEqBtn = document.getElementById('close-eq-btn');
    const toggleEqCheckbox = document.getElementById('toggle-eq');
    const eqStatusLabel = document.getElementById('eq-status-label');
    const resetEqBtn = document.getElementById('reset-eq-btn');
    const eqBandsWrapper = document.getElementById('eq-bands-wrapper');
    const eqSliderPreamp = document.getElementById('eq-slider-preamp');
    const eqPreampVal = document.getElementById('eq-preamp-val');
    const eqPresetDropdown = document.getElementById('eq-preset-dropdown');
    const selectedEqPresetText = document.getElementById('selected-eq-preset-text');
    const eqPresetOptionsList = document.getElementById('eq-preset-options-list');
    const saveCustomPresetBtn = document.getElementById('save-custom-preset-btn');
    const deleteCustomPresetBtn = document.getElementById('delete-custom-preset-btn');

    const eqPresetPromptModal = document.getElementById('eq-preset-prompt-modal');
    const closeEqPresetPromptBtn = document.getElementById('close-eq-preset-prompt-btn');
    const eqPresetPromptInput = document.getElementById('eq-preset-prompt-input');
    const eqPresetPromptCancel = document.getElementById('eq-preset-prompt-cancel');
    const eqPresetPromptSubmit = document.getElementById('eq-preset-prompt-submit');

    function formatDbValue(val) {
        const num = parseFloat(val) || 0;
        if (num > 0) return `+${num.toFixed(1)} dB`;
        if (num < 0) return `${num.toFixed(1)} dB`;
        return `0.0 dB`;
    }

    function updateDbValClass(el, val) {
        if (!el) return;
        el.classList.remove('boost', 'cut');
        if (val > 0.1) el.classList.add('boost');
        else if (val < -0.1) el.classList.add('cut');
    }

    // Populate the 10 EQ Bands in HTML
    function initEqBandsUI() {
        if (!eqBandsWrapper) return;
        eqBandsWrapper.innerHTML = '';

        EQ_FREQUENCIES.forEach((freq, idx) => {
            const val = eqValues[idx] || 0;
            const col = document.createElement('div');
            col.className = 'eq-slider-col';

            col.innerHTML = `
                <span class="eq-db-val" id="eq-val-${idx}">${formatDbValue(val)}</span>
                <div class="eq-slider-track-wrap">
                    <div class="eq-zero-line"></div>
                    <input type="range" class="eq-slider" id="eq-slider-${idx}" min="-12" max="12" step="0.5" value="${val}">
                </div>
                <span class="eq-freq-label">${EQ_LABELS[idx]}</span>
            `;

            eqBandsWrapper.appendChild(col);

            const valEl = col.querySelector(`#eq-val-${idx}`);
            const sliderEl = col.querySelector(`#eq-slider-${idx}`);
            updateDbValClass(valEl, val);

            sliderEl.addEventListener('input', (e) => {
                const newVal = parseFloat(e.target.value);
                eqValues[idx] = newVal;
                valEl.textContent = formatDbValue(newVal);
                updateDbValClass(valEl, newVal);

                // Set preset to Custom
                currentEqPreset = 'Custom';
                if (selectedEqPresetText) selectedEqPresetText.textContent = '▼ Custom';
                persistEqState();
                updatePresetDeleteBtn();

                initAudioContext();
                applyEqGains();
                drawEqCurve();
                if (window.MoonPlayer) window.MoonPlayer.emit('equalizerChange', { values: [...eqValues], preset: currentEqPreset, preamp: eqPreamp, enabled: isEqEnabled });
            });
        });

        // Initialize Preamp (slider is a static node — bind the handler once)
        if (eqSliderPreamp && eqPreampVal) {
            eqSliderPreamp.value = eqPreamp;
            eqPreampVal.textContent = formatDbValue(eqPreamp);
            updateDbValClass(eqPreampVal, eqPreamp);

            if (!eqSliderPreamp.dataset.bound) {
                eqSliderPreamp.dataset.bound = '1';
                eqSliderPreamp.addEventListener('input', (e) => {
                    eqPreamp = parseFloat(e.target.value);
                    eqPreampVal.textContent = formatDbValue(eqPreamp);
                    updateDbValClass(eqPreampVal, eqPreamp);
                    persistEqState();

                    initAudioContext();
                    applyEqGains();
                    drawEqCurve();
                    if (window.MoonPlayer) window.MoonPlayer.emit('equalizerChange', { values: [...eqValues], preset: currentEqPreset, preamp: eqPreamp, enabled: isEqEnabled });
                });
            }
        }

        // Initialize Toggle (static node — bind once)
        if (toggleEqCheckbox && eqStatusLabel) {
            toggleEqCheckbox.checked = isEqEnabled;
            eqStatusLabel.textContent = isEqEnabled ? 'ENABLED' : 'DISABLED';
            eqStatusLabel.classList.toggle('disabled', !isEqEnabled);

            if (!toggleEqCheckbox.dataset.bound) {
                toggleEqCheckbox.dataset.bound = '1';
                toggleEqCheckbox.addEventListener('change', (e) => {
                    isEqEnabled = e.target.checked;
                    persistEqState();
                    eqStatusLabel.textContent = isEqEnabled ? 'ENABLED' : 'DISABLED';
                    eqStatusLabel.classList.toggle('disabled', !isEqEnabled);

                    initAudioContext();
                    applyEqGains();
                    drawEqCurve();
                    if (window.MoonPlayer) window.MoonPlayer.emit('equalizerChange', { values: [...eqValues], preset: currentEqPreset, preamp: eqPreamp, enabled: isEqEnabled });
                });
            }
        }

        // Render presets list in dropdown
        renderPresetDropdownList();
    }

    function renderPresetDropdownList() {
        if (!eqPresetOptionsList) return;
        eqPresetOptionsList.innerHTML = '';

        const builtInNames = Object.keys(EQ_PRESETS);
        builtInNames.forEach(name => {
            const opt = document.createElement('div');
            opt.className = `dropdown-option ${name === currentEqPreset ? 'active-preset' : ''}`;
            opt.setAttribute('data-value', name);
            opt.textContent = name;
            opt.addEventListener('click', (e) => {
                e.stopPropagation();
                selectEqPreset(name);
                if (eqPresetDropdown) eqPresetDropdown.classList.remove('open');
            });
            eqPresetOptionsList.appendChild(opt);
        });

        // Custom presets saved by user
        const customNames = Object.keys(customEqPresets);
        if (customNames.length > 0) {
            const divider = document.createElement('div');
            divider.className = 'playlist-context-menu-divider';
            eqPresetOptionsList.appendChild(divider);

            customNames.forEach(name => {
                const opt = document.createElement('div');
                opt.className = `dropdown-option ${name === currentEqPreset ? 'active-preset' : ''}`;
                opt.setAttribute('data-value', name);
                opt.textContent = `★ ${name}`;
                opt.addEventListener('click', (e) => {
                    e.stopPropagation();
                    selectEqPreset(name);
                    if (eqPresetDropdown) eqPresetDropdown.classList.remove('open');
                });
                eqPresetOptionsList.appendChild(opt);
            });
        }

        // Custom option
        const customOpt = document.createElement('div');
        customOpt.className = `dropdown-option ${currentEqPreset === 'Custom' ? 'active-preset' : ''}`;
        customOpt.setAttribute('data-value', 'Custom');
        customOpt.textContent = 'Custom';
        customOpt.addEventListener('click', (e) => {
            e.stopPropagation();
            selectEqPreset('Custom');
            if (eqPresetDropdown) eqPresetDropdown.classList.remove('open');
        });
        eqPresetOptionsList.appendChild(customOpt);

        if (selectedEqPresetText) {
            selectedEqPresetText.textContent = `▼ ${currentEqPreset}`;
        }
        updatePresetDeleteBtn();
    }

    function updatePresetDeleteBtn() {
        if (!deleteCustomPresetBtn) return;
        if (customEqPresets[currentEqPreset]) {
            deleteCustomPresetBtn.classList.remove('hidden');
        } else {
            deleteCustomPresetBtn.classList.add('hidden');
        }
    }

    function selectEqPreset(name) {
        currentEqPreset = name;
        if (selectedEqPresetText) {
            selectedEqPresetText.textContent = `▼ ${name}`;
        }

        let targetGains = null;
        if (EQ_PRESETS[name]) {
            targetGains = EQ_PRESETS[name];
        } else if (customEqPresets[name]) {
            targetGains = customEqPresets[name];
        }

        if (targetGains) {
            eqValues = [...targetGains];

            // Update UI sliders and readouts
            EQ_FREQUENCIES.forEach((_, idx) => {
                const slider = document.getElementById(`eq-slider-${idx}`);
                const valEl = document.getElementById(`eq-val-${idx}`);
                const val = eqValues[idx] || 0;
                if (slider) slider.value = val;
                if (valEl) {
                    valEl.textContent = formatDbValue(val);
                    updateDbValClass(valEl, val);
                }
            });

            initAudioContext();
            applyEqGains();
            drawEqCurve();
        }

        // Update active class in options list
        if (eqPresetOptionsList) {
            eqPresetOptionsList.querySelectorAll('.dropdown-option').forEach(opt => {
                const val = opt.getAttribute('data-value');
                if (val === name) {
                    opt.classList.add('active-preset');
                } else {
                    opt.classList.remove('active-preset');
                }
            });
        }

        updatePresetDeleteBtn();
        persistEqState();
        if (window.MoonPlayer) window.MoonPlayer.emit('equalizerChange', { values: [...eqValues], preset: currentEqPreset, preamp: eqPreamp, enabled: isEqEnabled });
    }

    // Toggle preset dropdown
    if (eqPresetDropdown) {
        eqPresetDropdown.addEventListener('click', (e) => {
            e.stopPropagation();
            eqPresetDropdown.classList.toggle('open');
        });
    }

    document.addEventListener('click', () => {
        if (eqPresetDropdown) {
            eqPresetDropdown.classList.remove('open');
        }
    });

    // Reset EQ
    if (resetEqBtn) {
        resetEqBtn.addEventListener('click', () => {
            eqPreamp = 0;
            if (eqSliderPreamp && eqPreampVal) {
                eqSliderPreamp.value = 0;
                eqPreampVal.textContent = formatDbValue(0);
                updateDbValClass(eqPreampVal, 0);
            }
            selectEqPreset('Flat');
            if (typeof showToast === 'function') {
                showToast('Equalizer reset to Flat');
            }
        });
    }

    // Open Equalizer Modal
    if (equalizerBtn && equalizerModal) {
        equalizerBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            equalizerModal.classList.add('visible');
            setTimeout(() => {
                drawEqCurve();
            }, 50);
        });
    }

    // Close Equalizer Modal
    if (closeEqBtn && equalizerModal) {
        closeEqBtn.addEventListener('click', () => {
            equalizerModal.classList.remove('visible');
        });
    }

    if (equalizerModal) {
        equalizerModal.addEventListener('click', (e) => {
            if (e.target === equalizerModal) {
                equalizerModal.classList.remove('visible');
            }
        });
        const content = equalizerModal.querySelector('.settings-content');
        if (content) {
            content.addEventListener('click', (e) => {
                e.stopPropagation();
            });
        }
    }

    // Save Custom Preset Prompt
    if (saveCustomPresetBtn && eqPresetPromptModal) {
        saveCustomPresetBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (eqPresetPromptInput) eqPresetPromptInput.value = '';
            eqPresetPromptModal.classList.add('visible');
            if (eqPresetPromptInput) eqPresetPromptInput.focus();
        });
    }

    if (closeEqPresetPromptBtn && eqPresetPromptModal) {
        closeEqPresetPromptBtn.addEventListener('click', () => {
            eqPresetPromptModal.classList.remove('visible');
        });
    }

    if (eqPresetPromptCancel && eqPresetPromptModal) {
        eqPresetPromptCancel.addEventListener('click', () => {
            eqPresetPromptModal.classList.remove('visible');
        });
    }

    if (eqPresetPromptSubmit && eqPresetPromptModal) {
        const handleSavePreset = () => {
            const name = (eqPresetPromptInput ? eqPresetPromptInput.value.trim() : '');
            if (!name) return;
            customEqPresets[name] = [...eqValues];
            eqPresetPromptModal.classList.remove('visible');
            renderPresetDropdownList();
            selectEqPreset(name);
            if (typeof showToast === 'function') {
                showToast(`Preset "${name}" saved!`);
            }
        };

        eqPresetPromptSubmit.addEventListener('click', handleSavePreset);
        if (eqPresetPromptInput) {
            eqPresetPromptInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSavePreset();
                } else if (e.key === 'Escape') {
                    eqPresetPromptModal.classList.remove('visible');
                }
            });
        }
    }

    // Delete Custom Preset
    if (deleteCustomPresetBtn) {
        deleteCustomPresetBtn.addEventListener('click', () => {
            if (customEqPresets[currentEqPreset]) {
                const deletedName = currentEqPreset;
                delete customEqPresets[currentEqPreset];
                selectEqPreset('Flat');
                renderPresetDropdownList();
                if (typeof showToast === 'function') {
                    showToast(`Preset "${deletedName}" deleted!`);
                }
            }
        });
    }

    // Initialize EQ UI, then replace it with the on-disk config once it loads
    initEqBandsUI();
    loadEqConfig();

    // ==========================================
    // DISCORD RICH PRESENCE SETTINGS BINDINGS
    // ==========================================
    const toggleDiscordRpc = document.getElementById('toggle-discord-rpc');
    const toggleDiscordShowPaused = document.getElementById('toggle-discord-show-paused');
    const discordRpcRefreshBtn = document.getElementById('discord-rpc-refresh-btn');
    const lastFmApiKeyInput = document.getElementById('lastfm-api-key-input');
    const lastFmApiKeySaveBtn = document.getElementById('lastfm-api-key-save-btn');

    if (toggleDiscordRpc) {
        toggleDiscordRpc.addEventListener('change', async (e) => {
            try {
                await fetch('/api/discord-rpc/config', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ enabled: e.target.checked })
                });
                syncDiscordRpcStatus();
                if (e.target.checked && isPlaying && allSongs[currentlyPlayingIndex]) {
                    sendDiscordRpcActivity(allSongs[currentlyPlayingIndex], true);
                } else if (!e.target.checked) {
                    clearDiscordRpcActivity();
                }
            } catch (err) {}
        });
    }

    if (toggleDiscordShowPaused) {
        toggleDiscordShowPaused.addEventListener('change', async (e) => {
            try {
                await fetch('/api/discord-rpc/config', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ showPaused: e.target.checked })
                });
                if (!isPlaying && allSongs[currentlyPlayingIndex]) {
                    sendDiscordRpcActivity(allSongs[currentlyPlayingIndex], false);
                }
            } catch (err) {}
        });
    }

    if (discordRpcRefreshBtn) {
        discordRpcRefreshBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            syncDiscordRpcStatus();
            if (isPlaying && allSongs[currentlyPlayingIndex]) {
                sendDiscordRpcActivity(allSongs[currentlyPlayingIndex], true);
            }
            if (typeof showToast === 'function') {
                showToast('Discord connection refreshed');
            }
        });
    }

    if (lastFmApiKeySaveBtn && lastFmApiKeyInput) {
        lastFmApiKeySaveBtn.addEventListener('click', async () => {
            const apiKey = lastFmApiKeyInput.value.trim();
            try {
                await fetch('/api/discord-rpc/config', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ lastFmApiKey: apiKey })
                });
                syncDiscordRpcStatus();
                if (typeof showToast === 'function') {
                    showToast('Last.fm API Key saved');
                }
            } catch (err) {}
        });
    }

    // Sync Discord status on load
    syncDiscordRpcStatus();

    // ==========================================
    // 12.5. SOUNDCLOUD SERVICE & CLIENT INTEGRATION
    // ==========================================
    async function downloadSoundCloudSong(song, btnEl = null) {
        if (!song) return;
        const trackId = song.id || (song.path && song.path.replace('soundcloud:', ''));
        if (!trackId) {
            if (typeof showToast === 'function') showToast('Invalid SoundCloud track');
            return;
        }

        if (btnEl) {
            btnEl.disabled = true;
            btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
        }

        if (typeof showToast === 'function') showToast(`Downloading "${song.title}"...`);

        try {
            const res = await fetch('/api/soundcloud/download-to-library', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ trackId })
            });
            const data = await res.json();
            if (!data.success) {
                throw new Error(data.error || 'Download failed');
            }

            song.isDownloadedLocally = true;
            song.localPath = data.filePath;
            if (btnEl) {
                btnEl.classList.add('downloaded-btn');
                btnEl.title = 'Downloaded to Library';
                btnEl.innerHTML = '<i class="fa-solid fa-check"></i>';
            }
            if (typeof showToast === 'function') showToast(`Saved to library: "${song.title}"`);
        } catch (err) {
            console.error('[SoundCloud] Download error:', err);
            if (typeof showToast === 'function') showToast(`Download failed: ${err.message}`);
            if (btnEl) {
                btnEl.disabled = false;
                btnEl.innerHTML = '<i class="fa-solid fa-download"></i>';
            }
        }
    }

    function updateDatadomeStatusLine(state) {
        const dot = document.getElementById('soundcloud-datadome-dot');
        const msg = document.getElementById('soundcloud-datadome-msg');
        if (!dot || !msg) return;
        const map = {
            saved: ['connected', 'DataDome cookie saved'],
            missing: ['error', 'DataDome cookie not set — likes and playlists will fail'],
            error: ['error', 'DataDome cookie: could not verify']
        };
        const [cls, text] = map[state] || map.error;
        dot.className = 'soundcloud-status-dot ' + cls;
        msg.textContent = text;
        msg.title = text;
    }

    async function syncSoundCloudStatus() {
        const toggleEl = document.getElementById('toggle-soundcloud');
        const statusContainer = document.getElementById('soundcloud-status-container');
        const statusDot = document.getElementById('soundcloud-status-dot');
        const statusMsg = document.getElementById('soundcloud-status-msg');
        const optionsDiv = document.getElementById('soundcloud-options');
        const dropdownOption = document.getElementById('dropdown-option-soundcloud');
        const disconnectBtn = document.getElementById('soundcloud-disconnect-btn');

        try {
            const res = await fetch('/api/soundcloud/config');
            if (!res.ok) throw new Error('Failed to fetch SoundCloud config');
            const data = await res.json();

            isSoundCloudEnabled = !!data.enabled;
            soundCloudUser = data.user || null;

            if (toggleEl) toggleEl.checked = isSoundCloudEnabled;

            if (isSoundCloudEnabled) {
                if (optionsDiv) optionsDiv.classList.remove('hidden');
                if (statusContainer) statusContainer.classList.remove('hidden');
                if (dropdownOption) dropdownOption.classList.remove('hidden');

                if (data.hasToken && data.user) {
                    if (statusDot) {
                        statusDot.className = 'soundcloud-status-dot connected';
                    }
                    if (statusMsg) {
                        const likes = data.user.likes_count ? ` (${data.user.likes_count} likes)` : '';
                        statusMsg.textContent = `Connected: ${data.user.username}${likes}`;
                        statusMsg.title = `Connected as ${data.user.username}`;
                    }
                    if (disconnectBtn) disconnectBtn.classList.remove('hidden');
                } else if (data.hasToken) {
                    if (statusDot) statusDot.className = 'soundcloud-status-dot checking';
                    if (statusMsg) statusMsg.textContent = 'Token set, verifying...';
                    if (disconnectBtn) disconnectBtn.classList.remove('hidden');
                    fetch('/api/soundcloud/user').then(r => r.json()).then(ud => {
                        if (ud.success && ud.user) {
                            soundCloudUser = ud.user;
                            if (statusDot) statusDot.className = 'soundcloud-status-dot connected';
                            if (statusMsg) {
                                const likes = ud.user.likes_count ? ` (${ud.user.likes_count} likes)` : '';
                                statusMsg.textContent = `Connected: ${ud.user.username}${likes}`;
                            }
                        }
                    }).catch(() => {});
                } else {
                    if (statusDot) statusDot.className = 'soundcloud-status-dot error';
                    if (statusMsg) statusMsg.textContent = 'Sign in to connect';
                    if (disconnectBtn) disconnectBtn.classList.add('hidden');
                }

                updateDatadomeStatusLine(data.hasDatadomeCookie ? 'saved' : 'missing');
            } else {
                if (optionsDiv) optionsDiv.classList.add('hidden');
                if (statusContainer) statusContainer.classList.add('hidden');
                if (dropdownOption) dropdownOption.classList.add('hidden');
                if (disconnectBtn) disconnectBtn.classList.add('hidden');
                const scFilterTabs = document.getElementById('soundcloud-filter-tabs');
                if (scFilterTabs) scFilterTabs.classList.add('hidden');
                if (searchType === 'soundcloud') {
                    updateSelectedDropdownType('album');
                    renderLibraryPanel();
                }
            }
        } catch (e) {
            console.error('SoundCloud sync error:', e);
            if (statusDot) statusDot.className = 'soundcloud-status-dot error';
            if (statusMsg) statusMsg.textContent = 'Offline / server unavailable';
            if (disconnectBtn) disconnectBtn.classList.add('hidden');
        }
    }

    // Helper: Create horizontal card item for Artists, Albums, Playlists
    function createSoundCloudCard(item, type) {
        const card = document.createElement('div');
        card.className = 'sc-card-item';

        if (type === 'artist') {
            const avatar = item.avatar || item.avatarUrl || item.cover || DEFAULT_COVER;
            const name = item.name || item.username || 'SoundCloud Artist';
            const followers = item.followersCount ? `${Number(item.followersCount).toLocaleString()} followers` : `${item.trackCount || 0} tracks`;
            card.innerHTML = `
                <img src="${avatar}" class="sc-card-artist-avatar" alt="${escapeHtml(name)}" onerror="this.src='${DEFAULT_COVER}'">
                <div class="sc-card-title" title="${escapeHtml(name)}">${escapeHtml(name)}</div>
                <div class="sc-card-subtitle">${escapeHtml(followers)}</div>
            `;
            card.addEventListener('click', () => {
                openSoundCloudArtist(item);
            });
        } else if (type === 'album') {
            const cover = item.cover || item.artwork_url || item.artworkUrl || DEFAULT_COVER;
            const title = item.title || 'SoundCloud Album';
            const author = item.artist || (typeof item.user === 'string' ? item.user : item.user?.username) || 'SoundCloud';
            const count = item.trackCount || (item.tracks ? item.tracks.length : 0);
            card.innerHTML = `
                <img src="${cover}" class="sc-card-cover" alt="${escapeHtml(title)}" onerror="this.src='${DEFAULT_COVER}'">
                <div class="sc-card-title" title="${escapeHtml(title)}">${escapeHtml(title)}</div>
                <div class="sc-card-subtitle">${escapeHtml(author)} • ${count} tr.</div>
            `;
            card.addEventListener('click', () => {
                openSoundCloudAlbum(item);
            });
        } else if (type === 'playlist') {
            const cover = item.cover || item.artwork_url || item.artworkUrl || DEFAULT_COVER;
            const title = item.title || 'SoundCloud Playlist';
            const author = item.artist || (typeof item.user === 'string' ? item.user : item.user?.username) || 'SoundCloud';
            const count = item.trackCount || (item.tracks ? item.tracks.length : 0);
            card.innerHTML = `
                <img src="${cover}" class="sc-card-cover" alt="${escapeHtml(title)}" onerror="this.src='${DEFAULT_COVER}'">
                <div class="sc-card-title" title="${escapeHtml(title)}">${escapeHtml(title)}</div>
                <div class="sc-card-subtitle">${escapeHtml(author)} • ${count} tr.</div>
            `;
            card.addEventListener('click', () => {
                openSoundCloudPlaylist(item);
            });
        } else if (type === 'track') {
            const cover = item.cover || item.artwork_url || item.artworkUrl || DEFAULT_COVER;
            const title = item.title || 'SoundCloud Track';
            const author = item.artist || (typeof item.user === 'string' ? item.user : item.user?.username) || 'SoundCloud';
            const dur = (item.duration && !isNaN(item.duration) && item.duration > 0) ? formatTime(item.duration) : '';
            card.innerHTML = `
                <img src="${cover}" class="sc-card-cover" alt="${escapeHtml(title)}" onerror="this.src='${DEFAULT_COVER}'">
                <div class="sc-card-title" title="${escapeHtml(title)}">${escapeHtml(title)}</div>
                <div class="sc-card-subtitle">${escapeHtml(author)}${dur ? ` • ${dur}` : ''}</div>
            `;
            card.addEventListener('click', () => {
                const reg = registerSoundCloudTrack(item) || item;
                currentPlaylist = [reg];
                playQueue = [reg];
                playQueueIndex = 0;
                originalQueue = [];
                playTrack(reg);
            });
        }

        return card;
    }

    async function startSoundCloudWave(song) {
        if (!song) return;
        const regSong = registerSoundCloudTrack(song) || song;
        const cleanId = String(regSong.id || regSong.path || '').replace(/^soundcloud:/i, '').trim();
        if (!cleanId) return;

        // Reset UI view to Wave playlist
        if (albumsGridContainer) albumsGridContainer.classList.add('hidden');
        if (songListContainer) {
            songListContainer.classList.remove('hidden');
            songListContainer.style.display = '';
        }
        if (detailCover) detailCover.style.borderRadius = '';
        if (detailArtist) detailArtist.classList.remove('clickable-artist');

        currentSelectedPlaylistName = null;
        currentPlaylist = [regSong];
        playQueue = [regSong];
        playQueueIndex = 0;
        originalQueue = [];

        const coverUrl = regSong.cover || DEFAULT_COVER;
        renderPlaylistView(`Волна: ${regSong.title}`, regSong.artist, '<i class="fa-solid fa-spinner fa-spin"></i> Подбираем похожие треки...', coverUrl);

        // Start playback of seed track immediately
        playTrack(regSong);

        try {
            const resp = await fetch(`/api/soundcloud/station/${cleanId}`);
            const data = await resp.json();
            if (!data.success || !Array.isArray(data.tracks)) {
                throw new Error(data.error || 'Failed to fetch wave');
            }

            // Register all station tracks
            const stationTracks = [];
            data.tracks.forEach(t => {
                const reg = registerSoundCloudTrack(t);
                if (reg && String(reg.id) !== String(regSong.id) && reg.path !== regSong.path) {
                    stationTracks.push(reg);
                }
            });

            // Deduplicate
            const uniqueSimilar = [];
            const seenIds = new Set([String(regSong.id), regSong.path]);
            for (const t of stationTracks) {
                const k = String(t.id || t.path);
                if (!seenIds.has(k)) {
                    seenIds.add(k);
                    uniqueSimilar.push(t);
                }
            }

            // Set currentPlaylist: [seedSong, ...similarTracks]
            currentPlaylist = [regSong, ...uniqueSimilar];

            if (isShuffle) {
                originalQueue = [...currentPlaylist];
                playQueue = [regSong, ...shuffleArray([...uniqueSimilar])];
                playQueueIndex = 0;
            } else {
                originalQueue = [];
                playQueue = [...currentPlaylist];
                playQueueIndex = 0;
            }

            renderPlaylistView(`Волна: ${regSong.title}`, regSong.artist, `SoundCloud Волна • ${currentPlaylist.length} треков`, coverUrl);
            if (typeof updateIslandQueue === 'function') {
                updateIslandQueue();
            }
            updateHighlighting();
        } catch (err) {
            console.warn('[Wave] Failed to load station tracks:', err.message);
            const metaEl = document.getElementById('detail-meta');
            if (metaEl) {
                metaEl.innerHTML = `SoundCloud Волна • 1 трек`;
            }
        }
    }

    async function openSoundCloudPlaylist(playlist) {
        if (!playlist || !playlist.id) return;

        if (currentDescriptionAbortController) {
            currentDescriptionAbortController.abort();
            currentDescriptionAbortController = null;
        }
        if (detailDescription) {
            detailDescription.classList.add('hidden');
            detailDescription.innerHTML = '';
        }

        if (albumsGridContainer) albumsGridContainer.classList.add('hidden');
        if (songListContainer) {
            songListContainer.classList.remove('hidden');
            songListContainer.style.display = '';
            songListContainer.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-spinner fa-spin"></i>
                    <p>Loading Playlist...</p>
                    <span>${escapeHtml(playlist.title || 'SoundCloud Playlist')}</span>
                </div>
            `;
        }

        if (detailCover) detailCover.style.borderRadius = '';
        if (detailArtist) detailArtist.classList.remove('clickable-artist');

        try {
            let plData = playlist;
            const needsFetch = !plData.isFullyLoaded ||
                !plData.tracks ||
                plData.tracks.length === 0 ||
                (plData.trackCount && plData.tracks.length < plData.trackCount) ||
                typeof plData.tracks[0] !== 'object' ||
                !plData.tracks[0].path;

            if (needsFetch) {
                const res = await fetch(`/api/soundcloud/playlist/${playlist.id}`);
                const data = await res.json();
                if (!data.success || !data.playlist) {
                    throw new Error(data.error || 'Failed to load playlist');
                }
                plData = data.playlist;
                plData.isFullyLoaded = true;
            }

            const tracks = plData.tracks || [];
            tracks.forEach(registerSoundCloudTrack);

            currentSelectedPlaylistName = null;
            currentPlaylist = [...tracks];

            const coverUrl = plData.cover || plData.artwork_url || DEFAULT_COVER;
            const artistName = plData.artist || (typeof plData.user === 'string' ? plData.user : plData.user?.username) || 'SoundCloud';
            const metaInfo = `${tracks.length} track${tracks.length !== 1 ? 's' : ''} • SoundCloud Playlist`;

            renderPlaylistView(plData.title || 'SoundCloud Playlist', artistName, metaInfo, coverUrl);

            const rawDesc = (plData.description || '').trim();
            if (rawDesc) {
                renderDescriptionContent(rawDesc, [], null, null, null);
            } else if (detailDescription) {
                detailDescription.classList.add('hidden');
                detailDescription.innerHTML = '';
            }
        } catch (err) {
            console.error('[SoundCloud] Failed to open playlist:', err);
            if (detailDescription) {
                detailDescription.classList.add('hidden');
                detailDescription.innerHTML = '';
            }
            if (typeof showToast === 'function') showToast(`Failed to open playlist: ${err.message}`);
            if (songListContainer) {
                songListContainer.innerHTML = `
                    <div class="empty-state">
                        <i class="fa-solid fa-triangle-exclamation" style="color: #ff3366;"></i>
                        <p>Error Loading Playlist</p>
                        <span>${escapeHtml(err.message || 'Unable to fetch playlist tracks')}</span>
                    </div>
                `;
            }
        }
    }

    async function openSoundCloudAlbum(album) {
        if (!album || !album.id) return;

        if (currentDescriptionAbortController) {
            currentDescriptionAbortController.abort();
            currentDescriptionAbortController = null;
        }
        if (detailDescription) {
            detailDescription.classList.add('hidden');
            detailDescription.innerHTML = '';
        }

        if (albumsGridContainer) albumsGridContainer.classList.add('hidden');
        if (songListContainer) {
            songListContainer.classList.remove('hidden');
            songListContainer.style.display = '';
            songListContainer.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-spinner fa-spin"></i>
                    <p>Loading Album...</p>
                    <span>${escapeHtml(album.title || 'SoundCloud Album')}</span>
                </div>
            `;
        }

        if (detailCover) detailCover.style.borderRadius = '';
        if (detailArtist) detailArtist.classList.remove('clickable-artist');

        try {
            let albData = album;
            const needsFetch = !albData.isFullyLoaded ||
                !albData.tracks ||
                albData.tracks.length === 0 ||
                (albData.trackCount && albData.tracks.length < albData.trackCount) ||
                typeof albData.tracks[0] !== 'object' ||
                !albData.tracks[0].path;

            if (needsFetch) {
                const res = await fetch(`/api/soundcloud/album/${album.id}`);
                const data = await res.json();
                if (!data.success || !data.playlist) {
                    throw new Error(data.error || 'Failed to load album');
                }
                albData = data.playlist;
                albData.isFullyLoaded = true;
            }

            const tracks = albData.tracks || [];
            tracks.forEach(registerSoundCloudTrack);

            currentSelectedPlaylistName = null;
            currentPlaylist = [...tracks];

            const coverUrl = albData.cover || albData.artwork_url || DEFAULT_COVER;
            const artistName = albData.artist || (typeof albData.user === 'string' ? albData.user : albData.user?.username) || 'SoundCloud';
            const yearStr = albData.year ? ` • ${albData.year}` : '';
            const metaInfo = `${tracks.length} track${tracks.length !== 1 ? 's' : ''}${yearStr} • SoundCloud Album`;

            renderPlaylistView(albData.title || 'SoundCloud Album', artistName, metaInfo, coverUrl);

            const rawDesc = (albData.description || '').trim();
            if (rawDesc) {
                renderDescriptionContent(rawDesc, [], null, null, null);
            } else if (detailDescription) {
                detailDescription.classList.add('hidden');
                detailDescription.innerHTML = '';
            }
        } catch (err) {
            console.error('[SoundCloud] Failed to open album:', err);
            if (detailDescription) {
                detailDescription.classList.add('hidden');
                detailDescription.innerHTML = '';
            }
            if (typeof showToast === 'function') showToast(`Failed to open album: ${err.message}`);
            if (songListContainer) {
                songListContainer.innerHTML = `
                    <div class="empty-state">
                        <i class="fa-solid fa-triangle-exclamation" style="color: #ff3366;"></i>
                        <p>Error Loading Album</p>
                        <span>${escapeHtml(err.message || 'Unable to fetch album tracks')}</span>
                    </div>
                `;
            }
        }
    }

    async function openSoundCloudArtist(artist) {
        if (!artist || !artist.id) return;

        if (currentDescriptionAbortController) {
            currentDescriptionAbortController.abort();
            currentDescriptionAbortController = null;
        }
        if (detailDescription) {
            detailDescription.classList.add('hidden');
            detailDescription.innerHTML = '';
        }

        if (albumsGridContainer) albumsGridContainer.classList.add('hidden');
        if (songListContainer) {
            songListContainer.classList.remove('hidden');
            songListContainer.style.display = '';
            songListContainer.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-spinner fa-spin"></i>
                    <p>Loading Artist...</p>
                    <span>${escapeHtml(artist.name || artist.username || 'SoundCloud Artist')}</span>
                </div>
            `;
        }

        try {
            const res = await fetch(`/api/soundcloud/artist/${artist.id}`);
            const data = await res.json();
            if (!data.success || !data.artist) {
                throw new Error(data.error || 'Artist not found');
            }

            const art = data.artist;
            const topTracks = (data.topTracks || art.topTracks || []).map(registerSoundCloudTrack).filter(Boolean);
            const tracks = (data.tracks || art.tracks || []).map(registerSoundCloudTrack).filter(Boolean);
            const albums = data.albums || art.albums || [];
            const artistPlaylists = data.playlists || art.playlists || [];
            const likes = (data.likes || art.likes || []).map(registerSoundCloudTrack).filter(Boolean);

            const primary = topTracks.length ? topTracks : tracks;
            currentSelectedPlaylistName = null;
            currentPlaylist = [...primary];

            const avatarUrl = art.avatar || art.cover || DEFAULT_COVER;
            const artistName = art.name || art.username || 'SoundCloud Artist';
            const followersStr = art.followersCount ? `${Number(art.followersCount).toLocaleString()} followers • ` : '';
            const metaInfo = `${followersStr}${tracks.length} tracks`;

            renderPlaylistView(artistName, "SoundCloud Artist", metaInfo, avatarUrl);

            if (detailCover) detailCover.style.borderRadius = '50%';
            if (detailArtist) detailArtist.classList.remove('clickable-artist');

            const rawDesc = (art.description || '').trim();
            if (rawDesc) {
                renderDescriptionContent(rawDesc, [], art.followersCount, null, art.permalink_url);
            } else if (detailDescription) {
                detailDescription.classList.add('hidden');
                detailDescription.innerHTML = '';
            }

            if (!songListContainer) return;

            // renderPlaylistView already painted primary tracks. Replace them
            // with the section layout, then freeze the scroll loader so it
            // does not append currentPlaylist a second time.
            songListContainer.innerHTML = '';

            const addDivider = (icon, label, first) => {
                const div = document.createElement('div');
                div.className = 'sc-section-divider';
                if (first) {
                    div.style.marginTop = '0';
                    div.style.borderTop = 'none';
                }
                div.innerHTML = `<i class="${icon}"></i><span>${escapeHtml(label)}</span>`;
                songListContainer.appendChild(div);
            };

            const addCardRow = (items, type) => {
                const row = document.createElement('div');
                row.className = 'sc-cards-scroll';
                enableHorizontalScroll(row);
                items.forEach(item => row.appendChild(createSoundCloudCard(item, type)));
                songListContainer.appendChild(row);
            };

            if (topTracks.length) {
                addDivider('fa-solid fa-fire', 'Popular Tracks', true);
                topTracks.slice(0, 10).forEach((track, i) => {
                    songListContainer.appendChild(createSongRowElement(track, i + 1, topTracks, false));
                });
            }
            if (albums.length) {
                addDivider('fa-solid fa-compact-disc', `Albums & EPs (${albums.length})`, !topTracks.length);
                addCardRow(albums, 'album');
            }
            if (artistPlaylists.length) {
                addDivider('fa-solid fa-list', `Playlists (${artistPlaylists.length})`, !topTracks.length && !albums.length);
                addCardRow(artistPlaylists, 'playlist');
            }
            if (likes.length) {
                addDivider('fa-solid fa-heart', `Liked by ${artistName}`, !topTracks.length && !albums.length && !artistPlaylists.length);
                addCardRow(likes, 'track');
            }
            if (tracks.length) {
                addDivider('fa-solid fa-clock', 'Latest Releases', !topTracks.length && !albums.length && !artistPlaylists.length && !likes.length);
                tracks.forEach((trk, i) => {
                    songListContainer.appendChild(createSongRowElement(trk, i + 1, tracks, false));
                });
            }

            if (!topTracks.length && !albums.length && !artistPlaylists.length && !likes.length && !tracks.length) {
                songListContainer.innerHTML = `
                    <div class="empty-state">
                        <i class="fa-brands fa-soundcloud" style="color: var(--accent);"></i>
                        <p>Nothing here yet</p>
                        <span>${escapeHtml(artistName)} has no public tracks.</span>
                    </div>
                `;
            }

            renderedSongsCount = currentPlaylist.length;
        } catch (err) {
            console.error('[SoundCloud] Failed to open artist:', err);
            if (typeof showToast === 'function') showToast(`Failed to open artist: ${err.message}`);
            if (songListContainer) {
                songListContainer.innerHTML = `
                    <div class="empty-state">
                        <i class="fa-solid fa-triangle-exclamation" style="color: #ff3366;"></i>
                        <p>Error Loading Artist</p>
                        <span>${escapeHtml(err.message || 'Unable to fetch artist')}</span>
                    </div>
                `;
            }
        }
    }

    // Re-render the SoundCloud home so a fresh like shows up immediately.
    // Only when that home is what's on screen: the SoundCloud tab, an empty
    // search box, and a sub-tab that lists likes. An active search stays put.
    function refreshSoundCloudHome() {
        if (searchType !== 'soundcloud') return;
        if (!searchInput || searchInput.value.trim()) return;
        if (soundCloudSubTab !== 'all' && soundCloudSubTab !== 'tracks') return;
        renderSoundCloudPanel('');
    }

    async function renderSoundCloudPanel(query) {
        if (!isSoundCloudEnabled) {
            searchResults.innerHTML = `
                <div class="empty-state">
                    <i class="fa-brands fa-soundcloud" style="color: var(--accent);"></i>
                    <p>SoundCloud is Disabled</p>
                    <span>Enable SoundCloud in Settings to browse and stream tracks.</span>
                </div>
            `;
            return;
        }

        const cleanQuery = query ? query.trim() : '';

        // Query is present: Perform Search
        if (cleanQuery) {
            searchResults.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-spinner fa-spin"></i>
                    <p>Searching SoundCloud...</p>
                    <span>"${escapeHtml(cleanQuery)}"</span>
                </div>
            `;

            if (soundCloudSearchTimeout) clearTimeout(soundCloudSearchTimeout);
            soundCloudSearchTimeout = setTimeout(async () => {
                try {
                    if (soundCloudSubTab === 'all') {
                        const res = await fetch(`/api/soundcloud/search?q=${encodeURIComponent(cleanQuery)}&type=all&limit=25`);
                        const data = await res.json();
                        if (!data.success) {
                            throw new Error(data.error || 'Search failed');
                        }

                        const artists = data.artists || [];
                        const albums = data.albums || [];
                        const playlists = data.playlists || [];
                        const tracks = data.tracks || [];

                        if (artists.length === 0 && albums.length === 0 && playlists.length === 0 && tracks.length === 0) {
                            renderNoResults();
                            return;
                        }

                        tracks.forEach(registerSoundCloudTrack);
                        searchResults.innerHTML = '';

                        // 1. Tracks Section (vertical list) - FIRST
                        if (tracks.length > 0) {
                            const trackHeader = document.createElement('div');
                            trackHeader.className = 'sc-section-header';
                            trackHeader.innerHTML = `
                                <span class="sc-section-title"><i class="fa-solid fa-music"></i> Tracks (${tracks.length})</span>
                                <button class="sc-section-more-btn" data-tab="tracks">See all <i class="fa-solid fa-chevron-right"></i></button>
                            `;
                            trackHeader.querySelector('.sc-section-more-btn').addEventListener('click', () => {
                                setSoundCloudSubTab('tracks');
                            });
                            searchResults.appendChild(trackHeader);

                            activeResults = tracks;
                            renderedResultsCount = 0;
                            appendMoreResults();
                        }

                        // 2. Artists Section (horizontal cards) - SECOND
                        if (artists.length > 0) {
                            const artistHeader = document.createElement('div');
                            artistHeader.className = 'sc-section-header';
                            artistHeader.innerHTML = `
                                <span class="sc-section-title"><i class="fa-solid fa-user"></i> Artists (${artists.length})</span>
                                <button class="sc-section-more-btn" data-tab="artists">See all <i class="fa-solid fa-chevron-right"></i></button>
                            `;
                            artistHeader.querySelector('.sc-section-more-btn').addEventListener('click', () => {
                                setSoundCloudSubTab('artists');
                            });
                            searchResults.appendChild(artistHeader);

                            const artistScroll = document.createElement('div');
                            artistScroll.className = 'sc-cards-scroll';
                            enableHorizontalScroll(artistScroll);
                            artists.forEach(art => {
                                artistScroll.appendChild(createSoundCloudCard(art, 'artist'));
                            });
                            searchResults.appendChild(artistScroll);
                        }

                        // 3. Playlists Section (horizontal cards) - THIRD
                        if (playlists.length > 0) {
                            const playlistHeader = document.createElement('div');
                            playlistHeader.className = 'sc-section-header';
                            playlistHeader.innerHTML = `
                                <span class="sc-section-title"><i class="fa-solid fa-list-ul"></i> Playlists (${playlists.length})</span>
                                <button class="sc-section-more-btn" data-tab="playlists">See all <i class="fa-solid fa-chevron-right"></i></button>
                            `;
                            playlistHeader.querySelector('.sc-section-more-btn').addEventListener('click', () => {
                                setSoundCloudSubTab('playlists');
                            });
                            searchResults.appendChild(playlistHeader);

                            const playlistScroll = document.createElement('div');
                            playlistScroll.className = 'sc-cards-scroll';
                            enableHorizontalScroll(playlistScroll);
                            playlists.forEach(pl => {
                                playlistScroll.appendChild(createSoundCloudCard(pl, 'playlist'));
                            });
                            searchResults.appendChild(playlistScroll);
                        }

                        // 4. Albums Section (horizontal cards) - FOURTH
                        if (albums.length > 0) {
                            const albumHeader = document.createElement('div');
                            albumHeader.className = 'sc-section-header';
                            albumHeader.innerHTML = `
                                <span class="sc-section-title"><i class="fa-solid fa-compact-disc"></i> Albums (${albums.length})</span>
                                <button class="sc-section-more-btn" data-tab="albums">See all <i class="fa-solid fa-chevron-right"></i></button>
                            `;
                            albumHeader.querySelector('.sc-section-more-btn').addEventListener('click', () => {
                                setSoundCloudSubTab('albums');
                            });
                            searchResults.appendChild(albumHeader);

                            const albumScroll = document.createElement('div');
                            albumScroll.className = 'sc-cards-scroll';
                            enableHorizontalScroll(albumScroll);
                            albums.forEach(alb => {
                                albumScroll.appendChild(createSoundCloudCard(alb, 'album'));
                            });
                            searchResults.appendChild(albumScroll);
                        }
                    } else {
                        // Sub-tab specific search
                        const res = await fetch(`/api/soundcloud/search?q=${encodeURIComponent(cleanQuery)}&type=${soundCloudSubTab}&limit=50`);
                        const data = await res.json();
                        if (!data.success) {
                            throw new Error(data.error || 'Search failed');
                        }

                        searchResults.innerHTML = '';
                        let items = [];
                        if (soundCloudSubTab === 'tracks') {
                            items = data.tracks || [];
                            items.forEach(registerSoundCloudTrack);
                        } else if (soundCloudSubTab === 'albums') {
                            items = data.albums || [];
                        } else if (soundCloudSubTab === 'playlists') {
                            items = data.playlists || [];
                        } else if (soundCloudSubTab === 'artists') {
                            items = data.artists || [];
                        }

                        if (items.length === 0) {
                            renderNoResults();
                            return;
                        }

                        activeResults = items;
                        renderedResultsCount = 0;
                        appendMoreResults();
                    }
                } catch (err) {
                    searchResults.innerHTML = `
                        <div class="empty-state">
                            <i class="fa-solid fa-triangle-exclamation" style="color: #ff3366;"></i>
                            <p>Search Failed</p>
                            <span>${escapeHtml(err.message || 'Error fetching SoundCloud content')}</span>
                        </div>
                    `;
                }
            }, 300);
            return;
        }

        // Empty query: Show User profile banner, User Playlists, and Likes
        searchResults.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-spinner fa-spin"></i>
                <p>Loading SoundCloud...</p>
            </div>
        `;

        try {
            if (soundCloudSubTab === 'all' || soundCloudSubTab === 'tracks') {
                const likesRes = await fetch('/api/soundcloud/likes?limit=40');
                const likesData = await likesRes.json();
                const tracks = likesData.tracks || [];
                tracks.forEach(registerSoundCloudTrack);
                tracks.forEach(t => { if (t && t.id != null) scLikedIds.add(String(t.id)); });
                saveScLikedIds();
                updateLikeButtonState();
                scLikesNextHref = likesData.next_href || null;
                scLikesLoading = false;

                let userPlaylists = [];
                if (soundCloudSubTab === 'all') {
                    try {
                        const plRes = await fetch('/api/soundcloud/user/playlists');
                        const plData = await plRes.json();
                        if (plData.success && plData.playlists) {
                            userPlaylists = plData.playlists;
                        }
                    } catch (e) {}
                }

                searchResults.innerHTML = '';

                // User Profile Banner if connected
                if (soundCloudUser && soundCloudSubTab === 'all') {
                    const banner = document.createElement('div');
                    banner.className = 'sc-user-banner';
                    banner.innerHTML = `
                        <img src="${soundCloudUser.avatar_url || DEFAULT_COVER}" class="sc-user-avatar" alt="${escapeHtml(soundCloudUser.username)}" onerror="this.src='${DEFAULT_COVER}'">
                        <div class="sc-user-details">
                            <div class="sc-user-name">${escapeHtml(soundCloudUser.username)}</div>
                            <div class="sc-user-meta">${soundCloudUser.followers_count ? Number(soundCloudUser.followers_count).toLocaleString() + ' followers' : ''} ${soundCloudUser.likes_count ? '• ' + soundCloudUser.likes_count + ' likes' : ''}</div>
                        </div>
                    `;
                    searchResults.appendChild(banner);
                }

                // User Playlists Section (if any)
                if (userPlaylists.length > 0 && soundCloudSubTab === 'all') {
                    const plHeader = document.createElement('div');
                    plHeader.className = 'sc-section-header';
                    plHeader.innerHTML = `
                        <span class="sc-section-title"><i class="fa-solid fa-list-ul"></i> Your Playlists (${userPlaylists.length})</span>
                        <button class="sc-section-more-btn" data-tab="playlists">See all <i class="fa-solid fa-chevron-right"></i></button>
                    `;
                    plHeader.querySelector('.sc-section-more-btn').addEventListener('click', () => {
                        setSoundCloudSubTab('playlists');
                    });
                    searchResults.appendChild(plHeader);

                    const plScroll = document.createElement('div');
                    plScroll.className = 'sc-cards-scroll';
                    enableHorizontalScroll(plScroll);
                    userPlaylists.forEach(pl => {
                        plScroll.appendChild(createSoundCloudCard(pl, 'playlist'));
                    });
                    searchResults.appendChild(plScroll);
                }

                // User Likes Header & Tracks
                const headerDiv = document.createElement('div');
                headerDiv.className = 'playlist-create-row';
                headerDiv.style.justifyContent = 'space-between';
                headerDiv.style.padding = '8px 12px';
                headerDiv.style.background = 'color-mix(in srgb, var(--accent) 10%, transparent)';
                headerDiv.style.borderColor = 'color-mix(in srgb, var(--accent) 25%, transparent)';
                headerDiv.innerHTML = `
                    <div style="display: flex; align-items: center; gap: 8px; font-size: 0.78rem; font-weight: 600; color: var(--accent); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                        <i class="fa-solid fa-heart" style="color: var(--accent);"></i>
                        <span>SoundCloud Likes (${likesData.total || tracks.length})</span>
                    </div>
                    <button id="sc-load-all-likes-btn" title="Open as Playlist" style="background: color-mix(in srgb, var(--accent) 20%, transparent); border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent); color: #ffffff; padding: 4px 10px; border-radius: 8px; font-size: 0.72rem; cursor: pointer; display: flex; align-items: center; gap: 5px;">
                        <i class="fa-solid fa-play"></i> Play All
                    </button>
                `;
                searchResults.appendChild(headerDiv);

                const playAllBtn = headerDiv.querySelector('#sc-load-all-likes-btn');
                if (playAllBtn) {
                    playAllBtn.addEventListener('click', () => {
                        // Register all tracks before setting currentPlaylist
                        activeResults.forEach(track => {
                            if (!track.globalIndex) {
                                const reg = registerSoundCloudTrack(track);
                                if (reg) track.globalIndex = reg.globalIndex;
                            }
                        });
                        currentPlaylist = [...activeResults];
                        renderPlaylistView("SoundCloud Likes", "SoundCloud Favorites", `${activeResults.length} tracks`, activeResults[0]?.cover || DEFAULT_COVER);
                        if (activeResults.length > 0 && activeResults[0].globalIndex !== undefined) {
                            playTrack(activeResults[0].globalIndex);
                        }
                    });
                }

                if (tracks.length === 0) {
                    const empty = document.createElement('div');
                    empty.className = 'empty-state';
                    empty.innerHTML = `
                        <i class="fa-brands fa-soundcloud" style="color: var(--accent);"></i>
                        <p>SoundCloud Connected</p>
                        <span>Type in the search box above to find tracks, albums, playlists, or artists!</span>
                    `;
                    searchResults.appendChild(empty);
                    return;
                }

                activeResults = tracks;
                renderedResultsCount = 0;
                appendMoreResults();
                if (searchResults && searchResults.scrollHeight <= searchResults.clientHeight + 60) {
                    loadMoreSoundCloudLikes();
                }
            } else if (soundCloudSubTab === 'playlists') {
                const plRes = await fetch('/api/soundcloud/user/playlists');
                const plData = await plRes.json();
                const userPlaylists = (plData.success && plData.playlists) ? plData.playlists : [];
                searchResults.innerHTML = '';
                if (userPlaylists.length === 0) {
                    searchResults.innerHTML = `
                        <div class="empty-state">
                            <i class="fa-solid fa-list-ul"></i>
                            <p>No Playlists Found</p>
                            <span>Search for any public playlist on SoundCloud using the search bar above.</span>
                        </div>
                    `;
                    return;
                }
                activeResults = userPlaylists;
                renderedResultsCount = 0;
                appendMoreResults();
            } else {
                // albums or artists tab with empty query
                const capitalizedTab = soundCloudSubTab.charAt(0).toUpperCase() + soundCloudSubTab.slice(1);
                searchResults.innerHTML = `
                    <div class="empty-state">
                        <i class="fa-brands fa-soundcloud" style="color: var(--accent);"></i>
                        <p>Search ${capitalizedTab}</p>
                        <span>Type in the search box above to discover SoundCloud ${soundCloudSubTab}.</span>
                    </div>
                `;
            }
        } catch (err) {
            searchResults.innerHTML = `
                <div class="empty-state">
                    <i class="fa-brands fa-soundcloud" style="color: var(--accent);"></i>
                    <p>SoundCloud Ready</p>
                    <span>Type in the search box above to search songs, albums, playlists, or artists.</span>
                </div>
            `;
        }
    }

    // SoundCloud Event Listeners in Settings
    const soundCloudSignInBtn = document.getElementById('soundcloud-signin-btn');
    const soundCloudSignInStatus = document.getElementById('soundcloud-signin-status');
    const tauriInvoke = window.__TAURI_INTERNALS__?.invoke || window.__TAURI__?.core?.invoke;

    if (soundCloudSignInBtn && typeof tauriInvoke === 'function') {
        soundCloudSignInBtn.classList.remove('hidden');
        soundCloudSignInBtn.addEventListener('click', async () => {
            soundCloudSignInBtn.disabled = true;
            soundCloudSignInBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Waiting for sign-in…';
            if (soundCloudSignInStatus) {
                soundCloudSignInStatus.textContent = 'A SoundCloud window opened. Sign in there — this can take a minute.';
                soundCloudSignInStatus.classList.remove('hidden');
            }

            try {
                const session = await tauriInvoke('soundcloud_login');
                const res = await fetch('/api/soundcloud/config', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        enabled: true,
                        oauthToken: session?.oauthToken || '',
                        datadomeCookie: session?.datadomeCookie || ''
                    })
                });
                const data = await res.json();
                if (!data.success) {
                    throw new Error(data.error || 'Failed to save the SoundCloud session');
                }
                await syncSoundCloudStatus();
                if (soundCloudSignInStatus) soundCloudSignInStatus.classList.add('hidden');
                if (typeof showToast === 'function') {
                    showToast(`SoundCloud connected: ${data.config?.user?.username || 'Success'}`);
                }
            } catch (err) {
                const message = err?.message || String(err);
                if (soundCloudSignInStatus) {
                    soundCloudSignInStatus.textContent = message.includes('cancelled')
                        ? 'Sign-in cancelled.'
                        : `Sign-in failed: ${message}`;
                }
            } finally {
                soundCloudSignInBtn.disabled = false;
                soundCloudSignInBtn.innerHTML = '<i class="fa-brands fa-soundcloud"></i> Sign in with SoundCloud';
            }
        });
    }

    const toggleSoundCloud = document.getElementById('toggle-soundcloud');
    const soundCloudRefreshBtn = document.getElementById('soundcloud-refresh-btn');

    if (toggleSoundCloud) {
        toggleSoundCloud.addEventListener('change', async (e) => {
            try {
                const enabled = e.target.checked;
                await fetch('/api/soundcloud/config', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ enabled })
                });
                await syncSoundCloudStatus();
                if (typeof showToast === 'function') {
                    showToast(enabled ? 'SoundCloud enabled' : 'SoundCloud disabled');
                }
            } catch (err) {
                console.error('SoundCloud toggle error:', err);
            }
        });
    }

    if (soundCloudRefreshBtn) {
        soundCloudRefreshBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            await syncSoundCloudStatus();
            if (typeof showToast === 'function') {
                showToast('SoundCloud status refreshed');
            }
        });
    }

    const soundCloudDisconnectBtn = document.getElementById('soundcloud-disconnect-btn');
    if (soundCloudDisconnectBtn) {
        soundCloudDisconnectBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            soundCloudDisconnectBtn.disabled = true;
            try {
                await fetch('/api/soundcloud/config', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ enabled: false, oauthToken: '' })
                });
                soundCloudUser = null;
                await syncSoundCloudStatus();
                if (typeof showToast === 'function') {
                    showToast('SoundCloud disconnected');
                }
            } catch (err) {
                console.error('Disconnect error:', err);
            } finally {
                soundCloudDisconnectBtn.disabled = false;
            }
        });
    }

    // Initialize SoundCloud on startup
    loadSoundCloudCache();
    initSoundCloudFilterTabs();
    syncSoundCloudStatus();

    // ==========================================
    // 13. INDEXEDDB FOR BG IMAGE STORAGE & SLIDERS
    // ==========================================
    const DB_NAME = 'MoonPlayerDB';
    const DB_VERSION = 2;
    const STORE_NAME = 'settings';
    const METADATA_STORE = 'songs_metadata';

    function getDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);
            request.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME);
                }
                if (!db.objectStoreNames.contains(METADATA_STORE)) {
                    db.createObjectStore(METADATA_STORE);
                }
            };
            request.onsuccess = (e) => resolve(e.target.result);
            request.onerror = (e) => reject(e.target.error);
        });
    }

    async function getCachedMetadata(path) {
        try {
            const db = await getDB();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(METADATA_STORE, 'readonly');
                const store = tx.objectStore(METADATA_STORE);
                const request = store.get(path);
                request.onsuccess = (e) => resolve(e.target.result);
                request.onerror = (e) => reject(e.target.error);
            });
        } catch (err) {
            console.error("Failed to query IndexedDB metadata cache:", err);
            return null;
        }
    }

    async function getAllCachedMetadata(paths) {
        if (!paths || paths.length === 0) return [];
        try {
            const db = await Promise.race([
                getDB(),
                new Promise((_, reject) => setTimeout(() => reject(new Error('IndexedDB timeout')), 2000))
            ]);
            return await new Promise((resolve) => {
                const results = new Array(paths.length).fill(null);
                let completed = 0;
                let settled = false;

                const finish = () => {
                    if (!settled) {
                        settled = true;
                        resolve(results);
                    }
                };

                const timer = setTimeout(finish, 3000);

                try {
                    const tx = db.transaction(METADATA_STORE, 'readonly');
                    const store = tx.objectStore(METADATA_STORE);

                    tx.oncomplete = () => { clearTimeout(timer); finish(); };
                    tx.onerror = () => { clearTimeout(timer); finish(); };
                    tx.onabort = () => { clearTimeout(timer); finish(); };

                    paths.forEach((p, idx) => {
                        try {
                            const req = store.get(p);
                            req.onsuccess = (e) => {
                                results[idx] = e.target.result;
                                completed++;
                                if (completed >= paths.length) { clearTimeout(timer); finish(); }
                            };
                            req.onerror = () => {
                                completed++;
                                if (completed >= paths.length) { clearTimeout(timer); finish(); }
                            };
                        } catch (e) {
                            completed++;
                            if (completed >= paths.length) { clearTimeout(timer); finish(); }
                        }
                    });
                } catch (e) {
                    clearTimeout(timer);
                    finish();
                }
            });
        } catch (err) {
            console.warn("Failed to query IndexedDB metadata cache:", err);
            return new Array(paths.length).fill(null);
        }
    }

    async function cacheMetadata(path, metadata) {
        try {
            const db = await getDB();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(METADATA_STORE, 'readwrite');
                const store = tx.objectStore(METADATA_STORE);
                const request = store.put(metadata, path);
                request.onsuccess = () => resolve();
                request.onerror = (e) => reject(e.target.error);
            });
        } catch (err) {
            console.error("Failed to write to IndexedDB metadata cache:", err);
        }
    }

    async function clearMetadataCache() {
        try {
            const db = await getDB();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(METADATA_STORE, 'readwrite');
                const store = tx.objectStore(METADATA_STORE);
                const request = store.clear();
                request.onsuccess = () => resolve();
                request.onerror = (e) => reject(e.target.error);
            });
        } catch (err) {
            console.error("Failed to clear IndexedDB metadata cache:", err);
        }
    }

    async function saveBgImage(fileBlob) {
        const db = await getDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            const request = store.put(fileBlob, 'bg_image');
            request.onsuccess = () => resolve();
            request.onerror = (e) => reject(e.target.error);
        });
    }

    async function loadBgImage() {
        const db = await getDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const store = tx.objectStore(STORE_NAME);
            const request = store.get('bg_image');
            request.onsuccess = (e) => resolve(e.target.result);
            request.onerror = (e) => reject(e.target.error);
        });
    }

    async function removeBgImage() {
        const db = await getDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            const request = store.delete('bg_image');
            request.onsuccess = () => resolve();
            request.onerror = (e) => reject(e.target.error);
        });
    }

    const customBgEl = document.getElementById('custom-bg');
    const bgUploadBtn = document.getElementById('bg-upload-btn');
    const bgRemoveBtn = document.getElementById('bg-remove-btn');
    const bgFileInput = document.getElementById('bg-file-input');
    const bgSlidersContainer = document.getElementById('bg-sliders-container');
    const bgOpacitySlider = document.getElementById('bg-opacity-slider');
    const bgBlurSlider = document.getElementById('bg-blur-slider');
    const bgOpacityVal = document.getElementById('bg-opacity-val');
    const bgBlurVal = document.getElementById('bg-blur-val');

    // Load background settings
    let bgOpacity = localStorage.getItem('moonplayer_bg_opacity') || '0.4';
    let bgBlur = localStorage.getItem('moonplayer_bg_blur') || '10';

    // Apply values to Sliders UI
    if (bgOpacitySlider) {
        bgOpacitySlider.value = bgOpacity;
        bgOpacitySlider.style.setProperty('--value', `${bgOpacity * 100}%`);
        if (bgOpacityVal) bgOpacityVal.textContent = `${Math.round(bgOpacity * 100)}%`;
    }
    if (bgBlurSlider) {
        bgBlurSlider.value = bgBlur;
        bgBlurSlider.style.setProperty('--value', `${(bgBlur / 40) * 100}%`);
        if (bgBlurVal) bgBlurVal.textContent = `${bgBlur}px`;
    }

    // Helper: Resize massive camera images and return a detached Blob for reliable IndexedDB storage
    async function processBgImageFile(file) {
        return new Promise((resolve) => {
            const img = new Image();
            const url = URL.createObjectURL(file);
            img.onload = () => {
                URL.revokeObjectURL(url);
                const maxDim = 1920;
                let w = img.width;
                let h = img.height;
                if (w > maxDim || h > maxDim) {
                    if (w > h) {
                        h = Math.round((h * maxDim) / w);
                        w = maxDim;
                    } else {
                        w = Math.round((w * maxDim) / h);
                        h = maxDim;
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, w, h);
                    canvas.toBlob((blob) => {
                        resolve(blob || file);
                    }, 'image/jpeg', 0.88);
                } else {
                    file.arrayBuffer().then((buffer) => {
                        resolve(new Blob([buffer], { type: file.type || 'image/jpeg' }));
                    }).catch(() => resolve(file));
                }
            };
            img.onerror = () => {
                URL.revokeObjectURL(url);
                resolve(file);
            };
            img.src = url;
        });
    }

    // Blur the background once into a bitmap. A live CSS filter:blur() on a
    // full-viewport layer forces WebView2 to keep a large offscreen buffer.
    let bgBlurTimer = null;
    function applyBlurredBg(srcUrl, blurPx) {
        if (!customBgEl) return;
        const blur = Math.max(0, Number(blurPx) || 0);
        if (blur === 0) {
            customBgEl.style.backgroundImage = `url('${srcUrl}')`;
            customBgEl.style.filter = 'none';
            return;
        }
        const img = new Image();
        img.onload = () => {
            if (srcUrl !== currentBgObjectURL) return;
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(window.innerWidth / 2));
            canvas.height = Math.max(1, Math.round(window.innerHeight / 2));
            const ctx = canvas.getContext('2d');
            const cover = Math.max(canvas.width / img.width, canvas.height / img.height);
            const dw = img.width * cover;
            const dh = img.height * cover;
            ctx.filter = `blur(${blur / 2}px)`;
            ctx.drawImage(img, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
            customBgEl.style.backgroundImage = `url('${canvas.toDataURL('image/jpeg', 0.8)}')`;
            customBgEl.style.filter = 'none';
        };
        img.src = srcUrl;
    }

    // Apply custom background image on load
    let currentBgObjectURL = null;
    async function initBgImage() {
        try {
            const imageBlob = await loadBgImage();
            if (imageBlob && customBgEl) {
                if (currentBgObjectURL) URL.revokeObjectURL(currentBgObjectURL);
                currentBgObjectURL = URL.createObjectURL(imageBlob);
                customBgEl.style.backgroundImage = `url('${currentBgObjectURL}')`;
                customBgEl.style.opacity = bgOpacity;
                applyBlurredBg(currentBgObjectURL, bgBlur);
                document.body.classList.add('has-custom-bg');
                document.documentElement.classList.add('has-custom-bg');
                
                if (bgRemoveBtn) bgRemoveBtn.classList.remove('hidden');
                if (bgSlidersContainer) bgSlidersContainer.classList.remove('hidden');
            } else {
                document.body.classList.remove('has-custom-bg');
                document.documentElement.classList.remove('has-custom-bg');
            }
        } catch (err) {
            console.error("Failed loading background from IndexedDB:", err);
        }
    }
    initBgImage();

    // Trigger file dialog
    if (bgUploadBtn && bgFileInput) {
        bgUploadBtn.addEventListener('click', () => {
            bgFileInput.click();
        });
    }

    // Handle background upload
    if (bgFileInput) {
        bgFileInput.addEventListener('change', async (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;

            try {
                if (typeof showToast === 'function') {
                    showToast("Loading image...");
                }

                const processedBlob = await processBgImageFile(file);
                await saveBgImage(processedBlob);

                if (currentBgObjectURL) URL.revokeObjectURL(currentBgObjectURL);
                currentBgObjectURL = URL.createObjectURL(processedBlob);
                
                if (customBgEl) {
                    customBgEl.style.backgroundImage = `url('${currentBgObjectURL}')`;
                    customBgEl.style.opacity = bgOpacity;
                    applyBlurredBg(currentBgObjectURL, bgBlur);
                }

                document.body.classList.add('has-custom-bg');
                document.documentElement.classList.add('has-custom-bg');
                if (bgRemoveBtn) bgRemoveBtn.classList.remove('hidden');
                if (bgSlidersContainer) bgSlidersContainer.classList.remove('hidden');

                if (typeof showToast === 'function') {
                    showToast("Custom background updated");
                }
            } catch (err) {
                console.error("Failed saving background image:", err);
                if (typeof showToast === 'function') {
                    showToast("Could not load image: " + err.message);
                } else {
                    alert("Could not load image: " + err.message);
                }
            } finally {
                bgFileInput.value = '';
            }
        });
    }

    // Remove background image
    if (bgRemoveBtn) {
        bgRemoveBtn.addEventListener('click', async () => {
            try {
                await removeBgImage();
                if (currentBgObjectURL) {
                    URL.revokeObjectURL(currentBgObjectURL);
                    currentBgObjectURL = null;
                }
                if (customBgEl) {
                    customBgEl.style.backgroundImage = 'none';
                    customBgEl.style.opacity = '0';
                }
                document.body.classList.remove('has-custom-bg');
                document.documentElement.classList.remove('has-custom-bg');
                if (bgRemoveBtn) bgRemoveBtn.classList.add('hidden');
                if (bgSlidersContainer) bgSlidersContainer.classList.add('hidden');
                if (typeof showToast === 'function') {
                    showToast("Background image removed");
                }
            } catch (err) {
                console.error("Failed removing background image:", err);
            }
        });
    }

    // Opacity Slider Change
    if (bgOpacitySlider) {
        bgOpacitySlider.addEventListener('input', (e) => {
            const val = e.target.value;
            bgOpacity = val;
            localStorage.setItem('moonplayer_bg_opacity', val);
            
            if (customBgEl && customBgEl.style.backgroundImage !== 'none') {
                customBgEl.style.opacity = val;
            }
            if (bgOpacityVal) bgOpacityVal.textContent = `${Math.round(val * 100)}%`;
            bgOpacitySlider.style.setProperty('--value', `${val * 100}%`);
        });
    }

    // Blur Slider Change
    if (bgBlurSlider) {
        bgBlurSlider.addEventListener('input', (e) => {
            const val = e.target.value;
            bgBlur = val;
            localStorage.setItem('moonplayer_bg_blur', val);
            
            if (customBgEl && currentBgObjectURL) {
                clearTimeout(bgBlurTimer);
                bgBlurTimer = setTimeout(() => applyBlurredBg(currentBgObjectURL, val), 150);
            }
            if (bgBlurVal) bgBlurVal.textContent = `${val}px`;
            bgBlurSlider.style.setProperty('--value', `${(val / 40) * 100}%`);
        });
    }

    // ==========================================
    // 14. SERVER MUSIC FOLDERS & AUTO-RESTORE
    // ==========================================
    const serverFolderPathInput = document.getElementById('server-folder-path');
    const addServerFolderBtn = document.getElementById('add-server-folder-btn');
    const serverFoldersList = document.getElementById('server-folders-list');
    const clearAllMusicBtn = document.getElementById('clear-all-music-btn');

    async function fetchServerFolders() {
        try {
            const res = await fetch('/api/folders');
            const folders = await res.json();
            renderServerFoldersList(folders);
            return folders;
        } catch (e) {
            console.error("Failed to fetch server folders:", e);
            return [];
        }
    }

    function renderServerFoldersList(folders) {
        if (!serverFoldersList) return;
        serverFoldersList.innerHTML = '';
        if (folders.length === 0) {
            serverFoldersList.innerHTML = '<span style="color: var(--text-secondary); font-size: 0.75rem; font-style: italic;">No server folders configured.</span>';
            return;
        }
        folders.forEach(folder => {
            const item = document.createElement('div');
            item.className = 'server-folder-item';
            item.style.display = 'flex';
            item.style.justifyContent = 'space-between';
            item.style.alignItems = 'center';
            item.style.background = 'rgba(255, 255, 255, 0.02)';
            item.style.border = '1px solid var(--card-border)';
            item.style.borderRadius = '8px';
            item.style.padding = '8px 12px';
            item.style.fontSize = '0.75rem';
            item.style.wordBreak = 'break-all';
            
            const nameSpan = document.createElement('span');
            nameSpan.textContent = folder;
            nameSpan.style.color = 'var(--text-primary)';
            nameSpan.style.marginRight = '8px';

            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'settings-action-btn delete-action';
            deleteBtn.style.padding = '4px 8px';
            deleteBtn.style.fontSize = '0.65rem';
            deleteBtn.style.minWidth = 'auto';
            deleteBtn.style.flex = '0';
            deleteBtn.style.marginTop = '0';
            deleteBtn.innerHTML = '<i class="fa-solid fa-trash-can"></i>';
            deleteBtn.addEventListener('click', async (e) => {
                e.stopPropagation();
                const confirmed = await showCustomConfirm("Remove Folder", `Remove folder "${folder}"?`, true);
                if (confirmed) {
                    await removeServerFolder(folder);
                }
            });

            item.appendChild(nameSpan);
            item.appendChild(deleteBtn);
            serverFoldersList.appendChild(item);
        });
    }

    async function addServerFolder(path) {
        try {
            const res = await fetch('/api/folders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ folderPath: path })
            });
            const data = await res.json();
            if (data.error) {
                alert("Error: " + data.error);
            } else {
                if (serverFolderPathInput) serverFolderPathInput.value = '';
                renderServerFoldersList(data.folders);
                await reloadLibraryFromServer();
            }
        } catch (e) {
            console.error("Failed to add server folder:", e);
            alert("Failed to add folder: " + e.message);
        }
    }

    async function removeServerFolder(path) {
        try {
            const res = await fetch(`/api/folders?folderPath=${encodeURIComponent(path)}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (data.error) {
                alert("Error: " + data.error);
            } else {
                renderServerFoldersList(data.folders);
                await reloadLibraryFromServer();
            }
        } catch (e) {
            console.error("Failed to remove server folder:", e);
        }
    }

    function parseServerSongMetadata(song) {
        // If song already has metadata parsed by server or valid duration:
        if ((song.title && song.artist) || song.format === 'flac' || (song.duration && Number(song.duration) > 0)) {
            return Promise.resolve(generateServerFallbackMetadata(song));
        }

        return new Promise((resolve) => {
            const timeoutId = setTimeout(() => {
                resolve(generateServerFallbackMetadata(song));
            }, 5000);

            const absoluteUrl = window.location.origin + song.url;
            window.jsmediatags.read(absoluteUrl, {
                onSuccess: function (tag) {
                    clearTimeout(timeoutId);

                    const tags = tag.tags || {};
                    let title = tags.title ? tags.title.trim() : "";
                    let artist = tags.artist ? tags.artist.trim() : "";
                    let album = tags.album ? tags.album.trim() : "";
                    let year = tags.year ? String(tags.year).trim() : "";
                    let cover = song.folderCoverUrl || DEFAULT_COVER;

                    if (!title) {
                        const filenameInfo = parseFilename(song.name);
                        title = filenameInfo.title;
                        if (!artist) artist = filenameInfo.artist;
                    }

                    if (!artist) {
                        const pathInfo = parseRelativePath(song.path);
                        artist = pathInfo.artist || "Unknown Artist";
                    }

                    if (!album) {
                        const pathInfo = parseRelativePath(song.path);
                        album = pathInfo.album || "Unknown Album";
                    }

                    if (tags.picture && song.path) {
                        cover = `/api/cover?path=${encodeURIComponent(song.path)}`;
                    }

                    const ext = (song.name || song.path || song.url || '').split('?')[0].split('.').pop().toLowerCase();
                    const parsedDur = (song.duration && !isNaN(song.duration) && Number(song.duration) > 0) ? Number(song.duration) : undefined;
                    resolve({
                        path: song.path,
                        src: song.url,
                        format: song.format || ext,
                        title: title || song.name,
                        artist: artist,
                        album: album,
                        year: year,
                        duration: parsedDur,
                        cover: cover
                    });
                },
                onError: function (err) {
                    clearTimeout(timeoutId);
                    console.warn("jsmediatags failed on:", song.url, err);
                    resolve(generateServerFallbackMetadata(song));
                }
            });
        });
    }

    function generateServerFallbackMetadata(song) {
        if (!song) return null;
        const songName = song.name || (song.path ? song.path.replace(/^.*[\\\/]/, '') : '') || '';
        const pathInfo = parseRelativePath(song.path || '');
        const fileInfo = parseFilename(songName);
        const ext = (songName || song.path || song.url || '').split('?')[0].split('.').pop().toLowerCase();
        const fallbackDur = (song.duration && !isNaN(song.duration) && Number(song.duration) > 0) ? Number(song.duration) : undefined;

        return {
            path: song.path,
            src: song.url,
            format: song.format || ext,
            title: song.title || fileInfo.title || songName || 'Unknown Title',
            artist: song.artist || fileInfo.artist || pathInfo.artist || "Unknown Artist",
            album: song.album || pathInfo.album || "Unknown Album",
            year: song.year || "",
            duration: fallbackDur,
            cover: song.folderCoverUrl || song.cover || DEFAULT_COVER,
            isSoundCloud: song.isSoundCloud || false,
            source: song.source || undefined
        };
    }

    async function reloadLibraryFromServer(forceRefresh = false) {
        window.isLibraryScanning = true;
        window.dispatchEvent(new CustomEvent('moonplayer-library-loading', { detail: { scanning: true } }));
        try {
            searchResults.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-spinner fa-spin"></i>
                    <p>Scanning Server Folders...</p>
                    <span id="scan-progress">Fetching track list...</span>
                </div>
            `;

            const url = forceRefresh ? '/api/songs?refresh=true' : '/api/songs';
            const res = await fetch(url);
            const songs = await res.json();
            window.serverRawSongs = songs;

            try {
                const durRes = await fetch('/api/track-durations');
                const durData = await durRes.json();
                if (durData && durData.durations && Array.isArray(songs)) {
                    songs.forEach((s) => {
                        if ((!s.duration || Number(s.duration) <= 0) && durData.durations[s.path]) {
                            s.duration = durData.durations[s.path];
                        }
                    });
                }
            } catch (e) {}

            if (!songs || songs.length === 0) {
                allSongs = [];
                restoreSoundCloudTracksToAllSongs();
                buildLibraries();
                setupFuseSearch();
                renderLibraryPanel();
                searchResults.innerHTML = `
                    <div class="empty-state">
                        <i class="fa-solid fa-music"></i>
                        <p>No music found</p>
                        <span>Add server music folders in settings to load your library.</span>
                    </div>
                `;
                const songList = document.getElementById('song-list');
                if (songList) {
                    songList.innerHTML = `
                        <div class="empty-playlist">
                            <p>Load directories to display tracks here</p>
                        </div>
                    `;
                }
                const detailTitle = document.getElementById('detail-title');
                const detailArtist = document.getElementById('detail-artist');
                const detailMeta = document.getElementById('detail-meta');
                if (detailTitle) detailTitle.textContent = "Welcome to MoonPlayer";
                if (detailArtist) detailArtist.textContent = "Load your offline music files";
                if (detailMeta) detailMeta.textContent = "Select a folder to start indexing tracks";
                if (currentSelectedPlaylistName) {
                    selectPlaylist(currentSelectedPlaylistName);
                }
                return;
            }

            // Immediately populate allSongs with server fallbacks BEFORE any IndexedDB or tag parsing
            // so all tracks are immediately accessible for search, playlists, and M3U import
            allSongs = deduplicateSongs(songs.map(generateServerFallbackMetadata));
            window.allSongs = allSongs;
            detectAndFixInvertedSongs(allSongs);
            buildLibraries();
            setupFuseSearch();
            renderLibraryPanel();

            // On desktop: immediately open first album so right panel is populated instantly
            const isDesktopEarly = !window.AndroidBridge && window.innerWidth > 900;
            if (isDesktopEarly && albums && albums.length > 0) {
                const songList = document.getElementById('song-list');
                const isEmptyOrWelcome = !songList || songList.querySelector('.empty-playlist') || songList.children.length === 0;
                if (isEmptyOrWelcome) {
                    selectAlbum(albums[0].albumKey);
                }
            }

            // Fetch cached metadata in bulk
            const cachedResults = await getAllCachedMetadata(allSongs.map(s => s.path));
            const processedSongs = [];
            const toCacheAsync = [];

            allSongs.forEach((song, idx) => {
                const cached = cachedResults[idx];
                if (cached) {
                    if (!cached.format && song.format) {
                        cached.format = song.format;
                    }
                    if (typeof cached.cover === 'string' && cached.cover.startsWith('data:')) {
                        cached.cover = song.folderCoverUrl || (song.path ? `/api/cover?path=${encodeURIComponent(song.path)}` : DEFAULT_COVER);
                        cacheMetadata(song.path, cached).catch(() => {});
                    }
                    if ((!cached.duration || isNaN(cached.duration) || Number(cached.duration) <= 0) && song.duration && Number(song.duration) > 0) {
                        cached.duration = Number(song.duration);
                        cacheMetadata(song.path, cached).catch(() => {});
                    }
                    ensureTrackStreamUrl(cached);
                    processedSongs.push(cached);
                } else {
                    const fallback = generateServerFallbackMetadata(song);
                    ensureTrackStreamUrl(fallback);
                    processedSongs.push(fallback);
                    toCacheAsync.push(fallback);
                }
            });

            allSongs = deduplicateSongs(processedSongs);
            restoreSoundCloudTracksToAllSongs();
            allSongs = deduplicateSongs(allSongs);
            window.allSongs = allSongs;
            detectAndFixInvertedSongs(allSongs);
            buildLibraries();
            setupFuseSearch();
            renderLibraryPanel();

            // Background silent caching to IndexedDB without blocking UI or showing spinner
            if (toCacheAsync.length > 0) {
                setTimeout(async () => {
                    const chunkSize = 50;
                    for (let i = 0; i < toCacheAsync.length; i += chunkSize) {
                        const chunk = toCacheAsync.slice(i, i + chunkSize);
                        await Promise.all(chunk.map(item => cacheMetadata(item.path, item).catch(() => {})));
                        await new Promise(r => setTimeout(r, 40));
                    }
                }, 100);
            }

            if (currentSelectedPlaylistName) {
                selectPlaylist(currentSelectedPlaylistName);
            } else if (!currentPlaylist || currentPlaylist.length === 0) {
                if (allSongs.length > 0) {
                    currentPlaylist = [...allSongs];
                }
            }

            // On desktop: if no album is currently open, open the first album so the right panel is ready
            const isDesktop = !window.AndroidBridge && window.innerWidth > 900;
            if (isDesktop && albums && albums.length > 0) {
                const songList = document.getElementById('song-list');
                const isEmptyOrWelcome = !songList || songList.querySelector('.empty-playlist') || songList.children.length === 0;
                if (isEmptyOrWelcome) {
                    selectAlbum(albums[0].albumKey);
                }
            }
        } catch (e) {
            console.error("Failed to load library from server:", e);
            restoreSoundCloudTracksToAllSongs();
            buildLibraries();
            setupFuseSearch();
            renderLibraryPanel();
            if (currentSelectedPlaylistName) {
                selectPlaylist(currentSelectedPlaylistName);
            }
            searchResults.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-circle-exclamation"></i>
                    <p>Failed to scan server folders</p>
                    <span>Check your connection or settings.</span>
                </div>
            `;
        } finally {
            window.allSongs = allSongs;
            window.isLibraryLoaded = true;
            window.isLibraryScanning = false;
            if (window.MoonPlayer) {
                window.MoonPlayer.emit('libraryLoaded', { allSongs, albums, artists });
            }
            window.dispatchEvent(new CustomEvent('moonplayer-library-loading', { detail: { scanning: false } }));

            // Background polling to catch newly parsed durations for non-FLAC files
            const pollServerDurations = async () => {
                const missing = (allSongs || []).filter(s => (!s.duration || Number(s.duration) <= 0) && s.path && !s.isSoundCloud);
                if (missing.length === 0) return;
                try {
                    const durRes = await fetch('/api/track-durations');
                    const durData = await durRes.json();
                    if (durData && durData.durations) {
                        let anyUpdated = false;
                        allSongs.forEach(s => {
                            if ((!s.duration || Number(s.duration) <= 0) && durData.durations[s.path]) {
                                s.duration = durData.durations[s.path];
                                anyUpdated = true;
                                cacheMetadata(s.path, s).catch(() => {});
                                window.dispatchEvent(new CustomEvent('moonplayer-duration-updated', {
                                    detail: { path: s.path, id: s.id, duration: s.duration }
                                }));
                            }
                        });
                        if (anyUpdated) {
                            buildLibraries();
                            if (typeof renderSongList === 'function') renderSongList();
                            if (typeof renderLibraryPanel === 'function') renderLibraryPanel();
                        }
                    }
                } catch (e) {}
            };
            setTimeout(pollServerDurations, 2000);
            setTimeout(pollServerDurations, 5000);
            setTimeout(pollServerDurations, 12000);
        }
    }

    // Set up add server folder event handlers
    if (addServerFolderBtn && serverFolderPathInput) {
        addServerFolderBtn.addEventListener('click', async () => {
            const folderPath = serverFolderPathInput.value.trim();
            if (!folderPath) {
                alert("Please enter a folder path.");
                return;
            }
            await addServerFolder(folderPath);
        });

        serverFolderPathInput.addEventListener('keydown', async (e) => {
            if (e.key === 'Enter') {
                const folderPath = serverFolderPathInput.value.trim();
                if (!folderPath) return;
                await addServerFolder(folderPath);
            }
        });
    }

    // Set up clear all music button handler
    if (clearAllMusicBtn) {
        clearAllMusicBtn.addEventListener('click', async () => {
            const confirmed = await showCustomConfirm("Clear All Music", "Are you sure you want to clear all music? This will remove all server folders and reset the library cache.", true);
            if (confirmed) {
                try {
                    await fetch('/api/folders/clear', { method: 'POST' });
                    await clearMetadataCache();
                    localStorage.removeItem('moonplayer_playlists');
                    playlists = {};
                    currentSelectedPlaylistName = null;
                    allSongs = [];
                    albums = [];
                    artists = [];
                    currentPlaylist = [];
                    currentlyPlayingIndex = -1;
                    
                    if (serverFoldersList) {
                        serverFoldersList.innerHTML = '<span style="color: var(--text-secondary); font-size: 0.75rem; font-style: italic;">No server folders configured.</span>';
                    }
                    
                    buildLibraries();
                    setupFuseSearch();
                    renderLibraryPanel();

                    const songList = document.getElementById('song-list');
                    if (songList) {
                        songList.innerHTML = `
                            <div class="empty-playlist">
                                <p>Load directories to display tracks here</p>
                            </div>
                        `;
                    }
                    const detailTitle = document.getElementById('detail-title');
                    const detailArtist = document.getElementById('detail-artist');
                    const detailMeta = document.getElementById('detail-meta');
                    if (detailTitle) detailTitle.textContent = "Welcome to MoonPlayer";
                    if (detailArtist) detailArtist.textContent = "Load your offline music files";
                    if (detailMeta) detailMeta.textContent = "Select a folder to start indexing tracks";
                    const trackTitleEl = document.getElementById('track-title');
                    if (trackTitleEl) trackTitleEl.innerHTML = 'Select a folder with music';
                    const miniTrackTitleEl = document.getElementById('mini-track-title');
                    if (miniTrackTitleEl) miniTrackTitleEl.innerHTML = 'MoonPlayer - Empty Playlist';
                    
                    alert("All music cleared successfully.");
                } catch (e) {
                    console.error("Failed to clear music:", e);
                    alert("Error clearing music: " + e.message);
                }
            }
        });
    }



    // ==========================================
    // 13. MEDIA SESSION API INTEGRATION
    // ==========================================
    function updateMediaSessionMetadata(song) {
        if (!song) return;
        window._currentPlayingSong = song;
        if ('mediaSession' in navigator) {
            const artworkUrl = new URL(song.cover || DEFAULT_COVER, window.location.href).href;
            navigator.mediaSession.metadata = new MediaMetadata({
                title: song.title,
                artist: song.artist,
                album: song.album || 'MoonPlayer Library',
                artwork: [
                    { src: artworkUrl, sizes: '96x96', type: 'image/png' },
                    { src: artworkUrl, sizes: '128x128', type: 'image/png' },
                    { src: artworkUrl, sizes: '192x192', type: 'image/png' },
                    { src: artworkUrl, sizes: '256x256', type: 'image/png' },
                    { src: artworkUrl, sizes: '384x384', type: 'image/png' },
                    { src: artworkUrl, sizes: '512x512', type: 'image/png' }
                ]
            });
        }
        if (typeof window.syncAndroidPlayback === 'function') {
            window.syncAndroidPlayback(song);
        }
    }

    // Ensure we keep track of the playback state
    function updateMediaSessionPlaybackState(state) {
        if ('mediaSession' in navigator) {
            navigator.mediaSession.playbackState = state;
        }
        if (typeof window.syncAndroidPlayback === 'function') {
            window.syncAndroidPlayback(null, state);
        }
    }

    function initMediaSessionHandlers() {
        if ('mediaSession' in navigator) {
            navigator.mediaSession.setActionHandler('play', () => {
                if (playBtn) playBtn.click();
            });
            navigator.mediaSession.setActionHandler('pause', () => {
                if (playBtn) playBtn.click();
            });
            navigator.mediaSession.setActionHandler('previoustrack', () => {
                handlePrev();
            });
            navigator.mediaSession.setActionHandler('nexttrack', () => {
                handleNext();
            });
            navigator.mediaSession.setActionHandler('seekbackward', (details) => {
                const offset = details.seekOffset || 10;
                bgAudio.currentTime = Math.max(0, bgAudio.currentTime - offset);
            });
            navigator.mediaSession.setActionHandler('seekforward', (details) => {
                const offset = details.seekOffset || 10;
                bgAudio.currentTime = Math.min(bgAudio.duration || 0, bgAudio.currentTime + offset);
            });
        }
    }
    initMediaSessionHandlers();

    // ==========================================
    // 14. GLOBAL KEYBOARD SHORTCUTS
    // ==========================================
    const isTypingInInput = () => {
        const activeEl = document.activeElement;
        if (!activeEl) return false;
        const tag = activeEl.tagName.toLowerCase();
        return tag === 'input' || tag === 'textarea' || activeEl.isContentEditable;
    };

    document.addEventListener('keydown', (e) => {
        if (isTypingInInput()) return;

        switch (e.code) {
            case 'Space':
                e.preventDefault();
                if (playBtn) playBtn.click();
                break;
            case 'ArrowLeft':
                e.preventDefault();
                if (bgAudio) bgAudio.currentTime = Math.max(0, bgAudio.currentTime - 5);
                break;
            case 'ArrowRight':
                e.preventDefault();
                if (bgAudio) bgAudio.currentTime = Math.min(bgAudio.duration || 0, bgAudio.currentTime + 5);
                break;
            case 'ArrowUp':
                e.preventDefault();
                if (volumeSlider) {
                    const newVol = Math.min(1, parseFloat(volumeSlider.value) + 0.05);
                    setVolume(newVol);
                }
                break;
            case 'ArrowDown':
                e.preventDefault();
                if (volumeSlider) {
                    const newVol = Math.max(0, parseFloat(volumeSlider.value) - 0.05);
                    setVolume(newVol);
                }
                break;
            case 'KeyM':
                e.preventDefault();
                if (muteBtn) muteBtn.click();
                break;
            case 'KeyL':
                if (document.body && document.body.classList.contains('mode-riff')) break;
                e.preventDefault();
                if (likeBtn) likeBtn.click();
                break;
            case 'KeyS':
                e.preventDefault();
                if (shuffleBtn) shuffleBtn.click();
                break;
            case 'KeyR':
                e.preventDefault();
                if (loopBtn) loopBtn.click();
                break;
        }
    });

    // Restore focus to document body on Alt+Tab/focus window so global shortcuts work immediately
    document.body.setAttribute('tabindex', '-1');
    const restoreFocus = () => {
        const activeEl = document.activeElement;
        if (activeEl) {
            const tag = activeEl.tagName.toLowerCase();
            if (tag === 'input' || tag === 'textarea' || activeEl.isContentEditable) {
                return; // Keep focus on typing inputs
            }
        }
        document.body.focus();
    };
    window.addEventListener('focus', restoreFocus);
    document.addEventListener('focusin', restoreFocus);
    restoreFocus();

    // ==========================================
    // 15. SLEEP TIMER LOGIC (CUSTOM DROPDOWN)
    // ==========================================
    const sleepTimerDropdown = document.getElementById('sleep-timer-dropdown');
    const selectedSleepTimerText = document.getElementById('selected-sleep-timer-text');
    const sleepTimerCountdownContainer = document.getElementById('sleep-timer-countdown-container');
    const sleepTimerCountdownVal = document.getElementById('sleep-timer-countdown-val');

    if (sleepTimerDropdown) {
        sleepTimerDropdown.addEventListener('click', (e) => {
            e.stopPropagation();
            sleepTimerDropdown.classList.toggle('open');
        });

        document.addEventListener('click', () => {
            sleepTimerDropdown.classList.remove('open');
        });
    }

    // Custom Dropdown Option Select for Sleep Timer
    document.querySelectorAll('#sleep-timer-options-list .dropdown-option').forEach(option => {
        option.addEventListener('click', (e) => {
            e.stopPropagation();
            const val = option.getAttribute('data-value');
            
            if (selectedSleepTimerText) {
                selectedSleepTimerText.textContent = `▼ ${option.textContent}`;
            }
            if (sleepTimerDropdown) {
                sleepTimerDropdown.classList.remove('open');
            }

            // Clear any active sleep timer
            if (sleepTimerId) {
                clearInterval(sleepTimerId);
                sleepTimerId = null;
            }
            sleepTimerTarget = null;

            if (val === 'off') {
                if (sleepTimerCountdownContainer) {
                    sleepTimerCountdownContainer.classList.add('hidden');
                }
                return;
            }

            const minutes = parseInt(val, 10);
            sleepTimerTarget = Date.now() + minutes * 60 * 1000;
            
            if (sleepTimerCountdownContainer) {
                sleepTimerCountdownContainer.classList.remove('hidden');
            }
            
            updateSleepTimerCountdown();

            sleepTimerId = setInterval(() => {
                updateSleepTimerCountdown();
            }, 1000);
        });
    });

    function updateSleepTimerCountdown() {
        if (!sleepTimerTarget) return;

        const timeLeft = sleepTimerTarget - Date.now();

        if (timeLeft <= 0) {
            clearInterval(sleepTimerId);
            sleepTimerId = null;
            sleepTimerTarget = null;
            
            if (sleepTimerCountdownVal) {
                sleepTimerCountdownVal.textContent = "00:00";
            }
            
            // Premium Touch: Fade out over 5 seconds before pausing
            if (isPlaying && bgAudio) {
                const initialVol = bgAudio.volume;
                const fadeDuration = 5000; // 5 seconds
                const fadeInterval = 100;
                const steps = fadeDuration / fadeInterval;
                let currentStep = 0;

                const fadeOutTimer = setInterval(() => {
                    currentStep++;
                    const vol = initialVol * (1 - (currentStep / steps));
                    if (vol <= 0 || isNaN(vol)) {
                        clearInterval(fadeOutTimer);
                        bgAudio.pause();
                        bgAudio.volume = initialVol; // restore original volume for next play
                        isPlaying = false;
                        if (playIcon) playIcon.className = 'fa-solid fa-play';
                        setCoverAnimationState(false);
                        updateMediaSessionPlaybackState('paused');
                        updateHighlighting();
                    } else {
                        bgAudio.volume = vol;
                    }
                }, fadeInterval);
            } else {
                if (bgAudio) bgAudio.pause();
                isPlaying = false;
                if (playIcon) playIcon.className = 'fa-solid fa-play';
                setCoverAnimationState(false);
                updateMediaSessionPlaybackState('paused');
                updateHighlighting();
            }

            if (selectedSleepTimerText) {
                selectedSleepTimerText.textContent = "▼ Disabled";
            }
            if (sleepTimerCountdownContainer) {
                sleepTimerCountdownContainer.classList.add('hidden');
            }
            return;
        }

        const mins = Math.floor(timeLeft / 60000);
        const secs = Math.floor((timeLeft % 60000) / 1000);
        
        if (sleepTimerCountdownVal) {
            sleepTimerCountdownVal.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        }
    }

    // Startup initialization
    async function initServerLibrary() {
        updateLikeButtonState();
        
        // Bind click event for Back Button
        const navBackBtn = document.getElementById('nav-back-btn');
        if (navBackBtn) {
            navBackBtn.addEventListener('click', handleGoBack);
        }

        // Maximize / Minimize View logic
        const maximizeBtn = document.getElementById('maximize-btn');
        const dashboardLayout = document.querySelector('.dashboard-layout');

        function toggleMaximizeView() {
            if (!dashboardLayout || !maximizeBtn) return;
            const isMaximized = dashboardLayout.classList.toggle('maximized-view');
            maximizeBtn.classList.toggle('maximized', isMaximized);
            const mainContainer = document.querySelector('.main-container');
            const bioCard = document.querySelector('.bio-card');
            if (mainContainer) mainContainer.classList.toggle('has-maximized', isMaximized);
            if (bioCard) bioCard.classList.toggle('has-maximized', isMaximized);
            const icon = maximizeBtn.querySelector('i');
            
            if (isMaximized) {
                if (icon) icon.className = 'fa-solid fa-compress';
                maximizeBtn.setAttribute('title', 'Restore View');
            } else {
                if (icon) icon.className = 'fa-solid fa-expand';
                maximizeBtn.setAttribute('title', 'Maximize View');
            }

            setTimeout(() => {
                window.dispatchEvent(new Event('resize'));
            }, 300);
        }

        if (maximizeBtn) {
            maximizeBtn.addEventListener('click', toggleMaximizeView);
        }

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const visibleModal = document.querySelector('.modal-overlay.visible');
                if (visibleModal) {
                    if (visibleModal.id === 'settings-modal' || visibleModal.id === 'equalizer-modal') {
                        visibleModal.classList.remove('visible');
                    }
                    return;
                }
                if (dashboardLayout && dashboardLayout.classList.contains('maximized-view')) {
                    toggleMaximizeView();
                }
            }
        });
        
        // Global Drag & Drop support for M3U / M3U8 playlists
        window.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.dataTransfer) {
                e.dataTransfer.dropEffect = 'copy';
            }
        });

        window.addEventListener('drop', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                for (const file of e.dataTransfer.files) {
                    const ext = (file.name || '').split('.').pop().toLowerCase();
                    if (ext === 'm3u' || ext === 'm3u8') {
                        await importM3UFile(file, null);
                    }
                }
            }
        });

        // Initialize history stack with current/initial home state
        pushToHistory({ type: 'home' });

        async function syncSoundCloudLikesInBackground() {
            try {
                const res = await fetch('/api/soundcloud/likes?limit=50');
                const data = await res.json();
                if (data && Array.isArray(data.tracks) && data.tracks.length > 0) {
                    data.tracks.forEach(t => {
                        if (t && t.id != null) scLikedIds.add(String(t.id));
                    });
                    saveScLikedIds();
                    updateLikeButtonState();
                    if (window.MoonPlayer) {
                        window.MoonPlayer.emit('likedChange', null);
                    }
                }
            } catch (e) {}
        }

        try {
            window.isLibraryScanning = true;
            window.dispatchEvent(new CustomEvent('moonplayer-library-loading', { detail: { scanning: true } }));
            syncSoundCloudLikesInBackground();
            const folders = await fetchServerFolders();
            if (folders && folders.length > 0) {
                await reloadLibraryFromServer();
            } else {
                window.isLibraryLoaded = true;
                window.isLibraryScanning = false;
                window.dispatchEvent(new CustomEvent('moonplayer-library-loading', { detail: { scanning: false } }));
                if (window.MoonPlayer) window.MoonPlayer.emit('libraryLoaded', { allSongs: allSongs || [], albums: albums || [], artists: artists || [] });
            }
        } catch (e) {
            console.error('Failed to init server library:', e);
            window.isLibraryLoaded = true;
            window.isLibraryScanning = false;
            window.dispatchEvent(new CustomEvent('moonplayer-library-loading', { detail: { scanning: false } }));
            if (window.MoonPlayer) window.MoonPlayer.emit('libraryLoaded', { allSongs: allSongs || [], albums: albums || [], artists: artists || [] });
        }
    }

    // Global track getters for AndroidBridge and MediaSession synchronization
    window.getCurrentTrack = function() {
        if (typeof allSongs !== 'undefined' && typeof currentlyPlayingIndex !== 'undefined' && currentlyPlayingIndex >= 0 && allSongs[currentlyPlayingIndex]) {
            return allSongs[currentlyPlayingIndex];
        }
        return window._currentPlayingSong || null;
    };

    window.isTrackLiked = isTrackLiked;
    window.isCurrentTrackLiked = function(track = null) {
        if (track) return isTrackLiked(track);
        const current = window.getCurrentTrack ? window.getCurrentTrack() : null;
        return current ? isTrackLiked(current) : false;
    };
    // ==========================================
    // 16. MOONPLAYER <-> RIFF UI REACTIVE BRIDGE
    // ==========================================
    function setPlayerUIMode(mode) {
        if (mode !== 'riff' && mode !== 'moon') mode = 'moon';
        if (window.__currentUIMode === mode && document.body.classList.contains(`mode-${mode}`)) return;
        window.__currentUIMode = mode;
        localStorage.setItem('moonplayer_ui_mode', mode);

        const riffStyle = document.getElementById('riff-stylesheet');
        const riffDynamicTheme = document.getElementById('riff-dynamic-theme');
        const dynamicIsland = document.getElementById('dynamic-island');
        const mainContainer = document.querySelector('.main-container');
        const islandContainer = document.querySelector('.dynamic-island-container');
        const snowContainer = document.getElementById('snow-container');
        const preloaderOverlay = document.getElementById('preloader-overlay');

        if (mode === 'riff') {
            document.documentElement.classList.remove('mode-moon');
            document.documentElement.classList.add('mode-riff');
            document.body.classList.remove('mode-moon');
            document.body.classList.add('mode-riff');
            if (riffStyle) riffStyle.disabled = false;
            if (riffDynamicTheme) riffDynamicTheme.disabled = false;

            const riffColor = localStorage.getItem('riff_theme_color') || '#D0BCFF';
            document.documentElement.style.setProperty('--accent', riffColor, 'important');

            if (preloaderOverlay) {
                preloaderOverlay.style.display = 'none';
            }

            // Auto-collapse / stop Dynamic Island visualizer in Riff mode
            if (dynamicIsland) {
                dynamicIsland.classList.remove('expanded', 'locked', 'queue-expanded', 'lyrics-expanded');
                if (typeof stopVisualizer === 'function') stopVisualizer();
            }

            // Sync Riff UI
            if (window.RiffUI && typeof window.RiffUI.onActivate === 'function') {
                window.RiffUI.onActivate();
            } else if (window.RiffUI && typeof window.RiffUI.syncWithPlayer === 'function') {
                window.RiffUI.syncWithPlayer();
            }
        } else {
            document.documentElement.classList.remove('mode-riff');
            document.documentElement.classList.add('mode-moon');
            document.body.classList.remove('mode-riff');
            document.body.classList.add('mode-moon');
            if (riffStyle) riffStyle.disabled = true;
            if (riffDynamicTheme) riffDynamicTheme.disabled = true;

            // Restore MoonPlayer Classic DOM containers
            if (preloaderOverlay) preloaderOverlay.style.display = 'none';
            if (mainContainer) {
                mainContainer.classList.add('visible');
                mainContainer.style.removeProperty('display');
            }
            if (islandContainer) {
                islandContainer.classList.add('visible');
                islandContainer.style.removeProperty('display');
            }
            if (snowContainer) {
                snowContainer.style.removeProperty('display');
            }

            // Deactivate Riff UI loops
            if (window.RiffUI && typeof window.RiffUI.onDeactivate === 'function') {
                window.RiffUI.onDeactivate();
            }

            // Refresh MoonPlayer visual state
            updateHighlighting();
            updateLikeButtonState();
            if (typeof updateMiniWaveform === 'function') updateMiniWaveform();
            const moonColor = localStorage.getItem('moonplayer_accent') || cachedAccentColor || '#ffffff';
            if (typeof updateAccentColor === 'function') updateAccentColor(moonColor);
        }

        // Update Settings Buttons UI in MoonPlayer modal
        const moonUiMoon = document.getElementById('moon-settings-ui-moon');
        const moonUiRiff = document.getElementById('moon-settings-ui-riff');
        if (moonUiMoon) moonUiMoon.classList.toggle('active', mode === 'moon');
        if (moonUiRiff) moonUiRiff.classList.toggle('active', mode === 'riff');

        // Update Settings Buttons UI in Riff Settings view
        const riffOptRiff = document.getElementById('ui-opt-riff');
        const riffOptMoon = document.getElementById('ui-opt-moon');
        const riffValMode = document.getElementById('val-ui-mode');
        if (riffOptRiff) riffOptRiff.classList.toggle('active', mode === 'riff');
        if (riffOptMoon) riffOptMoon.classList.toggle('active', mode === 'moon');
        if (riffValMode) riffValMode.textContent = mode === 'riff' ? 'Riff UI (M3)' : 'MoonPlayer Classic';

        console.log('[MoonPlayer] UI Mode switched to:', mode);
    }

    // Expose window.MoonPlayer Public API
    window.MoonPlayer = {
        isSameTrack: (t1, t2) => isSameTrack(t1, t2),
        normalizeTrackPath: (p) => normalizeTrackPath(p),
        normalizeTrackString: (s) => normalizeTrackString(s),
        getAudioContext: () => audioContext,
        getEqFilterNodes: () => [...eqFilterNodes],
        getPreampNode: () => preampGainNode,
        // Queue & History
        getQueue: () => (Array.isArray(playQueue) ? playQueue : (allSongs || [])),
        getQueueIndex: () => (typeof playQueueIndex === 'number' ? playQueueIndex : (currentlyPlayingIndex >= 0 ? currentlyPlayingIndex : 0)),
        setQueue: (q, idx = 0) => {
            playQueue = [...q];
            playQueueIndex = idx;
            window.MoonPlayer.emit('queueChange', { queue: playQueue, index: playQueueIndex });
        },
        getHistory: () => (Array.isArray(window._playbackHistory) ? window._playbackHistory : []),
        getFavorites: () => (allSongs || []).filter(s => isTrackLiked(s)),
        getLikedSongs: () => (allSongs || []).filter(s => isTrackLiked(s)),
        isLiked: (song) => isTrackLiked(song),

        getAudio: () => bgAudio,
        getAudioElement: () => bgAudio,
        getAllSongs: () => (Array.isArray(allSongs) ? allSongs : []),
        getAlbums: () => (Array.isArray(albums) ? albums : []),
        getArtists: () => (Array.isArray(artists) ? artists : []),
        getPlaylists: () => (playlists || {}),
        resolveTrack: (pathOrUri) => {
            if (!pathOrUri) return null;
            const normP = typeof normalizeTrackPath === 'function' ? normalizeTrackPath(pathOrUri) : String(pathOrUri).toLowerCase().replace(/\\/g, '/');
            let found = (allSongs || []).find(s => {
                if (!s) return false;
                if (s.path && (s.path === pathOrUri || (typeof normalizeTrackPath === 'function' && normalizeTrackPath(s.path) === normP))) return true;
                if (s.id && (`soundcloud:${s.id}` === pathOrUri || String(s.id) === pathOrUri)) return true;
                return false;
            });
            if (!found && soundCloudTracksCache.has(pathOrUri)) {
                found = soundCloudTracksCache.get(pathOrUri);
            } else if (!found && isSoundCloudPath(pathOrUri)) {
                const scId = extractSoundCloudId(pathOrUri);
                if (scId) found = soundCloudTracksCache.get(`soundcloud:${scId}`) || soundCloudTracksCache.get(scId);
            }
            return found || null;
        },
        getPlaylistTracks: (playlistName) => {
            const savedPaths = (playlists && playlists[playlistName]) || [];
            return savedPaths.map(p => window.MoonPlayer.resolveTrack(p)).filter(Boolean);
        },
        getCurrentSong: () => (currentlyPlayingIndex >= 0 && allSongs && allSongs[currentlyPlayingIndex]) ? allSongs[currentlyPlayingIndex] : (window._currentPlayingSong || null),
        getCurrentTrack: () => (currentlyPlayingIndex >= 0 && allSongs && allSongs[currentlyPlayingIndex]) ? allSongs[currentlyPlayingIndex] : (window._currentPlayingSong || null),
        isPlaying: () => (bgAudio ? !bgAudio.paused : false),
        isLoading: () => {
            if (bgAudio && !bgAudio.paused) return false;
            return typeof isTrackLoading !== 'undefined' ? isTrackLoading : false;
        },
        getCurrentTime: () => (bgAudio ? bgAudio.currentTime : 0),
        getDuration: () => (bgAudio ? bgAudio.duration : 0),
        getVolume: () => {
            const saved = localStorage.getItem('moonplayer_volume');
            if (saved !== null && !isNaN(parseFloat(saved))) return parseFloat(saved);
            if (volumeSlider && !isNaN(parseFloat(volumeSlider.value))) return parseFloat(volumeSlider.value);
            return bgAudio ? bgAudio.volume : 0.5;
        },
        isMuted: () => (bgAudio ? bgAudio.muted : false),
        isShuffle: () => isShuffle,
        getLoopMode: () => isLoop,
        getRepeatMode: () => isLoop,
        getActiveLyricIndex: () => (typeof currentLyricsIndex !== 'undefined' ? currentLyricsIndex : -1),
        getAnalyser: () => (typeof analyser !== 'undefined' ? analyser : null),
        getDataArray: () => (typeof dataArray !== 'undefined' ? dataArray : null),
        getAudioContext: () => (typeof audioContext !== 'undefined' ? audioContext : null),
        getSourceNode: () => (typeof sourceNode !== 'undefined' ? sourceNode : null),
        initAudioContext: () => { initAudioContext(); return audioContext; },
        openFolderPicker: () => {
            const path = prompt('Enter path of music folder to add to library (e.g. D:\Music):');
            if (path && path.trim()) {
                addServerFolder(path.trim());
            }
        },

        // Equalizer API
        getEqGain: (idx) => (eqValues && eqValues[idx] !== undefined ? eqValues[idx] : 0),
        getEqBandGain: (idx) => (eqValues && eqValues[idx] !== undefined ? eqValues[idx] : 0),
        getEqValues: () => [...(eqValues || [])],
        getEqBands: () => [...(eqValues || [])],
        setEqGain: (idx, gain) => {
            if (!eqValues) return;
            eqValues[idx] = parseFloat(gain) || 0;
            currentEqPreset = 'Custom';
            if (selectedEqPresetText) selectedEqPresetText.textContent = '▼ Custom';
            const slider = document.getElementById(`eq-slider-${idx}`);
            const valEl = document.getElementById(`eq-val-${idx}`);
            if (slider) slider.value = eqValues[idx];
            if (valEl) {
                valEl.textContent = formatDbValue(eqValues[idx]);
                updateDbValClass(valEl, eqValues[idx]);
            }
            initAudioContext();
            applyEqGains();
            if (typeof drawEqCurve === 'function') drawEqCurve();
            persistEqState();
            updatePresetDeleteBtn();
            window.MoonPlayer.emit('equalizerChange', { values: [...eqValues], preset: currentEqPreset, preamp: eqPreamp, enabled: isEqEnabled });
        },
        setEqBandGain: (idx, gain) => window.MoonPlayer.setEqGain(idx, gain),
        isEqEnabled: () => isEqEnabled,
        setEqEnabled: (enabled) => {
            isEqEnabled = !!enabled;
            if (toggleEqCheckbox) toggleEqCheckbox.checked = isEqEnabled;
            if (eqStatusLabel) {
                eqStatusLabel.textContent = isEqEnabled ? 'ENABLED' : 'DISABLED';
                eqStatusLabel.classList.toggle('disabled', !isEqEnabled);
            }
            initAudioContext();
            applyEqGains();
            if (typeof drawEqCurve === 'function') drawEqCurve();
            persistEqState();
            window.MoonPlayer.emit('equalizerChange', { values: [...eqValues], preset: currentEqPreset, preamp: eqPreamp, enabled: isEqEnabled });
        },
        getEqPresets: () => ({ ...EQ_PRESETS, ...customEqPresets }),
        getCurrentEqPreset: () => currentEqPreset,
        applyEqPreset: (name) => {
            selectEqPreset(name);
            window.MoonPlayer.emit('equalizerChange', { values: [...eqValues], preset: currentEqPreset, preamp: eqPreamp, enabled: isEqEnabled });
        },
        getEqPreamp: () => eqPreamp,
        setEqPreamp: (gain) => {
            eqPreamp = parseFloat(gain) || 0;
            if (eqSliderPreamp && eqPreampVal) {
                eqSliderPreamp.value = eqPreamp;
                eqPreampVal.textContent = formatDbValue(eqPreamp);
                updateDbValClass(eqPreampVal, eqPreamp);
            }
            initAudioContext();
            applyEqGains();
            if (typeof drawEqCurve === 'function') drawEqCurve();
            persistEqState();
            window.MoonPlayer.emit('equalizerChange', { values: [...eqValues], preset: currentEqPreset, preamp: eqPreamp, enabled: isEqEnabled });
        },
        resetEq: () => {
            eqPreamp = 0;
            if (eqSliderPreamp && eqPreampVal) {
                eqSliderPreamp.value = 0;
                eqPreampVal.textContent = formatDbValue(0);
                updateDbValClass(eqPreampVal, 0);
            }
            selectEqPreset('Flat');
            window.MoonPlayer.emit('equalizerChange', { values: [...eqValues], preset: currentEqPreset, preamp: eqPreamp, enabled: isEqEnabled });
        },
        getEqFrequencies: () => [...EQ_FREQUENCIES],
        getEqLabels: () => [...EQ_LABELS],
        applyThemeColor: (color) => updateAccentColor(color),

        // Playback Rate
        getPlaybackRate: () => bgAudio.playbackRate,
        setPlaybackRate: (rate) => {
            bgAudio.playbackRate = parseFloat(rate) || 1.0;
            window.MoonPlayer.emit('playbackRateChange', bgAudio.playbackRate);
        },

        // Lyrics
        getCurrentLyrics: () => currentLyrics,
        getCurrentLyricsIndex: () => currentLyricsIndex,

        // Controls
        playTrack: (target, animDir = 0, forceReload = false) => {
            if (typeof target === 'number') {
                playTrack(target, animDir, forceReload);
            } else if (target && typeof target === 'object') {
                let idx = allSongs.findIndex(s => isSameTrack(s, target));
                if (idx !== -1) {
                    playTrack(idx, animDir, forceReload);
                } else {
                    target.globalIndex = allSongs.length;
                    ensureTrackStreamUrl(target);
                    allSongs.push(target);
                    playTrack(target.globalIndex, animDir, forceReload);
                }
            }
        },
        togglePlayPause: () => {
            togglePlayPause();
        },
        next: () => {
            handleNext();
        },
        playNext: () => {
            handleNext();
        },
        prev: () => {
            handlePrev();
        },
        playPrev: () => {
            handlePrev();
        },
        seek: (seconds) => {
            if (bgAudio && Number.isFinite(seconds)) {
                bgAudio.currentTime = Math.max(0, Math.min(seconds, bgAudio.duration || seconds));
            }
        },
        seekTo: (seconds) => {
            if (bgAudio && Number.isFinite(seconds)) {
                bgAudio.currentTime = Math.max(0, Math.min(seconds, bgAudio.duration || seconds));
            }
        },
        setVolume: (val) => {
            setVolume(parseFloat(val));
            window.MoonPlayer.emit('volumeChange', { volume: bgAudio.volume, muted: bgAudio.muted });
        },
        setMuted: (muted) => {
            bgAudio.muted = !!muted;
            window.MoonPlayer.emit('volumeChange', { volume: bgAudio.volume, muted: bgAudio.muted });
        },
        toggleShuffle: () => {
            if (shuffleBtn) shuffleBtn.click();
            else {
                isShuffle = !isShuffle;
                window.MoonPlayer.emit('shuffleChange', isShuffle);
            }
        },
        toggleRepeat: () => {
            if (loopBtn) loopBtn.click();
            else {
                if (isLoop === 'none') isLoop = 'all';
                else if (isLoop === 'all') isLoop = 'one';
                else isLoop = 'none';
                if (bgAudio) bgAudio.loop = false;
                window.MoonPlayer.emit('repeatChange', isLoop);
                if (allSongs[currentlyPlayingIndex]) {
                    sendDiscordRpcActivity(allSongs[currentlyPlayingIndex], isPlaying);
                }
            }
        },

        // Sleep Timer
        setSleepTimer: (minutes) => {
            if (sleepTimerId) {
                clearInterval(sleepTimerId);
                sleepTimerId = null;
            }
            sleepTimerTarget = null;
            const m = parseInt(minutes, 10) || 0;
            if (m > 0) {
                sleepTimerTarget = Date.now() + m * 60 * 1000;
                if (sleepTimerCountdownContainer) sleepTimerCountdownContainer.classList.remove('hidden');
                updateSleepTimerCountdown();
                sleepTimerId = setInterval(() => {
                    updateSleepTimerCountdown();
                }, 1000);
            } else {
                if (sleepTimerCountdownContainer) sleepTimerCountdownContainer.classList.add('hidden');
            }
            window.MoonPlayer.emit('sleepTimerChange', m);
        },
        getSleepTimerRemaining: () => {
            if (!sleepTimerTarget) return 0;
            return Math.max(0, Math.floor((sleepTimerTarget - Date.now()) / 1000));
        },

        // Likes & Playlists
        isTrackLiked: (song) => {
            return window.isCurrentTrackLiked(song);
        },
        toggleLike: (song) => {
            window.MoonPlayer.toggleLikeTrack(song);
        },
        toggleMute: () => {
            if (bgAudio) {
                bgAudio.muted = !bgAudio.muted;
                window.MoonPlayer.emit('volumeChange', { volume: bgAudio.volume, muted: bgAudio.muted });
            }
        },
        toggleLoop: () => {
            if (loopBtn) loopBtn.click();
            else {
                if (isLoop === 'none') isLoop = 'all';
                else if (isLoop === 'all') isLoop = 'one';
                else isLoop = 'none';
                if (bgAudio) bgAudio.loop = false;
                window.MoonPlayer.emit('repeatChange', isLoop);
                if (allSongs[currentlyPlayingIndex]) {
                    sendDiscordRpcActivity(allSongs[currentlyPlayingIndex], isPlaying);
                }
            }
        },
        clearSleepTimer: () => {
            if (sleepTimerId) {
                clearInterval(sleepTimerId);
                sleepTimerId = null;
            }
            sleepTimerTarget = null;
            if (sleepTimerCountdownContainer) sleepTimerCountdownContainer.classList.add('hidden');
            window.MoonPlayer.emit('sleepTimerChange', 0);
        },
        toggleLike: (song) => {
            return toggleTrackLike(song);
        },
        toggleLikeTrack: (song) => {
            return toggleTrackLike(song);
        },
        createPlaylist: (name) => {
            if (!name || playlists[name]) return false;
            playlists[name] = [];
            savePlaylists();
            window.MoonPlayer.emit('playlistsChange', playlists);
            return true;
        },
        deletePlaylist: (name) => {
            if (!name || !playlists[name]) return false;
            delete playlists[name];
            savePlaylists();
            window.MoonPlayer.emit('playlistsChange', playlists);
            return true;
        },
        addTrackToPlaylist: (playlistName, song) => {
            if (!playlistName || !playlists[playlistName] || !song) return;
            const p = song.path || (song.id ? ('soundcloud:' + song.id) : '');
            if (p && !playlists[playlistName].includes(p)) {
                playlists[playlistName].push(p);
                savePlaylists();
                window.MoonPlayer.emit('playlistsChange', playlists);
            }
        },
        removeTrackFromPlaylist: (playlistName, song) => {
            if (!playlistName || !playlists[playlistName] || !song) return;
            const p = song.path || (song.id ? ('soundcloud:' + song.id) : '');
            playlists[playlistName] = playlists[playlistName].filter(x => x !== p && !(song.id && x === ('soundcloud:' + song.id)));
            savePlaylists();
            window.MoonPlayer.emit('playlistsChange', playlists);
        },
        searchSoundCloud: async (query, subTab = 'all') => {
            const cleanQuery = query.trim();
            if (!cleanQuery) return { collection: [] };
            const res = await fetch('/api/soundcloud/search?q=' + encodeURIComponent(cleanQuery) + '&type=' + encodeURIComponent(subTab) + '&limit=25');
            return await res.json();
        },
        // Load the Riff UI SoundCloud tabs (likes / playlists / trending). Registers
        // every streamed track into the global registry so playback works on
        // the first click. Returns { tracks, nextHref } so the view can page
        // through the user's likes dynamically on scroll.
        fetchSoundCloudFeed: async (subtab = 'likes') => {
            const register = (raw) => {
                raw.forEach(registerSoundCloudTrack);
                return raw.map(t => allSongs.find(s => isSoundCloudTrack(s) && String(s.id) === String(t.id)) || t).filter(Boolean);
            };

            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 15000);
            try {
                if (subtab === 'playlists') {
                    const res = await fetch('/api/soundcloud/liked-playlists', { signal: controller.signal });
                    const data = await res.json();
                    return {
                        playlists: data.playlists || [],
                        userPlaylists: data.userPlaylists || [],
                        likedPlaylists: data.likedPlaylists || [],
                        total: data.total || (data.playlists ? data.playlists.length : 0),
                        warning: data.warning || null
                    };
                }

                let endpoint = (subtab === 'likes')
                    ? '/api/soundcloud/likes?limit=50'
                    : '/api/soundcloud/trending?limit=30';

                const res = await fetch(endpoint, { signal: controller.signal });
                const data = await res.json();
                const tracks = (data && data.tracks) || [];
                if (subtab === 'likes' && tracks.length > 0) {
                    tracks.forEach(t => {
                        if (t && t.id != null) scLikedIds.add(String(t.id));
                    });
                    saveScLikedIds();
                    updateLikeButtonState();
                }
                return {
                    tracks: register(tracks),
                    nextHref: data.next_href || null,
                    likeCursor: subtab === 'likes',
                    total: data.total || null,
                    warning: data.warning || null
                };
            } finally {
                clearTimeout(timer);
            }
        },
        // Load the next page of liked tracks using SoundCloud's cursor.
        fetchMoreSoundCloudLikes: async (nextHref) => {
            if (!nextHref) return { tracks: [], nextHref: null };
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 15000);
            try {
                const res = await fetch('/api/soundcloud/likes?next=' + encodeURIComponent(nextHref), { signal: controller.signal });
                const data = await res.json();
                const raw = (data && data.tracks) || [];
                raw.forEach(t => {
                    if (t && t.id != null) scLikedIds.add(String(t.id));
                });
                if (raw.length > 0) {
                    saveScLikedIds();
                    updateLikeButtonState();
                }
                raw.forEach(registerSoundCloudTrack);
                const tracks = raw.map(t => allSongs.find(s => isSoundCloudTrack(s) && String(s.id) === String(t.id)) || t).filter(Boolean);
                return {
                    tracks,
                    nextHref: data.next_href || null,
                    total: data.total || null,
                    warning: data.warning || null
                };
            } finally {
                clearTimeout(timer);
            }
        },
        registerSoundCloudTrack: (song) => registerSoundCloudTrack(song),
        openSoundCloudAlbum: (alb) => openSoundCloudAlbum(alb),
        openSoundCloudArtist: (art) => openSoundCloudArtist(art),
        downloadSoundCloudSong: (song, btn) => {
            return downloadSoundCloudSong(song, btn);
        },
        getFormatBadgeHTML: (song, badgeClass) => {
            return getFormatBadgeHTML(song, badgeClass);
        },
        isLibraryScanning: () => !!window.isLibraryScanning,
        openEqualizer: () => {
            const isRiff = document.documentElement.classList.contains('mode-riff') || (document.body && document.body.classList.contains('mode-riff'));
            if (isRiff && typeof window.RiffUI !== 'undefined' && typeof window.RiffUI.openEqualizer === 'function') {
                window.RiffUI.openEqualizer();
                return;
            }
            const eqModal = document.getElementById('equalizer-modal');
            if (eqModal) {
                eqModal.classList.add('visible');
                setTimeout(() => {
                    if (typeof drawEqCurve === 'function') drawEqCurve();
                }, 50);
            }
        },
        closeEqualizer: () => {
            const isRiff = document.documentElement.classList.contains('mode-riff') || (document.body && document.body.classList.contains('mode-riff'));
            if (isRiff && typeof window.RiffUI !== 'undefined' && typeof window.RiffUI.closeEqualizer === 'function') {
                window.RiffUI.closeEqualizer();
                return;
            }
            const eqModal = document.getElementById('equalizer-modal');
            if (eqModal) eqModal.classList.remove('visible');
        },

        // Context Menus
        showTrackContextMenu: (e, song) => {
            if (typeof showTrackContextMenu === 'function') {
                showTrackContextMenu(e, song);
            }
        },
        showAlbumContextMenu: (e, album) => {
            if (typeof showAlbumContextMenu === 'function') {
                showAlbumContextMenu(e, album);
            }
        },
        showPlaylistContextMenu: (e, playlistName) => {
            if (typeof showPlaylistContextMenu === 'function') {
                showPlaylistContextMenu(e, playlistName);
            }
        },
        showArtistContextMenu: (e, artist) => {
            const existingMenus = document.querySelectorAll('.playlist-context-menu, .track-context-menu');
            existingMenus.forEach(m => m.remove());
            const menu = document.createElement('div');
            menu.className = 'playlist-context-menu track-context-menu';
            const artName = typeof artist === 'string' ? artist : (artist.name || artist.username || 'Artist');

            const playOpt = document.createElement('div');
            playOpt.className = 'playlist-context-menu-item';
            playOpt.innerHTML = `<i class="fa-solid fa-play"></i><span>Play artist tracks</span>`;
            playOpt.addEventListener('click', () => {
                menu.remove();
                const artistTracks = allSongs.filter(s => s.artist && s.artist.toLowerCase() === artName.toLowerCase());
                if (artistTracks.length > 0) {
                    playTrack(artistTracks[0].globalIndex);
                }
            });
            menu.appendChild(playOpt);

            const queueOpt = document.createElement('div');
            queueOpt.className = 'playlist-context-menu-item';
            queueOpt.innerHTML = `<i class="fa-solid fa-circle-plus"></i><span>Add all to queue</span>`;
            queueOpt.addEventListener('click', () => {
                menu.remove();
                const artistTracks = allSongs.filter(s => s.artist && s.artist.toLowerCase() === artName.toLowerCase());
                artistTracks.forEach(t => {
                    playQueue.push({ ...t, isQueued: true });
                });
                showToast(`Added ${artistTracks.length} tracks to queue`);
            });
            menu.appendChild(queueOpt);

            const viewOpt = document.createElement('div');
            viewOpt.className = 'playlist-context-menu-item';
            viewOpt.innerHTML = `<i class="fa-solid fa-user"></i><span>View artist profile</span>`;
            viewOpt.addEventListener('click', () => {
                menu.remove();
                if (window.RiffUI && typeof window.RiffUI.openArtistProfile === 'function') {
                    window.RiffUI.openArtistProfile(artist);
                } else {
                    selectArtistByName(artName);
                }
            });
            menu.appendChild(viewOpt);

            document.body.appendChild(menu);
            menu.style.position = 'fixed';
            let x = e ? e.clientX : 100;
            let y = e ? e.clientY : 100;
            menu.style.left = `${Math.min(x, window.innerWidth - 220)}px`;
            menu.style.top = `${Math.min(y, window.innerHeight - 150)}px`;
            setTimeout(() => {
                const closeMenu = (evt) => {
                    if (!menu.contains(evt.target)) {
                        menu.remove();
                        document.removeEventListener('click', closeMenu);
                        document.removeEventListener('contextmenu', closeMenu);
                    }
                };
                document.addEventListener('click', closeMenu);
                document.addEventListener('contextmenu', closeMenu);
            }, 50);
        },

        // Event Bus
        _listeners: {},
        on: function(event, cb) {
            if (!this._listeners[event]) this._listeners[event] = [];
            this._listeners[event].push(cb);
        },
        off: function(event, cb) {
            if (!this._listeners[event]) return;
            this._listeners[event] = this._listeners[event].filter(fn => fn !== cb);
        },
        emit: function(event, data) {
            if (!this._listeners[event]) return;
            this._listeners[event].forEach(cb => {
                try { cb(data); } catch (e) { console.error('[MoonPlayer Event Error]', event, e); }
            });
        },

        // UI Mode management
        getUIMode: () => localStorage.getItem('moonplayer_ui_mode') || 'moon',
        setUIMode: (mode) => setPlayerUIMode(mode),

        // Custom background storage, shared by the classic and the Riff UI.
        getCustomBackground: async () => {
            try {
                return await loadBgImage();
            } catch (err) {
                console.warn('[MoonPlayer] Could not read custom background:', err);
                return null;
            }
        },
        setCustomBackground: async (file) => {
            const blob = await processBgImageFile(file);
            await saveBgImage(blob);
            // Keep the classic layer in sync so both UIs show the same image.
            await initBgImage();
            return blob;
        },
        clearCustomBackground: async () => {
            await removeBgImage();
            if (customBgEl) {
                customBgEl.style.backgroundImage = 'none';
                customBgEl.style.opacity = '0';
            }
            document.body.classList.remove('has-custom-bg');
            document.documentElement.classList.remove('has-custom-bg');
            if (bgRemoveBtn) bgRemoveBtn.classList.add('hidden');
            if (bgSlidersContainer) bgSlidersContainer.classList.add('hidden');
        }
    };

    // UI Mode Header Button in MoonPlayer
    const btnSwitchToRiff = document.getElementById('btn-switch-to-riff');
    if (btnSwitchToRiff) {
        btnSwitchToRiff.addEventListener('click', (e) => {
            e.stopPropagation();
            setPlayerUIMode('riff');
        });
    }

    // UI Mode Settings Buttons in MoonPlayer Modal
    const moonUiMoon = document.getElementById('moon-settings-ui-moon');
    const moonUiRiff = document.getElementById('moon-settings-ui-riff');
    if (moonUiMoon) moonUiMoon.addEventListener('click', () => setPlayerUIMode('moon'));
    if (moonUiRiff) moonUiRiff.addEventListener('click', () => setPlayerUIMode('riff'));

    // Initialize UI Mode on startup
    const initialMode = localStorage.getItem('moonplayer_ui_mode') || 'moon';
    setPlayerUIMode(initialMode);

    // Initialize Server Library now that window.MoonPlayer API is ready
    initServerLibrary();

});

// ==========================================
// ANDROID INTEGRATION & MOBILE VIEWPORT
// ==========================================
(function() {
    const tabLib = document.getElementById('tab-btn-library');
    const tabDet = document.getElementById('tab-btn-details');
    const dashboard = document.querySelector('.dashboard-layout');
    const navBackBtn = document.getElementById('nav-back-btn');

    window.setMobileView = function(view) {
        if (!dashboard) return;
        if (view === 'details') {
            dashboard.classList.add('show-details-view');
            if (tabLib) tabLib.classList.remove('active');
            if (tabDet) tabDet.classList.add('active');
            if (window.AndroidBridge && window.AndroidBridge.setViewState) {
                window.AndroidBridge.setViewState('details');
            }
        } else {
            dashboard.classList.remove('show-details-view');
            if (tabLib) tabLib.classList.add('active');
            if (tabDet) tabDet.classList.remove('active');
            if (window.AndroidBridge && window.AndroidBridge.setViewState) {
                window.AndroidBridge.setViewState('library');
            }
        }

        // Auto-collapse Dynamic Island if expanded and not pinned on tab switch
        const island = document.getElementById('dynamic-island');
        const islandLockBtn = document.getElementById('island-lock-btn');
        const isLocked = islandLockBtn && islandLockBtn.classList.contains('pinned');
        if (island && island.classList.contains('expanded') && !isLocked) {
            island.classList.remove('expanded', 'locked', 'queue-expanded', 'lyrics-expanded');
            if (typeof stopVisualizer === 'function') stopVisualizer();
        }
    };

    if (tabLib) tabLib.addEventListener('click', () => setMobileView('library'));
    if (tabDet) tabDet.addEventListener('click', () => setMobileView('details'));
    if (navBackBtn) navBackBtn.addEventListener('click', () => setMobileView('library'));

    // Switch to details view on clicking any track or album item
    document.addEventListener('click', (e) => {
        const item = e.target.closest('.result-item, .album-card, .artist-card, .playlist-card');
        if (item && (window.innerWidth <= 900 || window.AndroidBridge)) {
            setMobileView('details');
        }
    });

    // Rescan Device Music Library buttons
    const rescanBtn1 = document.getElementById('refresh-library-btn');
    const rescanBtn2 = document.getElementById('rescan-library-settings-btn');
    const handleRescan = () => {
        if (window.AndroidBridge && window.AndroidBridge.requestStoragePermission) {
            window.AndroidBridge.requestStoragePermission();
        }
        if (typeof reloadLibraryFromServer === 'function') {
            reloadLibraryFromServer(true);
        }
    };
    if (rescanBtn1) rescanBtn1.addEventListener('click', handleRescan);
    if (rescanBtn2) rescanBtn2.addEventListener('click', handleRescan);

    // Android OS MediaSession & Notification Sync
    const bgAudioEl = document.getElementById('bg-audio');
    let lastSyncTime = 0;

    function syncAndroidPlayback(customSong = null, forcedState = null) {
        if (!window.AndroidBridge || !bgAudioEl) return;
        const now = Date.now();
        if (!customSong && forcedState === null && now - lastSyncTime < 300) return;
        lastSyncTime = now;

        const current = customSong || (window.getCurrentTrack ? window.getCurrentTrack() : null) || window._currentPlayingSong;
        if (!current) return;

        const isPlaying = (forcedState !== null) ? (forcedState === 'playing') : (!bgAudioEl.paused);
        const title = current.title || current.name || 'MoonPlayer';
        const artist = current.artist || 'Unknown Artist';
        const album = current.album || '';
        const cover = current.folderCoverUrl || current.cover || '/assets/icon.png';
        const isLikedTrack = window.isCurrentTrackLiked ? window.isCurrentTrackLiked(current) : false;
        const positionMs = Math.floor((bgAudioEl.currentTime || 0) * 1000);
        const durationSec = (bgAudioEl.duration && !isNaN(bgAudioEl.duration) && bgAudioEl.duration > 0)
            ? bgAudioEl.duration
            : (current.duration || 0);
        const durationMs = Math.floor(durationSec * 1000);

        window.AndroidBridge.updatePlaybackState(
            title,
            artist,
            album,
            cover,
            isPlaying,
            positionMs,
            durationMs,
            isLikedTrack
        );
    }
    window.syncAndroidPlayback = syncAndroidPlayback;

    if (bgAudioEl) {
        bgAudioEl.addEventListener('play', () => syncAndroidPlayback(null, 'playing'));
        bgAudioEl.addEventListener('pause', () => {
            // isTrackLoading/isPlaying live in script.js's own scope, not in this
            // IIFE - reading them threw a ReferenceError on every pause. A pause
            // during a track switch is loading, not a user pause.
            const loading = !!(window.MoonPlayer
                && typeof window.MoonPlayer.isLoading === 'function'
                && window.MoonPlayer.isLoading());
            if (!loading && bgAudioEl.paused) {
                syncAndroidPlayback(null, 'paused');
            }
        });
        bgAudioEl.addEventListener('playing', () => syncAndroidPlayback(null, 'playing'));
        bgAudioEl.addEventListener('loadedmetadata', () => syncAndroidPlayback());
        bgAudioEl.addEventListener('seeked', () => syncAndroidPlayback());
        bgAudioEl.addEventListener('timeupdate', () => {
            const now = Date.now();
            if (now - lastSyncTime >= 10000) {
                syncAndroidPlayback();
            }
        });
    }

    const likeBtnGlobal = document.getElementById('like-btn');
    if (likeBtnGlobal) {
        likeBtnGlobal.addEventListener('click', () => {
            setTimeout(() => syncAndroidPlayback(), 150);
        });
    }

    // Register AndroidBridgeCallbacks
    window.AndroidBridgeCallbacks = {
        onPlay: () => {
            const playBtn = document.getElementById('play-btn');
            const bgAudio = document.getElementById('bg-audio');
            if (bgAudio && bgAudio.paused && playBtn) {
                playBtn.click();
            }
        },
        onPause: () => {
            const playBtn = document.getElementById('play-btn');
            const bgAudio = document.getElementById('bg-audio');
            if (bgAudio && !bgAudio.paused && playBtn) {
                playBtn.click();
            }
        },
        onNext: () => {
            const nextBtn = document.getElementById('next-btn');
            if (nextBtn) nextBtn.click();
        },
        onPrev: () => {
            const prevBtn = document.getElementById('prev-btn');
            if (prevBtn) prevBtn.click();
        },
        onSeekTo: (sec) => {
            const bgAudio = document.getElementById('bg-audio');
            if (bgAudio && Number.isFinite(sec)) {
                bgAudio.currentTime = sec;
                syncAndroidPlayback();
            }
        },
        onLike: () => {
            const likeBtn = document.getElementById('like-btn');
            if (likeBtn) {
                likeBtn.click();
                setTimeout(() => syncAndroidPlayback(), 150);
            }
        },
        onPermissionGranted: () => {
            if (typeof reloadLibraryFromServer === 'function') {
                reloadLibraryFromServer(true);
            }
        },
        onBackPressed: () => {
            const eqModal = document.getElementById('equalizer-modal');
            if (eqModal && eqModal.classList.contains('visible')) {
                eqModal.classList.remove('visible');
                return true;
            }
            const settingsModal = document.getElementById('settings-modal');
            if (settingsModal && settingsModal.classList.contains('visible')) {
                settingsModal.classList.remove('visible');
                return true;
            }
            const island = document.getElementById('dynamic-island');
            if (island && island.classList.contains('expanded')) {
                const islandLockBtn = document.getElementById('island-lock-btn');
                if (islandLockBtn) {
                    islandLockBtn.classList.remove('pinned');
                    const icon = islandLockBtn.querySelector('i');
                    if (icon) icon.className = 'fa-solid fa-lock-open';
                }
                island.classList.remove('expanded', 'locked', 'queue-expanded', 'lyrics-expanded');
                if (typeof stopVisualizer === 'function') stopVisualizer();
                return true;
            }
            if (dashboard && dashboard.classList.contains('show-details-view')) {
                setMobileView('library');
                return true;
            }
            return false;
        }
    };

    // Pause on Zero Volume Setting
    const togglePauseOnZeroVol = document.getElementById('toggle-pause-on-zero-volume');
    if (togglePauseOnZeroVol) {
        const saved = localStorage.getItem('pause_on_zero_volume') === 'true';
        togglePauseOnZeroVol.checked = saved;
        if (window.AndroidBridge && window.AndroidBridge.setPauseOnZeroVolume) {
            window.AndroidBridge.setPauseOnZeroVolume(saved);
        }
        togglePauseOnZeroVol.addEventListener('change', (e) => {
            const enabled = e.target.checked;
            localStorage.setItem('pause_on_zero_volume', enabled);
            if (window.AndroidBridge && window.AndroidBridge.setPauseOnZeroVolume) {
                window.AndroidBridge.setPauseOnZeroVolume(enabled);
            }
            if (typeof showToast === 'function') {
                showToast(enabled ? 'Pause on zero volume enabled' : 'Pause on zero volume disabled');
            }
        });
    }

    let wasPausedByZeroVolumeWeb = false;
    if (bgAudioEl) {
        bgAudioEl.addEventListener('volumechange', () => {
            if (localStorage.getItem('pause_on_zero_volume') !== 'true') return;
            if (bgAudioEl.volume === 0 || bgAudioEl.muted) {
                if (!bgAudioEl.paused) {
                    wasPausedByZeroVolumeWeb = true;
                    bgAudioEl.pause();
                }
            } else if (wasPausedByZeroVolumeWeb) {
                wasPausedByZeroVolumeWeb = false;
                bgAudioEl.play().catch(() => {});
            }
        });
    }

    // ==========================================
    // BACKGROUND & VISIBILITY POWER-SAVING ENGINE
    // ==========================================
    function updateAppPowerState() {
        isAppHidden = document.hidden;
        if (isAppHidden) {
            document.body.classList.add('app-hidden');
            if (visualizerAnimationId) {
                cancelAnimationFrame(visualizerAnimationId);
                visualizerAnimationId = null;
            }
            isVisualizerActive = false;
        } else {
            document.body.classList.remove('app-hidden');
            if (typeof isSnowEnabled !== 'undefined' && isSnowEnabled && snowContainer && snowContainer.childElementCount < snowflakeCount) {
                for (let i = snowContainer.childElementCount; i < snowflakeCount; i++) {
                    createSnowflake();
                }
            }
            if (typeof bgAudio !== 'undefined' && bgAudio && !bgAudio.paused) {
                startVisualizerIfNeeded();
                // Immediately refresh time, slider and lyrics after returning from background
                const current = bgAudio.currentTime;
                    if (currentTimeEl) currentTimeEl.textContent = formatTime(current);
                    if (typeof updateLyricsDisplay === 'function') updateLyricsDisplay(current);
                    if (bgAudio.duration > 0 && progressSlider) {
                        const pct = (current / bgAudio.duration) * 100;
                        progressSlider.value = pct;
                        progressSlider.style.setProperty('--value', `${pct}%`);
                    }
            }
        }
    }

    document.addEventListener('visibilitychange', updateAppPowerState);

    window.addEventListener('blur', () => {
        isAppFocused = false;
    });

    window.addEventListener('focus', () => {
        isAppFocused = true;
        updateAppPowerState();
    });

    window.__moonplayer_set_window_focus = function(focused) {
        isAppFocused = !!focused;
        if (focused) {
            updateAppPowerState();
        }
    };

    // Classic UI Custom Top Bar (Tauri frameless window controls & drag)
    (function initMoonTitlebar() {
        const invokeWin = (action) => {
            try {
                const win = window.__TAURI__?.window?.getCurrentWindow?.()
                    || window.__TAURI__?.webviewWindow?.getCurrentWebviewWindow?.();
                if (win) {
                    if (action === 'min' && typeof win.minimize === 'function') return win.minimize();
                    if (action === 'max' && typeof win.toggleMaximize === 'function') return win.toggleMaximize();
                    if (action === 'close' && typeof win.close === 'function') return win.close();
                    if (action === 'drag' && typeof win.startDragging === 'function') return win.startDragging();
                }
                const tauriInvoke = window.__TAURI_INTERNALS__?.invoke;
                if (typeof tauriInvoke === 'function') {
                    const cmdMap = {
                        min: 'plugin:window|minimize',
                        max: 'plugin:window|toggle_maximize',
                        close: 'plugin:window|close',
                        drag: 'plugin:window|start_dragging',
                    };
                    const cmd = cmdMap[action];
                    if (cmd) return tauriInvoke(cmd, { label: 'main' }).catch(() => {});
                }
            } catch (_) {}
            if (action === 'close') window.close();
        };

        const titlebar = document.getElementById('moon-titlebar');
        const btnMin = document.getElementById('moon-btn-minimize');
        const btnMax = document.getElementById('moon-btn-maximize');
        const btnClose = document.getElementById('moon-btn-close');

        if (btnMin) btnMin.addEventListener('click', () => invokeWin('min'));
        if (btnMax) btnMax.addEventListener('click', () => invokeWin('max'));
        if (btnClose) btnClose.addEventListener('click', () => invokeWin('close'));
    })();

    // Auto trigger library scan
    setTimeout(() => {
        if (typeof reloadLibraryFromServer === 'function') {
            reloadLibraryFromServer();
        }
    }, 500);
})();

