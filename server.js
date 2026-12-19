// Intercept require('electron') when running in standalone Node to prevent devDependency stub from attempting downloads
if (!process.versions || !process.versions.electron) {
    const Module = require('module');
    const origRequire = Module.prototype.require;
    Module.prototype.require = function(id) {
        if (id === 'electron') {
            const err = new Error("Cannot find module 'electron'");
            err.code = 'MODULE_NOT_FOUND';
            throw err;
        }
        return origRequire.apply(this, arguments);
    };
}

const express = require('express');
const path = require('path');
const fs = require('fs');
const discordPresence = require('./discord_presence');
const soundcloudService = require('./soundcloud_service');

const app = express();
const PORT = process.env.PORT || 7644;

// Watchdog: Non-lethal monitor of parent Tauri process
const tauriParentPid = parseInt(process.env.TAURI_PARENT_PID, 10);
if (tauriParentPid && !isNaN(tauriParentPid)) {
    // Windows Job Object handles auto-kill on parent close. Watchdog logs only.
    const watchdogTimer = setInterval(() => {
        try {
            process.kill(tauriParentPid, 0);
        } catch (e) {
            if (e && e.code === 'ESRCH') {
                console.log('[Server] Parent MoonPlayer process (PID ' + tauriParentPid + ') no longer detected.');
                clearInterval(watchdogTimer);
            }
        }
    }, 5000);
}

// Prevent server termination on unhandled errors/rejections
process.on('uncaughtException', (err) => {
    console.error('[Server] Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason) => {
    console.error('[Server] Unhandled Rejection:', reason);
});

// Global CORS & preflight middleware
app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') {
        return res.sendStatus(204);
    }
    next();
});

// Middleware to parse JSON bodies
app.use(express.json());



// Resolve writable data directory (portable exe or appData or local directory)
function getWritableDir() {
    if (process.env.PORTABLE_EXECUTABLE_DIR) {
        return process.env.PORTABLE_EXECUTABLE_DIR;
    }
    if (process.env.MOONPLAYER_DATA_DIR) {
        return process.env.MOONPLAYER_DATA_DIR;
    }
    if (process.versions && process.versions.electron) {
        try {
            const electron = require('electron');
            const app = electron.app || (electron.remote && electron.remote.app);
            if (app && app.getPath) {
                return app.getPath('userData');
            }
        } catch (e) {}
    }
    if (process.platform === 'win32' && process.env.APPDATA) {
        const tauriDir = path.join(process.env.APPDATA, 'com.moonplayer.desktop');
        if (fs.existsSync(tauriDir)) {
            return tauriDir;
        }
        return path.join(process.env.APPDATA, 'MoonPlayer');
    }
    return __dirname;
}

const DATA_DIR = getWritableDir();

// Auto-migrate legacy user data from %APPDATA%\MoonPlayer to DATA_DIR (Tauri directory)
function migrateLegacyData() {
    if (!process.env.APPDATA) return;
    const legacyDir = path.join(process.env.APPDATA, 'MoonPlayer');
    if (path.resolve(legacyDir).toLowerCase() === path.resolve(DATA_DIR).toLowerCase() || !fs.existsSync(legacyDir)) return;

    const filesToMigrate = [
        'music_folders.json',
        'equalizer.json',
        'soundcloud_config.json',
        'soundcloud_downloads.json',
        'cover_cache.json',
        'track_meta_cache.json',
        'lastfm_info_cache.json'
    ];

    try {
        if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
        for (const file of filesToMigrate) {
            const src = path.join(legacyDir, file);
            const dst = path.join(DATA_DIR, file);
            if (fs.existsSync(src) && !fs.existsSync(dst)) {
                try {
                    fs.copyFileSync(src, dst);
                    console.log(`[Server] Auto-migrated legacy data: ${file} -> ${dst}`);
                } catch (e) {
                    console.warn(`[Server] Failed to migrate ${file}:`, e.message);
                }
            }
        }
    } catch (e) {
        console.warn('[Server] Legacy migration error:', e.message);
    }
}
migrateLegacyData();

const CONFIG_FILE = path.join(DATA_DIR, 'music_folders.json');
const EQ_CONFIG_FILE = path.join(DATA_DIR, 'equalizer.json');

// Helper to read configured folders
function getFolders() {
    if (!fs.existsSync(CONFIG_FILE)) {
        const fallback = path.join(__dirname, 'music_folders.json');
        if (CONFIG_FILE !== fallback && fs.existsSync(fallback)) {
            try {
                const data = fs.readFileSync(fallback, 'utf8');
                return JSON.parse(data);
            } catch (e) {}
        }
        return [];
    }
    try {
        const data = fs.readFileSync(CONFIG_FILE, 'utf8');
        return JSON.parse(data);
    } catch (e) {
        console.error("Failed to read config file:", e);
        return [];
    }
}

// Equalizer config lives in the same writable dir as the folder list,
// so it survives rebuilds and is never committed with the repo.
function getEqualizerConfig() {
    try {
        if (!fs.existsSync(EQ_CONFIG_FILE)) return null;
        const parsed = JSON.parse(fs.readFileSync(EQ_CONFIG_FILE, 'utf8'));
        return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) {
        console.error("Failed to read equalizer config:", e);
        return null;
    }
}

function saveEqualizerConfig(config) {
    try {
        if (!fs.existsSync(DATA_DIR)) {
            fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        fs.writeFileSync(EQ_CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
        return true;
    } catch (e) {
        console.error("Failed to save equalizer config:", e);
        return false;
    }
}

// Helper to save configured folders
function saveFolders(folders) {
    memorySongCache = null;
    try {
        if (!fs.existsSync(DATA_DIR)) {
            fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(folders, null, 2), 'utf8');
    } catch (e) {
        console.error("Failed to save config file:", e);
    }
}

// Track metadata & duration cache (file-backed)
const TRACK_CACHE_FILE = path.join(DATA_DIR, 'track_meta_cache.json');
const TRACK_CACHE_FALLBACK = path.join(__dirname, 'track_meta_cache.json');
let trackMetaCache = {};
try {
    if (fs.existsSync(TRACK_CACHE_FILE)) {
        trackMetaCache = JSON.parse(fs.readFileSync(TRACK_CACHE_FILE, 'utf8'));
    } else if (fs.existsSync(TRACK_CACHE_FALLBACK)) {
        trackMetaCache = JSON.parse(fs.readFileSync(TRACK_CACHE_FALLBACK, 'utf8'));
    }
} catch (e) {
    trackMetaCache = {};
}

let saveCacheTimeout = null;
function saveTrackMetaCacheDebounced() {
    if (saveCacheTimeout) return;
    saveCacheTimeout = setTimeout(() => {
        saveCacheTimeout = null;
        try {
            const dataStr = JSON.stringify(trackMetaCache);
            if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
            fs.writeFileSync(TRACK_CACHE_FILE, dataStr, 'utf8');
            if (DATA_DIR !== __dirname) {
                try { fs.writeFileSync(TRACK_CACHE_FALLBACK, dataStr, 'utf8'); } catch (e) {}
            }
        } catch (e) {
            console.error('[Server] Failed to save track_meta_cache:', e);
        }
    }, 1500);
}

// Background worker to parse missing durations in parallel
let isFillingDurations = false;
async function fillMissingTrackDurations(songs) {
    if (isFillingDurations) return;
    const toResolve = songs.filter(s => (!s.duration || Number(s.duration) <= 0) && s.path && !s.isSoundCloud && fs.existsSync(s.path));
    if (toResolve.length === 0) return;
    isFillingDurations = true;
    try {
        const mm = await import('music-metadata');
        let idx = 0;
        const concurrency = 4;
        async function worker() {
            while (idx < toResolve.length) {
                const song = toResolve[idx++];
                try {
                    const stat = fs.statSync(song.path);
                    const meta = await mm.parseFile(song.path, { duration: true, skipCovers: true });
                    if (meta && meta.format && meta.format.duration > 0) {
                        const dur = Math.round(meta.format.duration);
                        song.duration = dur;
                        if (meta.format.sampleRate) song.sampleRate = meta.format.sampleRate;
                        if (meta.format.numberOfChannels) song.channels = meta.format.numberOfChannels;
                        if (meta.format.bitsPerSample) song.bitDepth = meta.format.bitsPerSample;
                        trackMetaCache[song.path] = Object.assign(trackMetaCache[song.path] || {}, {
                            mtimeMs: stat.mtimeMs,
                            size: stat.size,
                            duration: dur,
                            sampleRate: song.sampleRate || undefined,
                            channels: song.channels || undefined,
                            bitDepth: song.bitDepth || undefined,
                            title: (meta.common && meta.common.title) || song.title,
                            artist: (meta.common && meta.common.artist) || song.artist,
                            album: (meta.common && meta.common.album) || song.album,
                            year: (meta.common && meta.common.year) || song.year
                        });
                        saveTrackMetaCacheDebounced();
                    }
                } catch (err) {
                    // Ignore corrupt or unsupported file
                }
            }
        }
        await Promise.all(Array.from({ length: concurrency }, () => worker()));
    } catch (e) {
        console.error('[Server] fillMissingTrackDurations error:', e);
    } finally {
        isFillingDurations = false;
    }
}

// Native FLAC metadata and picture parser (blazing fast, no external dependencies)
function parseFlacMetadata(filePath, readPicture = false) {
    let fd;
    try {
        fd = fs.openSync(filePath, 'r');
        const header = Buffer.alloc(4);
        if (fs.readSync(fd, header, 0, 4, 0) !== 4 || header.toString() !== 'fLaC') {
            return null;
        }

        let offset = 4;
        let isLast = false;
        const meta = { comments: {}, hasPicture: false, picture: null };

        while (!isLast) {
            const blockHeader = Buffer.alloc(4);
            if (fs.readSync(fd, blockHeader, 0, 4, offset) !== 4) break;
            offset += 4;

            const headerVal = blockHeader.readUInt32BE(0);
            isLast = (headerVal & 0x80000000) !== 0;
            const blockType = (headerVal >>> 24) & 0x7F;
            const blockLen = headerVal & 0x00FFFFFF;

            if (blockType === 0) { // STREAMINFO
                const streamInfo = Buffer.alloc(Math.min(blockLen, 34));
                fs.readSync(fd, streamInfo, 0, streamInfo.length, offset);
                if (streamInfo.length >= 18) {
                    const sampleRate = (streamInfo[10] << 12) | (streamInfo[11] << 4) | (streamInfo[12] >> 4);
                    const channels = ((streamInfo[12] >> 1) & 0x07) + 1;
                    const bitsPerSample = (((streamInfo[12] & 0x01) << 4) | (streamInfo[13] >> 4)) + 1;
                    const totalSamplesHigh = streamInfo[13] & 0x0F;
                    const totalSamplesLow = streamInfo.readUInt32BE(14);
                    const totalSamples = (totalSamplesHigh * 0x100000000) + totalSamplesLow;
                    if (sampleRate > 0 && totalSamples > 0) {
                        meta.duration = totalSamples / sampleRate;
                    }
                    meta.sampleRate = sampleRate;
                    meta.channels = channels;
                    meta.bitDepth = bitsPerSample;
                }
            } else if (blockType === 4) { // VORBIS_COMMENT
                const commentBuf = Buffer.alloc(blockLen);
                fs.readSync(fd, commentBuf, 0, blockLen, offset);
                let p = 0;
                if (blockLen >= 4) {
                    const vendorLen = commentBuf.readUInt32LE(p); p += 4 + vendorLen;
                    if (p + 4 <= blockLen) {
                        const numComments = commentBuf.readUInt32LE(p); p += 4;
                        for (let i = 0; i < numComments && p + 4 <= blockLen; i++) {
                            const len = commentBuf.readUInt32LE(p); p += 4;
                            if (p + len <= blockLen) {
                                const str = commentBuf.toString('utf8', p, p + len);
                                p += len;
                                const eqIdx = str.indexOf('=');
                                if (eqIdx !== -1) {
                                    const key = str.slice(0, eqIdx).toUpperCase();
                                    const val = str.slice(eqIdx + 1);
                                    if (!meta.comments[key]) meta.comments[key] = val;
                                }
                            }
                        }
                    }
                }
            } else if (blockType === 6) { // PICTURE
                meta.hasPicture = true;
                if (readPicture) {
                    const picBuf = Buffer.alloc(blockLen);
                    fs.readSync(fd, picBuf, 0, blockLen, offset);
                    if (blockLen >= 32) {
                        let p = 4; // skip pic type
                        const mimeLen = picBuf.readUInt32BE(p); p += 4;
                        if (p + mimeLen <= blockLen) {
                            const mime = picBuf.toString('ascii', p, p + mimeLen); p += mimeLen;
                            if (p + 4 <= blockLen) {
                                const descLen = picBuf.readUInt32BE(p); p += 4 + descLen;
                                p += 16; // width, height, depth, colors
                                if (p + 4 <= blockLen) {
                                    const dataLen = picBuf.readUInt32BE(p); p += 4;
                                    if (p + dataLen <= blockLen) {
                                        meta.picture = {
                                            mime: mime || 'image/jpeg',
                                            data: picBuf.subarray(p, p + dataLen)
                                        };
                                    }
                                }
                            }
                        }
                    }
                }
            }

            offset += blockLen;
        }
        return meta;
    } catch (e) {
        return null;
    } finally {
        if (fd !== undefined) {
            try { fs.closeSync(fd); } catch (e) {}
        }
    }
}

// Audio file extensions to scan for
const AUDIO_EXTENSIONS = ['.mp3', '.flac', '.ogg', '.wav', '.m4a', '.aac', '.webm', '.opus'];

// Recursive folder scanning function
function scanDirectory(dirPath, fileList = []) {
    try {
        if (!fs.existsSync(dirPath)) return fileList;
        const stat = fs.statSync(dirPath);
        if (!stat.isDirectory()) return fileList;

        const files = fs.readdirSync(dirPath);
        
        // Find cover image in the current directory
        const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
        const COVER_KEYWORDS = ['cover', 'folder', 'front', 'album', 'art', 'default'];
        let coverImageFile = null;
        for (const file of files) {
            const ext = path.extname(file).toLowerCase();
            if (IMAGE_EXTENSIONS.includes(ext)) {
                const nameWithoutExt = path.basename(file, ext).toLowerCase();
                if (COVER_KEYWORDS.some(kw => nameWithoutExt.includes(kw))) {
                    coverImageFile = file;
                    break;
                }
            }
        }
        
        // Fallback: if no cover keyword match, take the first image file if any exist
        if (!coverImageFile) {
            for (const file of files) {
                const ext = path.extname(file).toLowerCase();
                if (IMAGE_EXTENSIONS.includes(ext)) {
                    coverImageFile = file;
                    break;
                }
            }
        }

        const folderCoverUrl = coverImageFile 
            ? `/api/stream/${encodeURIComponent(coverImageFile)}?path=${encodeURIComponent(path.join(dirPath, coverImageFile))}`
            : null;

        for (const file of files) {
            const filePath = path.join(dirPath, file);
            let fileStat;
            try {
                fileStat = fs.statSync(filePath);
            } catch (err) {
                continue; // Skip files that error out (e.g. permission issues)
            }

            if (fileStat.isDirectory()) {
                scanDirectory(filePath, fileList);
            } else {
                const ext = path.extname(file).toLowerCase();
                if (AUDIO_EXTENSIONS.includes(ext)) {
                    let title;
                    let artist;
                    let album;
                    let year;
                    let duration;
                    let sampleRate;
                    let bitDepth;
                    let channels;
                    let itemCoverUrl = folderCoverUrl;

                    const cached = trackMetaCache[filePath];
                    const isCacheValid = cached && (!cached.mtimeMs || (cached.mtimeMs === fileStat.mtimeMs && cached.size === fileStat.size));

                    if (isCacheValid) {
                        if (cached.title) title = cached.title;
                        if (cached.artist) artist = cached.artist;
                        if (cached.album) album = cached.album;
                        if (cached.year) year = cached.year;
                        if (cached.duration && cached.duration > 0) duration = cached.duration;
                        if (cached.sampleRate) sampleRate = cached.sampleRate;
                        if (cached.bitDepth) bitDepth = cached.bitDepth;
                        if (cached.channels) channels = cached.channels;
                        if (cached.hasPicture) {
                            itemCoverUrl = `/api/flac-cover?path=${encodeURIComponent(filePath)}`;
                        }
                        // If it's a FLAC file and cached audio specs are missing, backfill them quickly
                        if (ext === '.flac' && (!sampleRate || !bitDepth || !channels)) {
                            const flacMeta = parseFlacMetadata(filePath, false);
                            if (flacMeta) {
                                sampleRate = flacMeta.sampleRate;
                                bitDepth = flacMeta.bitDepth;
                                channels = flacMeta.channels;
                                cached.sampleRate = sampleRate;
                                cached.bitDepth = bitDepth;
                                cached.channels = channels;
                                saveTrackMetaCacheDebounced();
                            }
                        }
                    } else if (ext === '.flac') {
                        const flacMeta = parseFlacMetadata(filePath, false);
                        if (flacMeta) {
                            if (flacMeta.comments.TITLE) title = flacMeta.comments.TITLE.trim();
                            if (flacMeta.comments.ARTIST) artist = flacMeta.comments.ARTIST.trim();
                            if (flacMeta.comments.ALBUM) album = flacMeta.comments.ALBUM.trim();
                            if (flacMeta.comments.DATE) year = flacMeta.comments.DATE.trim().substring(0, 4);
                            if (flacMeta.duration && flacMeta.duration > 0) {
                                duration = Math.round(flacMeta.duration);
                            }
                            sampleRate = flacMeta.sampleRate;
                            bitDepth = flacMeta.bitDepth;
                            channels = flacMeta.channels;
                            if (flacMeta.hasPicture) {
                                itemCoverUrl = `/api/flac-cover?path=${encodeURIComponent(filePath)}`;
                            }
                            trackMetaCache[filePath] = Object.assign(trackMetaCache[filePath] || {}, {
                                mtimeMs: fileStat.mtimeMs,
                                size: fileStat.size,
                                duration: duration || 0,
                                sampleRate: sampleRate || undefined,
                                bitDepth: bitDepth || undefined,
                                channels: channels || undefined,
                                title: title || undefined,
                                artist: artist || undefined,
                                album: album || undefined,
                                year: year || undefined,
                                hasPicture: flacMeta.hasPicture || false
                            });
                            saveTrackMetaCacheDebounced();
                        }
                    } else if (cached) {
                        if (cached.duration && (!duration || duration <= 0)) {
                            duration = cached.duration;
                        }
                        if (cached.title && !title) title = cached.title;
                        if (cached.artist && !artist) artist = cached.artist;
                        if (cached.album && !album) album = cached.album;
                        if (cached.year && !year) year = cached.year;
                        if (cached.sampleRate) sampleRate = cached.sampleRate;
                        if (cached.bitDepth) bitDepth = cached.bitDepth;
                        if (cached.channels) channels = cached.channels;
                    }

                    const downloadRecord = soundcloudService.getDownloadByPath(filePath);
                    const isSoundCloud = !!downloadRecord || soundcloudService.isDownloadedPath(filePath) ||
                        filePath.toLowerCase().includes(path.sep + 'soundcloud' + path.sep) ||
                        path.dirname(filePath).toLowerCase().endsWith('soundcloud');

                    const soundCloudTrackId = downloadRecord ? downloadRecord.id : undefined;
                    if (downloadRecord) {
                        if (!title && downloadRecord.title) title = downloadRecord.title;
                        if (!artist && downloadRecord.artist) artist = downloadRecord.artist;
                    }

                    fileList.push({
                        id: soundCloudTrackId || undefined,
                        path: filePath,
                        name: file,
                        format: ext.replace('.', ''),
                        url: `/api/stream/${encodeURIComponent(file)}?path=${encodeURIComponent(filePath)}`,
                        folderCoverUrl: itemCoverUrl,
                        title: title || undefined,
                        artist: artist || undefined,
                        album: album || undefined,
                        year: year || undefined,
                        duration: (typeof duration === 'number' && duration > 0) ? duration : undefined,
                        sampleRate: sampleRate || undefined,
                        bitDepth: bitDepth || undefined,
                        channels: channels || undefined,
                        isSoundCloud: isSoundCloud || undefined,
                        isDownloadedLocally: true,
                        source: isSoundCloud ? 'soundcloud' : undefined
                    });
                }
            }
        }
    } catch (e) {
        console.error(`Error scanning directory: ${dirPath}`, e);
    }
    return fileList;
}

// Serve static files (disable WebView2 HTTP caching so UI updates load immediately)
app.use(express.static(path.join(__dirname, 'public'), {
    etag: false,
    lastModified: false,
    setHeaders: (res) => {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    }
}));
app.use('/assets', express.static(path.join(__dirname, 'assets')));

// API: Get all folders
app.get('/api/folders', (req, res) => {
    res.json(getFolders());
});

// API: Equalizer config (bands, preset, preamp, custom presets) as one file
app.get('/api/equalizer', (req, res) => {
    res.json(getEqualizerConfig() || {});
});

app.post('/api/equalizer', (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return res.status(400).json({ error: 'Invalid equalizer config' });
    }
    if (!saveEqualizerConfig(body)) {
        return res.status(500).json({ error: 'Failed to save equalizer config' });
    }
    res.json({ success: true });
});

// API: Add a folder
app.post('/api/folders', (req, res) => {
    let { folderPath } = req.body;
    if (!folderPath) {
        return res.status(400).json({ error: 'Folder path is required' });
    }

    // Resolve path and verify it exists
    const resolvedPath = path.resolve(folderPath);
    if (!fs.existsSync(resolvedPath)) {
        return res.status(404).json({ error: 'Folder path does not exist on server' });
    }

    try {
        const stat = fs.statSync(resolvedPath);
        if (!stat.isDirectory()) {
            return res.status(400).json({ error: 'Path is not a directory' });
        }
    } catch (e) {
        return res.status(500).json({ error: 'Could not access the folder path' });
    }

    const folders = getFolders();
    const alreadyExists = folders.some(f => path.resolve(f).toLowerCase() === resolvedPath.toLowerCase());
    if (alreadyExists) {
        return res.json({ success: true, folders, message: 'Folder already added' });
    }

    folders.push(resolvedPath);
    saveFolders(folders);
    res.json({ success: true, folders });
});

// API: Delete a folder
app.delete('/api/folders', (req, res) => {
    const { folderPath } = req.query;
    if (!folderPath) {
        return res.status(400).json({ error: 'Folder path is required' });
    }

    const resolvedPath = path.resolve(folderPath);
    let folders = getFolders();
    const originalLength = folders.length;
    folders = folders.filter(f => path.resolve(f) !== resolvedPath);

    if (folders.length === originalLength) {
        return res.status(404).json({ error: 'Folder path not found in config' });
    }

    saveFolders(folders);
    res.json({ success: true, folders });
});

// API: Clear all folders
app.post('/api/folders/clear', (req, res) => {
    saveFolders([]);
    res.json({ success: true, folders: [] });
});

// Heuristic to detect and fix inverted Title and Artist metadata
const GENERIC_TITLES = new Set([
    'intro', 'outro', 'interlude', 'skit', 'untitled', 'bonus track', 
    'track', 'audio', 'instrumental', 'prelude', 'intermission', 'track 1', 'track 2'
]);

function detectAndFixInvertedSongs(songs) {
    if (!Array.isArray(songs) || songs.length < 2) return songs;

    const folderGroups = new Map();
    songs.forEach(song => {
        const p = song.path || '';
        const lastSlash = Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\'));
        const dir = (lastSlash !== -1 ? p.substring(0, lastSlash) : (song.album || 'default')).toLowerCase();
        if (!folderGroups.has(dir)) folderGroups.set(dir, []);
        folderGroups.get(dir).push(song);
    });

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
                        }
                    });
                }
            }
        });
    });

    return songs;
}

let memorySongCache = null;
let memorySongCacheTime = 0;

// API: Get all songs from all folders
app.get('/api/songs', (req, res) => {
    const forceRefresh = req.query.refresh === 'true';
    if (!forceRefresh && memorySongCache && (Date.now() - memorySongCacheTime < 60000)) {
        return res.json(memorySongCache);
    }
    const folders = getFolders();
    let allSongs = [];

    // Filter out redundant subfolders if parent folder is already in the list
    const effectiveFolders = folders.filter((f, idx) => {
        const resolvedF = path.resolve(f).toLowerCase();
        return !folders.some((other, oIdx) => {
            if (idx === oIdx) return false;
            const resolvedOther = path.resolve(other).toLowerCase();
            const rel = path.relative(resolvedOther, resolvedF);
            return !rel.startsWith('..') && !path.isAbsolute(rel);
        });
    });

    for (const folder of effectiveFolders) {
        scanDirectory(folder, allSongs);
    }
    
    // Also scan dedicated SoundCloud folder if present and not already scanned
    const scDir = path.join(DATA_DIR, 'SoundCloud');
    if (fs.existsSync(scDir)) {
        const alreadyScanned = folders.some(f => {
            const rel = path.relative(path.resolve(f), path.resolve(scDir));
            return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
        });
        if (!alreadyScanned) {
            scanDirectory(scDir, allSongs);
        }
    }

    // Deduplicate songs by absolute file path
    const uniqueSongs = [];
    const seenPaths = new Set();
    for (const song of allSongs) {
        const normPath = path.resolve(song.path).toLowerCase();
        if (!seenPaths.has(normPath)) {
            seenPaths.add(normPath);
            uniqueSongs.push(song);
        }
    }
    detectAndFixInvertedSongs(uniqueSongs);
    // Background duration resolver for non-FLAC files
    fillMissingTrackDurations(uniqueSongs).catch(() => {});
    memorySongCache = uniqueSongs;
    memorySongCacheTime = Date.now();
    res.json(uniqueSongs);
});

// API: Track duration lookup & on-demand metadata resolver
app.get('/api/track-duration', async (req, res) => {
    const filePath = req.query.path;
    if (!filePath || !fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'File not found' });
    }
    const cached = trackMetaCache[filePath];
    if (cached && cached.duration && cached.sampleRate) {
        return res.json({
            duration: cached.duration,
            sampleRate: cached.sampleRate,
            bitDepth: cached.bitDepth,
            channels: cached.channels
        });
    }
    const ext = path.extname(filePath).toLowerCase();
    if (ext === '.flac') {
        const flacMeta = parseFlacMetadata(filePath, false);
        if (flacMeta) {
            const dur = (flacMeta.duration && flacMeta.duration > 0) ? Math.round(flacMeta.duration) : (cached ? cached.duration : 0);
            const stat = fs.statSync(filePath);
            trackMetaCache[filePath] = Object.assign(trackMetaCache[filePath] || {}, {
                mtimeMs: stat.mtimeMs,
                size: stat.size,
                duration: dur,
                sampleRate: flacMeta.sampleRate,
                bitDepth: flacMeta.bitDepth,
                channels: flacMeta.channels
            });
            saveTrackMetaCacheDebounced();
            return res.json({
                duration: dur,
                sampleRate: flacMeta.sampleRate,
                bitDepth: flacMeta.bitDepth,
                channels: flacMeta.channels
            });
        }
    }
    try {
        const mm = await import('music-metadata');
        const meta = await mm.parseFile(filePath, { duration: true, skipCovers: true });
        const dur = (meta && meta.format && meta.format.duration > 0) ? Math.round(meta.format.duration) : (cached ? cached.duration : 0);
        const stat = fs.statSync(filePath);
        const sampleRate = meta && meta.format ? meta.format.sampleRate : undefined;
        const bitDepth = meta && meta.format ? meta.format.bitsPerSample : undefined;
        const channels = meta && meta.format ? meta.format.numberOfChannels : undefined;
        trackMetaCache[filePath] = Object.assign(trackMetaCache[filePath] || {}, {
            mtimeMs: stat.mtimeMs,
            size: stat.size,
            duration: dur,
            sampleRate,
            bitDepth,
            channels
        });
        saveTrackMetaCacheDebounced();
        res.json({ duration: dur, sampleRate, bitDepth, channels });
    } catch (e) {
        res.json({ duration: (cached && cached.duration) || 0 });
    }
});

// API: Bulk track durations lookup
app.get('/api/track-durations', (req, res) => {
    const durations = {};
    for (const p in trackMetaCache) {
        if (trackMetaCache[p] && trackMetaCache[p].duration > 0) {
            durations[p] = trackMetaCache[p].duration;
        }
    }
    res.json({ durations });
});

// API: Stream audio file
app.get(['/api/stream', '/api/stream/:filename'], (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Accept-Ranges', 'bytes');
    let filePath = req.query.path;
    if (!filePath && req.params.filename && req.params.filename.includes('?path=')) {
        filePath = req.params.filename.split('?path=')[1];
    }
    if (!filePath) {
        return res.status(400).send('Path is required');
    }

    let resolvedPath = path.resolve(filePath);
    if (!fs.existsSync(resolvedPath)) {
        try {
            const decoded = decodeURIComponent(filePath);
            const decodedPath = path.resolve(decoded);
            if (fs.existsSync(decodedPath)) {
                resolvedPath = decodedPath;
            }
        } catch (e) {}
    }

    if (!fs.existsSync(resolvedPath)) {
        return res.status(404).send('File not found');
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.ico'];
    const isAllowed = AUDIO_EXTENSIONS.includes(ext) || IMAGE_EXTS.includes(ext) || soundcloudService.isDownloadedPath(resolvedPath);
    if (!isAllowed) {
        return res.status(403).send('Access denied: Only audio and cover files can be streamed');
    }

    res.sendFile(resolvedPath, (err) => {
        if (err && !res.headersSent) {
            res.status(err.status || 500).end();
        }
    });
});

// API: Stream embedded FLAC cover art
app.get('/api/flac-cover', (req, res) => {
    let filePath = req.query.path;
    if (!filePath) {
        return res.status(400).send('Path is required');
    }

    try {
        filePath = decodeURIComponent(filePath);
    } catch (e) {}

    const resolvedPath = path.resolve(filePath);
    if (!fs.existsSync(resolvedPath)) {
        return res.status(404).send('File not found');
    }

    const meta = parseFlacMetadata(resolvedPath, true);
    if (meta && meta.picture && meta.picture.data) {
        res.setHeader('Content-Type', meta.picture.mime || 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(meta.picture.data);
    }

    res.status(404).send('No embedded cover found');
});

// API: Embedded cover art for any audio file, downscaled to a small JPEG.
// The browser used to base64-encode every embedded picture into the JS heap
// (often hundreds of MB); serving a thumbnail by URL lets the renderer decode
// only the covers actually on screen.
app.get('/api/cover', async (req, res) => {
    let filePath = req.query.path;
    if (!filePath) {
        return res.status(400).send('Path is required');
    }

    try {
        filePath = decodeURIComponent(filePath);
    } catch (e) {}

    const resolvedPath = path.resolve(filePath);
    if (!fs.existsSync(resolvedPath)) {
        return res.status(404).send('File not found');
    }

    try {
        const mm = await import('music-metadata');
        const { common } = await mm.parseFile(resolvedPath, { duration: false, skipCovers: false });
        const pic = common.picture && common.picture[0];
        if (!pic || !pic.data) {
            return res.status(404).send('No embedded cover found');
        }

        const sharp = require('sharp');
        const jpeg = await sharp(pic.data)
            .resize(300, 300, { fit: 'inside', withoutEnlargement: true })
            .jpeg({ quality: 75 })
            .toBuffer();

        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(jpeg);
    } catch (e) {
        return res.status(404).send('No embedded cover found');
    }
});

// API: Discord RPC Status
app.get('/api/discord-rpc/status', (req, res) => {
    res.json(discordPresence.getStatus());
});

// API: Discord RPC Update Config
app.post('/api/discord-rpc/config', (req, res) => {
    const updated = discordPresence.updateConfig(req.body);
    res.json({ success: true, config: updated });
});

// API: Discord RPC Update Activity
app.post('/api/discord-rpc/activity', (req, res) => {
    discordPresence.updateActivity(req.body);
    res.json({ success: true });
});

// API: Discord RPC Clear Activity
app.post('/api/discord-rpc/clear', (req, res) => {
    discordPresence.clearActivity();
    res.json({ success: true });
});

// API: Search & Resolve Cover Art
app.get('/api/cover-art', async (req, res) => {
    const { title, artist, album } = req.query;
    try {
        const coverUrl = await discordPresence.resolveCover(title, artist, album);
        res.json({ success: true, coverUrl });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Last.fm Info Cache & Endpoints
const INFO_CACHE_FILE = path.join(DATA_DIR, 'lastfm_info_cache.json');
let lastFmInfoCache = {};
try {
    if (fs.existsSync(INFO_CACHE_FILE)) {
        lastFmInfoCache = JSON.parse(fs.readFileSync(INFO_CACHE_FILE, 'utf8'));
    }
} catch (e) {}

function saveLastFmInfoCache() {
    try {
        if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
        const keys = Object.keys(lastFmInfoCache);
        if (keys.length > 500) {
            for (let i = 0; i < keys.length - 500; i++) {
                delete lastFmInfoCache[keys[i]];
            }
        }
        fs.writeFileSync(INFO_CACHE_FILE, JSON.stringify(lastFmInfoCache, null, 2), 'utf8');
    } catch (e) {}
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

// API: Last.fm Artist Info (bio, tags, listeners, playcount)
app.get('/api/artist-info', async (req, res) => {
    const { artist } = req.query;
    if (!artist) return res.status(400).json({ error: 'Artist is required' });
    const cleanArtist = artist.trim();
    const config = discordPresence.getStatus();
    const apiKey = (config.lastFmApiKey && config.lastFmApiKey.trim()) || 'b25b959554ed76058ac220b7b2e0a026';

    const cacheKey = `artist_${cleanArtist.toLowerCase()}`;
    if (lastFmInfoCache[cacheKey]) {
        return res.json({ success: true, ...lastFmInfoCache[cacheKey] });
    }

    try {
        const url = `https://ws.audioscrobbler.com/2.0/?method=artist.getInfo&artist=${encodeURIComponent(cleanArtist)}&api_key=${encodeURIComponent(apiKey)}&format=json`;
        const resp = await fetch(url, { signal: AbortSignal.timeout(4000) });
        if (!resp.ok) {
            return res.json({ success: false, message: 'Last.fm request failed' });
        }
        const data = await resp.json();
        if (data.error || !data.artist) {
            return res.json({ success: false, message: data.message || 'Artist not found' });
        }

        const rawBio = cleanLastFmText(data.artist.bio?.summary || '');
        const tags = (data.artist.tags?.tag || []).map(t => typeof t === 'string' ? t : t.name).filter(Boolean);
        const listeners = data.artist.stats?.listeners || null;
        const playcount = data.artist.stats?.playcount || null;

        const info = {
            name: data.artist.name || cleanArtist,
            bio: rawBio,
            tags: tags.slice(0, 8),
            listeners: listeners ? Number(listeners).toLocaleString() : null,
            playcount: playcount ? Number(playcount).toLocaleString() : null,
            url: data.artist.url || null
        };

        lastFmInfoCache[cacheKey] = info;
        saveLastFmInfoCache();
        res.json({ success: true, ...info });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// API: Last.fm Album Info (wiki, tags, listeners, playcount)
app.get('/api/album-info', async (req, res) => {
    const { artist, album } = req.query;
    if (!album) return res.status(400).json({ error: 'Album is required' });
    const cleanArtist = (artist || '').trim();
    const cleanAlbum = album.trim();
    const config = discordPresence.getStatus();
    const apiKey = (config.lastFmApiKey && config.lastFmApiKey.trim()) || 'b25b959554ed76058ac220b7b2e0a026';

    const cacheKey = `album_${cleanArtist.toLowerCase()}_${cleanAlbum.toLowerCase()}`;
    if (lastFmInfoCache[cacheKey]) {
        return res.json({ success: true, ...lastFmInfoCache[cacheKey] });
    }

    try {
        const url = `https://ws.audioscrobbler.com/2.0/?method=album.getInfo&artist=${encodeURIComponent(cleanArtist)}&album=${encodeURIComponent(cleanAlbum)}&api_key=${encodeURIComponent(apiKey)}&format=json`;
        const resp = await fetch(url, { signal: AbortSignal.timeout(4000) });
        if (!resp.ok) {
            return res.json({ success: false, message: 'Last.fm request failed' });
        }
        const data = await resp.json();
        if (data.error || !data.album) {
            return res.json({ success: false, message: data.message || 'Album not found' });
        }

        const rawWiki = cleanLastFmText(data.album.wiki?.summary || '');
        const tags = (data.album.tags?.tag || []).map(t => typeof t === 'string' ? t : t.name).filter(Boolean);
        const listeners = data.album.listeners || null;
        const playcount = data.album.playcount || null;

        const info = {
            title: data.album.name || cleanAlbum,
            artist: data.album.artist || cleanArtist,
            wiki: rawWiki,
            tags: tags.slice(0, 8),
            listeners: listeners ? Number(listeners).toLocaleString() : null,
            playcount: playcount ? Number(playcount).toLocaleString() : null,
            url: data.album.url || null
        };

        lastFmInfoCache[cacheKey] = info;
        saveLastFmInfoCache();
        res.json({ success: true, ...info });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// ==========================================
// SOUNDCLOUD API ENDPOINTS
// ==========================================

// Get SoundCloud configuration status (without leaking token)
app.get('/api/soundcloud/config', (req, res) => {
    const cfg = soundcloudService.config;
    res.json({
        enabled: !!cfg.enabled,
        hasToken: !!(cfg.oauthToken && cfg.oauthToken.trim()),
        user: soundcloudService.currentUser || cfg.user || null,
        syncDestination: cfg.syncDestination || 'offline',
        hasDatadomeCookie: !!(cfg.datadomeCookie && cfg.datadomeCookie.trim())
    });
});

// Update SoundCloud configuration (enabled flag & oauthToken)
app.post('/api/soundcloud/config', async (req, res) => {
    try {
        const { enabled, oauthToken, syncDestination, datadomeCookie } = req.body;
        const update = {};
        if (typeof enabled === 'boolean') update.enabled = enabled;
        if (typeof oauthToken === 'string') update.oauthToken = oauthToken.trim();
        if (syncDestination === 'offline' || syncDestination === 'soundcloud' || syncDestination === 'both') {
            update.syncDestination = syncDestination;
        }
        if (typeof datadomeCookie === 'string') {
            let cookie = datadomeCookie.trim();
            if (cookie.toLowerCase().startsWith('datadome=')) cookie = cookie.slice('datadome='.length).trim();
            update.datadomeCookie = cookie;
        }

        if (update.oauthToken) {
            const user = await soundcloudService.verifyToken(update.oauthToken);
            update.user = user;
        }

        const saved = soundcloudService.saveConfig(update);
        res.json({
            success: true,
            config: {
                enabled: !!saved.enabled,
                hasToken: !!(saved.oauthToken && saved.oauthToken.trim()),
                user: soundcloudService.currentUser || saved.user || null,
                syncDestination: saved.syncDestination || 'offline',
                hasDatadomeCookie: !!(saved.datadomeCookie && saved.datadomeCookie.trim())
            }
        });
    } catch (e) {
        res.status(400).json({ success: false, error: e.message });
    }
});

// Get authenticated SoundCloud user profile

// Log out of SoundCloud
app.post('/api/soundcloud/logout', async (req, res) => {
    try {
        const result = soundcloudService.logout();
        res.json({ success: true, ...result });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

app.get('/api/soundcloud/user', async (req, res) => {
    try {
        if (!soundcloudService.config.enabled || !soundcloudService.config.oauthToken) {
            return res.json({ success: false, message: 'SoundCloud not configured' });
        }
        const user = await soundcloudService.verifyToken(soundcloudService.config.oauthToken);
        res.json({ success: true, user });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Search SoundCloud tracks, albums, playlists, or artists
app.get('/api/soundcloud/search', async (req, res) => {
    const { q, limit, type } = req.query;
    const lim = limit ? parseInt(limit) : 25;
    const searchType = (type || 'tracks').toLowerCase();

    const empty = { tracks: [], albums: [], playlists: [], artists: [] };
    await scSafe(res, empty, async () => {
        if (searchType === 'all') {
            return await soundcloudService.searchAll(q, lim);
        } else if (searchType === 'albums') {
            return { albums: await soundcloudService.searchAlbums(q, lim) };
        } else if (searchType === 'playlists') {
            return { playlists: await soundcloudService.searchPlaylists(q, lim) };
        } else if (searchType === 'artists' || searchType === 'users') {
            return { artists: await soundcloudService.searchArtists(q, lim) };
        } else {
            return { tracks: await soundcloudService.searchTracks(q, lim) };
        }
    });
});

// Get SoundCloud track metadata by ID
app.get('/api/soundcloud/track/:id', async (req, res) => {
    try {
        const track = await soundcloudService.getTrack(req.params.id);
        if (!track) return res.status(404).json({ success: false, error: 'Track not found' });
        res.json({ success: true, track });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Get SoundCloud playlist or album by ID
app.get(['/api/soundcloud/playlist/:id', '/api/soundcloud/album/:id'], async (req, res) => {
    try {
        const playlist = await soundcloudService.getPlaylist(req.params.id);
        if (!playlist) return res.status(404).json({ success: false, error: 'Playlist not found' });
        res.json({
            success: true,
            playlist,
            album: playlist,
            tracks: (playlist && playlist.tracks) || []
        });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Get SoundCloud track station (Wave)
app.get(['/api/soundcloud/station/:id', '/api/soundcloud/wave/:id'], async (req, res) => {
    try {
        const tracks = await soundcloudService.getTrackStation(req.params.id);
        res.json({ success: true, tracks });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Get SoundCloud artist/user by ID (with tracks, albums, playlists)
app.get('/api/soundcloud/artist/:id', async (req, res) => {
    try {
        const artist = await soundcloudService.getArtist(req.params.id);
        if (!artist) return res.status(404).json({ success: false, error: 'Artist not found' });
        res.json({
            success: true,
            artist,
            tracks: artist.tracks || [],
            topTracks: artist.topTracks || [],
            albums: artist.albums || [],
            playlists: artist.playlists || [],
            likes: artist.likes || []
        });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Wrap an async SoundCloud call so a slow/unavailable upstream never leaves
// the client waiting forever. Returns a controlled empty result on failure.
async function scSafe(res, fallback, fn) {
    try {
        const data = await Promise.race([
            fn(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('SoundCloud request timed out')), 15000))
        ]);
        return res.json({ success: true, ...data });
    } catch (e) {
        console.error('[SoundCloud] request failed:', e.message);
        return res.json({ success: true, ...fallback, warning: e.message });
    }
}

// Get user liked tracks from SoundCloud
app.get('/api/soundcloud/likes', async (req, res) => {
    const { limit, offset, next } = req.query;
    await scSafe(res, { tracks: [], next_href: null, total: 0 }, () =>
        soundcloudService.getUserLikes(
            limit ? parseInt(limit) : 50,
            offset ? parseInt(offset) : 0,
            typeof next === 'string' && next ? next : null
        )
    );
});

// Public trending feed (works without a valid OAuth token)
app.get('/api/soundcloud/trending', async (req, res) => {
    const limit = req.query.limit ? parseInt(req.query.limit) : 30;
    await scSafe(res, { tracks: [] }, async () => ({ tracks: await soundcloudService.getTrending(limit) }));
});

app.post('/api/soundcloud/like', async (req, res) => {
    try {
        const trackId = req.body && req.body.trackId;
        if (!trackId) return res.status(400).json({ success: false, error: 'trackId is required' });
        const result = await soundcloudService.likeTrack(trackId);
        res.json(result);
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

app.delete('/api/soundcloud/like/:id', async (req, res) => {
    try {
        const result = await soundcloudService.unlikeTrack(req.params.id);
        res.json(result);
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Get user playlists from SoundCloud
app.get(['/api/soundcloud/playlists', '/api/soundcloud/user/playlists'], async (req, res) => {
    try {
        const playlists = await soundcloudService.getUserPlaylists();
        res.json({ success: true, playlists });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Get liked and user-created playlists from SoundCloud
app.get('/api/soundcloud/liked-playlists', async (req, res) => {
    await scSafe(res, { playlists: [], userPlaylists: [], likedPlaylists: [], total: 0 }, async () => {
        return await soundcloudService.getLikedAndUserPlaylists();
    });
});

app.post('/api/soundcloud/playlists', async (req, res) => {
    try {
        const title = req.body && req.body.title;
        if (!title || !String(title).trim()) return res.status(400).json({ success: false, error: 'title is required' });
        const tracks = Array.isArray(req.body.tracks) ? req.body.tracks : [];
        const playlist = await soundcloudService.createPlaylist(String(title), req.body.sharing || 'private', tracks);
        res.json({ success: true, playlist });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/soundcloud/playlists/:id/tracks', async (req, res) => {
    try {
        const trackId = req.body && req.body.trackId;
        if (!trackId) return res.status(400).json({ success: false, error: 'trackId is required' });
        const playlist = await soundcloudService.addTrackToPlaylist(req.params.id, trackId);
        res.json({ success: true, playlist });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

app.delete('/api/soundcloud/playlists/:id/tracks/:trackId', async (req, res) => {
    try {
        const result = await soundcloudService.removeTrackFromPlaylist(req.params.id, req.params.trackId);
        res.json(result);
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Resolve SoundCloud track or playlist URL
app.get('/api/soundcloud/resolve', async (req, res) => {
    const { url } = req.query;
    if (!url) return res.status(400).json({ error: 'URL is required' });
    try {
        const data = await soundcloudService.resolve(url);
        res.json({ success: true, data });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Stream SoundCloud audio (proxies with full range request and CORS support)
app.get('/api/soundcloud/stream/:id', async (req, res) => {
    await soundcloudService.pipeStream(req.params.id, req.headers, res);
});

app.get('/api/soundcloud/preload/:id', (req, res) => {
    soundcloudService.preloadTrack(req.params.id);
    res.json({ success: true });
});

// Download SoundCloud track to local MoonPlayer library
app.post('/api/soundcloud/download-to-library', async (req, res) => {
    const { trackId } = req.body;
    if (!trackId) return res.status(400).json({ error: 'Track ID is required' });
    try {
        const folders = getFolders();
        const targetFolder = (folders && folders.length > 0)
            ? path.join(folders[0], 'SoundCloud')
            : path.join(DATA_DIR, 'SoundCloud');

        const result = await soundcloudService.downloadTrackToLibrary(trackId, targetFolder);
        
        // Auto-register folder if needed
        if (targetFolder && !folders.some(f => path.resolve(f).toLowerCase() === path.resolve(targetFolder).toLowerCase())) {
            folders.push(targetFolder);
            saveFolders(folders);
        }

        res.json({ success: true, ...result });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Download SoundCloud track as attachment file in browser
app.get('/api/soundcloud/download-file/:id', async (req, res) => {
    try {
        const trackId = req.params.id;
        const streamUrl = await soundcloudService.getTrackMediaStreamUrl(trackId);
        const track = soundcloudService.trackCache.get(String(trackId));
        const isHls = streamUrl.includes('.m3u8');
        const ext = isHls ? 'm4a' : 'mp3';
        const mimeType = isHls ? 'audio/mp4' : 'audio/mpeg';
        const filename = soundcloudService.sanitizeFilename(
            track ? `${track.artist} - ${track.title}.${ext}` : `soundcloud_${trackId}.${ext}`
        );
        res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
        res.setHeader('Content-Type', mimeType);

        if (isHls) {
            const hlsAudio = await soundcloudService.fetchHlsAudio(trackId, streamUrl);
            res.setHeader('Content-Length', hlsAudio.buffer.length);
            res.send(hlsAudio.buffer);
        } else {
            const cdnResp = await fetch(streamUrl);
            const { Readable } = require('stream');
            Readable.fromWeb(cdnResp.body).pipe(res);
        }
    } catch (e) {
        res.status(500).send('Download failed: ' + e.message);
    }
});

// Serve index.html for root path
app.get('/', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`MoonPlayer server is running on port ${PORT}`);
    console.log(`Local URL: http://localhost:${PORT}`);
});

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.log(`MoonPlayer server already running on port ${PORT}`);
    } else {
        console.error('[Server Error]', err);
    }
});

module.exports = { app, server };
