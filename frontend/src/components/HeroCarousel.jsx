import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Play,
    ArrowRight,
    ArrowLeft,
    ChevronRight,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './HeroCarousel.css';

import { API_BASE } from '../lib/api';
const SLIDE_DURATION = 15000;

function getDisplayTitle(video) {
    if (!video) return '';
    return (video.title || video.filename || '')
        .replace(/\.[^/.]+$/, '')
        .replace(/[._-]/g, ' ')
        .trim();
}

function getThumbnailUrl(video) {
    return `${API_BASE}/api/thumbnail/${encodeURIComponent(video.studio)}/${encodeURIComponent(video.actor)}/${encodeURIComponent(video.filename)}`;
}

function getStreamUrl(video) {
    return `${API_BASE}/api/stream/${encodeURIComponent(video.studio)}/${encodeURIComponent(video.actor)}/${encodeURIComponent(video.filename)}#t=30`;
}

function getAccentPalette(video) {
    const seed = `${video?.studio || ''}-${video?.actor || ''}-${video?.filename || ''}`;
    let hash = 0;

    for (let i = 0; i < seed.length; i++) {
        hash = seed.charCodeAt(i) + ((hash << 5) - hash);
    }

    const hue = Math.abs(hash) % 360;
    const secondaryHue = (hue + 36) % 360;

    return {
        primary: `hsl(${hue} 88% 66%)`,
        secondary: `hsl(${secondaryHue} 90% 62%)`,
        soft: `hsla(${hue}, 88%, 66%, 0.16)`,
        border: `hsla(${hue}, 88%, 70%, 0.34)`,
        glow: `hsla(${hue}, 88%, 60%, 0.42)`,
        aura: `radial-gradient(circle at 16% 18%, hsla(${hue}, 88%, 60%, 0.32), transparent 32%), radial-gradient(circle at 84% 78%, hsla(${secondaryHue}, 90%, 62%, 0.24), transparent 38%)`,
    };
}

function getPreviewVideos(videos, currentIndex, count = 3) {
    if (videos.length <= 1) return [];

    const items = [];
    const limit = Math.min(count, videos.length - 1);

    for (let offset = 1; offset <= limit; offset++) {
        const index = (currentIndex + offset) % videos.length;
        items.push({ video: videos[index], index });
    }

    return items;
}

function formatSlideNumber(value) {
    return String(value).padStart(2, '0');
}

export default function HeroCarousel({ videos = [] }) {
    const [currentIndex, setCurrentIndex] = useState(0);
    const navigate = useNavigate();
    const timerRef = useRef(null);
    const touchStartX = useRef(null);
    const touchStartY = useRef(null);

    const clearTimer = useCallback(() => {
        if (timerRef.current) {
            window.clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    }, []);

    useEffect(() => {
        if (videos.length && currentIndex >= videos.length) {
            setCurrentIndex(0);
        }
    }, [currentIndex, videos.length]);

    useEffect(() => {
        clearTimer();

        if (videos.length <= 1) {
            return undefined;
        }

        timerRef.current = window.setTimeout(() => {
            setCurrentIndex((prev) => (prev + 1) % videos.length);
        }, SLIDE_DURATION);

        return clearTimer;
    }, [clearTimer, currentIndex, videos.length]);

    const goToSlide = useCallback((index) => {
        clearTimer();

        if (!videos.length) return;

        const normalizedIndex = ((index % videos.length) + videos.length) % videos.length;
        setCurrentIndex(normalizedIndex);
    }, [clearTimer, videos.length]);

    const activeIndex = currentIndex < videos.length ? currentIndex : 0;

    const nextSlide = useCallback(() => {
        if (videos.length > 1) {
            goToSlide(activeIndex + 1);
        }
    }, [activeIndex, goToSlide, videos.length]);

    const prevSlide = useCallback(() => {
        if (videos.length > 1) {
            goToSlide(activeIndex - 1);
        }
    }, [activeIndex, goToSlide, videos.length]);

    const handleTouchStart = useCallback((event) => {
        touchStartX.current = event.touches[0].clientX;
        touchStartY.current = event.touches[0].clientY;
    }, []);

    const handleTouchEnd = useCallback((event) => {
        if (touchStartX.current === null || touchStartY.current === null) return;

        const dx = event.changedTouches[0].clientX - touchStartX.current;
        const dy = event.changedTouches[0].clientY - touchStartY.current;

        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
            if (dx < 0) nextSlide();
            else prevSlide();
        }

        touchStartX.current = null;
        touchStartY.current = null;
    }, [nextSlide, prevSlide]);

    if (!videos.length) return null;

    const currentVideo = videos[activeIndex];
    const displayTitle = getDisplayTitle(currentVideo);
    const thumbnailUrl = getThumbnailUrl(currentVideo);
    const previewVideos = getPreviewVideos(videos, activeIndex, 1);
    const accent = getAccentPalette(currentVideo);
    const currentVideoPath = `/play/${encodeURIComponent(currentVideo.studio)}/${encodeURIComponent(currentVideo.actor)}/${encodeURIComponent(currentVideo.filename)}`;
    const currentMeta = currentVideo.actor !== '_direct'
        ? `${currentVideo.studio} / ${currentVideo.actor}`
        : currentVideo.studio;

    const accentStyle = {
        '--hero-accent': accent.primary,
        '--hero-accent-secondary': accent.secondary,
        '--hero-accent-soft': accent.soft,
        '--hero-accent-border': accent.border,
        '--hero-accent-glow': accent.glow,
        '--hero-accent-aura': accent.aura,
    };

    return (
        <section
            className="hero-carousel"
            style={accentStyle}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
        >
            <div className="hero-accent-aura" />

            <AnimatePresence mode="wait">
                <motion.article
                    key={`${currentVideo.studio}-${currentVideo.actor}-${currentVideo.filename}`}
                    className="hero-slide"
                    initial={{ opacity: 0, scale: 1.02 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.985 }}
                    transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                >
                    <div className="hero-media-stage">
                        <div
                            className="hero-backdrop"
                            style={{ backgroundImage: `url(${thumbnailUrl})` }}
                        />
                        <div className="hero-media-grid" />

                        <div className="hero-video-shell">
                            <div className="hero-video-frame">
                                <video
                                    src={getStreamUrl(currentVideo)}
                                    poster={thumbnailUrl}
                                    autoPlay
                                    muted
                                    loop
                                    playsInline
                                    preload="metadata"
                                    className="hero-video"
                                />
                            </div>
                        </div>

                        <div className="hero-vignette" />
                    </div>

                    <div className="hero-slide-content">
                        <motion.aside
                            className="hero-side-panel"
                            initial={{ opacity: 0, x: 18 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.55, delay: 0.18 }}
                        >
                            <div className="hero-panel-header">
                                <div className="hero-panel-header-main">
                                    <span className="hero-panel-label">Now Showing</span>
                                    <h2 className="hero-panel-title">{displayTitle}</h2>
                                    <p className="hero-panel-meta">{currentMeta}</p>
                                </div>
                                <button
                                    type="button"
                                    className="hero-panel-watch"
                                    onClick={() => navigate(currentVideoPath)}
                                >
                                    <Play size={15} fill="currentColor" />
                                    <span>Watch</span>
                                </button>
                            </div>

                            {previewVideos.length > 0 && (
                                <>
                                    <span className="hero-panel-hint">
                                        Up Next | {formatSlideNumber(activeIndex + 1)} / {formatSlideNumber(videos.length)}
                                    </span>

                                    <div className="hero-preview-stack">
                                        {previewVideos.map(({ video, index }) => (
                                            <button
                                                key={`${video.studio}-${video.actor}-${video.filename}`}
                                                type="button"
                                                className="hero-preview-card"
                                                onClick={() => goToSlide(index)}
                                            >
                                                <div
                                                    className="hero-preview-thumb"
                                                    style={{ backgroundImage: `url(${getThumbnailUrl(video)})` }}
                                                />

                                                <div className="hero-preview-copy">
                                                    <span className="hero-preview-step">
                                                        #{formatSlideNumber(index + 1)}
                                                    </span>
                                                    <span className="hero-preview-title">{getDisplayTitle(video)}</span>
                                                    <span className="hero-preview-meta">
                                                        {video.studio}
                                                        {video.actor !== '_direct' ? ` / ${video.actor}` : ''}
                                                    </span>
                                                </div>

                                                <ChevronRight size={16} />
                                            </button>
                                        ))}
                                    </div>

                                    <div className="hero-control-row">
                                        <div className="hero-nav-arrows">
                                            <button type="button" onClick={prevSlide} className="hero-arrow" aria-label="Previous slide">
                                                <ArrowLeft size={18} />
                                            </button>
                                            <button type="button" onClick={nextSlide} className="hero-arrow" aria-label="Next slide">
                                                <ArrowRight size={18} />
                                            </button>
                                        </div>

                                        <div className="hero-indicators">
                                            {videos.map((video, index) => (
                                                <button
                                                    key={`${video.studio}-${video.actor}-${video.filename}-indicator`}
                                                    type="button"
                                                    className={`hero-indicator ${index === activeIndex ? 'active' : ''}`}
                                                    onClick={() => goToSlide(index)}
                                                    aria-label={`Go to slide ${index + 1}`}
                                                    aria-current={index === activeIndex ? 'true' : 'false'}
                                                >
                                                    {index === activeIndex && (
                                                        <motion.div
                                                            className="hero-indicator-progress"
                                                            initial={{ width: 0 }}
                                                            animate={{ width: '100%' }}
                                                            transition={{ duration: SLIDE_DURATION / 1000, ease: 'linear' }}
                                                        />
                                                    )}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </>
                            )}
                        </motion.aside>
                    </div>
                </motion.article>
            </AnimatePresence>
        </section>
    );
}
