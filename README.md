<p align="center">
  <img src="packaging/branding/banner.png" alt="MoonPlayer — настольный музыкальный плеер с нативным аудиодвижком" width="100%">
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0-111?style=flat-square" alt="License GPL-3.0"></a>
  <img src="https://img.shields.io/badge/platform-Windows%20x64-111?style=flat-square" alt="Windows x64">
  <img src="https://img.shields.io/badge/shell-Tauri%20v2%20%2F%20Rust-111?style=flat-square" alt="Tauri v2 / Rust">
  <img src="https://img.shields.io/badge/audio-native%20WASAPI%20%2F%20cpal-111?style=flat-square" alt="Native WASAPI / cpal">
  <img src="https://img.shields.io/badge/version-3.3-111?style=flat-square" alt="Version 3.3">
</p>

<p align="center">
  <a href="#english"><b>English</b></a> &nbsp;&bull;&nbsp; <a href="#russian"><b>Русский</b></a>
</p>

---

<a id="english"></a>
## English

[Переключиться на русский](#russian)

### Overview

MoonPlayer is a desktop music player for **local libraries and SoundCloud**, built on **Tauri v2 + Rust** with a lightweight Node.js backend and a custom HTML/CSS/JS interface. Version **3.3** introduces the grounded **Riff UI**, a native Rust audio engine with **WASAPI Exclusive / bit-perfect USB DAC** output, a redesigned right lyrics panel, and a new set of playback and interface fixes.

| | Feature | Purpose |
|---|---|---|
| 🎧 | **Native Rust Audio Engine** | Low-level output through cpal shared mode or WASAPI Exclusive for bit-perfect USB DAC playback |
| 🎚 | **64-bit Float DSP & 10-Band EQ** | ISO equalizer (`32 Hz`–`16 kHz`), preamp, bit-perfect bypass, and high-order resampling only when needed |
| ☁️ | **SoundCloud Integration** | Likes, playlists, trending, search, artists, albums, Wave stations, streaming proxy, and downloads with ID3v2 tags |
| 🪟 | **Riff UI 3.3** | Flat, docked Afterlife-style desktop layout with a custom frameless titlebar, sidebar, docked playbar, and square right lyrics panel |
| 💬 | **Synced Lyrics & Karaoke** | Auto-fetched synced lyrics, `.lrc` support, fullscreen TV karaoke mode, and RTL handling |
| 🎮 | **Discord Rich Presence** | Track, artist, album, elapsed/remaining time, pause state, and resolved high-resolution artwork |
| 📚 | **Fast Local Library** | Folder scanner, `music-metadata` parser, IndexedDB cache, cover resolver, fuzzy search, playlists, favorites, history, and queue |

---

### Screenshots

<p align="center">
  <img src="assets/screenshot_library.jpg" alt="MoonPlayer 3.3 — local library in Riff UI" width="100%">
</p>

<p align="center"><i>Local library with the grounded Riff UI, custom titlebar, and flat docked playbar.</i></p>

<p align="center">
  <img src="assets/screenshot_soundcloud.jpg" alt="MoonPlayer 3.3 — SoundCloud discovery" width="100%">
</p>

<p align="center"><i>SoundCloud likes, playlists, and trending tracks with inline search and streaming.</i></p>

<p align="center">
  <img src="assets/screenshot_album.jpg" alt="MoonPlayer 3.3 — album view and expanded Dynamic Island" width="100%">
</p>

<p align="center"><i>Album view with the expanded Dynamic Island, spinning artwork, visualizer, and queue controls.</i></p>

---

### Features

#### 🎧 Native Rust Audio Engine

MoonPlayer 3.3 can bypass the browser's audio output and send decoded PCM directly to a Rust output engine (`src-tauri/src/audio_engine.rs`):

- **Shared mode** through **cpal** (WASAPI on Windows, ALSA/CoreAudio on other desktop platforms).
- **Exclusive USB mode** through direct Windows **WASAPI `IAudioClient`** exclusive rendering (`wasapi_exclusive.rs`) for bit-perfect output to USB DACs.
- **64-bit float DSP chain** with 10-band ISO equalizer, preamp, volume, and mixing.
- **Bit-perfect bypass** when EQ is disabled, volume is 100%, and the source rate matches the output rate.
- **Zero-resampling fast path** when rates match; otherwise a **Catmull-Rom cubic Hermite** resampler with anti-aliasing is used.
- **Jitter buffer** (`180 ms` shared / `60 ms` exclusive) and automatic **shared-mode fallback** if exclusive access is refused.
- **Low-latency PCM path**: flat ring buffer, raw binary Tauri IPC (no JSON number arrays), resampling outside the device lock, and no redundant output restarts when the track format is unchanged.
- **Device picker** showing available output devices, sample rates, bit depths, and exclusive capability.
- **AudioWorklet PCM tap**: the Web Audio graph remains the source/tap for visualizers while browser output is muted and PCM is streamed to Rust over IPC.

Configure it in **Settings → Audio → Native Audio Engine**: enable the engine, choose a device, and switch between **Shared** and **Exclusive USB (bit-perfect)**. On non-Tauri/browser builds, MoonPlayer falls back to standard browser audio.

#### 🪟 Riff UI 3.3 — Grounded Desktop Layout

- Custom **frameless titlebar** with native minimize, maximize, and close controls.
- Flat **196px sidebar** with MingCute icons and sliding active indicator.
- **Docked playbar** flush with the bottom edge, flat 3px scrubber, and monochrome controls.
- **Right lyrics panel** at `280px`, square corners, no floating card, and docked artwork/meta/lyrics sections.
- **Compositor-only tab transitions** using Web Animations API opacity/transform fades — no blur filters, no forced reflow.
- **Settings** with Interface, Theme, Audio, Integrations, and About sections, UI/font scaling, theme palettes, and custom background images.

#### ☁️ SoundCloud

- Unified **SoundCloud** tab with **Liked tracks**, **Liked playlists**, and **Trending**.
- Search across tracks, albums, playlists, and artists.
- Artist profiles with discography and top tracks.
- Album and playlist views with full track resolution (including large playlists).
- **Wave** stations of similar tracks from any SoundCloud song.
- Server-side stream proxy with HTTP Range support for seeking and Web Audio compatibility.
- Download tracks into the local library with generated ID3v2 tags and `500×500` artwork.
- OAuth token stored only on the local server in `soundcloud_config.json` (never returned to the client).

#### 💬 Lyrics, Karaoke & Playback

- Synced lyrics loaded from `.lrc` files or fetched from LRCLIB.
- Clickable lyric lines for seeking, active-line highlighting, and blur/distance transitions.
- **Fullscreen TV karaoke mode** with output device display and RTL lyric support.
- Dynamic Island: compact and expanded modes, spinning vinyl artwork, live spectrum visualizer, queue, lyrics, lock, shuffle, repeat, and sleep timer.
- Playlists, favorites, history, queue management, duplicate removal, multi-select, and drag-friendly browsing.

#### 🎮 Discord Rich Presence

- Shows current track, artist, album, elapsed/remaining time, and pause state.
- Resolves high-resolution cover art through Deezer, iTunes Search, and Last.fm with local caching.
- Handles Discord disconnects and socket health without interrupting playback.

#### 📚 Library & Discovery

- Local folder scanner supporting `.flac`, `.mp3`, `.wav`, `.ogg`, `.m4a`, `.aac`, `.opus`, and `.webm`.
- FLAC lossless vector badge `[F]` and SoundCloud badge in track rows, search, queue, and Dynamic Island.
- `music-metadata` parsing on the Node.js backend plus IndexedDB metadata/artwork caching in the UI.
- **Fuse.js** fuzzy search across tracks, artists, and albums.
- Album, artist, and playlist detail views with sorting and contextual actions.

---

### What's New in 3.3

- **Native Rust audio engine** with shared and WASAPI Exclusive USB DAC output, device picker, 64-bit DSP, EQ/preamp, and bit-perfect bypass.
- **Audio engine performance**: raw binary PCM IPC, flat ring buffer, conversion outside the device lock, and no redundant stream restarts on track changes.
- **Riff UI / Afterlife grounded redesign**: frameless titlebar, flat sidebar, docked playbar, monochrome settings, and square docked right lyrics panel.
- **Right lyrics panel fixes**: width reduced to `280px`, rounded lyrics card removed, and closed panel no longer reserves layout space.
- **Tab-switch performance fix**: removed blur-filter animations and forced reflow; tab changes now use lightweight compositor-only fades.
- **SoundCloud upgrades**: trending tab, unified search, Wave stations, full playlist/album resolution, stream recovery, and download-to-library.
- **Karaoke fixes**: fullscreen lyrics clipping, icon/text stretching, output device display, and RTL handling.
- **Stability fixes**: audio device detection, Discord RPC reconnect handling, track-click registration, and metadata cache improvements.

---

### Architecture

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                         Tauri v2 Desktop Shell (Rust)                        │
│  • Frameless window, custom titlebar, single-instance + window controls      │
│  • Bundled Node.js backend supervisor (port 7644)                            │
│  • Native Audio Engine: cpal shared / WASAPI Exclusive, 64-bit DSP, 10-band  │
└───────────────────────────────┬──────────────────────────────────────────────┘
                                │ IPC + local HTTP
┌───────────────────────────────▼──────────────────────────────────────────────┐
│                       Frontend UI (HTML5 / CSS3 / ES6+)                      │
│  • Riff UI + Dynamic Island • 10-band EQ + visualizer • Lyrics/Karaoke       │
│  • IndexedDB metadata cache • Fuse.js search • Playlists / history / queue   │
└───────────────────────────────┬──────────────────────────────────────────────┘
                                │ REST API / static / stream proxy
┌───────────────────────────────▼──────────────────────────────────────────────┐
│                        Backend Service (Node.js + Express)                   │
│  • Library scanner + music-metadata • Cover resolver (Deezer / iTunes / Last.fm) │
│  • SoundCloud API v2 proxy + downloads + ID3v2 tagging                       │
│  • Discord RPC client • Persistent JSON configuration                        │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

### Installation & Downloads

Official release packages for **MoonPlayer 3.3**:

```text
MoonPlayer_3.3_x64-setup.exe    Windows NSIS installer
MoonPlayer_3.3_portable.zip     Portable standalone archive
```

- **Installer:** Download from [Latest Release](https://github.com/akvarium11/MoonPlayer/releases/latest), run the setup, and launch MoonPlayer from the Start Menu or Desktop shortcut.
- **Portable:** Unpack `MoonPlayer_3.3_portable.zip`, open the `MoonPlayer-portable` folder, and run `moonplayer.exe`.
- No Node.js, Python, or extra runtimes are required on user machines — the portable/installer builds bundle the backend runtime.

---

### Quick Start

1. Launch MoonPlayer.
2. Open **Settings → Interface** if you want to switch between **Riff UI** and the classic layout, change UI scale, or adjust font scale.
3. Open **Settings → Audio** to configure **Native Audio Engine**, pick an output device, and choose **Shared** or **Exclusive USB (bit-perfect)**.
4. Go to **My files** and click **Add files** (or add a music folder in Settings) to index your local library.
5. Click any track to play. Use the bottom playbar or expand the **Dynamic Island** at the top for artwork, visualizer, lyrics, queue, and playback controls.
6. Open the right **Lyrics** panel from the playbar to see synced lyrics and fullscreen karaoke controls.

#### ☁️ Connecting SoundCloud

1. Open **Settings → Integrations** and enable **SoundCloud**.
2. Get your personal `oauth_token`:
   - Sign in at [soundcloud.com](https://soundcloud.com).
   - Open Developer Tools (`F12`) → **Application** (or **Storage** in Firefox) → **Cookies** → `https://soundcloud.com`.
   - Copy the value of the `oauth_token` cookie (starts with `2-`).
3. Paste the token into the SoundCloud **OAuth Token** field and click **Save** (or use **Sign in**).
4. Once connected, use the **SoundCloud** tab for liked tracks, liked playlists, trending, search, artist/album pages, Wave stations, and downloads.

---

### Building from Source

Requirements:

- Windows 10/11 x64
- [Node.js](https://nodejs.org/) 18+
- [Rust](https://rustup.rs/) with the Tauri v2 prerequisites (WebView2 Runtime and MSVC build tools)
- npm

```bash
git clone https://github.com/akvarium11/MoonPlayer.git
cd MoonPlayer
npm install

# Development (Tauri dev, backend server on http://localhost:7644)
npm start

# Debug desktop build
npm run build:debug

# Release build: Tauri release + portable ZIP + NSIS installer
npm run build
```

Build outputs are written to `dist/`:

```text
dist/MoonPlayer_3.3_x64-setup.exe
dist/MoonPlayer_3.3_portable.zip
```

To run only the backend server:

```bash
npm run server
```

---

### License

MoonPlayer is licensed under the **GPL-3.0 License** — see [LICENSE](LICENSE) for details.

---

<a id="russian"></a>
## Русский

[Switch to English](#english)

### Что это

MoonPlayer — настольный музыкальный плеер для **локальной библиотеки и SoundCloud**, построенный на **Tauri v2 + Rust** с лёгким бэкендом на Node.js и собственным интерфейсом на HTML/CSS/JS. В версии **3.3** появились grounded-интерфейс **Riff UI**, нативный аудиодвижок на Rust с выводом **WASAPI Exclusive / bit-perfect USB DAC**, переработанная правая панель текстов песен и набор исправлений воспроизведения и интерфейса.

| | Возможность | Зачем |
|---|---|---|
| 🎧 | **Нативный аудиодвижок на Rust** | Низкоуровневый вывод через cpal в shared-режиме или WASAPI Exclusive для bit-perfect USB DAC |
| 🎚 | **64-битный float DSP и 10-полосный EQ** | ISO-эквалайзер (`32 Гц`–`16 кГц`), preamp, bit-perfect bypass и ресемплинг высокого порядка только при необходимости |
| ☁️ | **Интеграция SoundCloud** | Лайки, плейлисты, тренды, поиск, артисты, альбомы, станции «Волна», прокси-стриминг и скачивание с ID3v2-тегами |
| 🪟 | **Riff UI 3.3** | Плоский пристыкованный Afterlife-интерфейс: кастомный frameless-заголовок, сайдбар, нижний плейбар и квадратная правая панель текстов |
| 💬 | **Синхронизированные тексты и караоке** | Автозагрузка текстов, поддержка `.lrc`, полноэкранный TV-караоке-режим и RTL |
| 🎮 | **Discord Rich Presence** | Трек, исполнитель, альбом, прошедшее/оставшееся время, пауза и HD-обложки |
| 📚 | **Быстрая локальная библиотека** | Сканер папок, парсер `music-metadata`, кэш IndexedDB, резолвер обложек, нечёткий поиск, плейлисты, избранное, история и очередь |

---

### Скриншоты

<p align="center">
  <img src="assets/screenshot_library.jpg" alt="MoonPlayer 3.3 — локальная библиотека в Riff UI" width="100%">
</p>

<p align="center"><i>Локальная библиотека в grounded Riff UI с кастомным заголовком и плоским нижним плейбаром.</i></p>

<p align="center">
  <img src="assets/screenshot_soundcloud.jpg" alt="MoonPlayer 3.3 — SoundCloud" width="100%">
</p>

<p align="center"><i>SoundCloud: лайки, плейлисты и тренды с встроенным поиском и стримингом.</i></p>

<p align="center">
  <img src="assets/screenshot_album.jpg" alt="MoonPlayer 3.3 — альбом и раскрытый Dynamic Island" width="100%">
</p>

<p align="center"><i>Страница альбома с раскрытым Dynamic Island, обложкой, визуализатором и управлением очередью.</i></p>

---

### Возможности

#### 🎧 Нативный аудиодвижок на Rust

MoonPlayer 3.3 умеет обходить браузерный аудиовыход и отправлять декодированный PCM напрямую в движок на Rust (`src-tauri/src/audio_engine.rs`):

- **Shared-режим** через **cpal** (WASAPI в Windows, ALSA/CoreAudio на других десктопных платформах).
- **Exclusive USB** через прямой **WASAPI `IAudioClient`** в эксклюзивном режиме (`wasapi_exclusive.rs`) для bit-perfect вывода на USB DAC.
- **64-битная float DSP-цепочка**: 10-полосный ISO-эквалайзер, preamp, громкость и микширование.
- **Bit-perfect bypass**, когда эквалайзер выключен, громкость равна 100%, а частота источника совпадает с частотой вывода.
- **Zero-resampling fast path** при совпадении частот; иначе используется ресемплер **Catmull-Rom (кубический Hermite)** с антиалиасингом.
- **Jitter-буфер** (`180 мс` shared / `60 мс` exclusive) и автоматический **fallback в shared-режим**, если устройство отказало в эксклюзивном доступе.
- **Низколатентный PCM-тракт**: плоский кольцевой буфер, сырой бинарный Tauri IPC (без JSON-массивов чисел), ресемплинг вне блокировки аудиопотока и отсутствие лишних перезапусков вывода при том же формате трека.
- **Выбор устройства** со списком выходов, поддерживаемых частот, разрядностей и признаком exclusive.
- **AudioWorklet PCM tap**: граф Web Audio остаётся источником для визуализатора, браузерный вывод глушится, а PCM передаётся в Rust по IPC.

Настройка: **Настройки → Аудио → Native Audio Engine**. Включите движок, выберите устройство и режим **Shared** или **Exclusive USB (bit-perfect)**. В браузерной/не-Tauri сборке MoonPlayer использует стандартный браузерный звук.

#### 🪟 Riff UI 3.3 — пристыкованный десктопный интерфейс

- Кастомный **frameless-заголовок** с нативными кнопками свернуть/развернуть/закрыть.
- Плоский **сайдбар 196px** с иконками MingCute и скользящим индикатором активного пункта.
- **Пристыкованный нижний плейбар**, плоский 3px скраббер и монохромные элементы управления.
- **Правая панель текстов** шириной `280px`, без скруглений и плавающей карточки; блоки обложки, метаданных и текста состыкованы вплотную.
- **Композиторные переходы вкладок** через Web Animations API (только opacity/transform) — без blur-фильтров и принудительного reflow.
- **Настройки** с разделами Interface, Theme, Audio, Integrations и About, масштабом UI/шрифта, палитрами и своим фоном.

#### ☁️ SoundCloud

- Единая вкладка **SoundCloud**: **Liked tracks**, **Liked playlists**, **Trending**.
- Поиск по трекам, альбомам, плейлистам и артистам.
- Профили артистов с дискографией и популярными треками.
- Страницы альбомов и плейлистов с полной загрузкой треков (включая большие плейлисты).
- **Волна** — станция похожих треков от любого трека SoundCloud.
- Серверный прокси-стриминг с поддержкой HTTP Range для перемотки и Web Audio.
- Скачивание треков в локальную библиотеку с генерацией ID3v2-тегов и обложки `500×500`.
- OAuth-токен хранится только локально на сервере в `soundcloud_config.json` и не отдаётся клиенту.

#### 💬 Тексты, караоке и воспроизведение

- Синхронизированные тексты из `.lrc` или автозагрузка с LRCLIB.
- Клик по строке для перемотки, подсветка активной строки и плавные переходы.
- **Полноэкранный TV-караоке-режим** с отображением устройства вывода и поддержкой RTL.
- Dynamic Island: компактный и раскрытый режимы, вращающаяся обложка, спектральный визуализатор, очередь, тексты, lock, shuffle, repeat и таймер сна.
- Плейлисты, избранное, история, управление очередью, удаление дублей, множественный выбор и удобная навигация.

#### 🎮 Discord Rich Presence

- Отображает трек, исполнителя, альбом, прошедшее/оставшееся время и статус паузы.
- Подбирает HD-обложки через Deezer, iTunes Search и Last.fm с локальным кэшированием.
- Корректно переживает переподключения Discord и не прерывает воспроизведение.

#### 📚 Библиотека и поиск

- Сканер локальных папок: `.flac`, `.mp3`, `.wav`, `.ogg`, `.m4a`, `.aac`, `.opus`, `.webm`.
- Векторный бейдж FLAC `[F]` и бейдж SoundCloud в списках треков, поиске, очереди и Dynamic Island.
- Парсинг `music-metadata` на бэкенде и кэш метаданных/обложек в IndexedDB на клиенте.
- Нечёткий поиск **Fuse.js** по трекам, артистам и альбомам.
- Страницы альбомов, артистов и плейлистов с сортировкой и контекстными действиями.

---

### Что нового в 3.3

- **Нативный аудиодвижок на Rust**: shared-режим и WASAPI Exclusive USB DAC, выбор устройства, 64-битный DSP, EQ/preamp и bit-perfect bypass.
- **Производительность аудиодвижка**: сырой бинарный PCM IPC, плоский кольцевой буфер, конвертация вне блокировки устройства и отсутствие лишних перезапусков потока при смене трека.
- **Редизайн Riff UI в стиле Afterlife**: frameless-заголовок, плоский сайдбар, пристыкованный плейбар, монохромные настройки и квадратная правая панель текстов.
- **Исправления правой панели текстов**: ширина уменьшена до `280px`, убрана скруглённая карточка, закрытая панель больше не занимает место в layout.
- **Исправление лагов при переключении вкладок**: убраны blur-анимации и принудительный reflow; переходы теперь лёгкие, только opacity/transform.
- **Улучшения SoundCloud**: вкладка трендов, единый поиск, «Волна», полная загрузка плейлистов/альбомов, восстановление стримов и скачивание в библиотеку.
- **Исправления караоке**: обрезание текста на весь экран, растяжение иконок/текста, отображение устройства вывода и RTL.
- **Стабильность**: определение аудиоустройств, переподключение Discord RPC, регистрация треков по клику и кэширование метаданных.

---

### Архитектура

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                         Tauri v2 Desktop Shell (Rust)                        │
│  • Frameless-окно, кастомный заголовок, single-instance и кнопки окна         │
│  • Супервизор встроенного Node.js-бэкенда (порт 7644)                        │
│  • Нативный аудиодвижок: cpal shared / WASAPI Exclusive, 64-bit DSP, EQ      │
└───────────────────────────────┬──────────────────────────────────────────────┘
                                │ IPC + локальный HTTP
┌───────────────────────────────▼──────────────────────────────────────────────┐
│                       Frontend UI (HTML5 / CSS3 / ES6+)                      │
│  • Riff UI + Dynamic Island • 10-полосный EQ + визуализатор • Тексты/караоке │
│  • Кэш метаданных IndexedDB • Поиск Fuse.js • Плейлисты / история / очередь  │
└───────────────────────────────┬──────────────────────────────────────────────┘
                                │ REST API / статика / прокси стримов
┌───────────────────────────────▼──────────────────────────────────────────────┐
│                        Backend Service (Node.js + Express)                   │
│  • Сканер библиотеки + music-metadata • Обложки (Deezer / iTunes / Last.fm)  │
│  • SoundCloud API v2 + скачивание + ID3v2 • Discord RPC • JSON-конфигурация  │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

### Установка

Готовые пакеты **MoonPlayer 3.3**:

```text
MoonPlayer_3.3_x64-setup.exe    установщик Windows (NSIS)
MoonPlayer_3.3_portable.zip     портативный архив
```

- **Установщик:** скачайте из [Latest Release](https://github.com/akvarium11/MoonPlayer/releases/latest), запустите установку и откройте MoonPlayer из меню «Пуск» или с рабочего стола.
- **Portable:** распакуйте `MoonPlayer_3.3_portable.zip`, откройте папку `MoonPlayer-portable` и запустите `moonplayer.exe`.
- Node.js, Python и другие рантаймы на компьютере пользователя не нужны — бэкенд уже входит в сборку.

---

### Быстрый старт

1. Запустите MoonPlayer.
2. При необходимости откройте **Настройки → Interface**, чтобы переключить **Riff UI** / классический вид, изменить масштаб интерфейса или шрифта.
3. Откройте **Настройки → Аудио**, включите **Native Audio Engine**, выберите устройство вывода и режим **Shared** или **Exclusive USB (bit-perfect)**.
4. Перейдите в **My files** и нажмите **Add files** (или добавьте папку с музыкой в настройках), чтобы проиндексировать локальную библиотеку.
5. Нажмите на трек для воспроизведения. Используйте нижний плейбар или раскройте **Dynamic Island** сверху для обложки, визуализатора, текстов, очереди и управления.
6. Откройте правую панель **Lyrics** на плейбаре, чтобы увидеть синхронизированный текст и полноэкранное караоке.

#### ☁️ Подключение SoundCloud

1. Откройте **Настройки → Integrations** и включите **SoundCloud**.
2. Получите персональный `oauth_token`:
   - Войдите в [soundcloud.com](https://soundcloud.com).
   - Откройте DevTools (`F12`) → **Application** (в Firefox — **Storage**) → **Cookies** → `https://soundcloud.com`.
   - Скопируйте значение cookie `oauth_token` (начинается с `2-`).
3. Вставьте токен в поле **OAuth Token** и нажмите **Save** (или используйте **Sign in**).
4. После подключения вкладка **SoundCloud** покажет лайки, плейлисты, тренды, поиск, страницы артистов/альбомов, «Волну» и скачивание треков.

---

### Сборка из исходников

Требования:

- Windows 10/11 x64
- [Node.js](https://nodejs.org/) 18+
- [Rust](https://rustup.rs/) и зависимости Tauri v2 (WebView2 Runtime и MSVC build tools)
- npm

```bash
git clone https://github.com/akvarium11/MoonPlayer.git
cd MoonPlayer
npm install

# Разработка (Tauri dev, бэкенд на http://localhost:7644)
npm start

# Debug-сборка
npm run build:debug

# Релизная сборка: Tauri release + portable ZIP + NSIS installer
npm run build
```

Артефакты сборки появляются в `dist/`:

```text
dist/MoonPlayer_3.3_x64-setup.exe
dist/MoonPlayer_3.3_portable.zip
```

Запуск только бэкенда:

```bash
npm run server
```

---

### Лицензия

MoonPlayer распространяется под лицензией **GPL-3.0** — подробности в файле [LICENSE](LICENSE).
