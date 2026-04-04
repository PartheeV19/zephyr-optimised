import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    ArrowLeft, Play, Pause, Volume2, VolumeX, Maximize,
    Minimize, SkipForward, SkipBack, PanelRightClose,
    PanelRight, PictureInPicture2, Gauge, Keyboard, X
} from 'lucide-react';
import { useWatchHistory } from '../context/WatchHistoryContext';
import './Player.css';

import { API_BASE } from '../lib/api';

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

function formatTime(seconds) {
    if (!seconds || isNaN(seconds)) return '0:00';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m}:${s.toString().padStart(2, '0')}`;
}

function getThumbGradient(title) {
    let hash = 0;
    for (let i = 0; i < title.length; i++) {
        hash = title.charCodeAt(i) + ((hash << 5) - hash);
    }
    const h1 = Math.abs(hash % 360);
    const h2 = (h1 + 40) % 360;
    return `linear-gradient(135deg, hsl(${h1}, 60%, 20%), hsl(${h2}, 50%, 12%))`;
}

// ─── Simple VTT parser (for seek thumbnail preview) ──────────────────────────
function parseTimecode(tc) {
    const [hms, ms = '0'] = tc.split('.');
    const parts = hms.split(':').map(Number);
    const [h, m, s] = parts.length === 3 ? parts : [0, ...parts];
    return h * 3600 + m * 60 + s + parseFloat('0.' + ms);
}

function parseVTT(vttText) {
    const cues = [];
    const lines = vttText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    for (let i = 0; i < lines.length; i++) {
        const timeMatch = lines[i].match(/(\d{1,2}:\d{2}:\d{2}[.,]\d+|\d{1,2}:\d{2}[.,]\d+)\s+-->\s+(\d{1,2}:\d{2}:\d{2}[.,]\d+|\d{1,2}:\d{2}[.,]\d+)/);
        if (timeMatch) {
            const start = parseTimecode(timeMatch[1].replace(',', '.'));
            const end = parseTimecode(timeMatch[2].replace(',', '.'));
            for (let j = i + 1; j <= i + 3 && j < lines.length; j++) {
                const m = lines[j].match(/#xywh=(\d+),(\d+),(\d+),(\d+)/);
                if (m) {
                    cues.push({ start, end, x: +m[1], y: +m[2], w: +m[3], h: +m[4] });
                    break;
                }
            }
        }
    }
    return cues;
}

const SHORTCUTS = [
    { key: 'Space / K', action: 'Play / Pause' },
    { key: 'F', action: 'Toggle Fullscreen' },
    { key: 'M', action: 'Toggle Mute' },
    { key: '→ / ←', action: 'Seek ±10 seconds' },
    { key: '↑ / ↓', action: 'Volume ±10%' },
    { key: '< / >', action: 'Decrease / Increase Speed' },
    { key: '0–9', action: 'Seek to 0%–90%' },
    { key: '?', action: 'Show Keyboard Shortcuts' },
    { key: 'Esc', action: 'Back / Exit Fullscreen' },
];

export default function Player() {
    const { studio, actor, filename } = useParams();
    const navigate = useNavigate();
    const { setProgress, markWatched, getProgress } = useWatchHistory();
    const videoRef = useRef(null);
    const overlayTimerRef = useRef(null);
    const lastTapRef = useRef(0);
    const lastTapSideRef = useRef(null);
    const singleTapTimerRef = useRef(null);
    const lastSaveTimeRef = useRef(0);

    // Seek bar drag state
    const progressBarRef = useRef(null);
    const isDraggingRef = useRef(false);

    // VTT data for seek thumbnail preview
    const vttCuesRef = useRef(null);
    const [hoverPct, setHoverPct] = useState(null); // 0–1 when hovering progress bar

    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [buffered, setBuffered] = useState(0);
    const [volume, setVolume] = useState(1);
    const [isMuted, setIsMuted] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showOverlay, setShowOverlay] = useState(true);
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [relatedVideos, setRelatedVideos] = useState([]);
    const [seekFlash, setSeekFlash] = useState(null);
    const [speed, setSpeed] = useState(1);
    const [showSpeedMenu, setShowSpeedMenu] = useState(false);
    const [showShortcuts, setShowShortcuts] = useState(false);
    const [autoPlayCountdown, setAutoPlayCountdown] = useState(null); // null | number
    const autoPlayTimerRef = useRef(null);
    const autoPlayCountRef = useRef(null);

    const decodedStudio = decodeURIComponent(studio);
    const decodedActor = decodeURIComponent(actor);
    const decodedFilename = decodeURIComponent(filename);
    const title = decodedFilename.replace(/\.[^/.]+$/, '');

    const streamUrl = `${API_BASE}/api/stream/${studio}/${actor}/${filename}`;
    const vttUrl = `${API_BASE}/api/sprite-vtt/${encodeURIComponent(decodedStudio)}/${encodeURIComponent(decodedActor)}/${encodeURIComponent(decodedFilename)}`;
    const spriteUrl = `${API_BASE}/api/sprite/${encodeURIComponent(decodedStudio)}/${encodeURIComponent(decodedActor)}/${encodeURIComponent(decodedFilename)}`;

    // Fetch related videos
    useEffect(() => {
        const isDirectVideo = decodedActor === '_direct';
        const url = isDirectVideo
            ? `${API_BASE}/api/studios/${encodeURIComponent(decodedStudio)}`
            : `${API_BASE}/api/actors/${encodeURIComponent(decodedActor)}`;
        fetch(url)
            .then(r => r.json())
            .then(data => {
                let allVideos = [];
                if (isDirectVideo && data.actors) {
                    for (const a of data.actors) allVideos.push(...a.videos);
                } else if (data.videos) {
                    allVideos = data.videos;
                }
                const filtered = allVideos.filter(v => v.filename !== decodedFilename);
                setRelatedVideos(filtered.slice(0, 20));
            })
            .catch(() => { });
    }, [actor, studio, decodedActor, decodedFilename, decodedStudio]);

    // Prefetch VTT for seek thumbnail preview
    useEffect(() => {
        fetch(vttUrl)
            .then(r => r.ok ? r.text() : null)
            .then(text => {
                if (text) vttCuesRef.current = parseVTT(text);
            })
            .catch(() => { });
    }, [vttUrl]);

    // Auto-hide overlay
    const resetOverlayTimer = useCallback(() => {
        setShowOverlay(true);
        if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
        if (isPlaying && !isDraggingRef.current) {
            overlayTimerRef.current = setTimeout(() => setShowOverlay(false), 3000);
        }
    }, [isPlaying]);

    useEffect(() => {
        if (isPlaying && !isDraggingRef.current) {
            resetOverlayTimer();
        } else {
            setShowOverlay(true);
            if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
        }
        return () => { if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current); };
    }, [isPlaying, resetOverlayTimer]);

    // Video event handlers
    const handleTimeUpdate = () => {
        const v = videoRef.current;
        if (!v) return;
        setCurrentTime(v.currentTime);
        if (v.buffered.length > 0) {
            setBuffered(v.buffered.end(v.buffered.length - 1));
        }
        const now = Date.now();
        if (now - lastSaveTimeRef.current > 5000 && v.duration > 0) {
            lastSaveTimeRef.current = now;
            setProgress(
                { studio: decodedStudio, actor: decodedActor, filename: decodedFilename, title },
                v.currentTime,
                v.duration
            );
        }
    };

    // Resume playback from saved position
    const handleLoadedMetadata = () => {
        const v = videoRef.current;
        if (!v) return;
        setDuration(v.duration);
        const saved = getProgress({ studio: decodedStudio, actor: decodedActor, filename: decodedFilename });
        if (saved && saved.position > 10 && saved.pct < 0.95) {
            v.currentTime = saved.position;
        }
    };

    const togglePlay = useCallback(() => {
        const v = videoRef.current;
        if (!v) return;
        if (v.paused) { v.play(); setIsPlaying(true); }
        else { v.pause(); setIsPlaying(false); }
    }, []);

    // ─── Drag-to-seek helpers ─────────────────────────────────────────────────
    const getClientPct = useCallback((clientX) => {
        const bar = progressBarRef.current;
        if (!bar) return 0;
        const rect = bar.getBoundingClientRect();
        return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    }, []);

    const seekToPct = useCallback((pct) => {
        const v = videoRef.current;
        if (!v || !duration) return;
        v.currentTime = pct * duration;
        setCurrentTime(v.currentTime);
    }, [duration]);

    const handleProgressMouseDown = useCallback((e) => {
        e.preventDefault();
        isDraggingRef.current = true;
        const pct = getClientPct(e.clientX);
        seekToPct(pct);
        setHoverPct(pct);

        const onMouseMove = (me) => {
            if (isDraggingRef.current) {
                const newPct = getClientPct(me.clientX);
                seekToPct(newPct);
                setHoverPct(newPct);
            }
        };
        const onMouseUp = () => {
            isDraggingRef.current = false;
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseup', onMouseUp);
            resetOverlayTimer();
        };
        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);
    }, [seekToPct, getClientPct, resetOverlayTimer]);

    // Click-to-seek: fires on click (not mousedown) so it doesn't conflict with drag
    const handleProgressClick = useCallback((e) => {
        if (isDraggingRef.current) return; // was a drag, not a click
        e.stopPropagation();
        const pct = getClientPct(e.clientX);
        seekToPct(pct);
    }, [getClientPct, seekToPct]);

    const handleProgressTouchStart = useCallback((e) => {
        const touch = e.touches[0];
        const pct = getClientPct(touch.clientX);
        seekToPct(pct);
        setHoverPct(pct);

        const onTouchMove = (te) => {
            const newPct = getClientPct(te.touches[0].clientX);
            seekToPct(newPct);
            setHoverPct(newPct);
        };
        const onTouchEnd = () => {
            isDraggingRef.current = false;
            window.removeEventListener('touchmove', onTouchMove);
            window.removeEventListener('touchend', onTouchEnd);
            setHoverPct(null); // Clear preview strictly on touch end
            resetOverlayTimer();
        };
        window.addEventListener('touchmove', onTouchMove, { passive: false });
        // NOTE: ^ changed passive: false if you want e.preventDefault() in touchmove elsewhere, but we don't.
        window.addEventListener('touchend', onTouchEnd);
    }, [seekToPct, getClientPct]);

    const handleProgressMouseMove = useCallback((e) => {
        if (!isDraggingRef.current) {
            setHoverPct(getClientPct(e.clientX));
        }
    }, [getClientPct]);

    const handleProgressMouseLeave = useCallback(() => {
        setHoverPct(null);
    }, []);

    // Find sprite frame for a given time
    const getSeekPreviewFrame = useCallback((pct) => {
        const cues = vttCuesRef.current;
        if (!cues || cues.length === 0 || !duration) return null;
        const targetTime = pct * duration;
        let best = cues[0];
        for (const cue of cues) {
            if (cue.start <= targetTime) best = cue;
            else break;
        }
        return best;
    }, [duration]);

    const handleVolumeChange = (e) => {
        const val = parseFloat(e.target.value);
        setVolume(val);
        if (videoRef.current) {
            videoRef.current.volume = val;
            setIsMuted(val === 0);
        }
    };

    const toggleMute = () => {
        const v = videoRef.current;
        if (!v) return;
        if (isMuted) {
            v.muted = false;
            setIsMuted(false);
            v.volume = volume || 0.5;
        } else {
            v.muted = true;
            setIsMuted(true);
        }
    };

    const toggleFullscreen = async () => {
        try {
            if (!document.fullscreenElement) {
                await document.documentElement.requestFullscreen();
                setIsFullscreen(true);
            } else {
                await document.exitFullscreen();
                setIsFullscreen(false);
            }
        } catch (e) { console.error(e); }
    };

    const togglePiP = async () => {
        const v = videoRef.current;
        if (!v) return;
        try {
            if (document.pictureInPictureElement) await document.exitPictureInPicture();
            else await v.requestPictureInPicture();
        } catch (e) { console.error(e); }
    };

    const setPlaybackSpeed = useCallback((s) => {
        setSpeed(s);
        setShowSpeedMenu(false);
        if (videoRef.current) videoRef.current.playbackRate = s;
    }, []);

    const skipForward = useCallback(() => {
        if (videoRef.current) videoRef.current.currentTime = Math.min(duration, videoRef.current.currentTime + 10);
    }, [duration]);

    const skipBackward = useCallback(() => {
        if (videoRef.current) videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
    }, []);

    // ─── Auto-play next ────────────────────────────────────────────────────────
    const cancelAutoPlay = useCallback(() => {
        if (autoPlayTimerRef.current) clearTimeout(autoPlayTimerRef.current);
        if (autoPlayCountRef.current) clearInterval(autoPlayCountRef.current);
        setAutoPlayCountdown(null);
    }, []);

    const startAutoPlay = useCallback((nextVideo) => {
        setAutoPlayCountdown(5);
        autoPlayCountRef.current = setInterval(() => {
            setAutoPlayCountdown(prev => {
                if (prev <= 1) {
                    clearInterval(autoPlayCountRef.current);
                    return null;
                }
                return prev - 1;
            });
        }, 1000);
        autoPlayTimerRef.current = setTimeout(() => {
            navigate(`/play/${encodeURIComponent(nextVideo.studio)}/${encodeURIComponent(nextVideo.actor)}/${encodeURIComponent(nextVideo.filename)}`);
        }, 5000);
    }, [navigate]);

    const handleVideoEnded = useCallback(() => {
        setIsPlaying(false);
        markWatched({ studio: decodedStudio, actor: decodedActor, filename: decodedFilename, title });
        if (relatedVideos.length > 0) {
            startAutoPlay(relatedVideos[0]);
        }
    }, [markWatched, decodedStudio, decodedActor, decodedFilename, title, relatedVideos, startAutoPlay]);

    useEffect(() => {
        return () => {
            cancelAutoPlay();
        };
    }, [cancelAutoPlay]);

    // ─── Mobile double-tap seek ───────────────────────────────────────────────
    const triggerSeekFlash = useCallback((side) => {
        setSeekFlash(side);
        setTimeout(() => setSeekFlash(null), 600);
    }, []);

    const handleTouchEnd = useCallback((e) => {
        const now = Date.now();
        const touch = e.changedTouches?.[0];
        if (!touch) return;

        const target = touch.target;
        if (target && (
            target.closest?.('.player-controls') ||
            target.closest?.('.player-top') ||
            target.closest?.('.player-sidebar') ||
            target.closest?.('button') ||
            target.closest?.('input')
        )) return;

        e.preventDefault();

        const rect = e.currentTarget.getBoundingClientRect();
        const x = touch.clientX - rect.left;
        const w = rect.width;
        const side = x < w / 3 ? 'left' : x > (2 * w) / 3 ? 'right' : 'center';

        const doubleTap = now - lastTapRef.current < 300 && lastTapSideRef.current === side;
        lastTapRef.current = now;
        lastTapSideRef.current = side;

        if (doubleTap && side !== 'center') {
            if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
            if (side === 'left') { skipBackward(); triggerSeekFlash('left'); }
            else { skipForward(); triggerSeekFlash('right'); }
        } else {
            singleTapTimerRef.current = setTimeout(() => {
                setShowOverlay(prev => {
                    const nextState = !prev;
                    if (nextState && isPlaying) resetOverlayTimer();
                    else if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
                    return nextState;
                });
            }, 300);
        }
    }, [skipForward, skipBackward, triggerSeekFlash, isPlaying, resetOverlayTimer]);

    // ─── Keyboard shortcuts ───────────────────────────────────────────────────
    useEffect(() => {
        const handleKey = (e) => {
            if (e.target.tagName === 'INPUT') return;
            if (showShortcuts && e.key !== 'Escape' && e.key !== '?') return;
            switch (e.key.toLowerCase()) {
                case ' ':
                case 'k':
                    e.preventDefault();
                    togglePlay();
                    break;
                case 'f':
                    e.preventDefault();
                    toggleFullscreen();
                    break;
                case 'm':
                    e.preventDefault();
                    toggleMute();
                    break;
                case 'arrowright':
                    e.preventDefault();
                    skipForward();
                    break;
                case 'arrowleft':
                    e.preventDefault();
                    skipBackward();
                    break;
                case 'arrowup':
                    e.preventDefault();
                    if (videoRef.current) {
                        const newVol = Math.min(1, videoRef.current.volume + 0.1);
                        videoRef.current.volume = newVol;
                        setVolume(newVol);
                    }
                    break;
                case 'arrowdown':
                    e.preventDefault();
                    if (videoRef.current) {
                        const newVol = Math.max(0, videoRef.current.volume - 0.1);
                        videoRef.current.volume = newVol;
                        setVolume(newVol);
                    }
                    break;
                case '>':
                    e.preventDefault();
                    {
                        const idx = SPEED_OPTIONS.indexOf(speed);
                        if (idx < SPEED_OPTIONS.length - 1) setPlaybackSpeed(SPEED_OPTIONS[idx + 1]);
                    }
                    break;
                case '<':
                    e.preventDefault();
                    {
                        const idx = SPEED_OPTIONS.indexOf(speed);
                        if (idx > 0) setPlaybackSpeed(SPEED_OPTIONS[idx - 1]);
                    }
                    break;
                case '?':
                    e.preventDefault();
                    setShowShortcuts(prev => !prev);
                    break;
                case 'escape':
                    if (showShortcuts) { setShowShortcuts(false); break; }
                    if (!document.fullscreenElement) navigate(-1);
                    break;
                default:
                    // Number keys 0–9: seek to percentage
                    if (e.key >= '0' && e.key <= '9') {
                        e.preventDefault();
                        const pct = parseInt(e.key) / 10;
                        if (videoRef.current && duration) {
                            videoRef.current.currentTime = pct * duration;
                        }
                    }
            }
            resetOverlayTimer();
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [togglePlay, resetOverlayTimer, navigate, skipForward, skipBackward, speed, setPlaybackSpeed, duration, showShortcuts]);

    // Close speed menu on outside click
    useEffect(() => {
        if (!showSpeedMenu) return;
        const handleClick = () => setShowSpeedMenu(false);
        document.addEventListener('click', handleClick);
        return () => document.removeEventListener('click', handleClick);
    }, [showSpeedMenu]);

    const progressPct = duration ? (currentTime / duration) * 100 : 0;
    const bufferedPct = duration ? (buffered / duration) * 100 : 0;

    const playRelatedVideo = (video) => {
        cancelAutoPlay();
        navigate(`/play/${encodeURIComponent(video.studio)}/${encodeURIComponent(video.actor)}/${encodeURIComponent(video.filename)}`);
    };

    // Seek preview thumbnail data
    const seekPreviewFrame = hoverPct !== null ? getSeekPreviewFrame(hoverPct) : null;

    // ─── Scroll-wheel volume control ──────────────────────────────────────────
    const handleWheel = useCallback((e) => {
        const v = videoRef.current;
        if (!v) return;
        const delta = e.deltaY < 0 ? 0.05 : -0.05;
        const newVol = Math.max(0, Math.min(1, v.volume + delta));
        v.volume = newVol;
        if (newVol > 0) v.muted = false;
        setVolume(newVol);
        setIsMuted(newVol === 0);
        resetOverlayTimer();
    }, [resetOverlayTimer]);

    return (
        <div className="player-page">
            <div
                className="player-main"
                onMouseMove={resetOverlayTimer}
                onClick={() => { togglePlay(); resetOverlayTimer(); }}
                onTouchEnd={handleTouchEnd}
                onWheel={handleWheel}
            >
                <video
                    ref={videoRef}
                    className="player-video"
                    src={streamUrl}
                    preload="metadata"
                    onTimeUpdate={handleTimeUpdate}
                    onLoadedMetadata={handleLoadedMetadata}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => {
                        setIsPlaying(false);
                        const v = videoRef.current;
                        if (v && v.duration > 0) {
                            setProgress(
                                { studio: decodedStudio, actor: decodedActor, filename: decodedFilename, title },
                                v.currentTime, v.duration
                            );
                        }
                    }}
                    onEnded={handleVideoEnded}
                    autoPlay
                />

                {/* Mobile seek flash overlays */}
                {seekFlash && (
                    <div className={`player-seek-flash player-seek-flash-${seekFlash}`}>
                        <span className="player-seek-label">
                            {seekFlash === 'left' ? '« 10s' : '10s »'}
                        </span>
                    </div>
                )}

                {/* Desktop Center play button */}
                <button
                    className={`player-center-play ${!isPlaying && showOverlay ? 'visible' : ''} desktop-only`}
                    onClick={(e) => { e.stopPropagation(); togglePlay(); }}
                >
                    <Play size={32} fill="white" />
                </button>

                {/* Mobile Center Controls */}
                <div className={`center-controls-mobile ${showOverlay ? 'visible' : ''}`} onClick={e => e.stopPropagation()}>
                    <button className="mobile-center-btn skip" onClick={skipBackward}>
                        <SkipBack size={28} />
                    </button>
                    <button className="mobile-center-btn play" onClick={togglePlay}>
                        {isPlaying ? <Pause size={36} fill="white" /> : <Play size={36} fill="white" />}
                    </button>
                    <button className="mobile-center-btn skip" onClick={skipForward}>
                        <SkipForward size={28} />
                    </button>
                </div>

                {/* Auto-play next countdown */}
                {autoPlayCountdown !== null && relatedVideos.length > 0 && (
                    <div className="player-autoplay-banner" onClick={e => e.stopPropagation()}>
                        <div className="player-autoplay-info">
                            <span className="player-autoplay-label">Up Next in <strong>{autoPlayCountdown}s</strong></span>
                            <span className="player-autoplay-title">{relatedVideos[0].title}</span>
                        </div>
                        <button
                            className="player-autoplay-cancel"
                            onClick={cancelAutoPlay}
                        >
                            <X size={14} /> Cancel
                        </button>
                    </div>
                )}

                {/* Controls Overlay */}
                <div className={`player-overlay ${!showOverlay ? 'hidden' : ''}`} onClick={(e) => { e.stopPropagation(); togglePlay(); resetOverlayTimer(); }}>
                    {/* Top bar */}
                    <div className="player-top" onClick={e => e.stopPropagation()}>
                        <button className="player-back-btn" onClick={() => navigate(-1)}>
                            <ArrowLeft size={22} />
                        </button>
                        <div className="player-top-info">
                            <div className="player-top-title">{title}</div>
                            <div className="player-top-meta">
                                <span>{decodedStudio}</span>
                                {decodedActor !== '_direct' && (
                                    <>
                                        <span>•</span>
                                        <span>{decodedActor}</span>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Bottom controls */}
                    <div className="player-controls" onClick={e => e.stopPropagation()}>
                        {/* Progress bar with drag + seek thumbnail preview */}
                        <div
                            className="progress-container"
                            ref={progressBarRef}
                            onMouseDown={handleProgressMouseDown}
                            onTouchStart={handleProgressTouchStart}
                            onMouseMove={handleProgressMouseMove}
                            onMouseLeave={handleProgressMouseLeave}
                            onClick={handleProgressClick}
                        >
                            {/* Seek thumbnail preview bubble */}
                            {hoverPct !== null && seekPreviewFrame && (() => {
                                const isMobile = window.innerWidth <= 768;
                                // Constrain thumbnail size so large sprites don't overtake the screen
                                const maxWidth = isMobile ? 140 : 200;
                                const scale = Math.min(1, maxWidth / seekPreviewFrame.w);

                                return (
                                    <div
                                        className="seek-preview"
                                        style={{
                                            left: `${Math.max(2, Math.min(98, hoverPct * 100))}%`,
                                            transform: `translateX(-50%) scale(${scale})`,
                                            transformOrigin: 'bottom center'
                                        }}
                                    >
                                        <div
                                            className="seek-preview-frame"
                                            style={{
                                                width: `${seekPreviewFrame.w}px`,
                                                height: `${seekPreviewFrame.h}px`,
                                                backgroundImage: `url(${spriteUrl})`,
                                                backgroundPosition: `-${seekPreviewFrame.x}px -${seekPreviewFrame.y}px`,
                                                backgroundSize: 'auto',
                                            }}
                                        />
                                        <span className="seek-preview-time" style={{ transform: isMobile ? `scale(${1 / scale})` : 'none', marginTop: isMobile ? '8px' : '0' }}>
                                            {formatTime(hoverPct * duration)}
                                        </span>
                                    </div>
                                );
                            })()}

                            <div className="progress-bar">
                                <div className="progress-buffered" style={{ width: `${bufferedPct}%` }} />
                                <div className="progress-filled" style={{ width: `${progressPct}%` }} />
                                <div className="progress-knob" style={{ left: `${progressPct}%` }} />
                            </div>
                        </div>

                        {/* Buttons row */}
                        <div className="controls-row">
                            <button className="ctrl-btn play-btn" onClick={togglePlay}>
                                {isPlaying ? <Pause size={24} /> : <Play size={24} fill="white" />}
                            </button>

                            <button className="ctrl-btn" onClick={skipBackward} title="Back 10s">
                                <SkipBack size={18} />
                            </button>
                            <button className="ctrl-btn" onClick={skipForward} title="Forward 10s">
                                <SkipForward size={18} />
                            </button>

                            <div className="volume-group">
                                <button className="ctrl-btn" onClick={toggleMute}>
                                    {isMuted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
                                </button>
                                <div className="volume-slider-wrapper">
                                    <input
                                        className="volume-slider"
                                        type="range"
                                        min="0"
                                        max="1"
                                        step="0.05"
                                        value={isMuted ? 0 : volume}
                                        onChange={handleVolumeChange}
                                    />
                                </div>
                            </div>

                            <span className="time-display">
                                {formatTime(currentTime)} / {formatTime(duration)}
                            </span>

                            <div className="controls-spacer" />

                            {/* Speed control */}
                            <div className="speed-wrapper">
                                <button
                                    className="ctrl-btn speed-btn"
                                    onClick={() => setShowSpeedMenu(p => !p)}
                                    title="Playback speed"
                                >
                                    <Gauge size={16} />
                                    <span className="speed-label">{speed === 1 ? '1×' : `${speed}×`}</span>
                                </button>
                                {showSpeedMenu && (
                                    <div className="speed-menu">
                                        {SPEED_OPTIONS.map(s => (
                                            <button
                                                key={s}
                                                className={`speed-option ${speed === s ? 'active' : ''}`}
                                                onClick={() => setPlaybackSpeed(s)}
                                            >
                                                {s === 1 ? '1× Normal' : `${s}×`}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <button className="ctrl-btn" onClick={() => setShowShortcuts(true)} title="Keyboard shortcuts">
                                <Keyboard size={16} />
                            </button>

                            <button className="ctrl-btn" onClick={togglePiP} title="Picture in Picture">
                                <PictureInPicture2 size={18} />
                            </button>

                            <button
                                className="ctrl-btn"
                                onClick={() => setSidebarOpen(!sidebarOpen)}
                                title={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
                            >
                                {sidebarOpen ? <PanelRightClose size={18} /> : <PanelRight size={18} />}
                            </button>

                            <button className="ctrl-btn" onClick={toggleFullscreen} title="Fullscreen">
                                {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Up Next Sidebar */}
            <aside className={`player-sidebar ${!sidebarOpen ? 'collapsed' : ''}`}>
                <div className="sidebar-header">
                    <h3 className="sidebar-title">Up Next</h3>
                    <button className="sidebar-close" onClick={() => setSidebarOpen(false)}>
                        <PanelRightClose size={16} />
                    </button>
                </div>
                <div className="sidebar-list">
                    {relatedVideos.map(video => (
                        <div
                            key={`${video.studio}-${video.filename}`}
                            className="sidebar-item"
                            onClick={() => playRelatedVideo(video)}
                            onMouseEnter={() => {
                                // Prefetch the stream URL so the browser pre-connects
                                const url = `${API_BASE}/api/stream/${encodeURIComponent(video.studio)}/${encodeURIComponent(video.actor)}/${encodeURIComponent(video.filename)}`;
                                const existing = document.querySelector(`link[href="${url}"]`);
                                if (!existing) {
                                    const link = document.createElement('link');
                                    link.rel = 'prefetch';
                                    link.href = url;
                                    document.head.appendChild(link);
                                }
                            }}
                        >
                            <div className="sidebar-item-thumb">
                                {/* Gradient fallback is always visible behind the image */}
                                <div
                                    className="sidebar-item-thumb-bg"
                                    style={{ background: getThumbGradient(video.title) }}
                                />
                                <img
                                    className="sidebar-item-thumb-img"
                                    src={`${API_BASE}/api/thumbnail/${encodeURIComponent(video.studio)}/${encodeURIComponent(video.actor)}/${encodeURIComponent(video.filename)}`}
                                    alt=""
                                    loading="lazy"
                                    onError={(e) => { e.target.style.opacity = '0'; }}
                                />
                                <div className="sidebar-item-play">
                                    <Play size={12} fill="white" />
                                </div>
                            </div>
                            <div className="sidebar-item-info">
                                <p className="sidebar-item-title">{video.title}</p>
                                <p className="sidebar-item-meta">{video.studio}</p>
                            </div>
                        </div>
                    ))}
                    {relatedVideos.length === 0 && (
                        <p style={{ padding: '1rem', color: 'var(--text-muted)', fontSize: 'var(--font-sm)', textAlign: 'center' }}>
                            No related videos
                        </p>
                    )}
                </div>
            </aside>

            {/* Keyboard Shortcuts Modal */}
            {showShortcuts && (
                <div className="shortcuts-overlay" onClick={() => setShowShortcuts(false)}>
                    <div className="shortcuts-modal" onClick={e => e.stopPropagation()}>
                        <div className="shortcuts-header">
                            <h3 className="shortcuts-title">Keyboard Shortcuts</h3>
                            <button className="shortcuts-close" onClick={() => setShowShortcuts(false)}>
                                <X size={18} />
                            </button>
                        </div>
                        <div className="shortcuts-list">
                            {SHORTCUTS.map(({ key, action }) => (
                                <div key={key} className="shortcut-row">
                                    <kbd className="shortcut-key">{key}</kbd>
                                    <span className="shortcut-action">{action}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
