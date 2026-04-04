import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Search, SlidersHorizontal, X, Film, ChevronDown } from 'lucide-react';
import { Reveal } from '../components/Animations';
import { SkeletonGrid, Skeleton } from '../components/Skeleton';
import SplitText from '../components/SplitText';
import VideoCard from '../components/VideoCard';
import './Videos.css';

import { API_BASE } from '../lib/api';

import { useVideos } from '../context/VideosContext';

const SORT_OPTIONS = [
    { value: 'random', label: 'Random' },
    { value: 'newest', label: 'Newest First' },
    { value: 'oldest', label: 'Oldest First' },
    { value: 'name-asc', label: 'Name A–Z' },
    { value: 'name-desc', label: 'Name Z–A' },
    { value: 'size-desc', label: 'Largest First' },
    { value: 'size-asc', label: 'Smallest First' },
];

const BATCH_SIZE = 60;

export default function Videos() {
    const { allVideos, isLoaded } = useVideos();
    const loading = !isLoaded;
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState('random');
    const [studioFilter, setStudioFilter] = useState(null);
    const [showCount, setShowCount] = useState(BATCH_SIZE);
    const [sortOpen, setSortOpen] = useState(false);
    const inputRef = useRef(null);
    const sentinelRef = useRef(null);

    // Keyboard shortcut: / to focus search
    useEffect(() => {
        const handleKey = (e) => {
            if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
                e.preventDefault();
                inputRef.current?.focus();
            }
            if (e.key === 'Escape') {
                setQuery('');
                inputRef.current?.blur();
                setSortOpen(false);
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, []);

    // Close sort dropdown on outside click
    useEffect(() => {
        if (!sortOpen) return;
        const handleClick = () => setSortOpen(false);
        document.addEventListener('click', handleClick);
        return () => document.removeEventListener('click', handleClick);
    }, [sortOpen]);

    // Derive studios list
    const studios = [...new Set(allVideos.map(v => v.studio))].sort();

    // Filter
    const filtered = useMemo(() => {
        let result = allVideos;

        if (query.trim()) {
            const q = query.toLowerCase();
            result = result.filter(v =>
                v.title.toLowerCase().includes(q) ||
                v.studio.toLowerCase().includes(q) ||
                (v.actor && v.actor !== '_direct' && v.actor.toLowerCase().includes(q))
            );
        }

        if (studioFilter) {
            result = result.filter(v => v.studio === studioFilter);
        }

        return result;
    }, [allVideos, query, studioFilter]);

    // Keep a stable shuffle order that persists across component mounts but changes on full page reload
    const [randomSeed] = useState(() => {
        const stored = sessionStorage.getItem('zephyr-videos-seed');
        if (stored) return parseFloat(stored);
        const seed = Math.random();
        sessionStorage.setItem('zephyr-videos-seed', seed.toString());
        return seed;
    });

    // Sort
    const sorted = useMemo(() => {
        if (sort === 'random') {
            // Use a stable pseudo-random sort based on the title and seed
            // so it doesn't reshuffle when user types a query or changes filters
            return [...filtered].sort((a, b) => {
                const hashA = (a.title.length + a.studio.length + randomSeed) % 1;
                const hashB = (b.title.length + b.studio.length + randomSeed) % 1;
                // A very simple deterministic pseudo-random hash comparison for sorting
                const stringHashA = Array.from(a.title).reduce((acc, char) => acc + char.charCodeAt(0), 0);
                const stringHashB = Array.from(b.title).reduce((acc, char) => acc + char.charCodeAt(0), 0);

                const valA = (stringHashA * randomSeed) % 100;
                const valB = (stringHashB * randomSeed) % 100;
                return valA - valB;
            });
        }
        return [...filtered].sort((a, b) => {
            switch (sort) {
                case 'newest': return (b.modified || 0) - (a.modified || 0);
                case 'oldest': return (a.modified || 0) - (b.modified || 0);
                case 'name-asc': return a.title.localeCompare(b.title);
                case 'name-desc': return b.title.localeCompare(a.title);
                case 'size-desc': return (b.size || 0) - (a.size || 0);
                case 'size-asc': return (a.size || 0) - (b.size || 0);
                default: return 0;
            }
        });
    }, [filtered, sort, randomSeed]);

    const visible = sorted.slice(0, showCount);
    const hasMore = showCount < sorted.length;

    const loadMore = useCallback(() => {
        setShowCount(prev => prev + BATCH_SIZE);
    }, []);

    // Infinite scroll: load more when sentinel enters viewport
    useEffect(() => {
        const sentinel = sentinelRef.current;
        if (!sentinel) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && hasMore) {
                    setShowCount(prev => prev + BATCH_SIZE);
                }
            },
            { rootMargin: '200px' }
        );
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [hasMore]);

    if (loading) {
        return (
            <div className="videos-page">
                <div className="home-skeleton-hero" style={{ marginBottom: '32px' }}>
                    <Skeleton width="25%" height={12} radius={6} />
                    <Skeleton width="45%" height={48} radius={12} />
                    <Skeleton width="60%" height={14} radius={6} />
                </div>
                <SkeletonGrid count={12} />
            </div>
        );
    }

    const sortLabel = SORT_OPTIONS.find(o => o.value === sort)?.label || 'Sort';

    return (
        <div className="videos-page">
            {/* ─── Header ─── */}
            <Reveal>
                <div className="vp-header">
                    <div className="vp-header-eyebrow">Library</div>
                    <h1 className="vp-header-title">
                        <motion.span
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                        >
                            All{' '}<span className="gradient-text"><SplitText delay={0.2}>Videos</SplitText></span>
                        </motion.span>
                    </h1>
                    <div className="vp-header-stats">
                        <span className="vp-stat">{allVideos.length} total</span>
                        <span className="vp-stat-divider">·</span>
                        <span className="vp-stat">{studios.length} studios</span>
                        {query && (
                            <>
                                <span className="vp-stat-divider">·</span>
                                <span className="vp-stat vp-stat-accent">{sorted.length} results</span>
                            </>
                        )}
                    </div>
                </div>
            </Reveal>

            {/* ─── Search + Filters ─── */}
            <Reveal>
                <div className="vp-toolbar">
                    <div className="vp-search">
                        <Search size={16} className="vp-search-icon" />
                        <input
                            ref={inputRef}
                            className="vp-search-input"
                            type="text"
                            placeholder="Search videos by name, studio, or actor…"
                            value={query}
                            onChange={e => { setQuery(e.target.value); setShowCount(BATCH_SIZE); }}
                        />
                        {query && (
                            <button className="vp-search-clear" onClick={() => setQuery('')}>
                                <X size={14} />
                            </button>
                        )}
                        <span className="vp-search-shortcut">/</span>
                    </div>

                    <div className="vp-sort-wrapper">
                        <button
                            className="vp-sort-btn"
                            onClick={() => setSortOpen(!sortOpen)}
                        >
                            <SlidersHorizontal size={14} />
                            {sortLabel}
                            <ChevronDown size={14} className={`vp-sort-chevron ${sortOpen ? 'open' : ''}`} />
                        </button>
                        {sortOpen && (
                            <motion.div
                                className="vp-sort-dropdown"
                                initial={{ opacity: 0, y: -8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.15 }}
                            >
                                {SORT_OPTIONS.map(opt => (
                                    <button
                                        key={opt.value}
                                        className={`vp-sort-option ${sort === opt.value ? 'active' : ''}`}
                                        onClick={() => { setSort(opt.value); setSortOpen(false); }}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </motion.div>
                        )}
                    </div>
                </div>
            </Reveal>

            {/* ─── Studio Filter Pills ─── */}
            {studios.length > 1 && (
                <Reveal>
                    <div className="vp-studios">
                        <motion.button
                            className={`vp-studio-pill ${!studioFilter ? 'active' : ''}`}
                            onClick={() => { setStudioFilter(null); setShowCount(BATCH_SIZE); }}
                            whileHover={{ scale: 1.04 }}
                            whileTap={{ scale: 0.96 }}
                        >
                            All
                        </motion.button>
                        {studios.map(s => (
                            <motion.button
                                key={s}
                                className={`vp-studio-pill ${studioFilter === s ? 'active' : ''}`}
                                onClick={() => { setStudioFilter(studioFilter === s ? null : s); setShowCount(BATCH_SIZE); }}
                                whileHover={{ scale: 1.04 }}
                                whileTap={{ scale: 0.96 }}
                            >
                                <Film size={12} />
                                {s}
                            </motion.button>
                        ))}
                    </div>
                </Reveal>
            )}

            {/* ─── Video Grid ─── */}
            {sorted.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-state-icon">
                        <Search size={32} />
                    </div>
                    <h2 className="empty-state-title">No videos found</h2>
                    <p className="empty-state-description">
                        {query ? `No results for "${query}"` : 'No videos in your library yet.'}
                    </p>
                </div>
            ) : (
                <>
                    <div className="video-grid">
                        {visible.map((video, i) => (
                            <Reveal key={`${video.studio}-${video.actor}-${video.filename}`} delay={i < 12 ? i * 0.03 : 0}>
                                <VideoCard video={video} fetchPriority={i < 4 ? 'high' : 'auto'} />
                            </Reveal>
                        ))}
                    </div>

                    {hasMore && (
                        <div ref={sentinelRef} style={{ height: 1 }} />
                    )}
                </>
            )}
        </div>
    );
}
