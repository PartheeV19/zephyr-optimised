import { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Play, Heart, CheckCircle } from 'lucide-react';
import { useFavorites } from '../context/FavoritesContext';
import { useWatchHistory } from '../context/WatchHistoryContext';
import { usePrefetchSprite } from '../hooks/usePrefetchSprite';
import { useToast } from '../context/ToastContext';
import ContextMenu from './ContextMenu';
import VideoTooltip from './VideoTooltip';
import './VideoCard.css';

import { API_BASE } from '../lib/api';


function formatSize(bytes) {
    if (!bytes) return '';
    const gb = bytes / (1024 * 1024 * 1024);
    if (gb >= 1) return `${gb.toFixed(1)} GB`;
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(0)} MB`;
}

function getThumbGradient(title) {
    let hash = 0;
    for (let i = 0; i < title.length; i++) {
        hash = title.charCodeAt(i) + ((hash << 5) - hash);
    }
    const h1 = Math.abs(hash % 360);
    const h2 = (h1 + 40) % 360;
    return `linear-gradient(135deg, hsl(${h1}, 50%, 16%), hsl(${h2}, 40%, 10%))`;
}

// Parse VTT → { cues, duration }
// Also reads the end timestamp of the last cue to derive total video duration.
function parseTimecode(tc) {
    const [hms, ms = '0'] = tc.split('.');
    const parts = hms.split(':').map(Number);
    const [h, m, s] = parts.length === 3 ? parts : [0, ...parts];
    return h * 3600 + m * 60 + s + parseFloat('0.' + ms);
}

function formatDuration(secs) {
    if (!secs || secs <= 0) return '';
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = Math.floor(secs % 60);
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${m}:${String(s).padStart(2, '0')}`;
}

function parseVTT(vttText) {
    const cues = [];
    let duration = 0;
    const lines = vttText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    for (let i = 0; i < lines.length; i++) {
        const timeMatch = lines[i].match(/(\d{1,2}:\d{2}:\d{2}[.,]\d+|\d{1,2}:\d{2}[.,]\d+)\s+-->\s+(\d{1,2}:\d{2}:\d{2}[.,]\d+|\d{1,2}:\d{2}[.,]\d+)/);
        if (timeMatch) {
            const end = parseTimecode(timeMatch[2].replace(',', '.'));
            if (end > duration) duration = end;
            for (let j = i + 1; j <= i + 3 && j < lines.length; j++) {
                const m = lines[j].match(/#xywh=(\d+),(\d+),(\d+),(\d+)/);
                if (m) { cues.push({ x: +m[1], y: +m[2], w: +m[3], h: +m[4] }); break; }
            }
        }
    }
    return { cues, duration };
}

// Global cache
const vttCache = new Map();
const FRAME_INTERVAL = 600; // ms per frame
const HOVER_DELAY = 700; // ms before sprites start

/**
 * SpritePlayer — simple, reliable sprite renderer.
 * Uses `width:100% + aspectRatio` for correct sizing (never stretches).
 * Each new frame gets a fresh key so React triggers a CSS fade-in animation,
 * giving a smooth transition without any complex state machinery.
 */
function SpritePlayer({ spriteUrl, cues, frameIndex }) {
    if (!cues || cues.length === 0 || frameIndex < 0) return null;
    const cue = cues[frameIndex] ?? cues[0];

    return (
        <div className="video-card-sprite" style={{ background: '#000' }}>
            <div
                className="sprite-frame"
                style={{
                    position: 'relative',
                    width: '100%',
                    aspectRatio: `${cue.w} / ${cue.h}`,
                    overflow: 'hidden',
                    flexShrink: 0,
                }}
            >
                <img
                    src={spriteUrl}
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: `${-frameIndex * 100}%`,
                        height: '100%',
                        width: `${cues.length * 100}%`,
                        maxWidth: 'none',
                        display: 'block',
                    }}
                    alt=""
                />
            </div>
        </div>
    );
}

export default function VideoCard({
    video,
    showStudio = true,
    showActor = true,
    style,
    fetchPriority = 'auto',
    enableHoverPop = true,
    compact = false,
}) {
    const navigate = useNavigate();
    const { isFavorite, toggleFavorite } = useFavorites();
    const { getProgress, isWatched } = useWatchHistory();
    const { toast } = useToast();
    const [thumbLoaded, setThumbLoaded] = useState(false);
    const [thumbError, setThumbError] = useState(false);
    const [scrubIndex, setScrubIndex] = useState(-1);
    const [spriteReady, setSpriteReady] = useState(false);
    const [contextMenu, setContextMenu] = useState(null);
    const [showTooltip, setShowTooltip] = useState(false);
    // Duration: use server-supplied value immediately, fall back to VTT-derived
    const [duration, setDuration] = useState(video.duration ?? 0);
    const cardRef = useRef(null);
    const thumbRef = useRef(null);
    const cuesRef = useRef(null);
    const intervalRef = useRef(null);
    const delayTimerRef = useRef(null);
    const [showVideoPreview, setShowVideoPreview] = useState(false);
    const tooltipTimerRef = useRef(null);
    const videoPreviewTimerRef = useRef(null);
    const hoveredRef = useRef(false);

    const enc = (s) => encodeURIComponent(s);
    const spriteUrl = `${API_BASE}/api/sprite/${enc(video.studio)}/${enc(video.actor)}/${enc(video.filename)}`;
    const vttUrl = `${API_BASE}/api/sprite-vtt/${enc(video.studio)}/${enc(video.actor)}/${enc(video.filename)}`;

    // Prefetch VTT + sprite when card is near viewport
    usePrefetchSprite(cardRef, vttUrl, spriteUrl, vttCache);

    // Watch progress from context
    const watchProgress = getProgress(video);
    const watched = isWatched(video);
    const watchPct = watchProgress ? watchProgress.pct : 0;

    const thumbnailUrl = `${API_BASE}/api/thumbnail/${enc(video.studio)}/${enc(video.actor)}/${enc(video.filename)}`;

    const handleClick = () => {
        navigate(`/play/${enc(video.studio)}/${enc(video.actor)}/${enc(video.filename)}`);
    };

    const handleContextMenu = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
        setContextMenu({ x: e.clientX, y: e.clientY });
    }, []);

    // Keyboard scrub: when thumb is focused, arrow keys advance/retreat frames
    const handleKeyDown = useCallback((e) => {
        const cues = cuesRef.current;
        if (!cues || cues.length === 0) return;
        if (e.key === 'ArrowRight') {
            e.preventDefault();
            if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
            setScrubIndex(prev => Math.min((prev < 0 ? 0 : prev) + 1, cues.length - 1));
        } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
            setScrubIndex(prev => Math.max((prev < 0 ? 0 : prev) - 1, 0));
        }
    }, []);

    const startAutoPlay = useCallback(() => {
        if (intervalRef.current) return;
        setScrubIndex(0);
        intervalRef.current = setInterval(() => {
            const cues = cuesRef.current;
            if (!cues || cues.length === 0) return;
            setScrubIndex(prev => (prev + 1) % cues.length);
        }, FRAME_INTERVAL);
    }, []);

    const stopAutoPlay = useCallback(() => {
        if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
        setScrubIndex(-1);
    }, []);

    const startWithDelay = useCallback(() => {
        if (!hoveredRef.current) return;
        if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
        delayTimerRef.current = setTimeout(() => {
            if (hoveredRef.current) startAutoPlay();
        }, HOVER_DELAY);
    }, [startAutoPlay]);

    const handleMouseEnter = useCallback(() => {
        hoveredRef.current = true;
        // Start tooltip timer (1.3s)
        tooltipTimerRef.current = setTimeout(() => setShowTooltip(true), 1300);
        // Start video preview timer (1.5s)
        videoPreviewTimerRef.current = setTimeout(() => {
            if (hoveredRef.current) setShowVideoPreview(true);
        }, 1500);

        if (cuesRef.current && cuesRef.current.length > 0) {
            setSpriteReady(true);
            startWithDelay();
            return;
        }
        if (cuesRef.current !== null) return;
        cuesRef.current = [];

        const cached = vttCache.get(vttUrl);
        if (cached) {
            cuesRef.current = cached.cues;
            setDuration(cached.duration);
            setSpriteReady(true);
            startWithDelay();
            return;
        }

        fetch(vttUrl)
            .then(r => r.ok ? r.text() : null)
            .then(text => {
                if (!text) return;
                const { cues, duration } = parseVTT(text);
                cuesRef.current = cues;
                vttCache.set(vttUrl, { cues, duration });
                setDuration(duration);
                const img = new Image();
                img.src = spriteUrl;
                img.decode()
                    .then(() => { setSpriteReady(true); startWithDelay(); })
                    .catch(() => { img.onload = () => { setSpriteReady(true); startWithDelay(); }; });
            })
            .catch(() => { });
    }, [vttUrl, spriteUrl, startWithDelay]);

    const handleMouseLeave = useCallback(() => {
        hoveredRef.current = false;
        if (delayTimerRef.current) { clearTimeout(delayTimerRef.current); delayTimerRef.current = null; }
        if (tooltipTimerRef.current) { clearTimeout(tooltipTimerRef.current); tooltipTimerRef.current = null; }
        if (videoPreviewTimerRef.current) { clearTimeout(videoPreviewTimerRef.current); videoPreviewTimerRef.current = null; }
        setShowTooltip(false);
        setShowVideoPreview(false);
        stopAutoPlay();
    }, [stopAutoPlay]);

    useEffect(() => {
        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
            if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
            if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current);
            if (videoPreviewTimerRef.current) clearTimeout(videoPreviewTimerRef.current);
        };
    }, []);

    const cues = cuesRef.current;
    const showSprite = scrubIndex >= 0 && spriteReady && cues && cues.length > 0;
    const isPreviewing = showSprite; // drives thumbnail fade-out

    return (
        <>
            <motion.div
                className={`video-card${compact ? ' compact' : ''}${watched ? ' video-card--watched' : ''}${showVideoPreview ? ' pop-out' : ''}`}
                ref={cardRef}
                onClick={handleClick}
                style={{ ...style, zIndex: showVideoPreview ? 50 : (style?.zIndex || 1) }}
                whileHover={enableHoverPop
                    ? { y: showVideoPreview ? -12 : -8, scale: showVideoPreview ? 1.05 : 1.02 }
                    : undefined}
                transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            >
                <div
                    className="video-card-thumb"
                    ref={thumbRef}
                    onMouseEnter={handleMouseEnter}
                    onMouseLeave={handleMouseLeave}
                    onContextMenu={handleContextMenu}
                    tabIndex={-1}
                    onFocus={() => { if (cuesRef.current && cuesRef.current.length > 0) { setSpriteReady(true); startAutoPlay(); } }}
                    onBlur={() => stopAutoPlay()}
                    onKeyDown={handleKeyDown}
                >
                    {/* Skeleton shimmer while thumbnail loads */}
                    {!thumbLoaded && !thumbError && (
                        <div className="video-card-skeleton" />
                    )}

                    {!thumbError && (
                        <img
                            className={`video-card-thumbnail ${thumbLoaded ? 'loaded' : ''} ${isPreviewing ? 'previewing' : ''}`}
                            src={thumbnailUrl}
                            alt=""
                            loading={fetchPriority === 'high' ? 'eager' : 'lazy'}
                            decoding="async"
                            fetchPriority={fetchPriority}
                            onLoad={() => setThumbLoaded(true)}
                            onError={() => setThumbError(true)}
                        />
                    )}

                    {/* Double-buffered crossfade sprite preview */}
                    {spriteReady && cues && cues.length > 0 && !showVideoPreview && (
                        <SpritePlayer
                            spriteUrl={spriteUrl}
                            cues={cues}
                            frameIndex={scrubIndex}
                        />
                    )}

                    {/* Inline Video Player Preview */}
                    {showVideoPreview && (
                        <video
                            className="video-card-inline-preview"
                            src={`${API_BASE}/api/stream/${enc(video.studio)}/${enc(video.actor)}/${enc(video.filename)}#t=${video.duration ? Math.floor(video.duration * 0.15) : 30}`}
                            autoPlay
                            muted
                            loop
                            playsInline
                        />
                    )}

                    <div className="video-card-gradient" />
                    <div className="video-card-play">
                        <Play size={20} fill="white" />
                    </div>

                    {/* Scrub progress bar */}
                    {showSprite && (
                        <div className="video-card-scrub">
                            <div
                                className="video-card-scrub-bar"
                                style={{ width: `${((scrubIndex + 1) / cues.length) * 100}%` }}
                            />
                        </div>
                    )}

                    {/* Duration badge — shown when known, hidden during preview */}
                    {duration > 0 && !isPreviewing && (
                        <div className="video-card-duration">
                            {formatDuration(duration)}
                        </div>
                    )}

                    {/* Watch progress bar — shown when not in sprite preview mode */}
                    {watchPct > 0 && !isPreviewing && (
                        <div className="video-card-watch-bar">
                            <div className="video-card-watch-fill" style={{ width: `${Math.min(watchPct * 100, 100)}%` }} />
                        </div>
                    )}

                    {/* Watched badge */}
                    {watched && (
                        <div className="video-card-watched-badge">
                            <CheckCircle size={11} />
                            Watched
                        </div>
                    )}

                    <button
                        className={`video-card-heart ${isFavorite(video) ? 'liked' : ''}`}
                        onClick={(e) => {
                            e.stopPropagation();
                            const adding = !isFavorite(video);
                            toggleFavorite(video);
                            toast(adding ? 'Added to favorites ❤️' : 'Removed from favorites', { type: adding ? 'success' : 'default' });
                        }}
                        title={isFavorite(video) ? 'Remove from favorites' : 'Add to favorites'}
                    >
                        <Heart size={16} fill={isFavorite(video) ? 'currentColor' : 'none'} />
                    </button>
                </div>

                <div className="video-card-info">
                    <p className="video-card-title" title={video.title}>{video.title}</p>
                </div>
            </motion.div>

            {/* Context menu — portal to body */}
            {
                contextMenu && (
                    <ContextMenu
                        video={video}
                        position={contextMenu}
                        onClose={() => setContextMenu(null)}
                    />
                )
            }

            {/* Video tooltip popover — 1.3s hover delay */}
            {showTooltip && (
                <VideoTooltip
                    video={video}
                    anchorEl={cardRef.current}
                    duration={duration}
                />
            )}
        </>
    );
}
