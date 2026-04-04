import { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Users, ChevronRight, Shuffle, SlidersHorizontal, ChevronDown } from 'lucide-react';
import { Reveal } from '../components/Animations';
import VideoCard from '../components/VideoCard';
import { SkeletonGrid, Skeleton } from '../components/Skeleton';
import './ActorDetail.css';
import './StudioDetail.css';

import { API_BASE } from '../lib/api';

const SORT_OPTIONS = [
    { value: 'newest', label: 'Newest First' },
    { value: 'oldest', label: 'Oldest First' },
    { value: 'name-asc', label: 'Name A–Z' },
    { value: 'name-desc', label: 'Name Z–A' },
    { value: 'size-desc', label: 'Largest First' },
    { value: 'size-asc', label: 'Smallest First' },
];


export default function ActorDetail() {
    const { name } = useParams();
    const [actor, setActor] = useState(null);
    const [loading, setLoading] = useState(true);
    const [studioFilter, setStudioFilter] = useState(null);
    const [sort, setSort] = useState('newest');
    const [sortOpen, setSortOpen] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        setLoading(true);
        setStudioFilter(null);
        fetch(`${API_BASE}/api/actors/${encodeURIComponent(name)}`)
            .then(r => r.json())
            .then(data => setActor(data))
            .catch(err => console.error(err))
            .finally(() => setLoading(false));
    }, [name]);

    // ─── All hooks must come before any conditional early returns ───
    const filteredVideos = useMemo(() => {
        if (!actor || actor.error) return [];
        return studioFilter
            ? actor.videos.filter(v => v.studio === studioFilter)
            : actor.videos;
    }, [actor, studioFilter]);

    const sortedVideos = useMemo(() => {
        return [...filteredVideos].sort((a, b) => {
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
    }, [filteredVideos, sort]);

    if (loading) {
        return (
            <div className="actor-detail">
                <Skeleton width="30%" height={12} radius={6} />
                <div className="ad-hero" style={{ marginTop: '24px' }}>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <Skeleton width="20%" height={11} radius={6} />
                        <Skeleton width="60%" height={56} radius={12} />
                        <div style={{ display: 'flex', gap: '24px' }}>
                            <Skeleton width={60} height={40} radius={8} />
                            <Skeleton width={60} height={40} radius={8} />
                        </div>
                    </div>
                    <Skeleton width={240} height={320} radius={24} />
                </div>
                <SkeletonGrid count={6} />
            </div>
        );
    }

    if (!actor || actor.error) {
        return (
            <div className="empty-state">
                <motion.div
                    className="empty-state-icon"
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 200, damping: 15 }}
                >
                    <Users size={32} />
                </motion.div>
                <h2 className="empty-state-title">Actor not found</h2>
                <p className="empty-state-description">"{decodeURIComponent(name)}" doesn't exist in your library.</p>
            </div>
        );
    }

    const initials = actor.name.split(' ').map(w => w[0]).join('').substring(0, 2);

    const shufflePlay = () => {
        const pool = filteredVideos.length > 0 ? filteredVideos : actor.videos;
        if (pool.length === 0) return;
        const v = pool[Math.floor(Math.random() * pool.length)];
        navigate(`/play/${encodeURIComponent(v.studio)}/${encodeURIComponent(v.actor)}/${encodeURIComponent(v.filename)}`);
    };

    return (
        <>
            <div className="actor-detail">
                {/* ─── Breadcrumb ─── */}
                <Reveal>
                    <div className="ad-breadcrumb">
                        <Link to="/">Home</Link>
                        <ChevronRight size={14} />
                        <Link to="/stars">Stars</Link>
                        <ChevronRight size={14} />
                        <span>{actor.name}</span>
                    </div>
                </Reveal>

                {/* ─── Editorial Hero ─── */}
                <Reveal>
                    <div className="ad-hero">
                        <div className="ad-hero-bg">
                            <img
                                src={`${API_BASE}/api/actors/${encodeURIComponent(actor.name)}/banner`}
                                alt=""
                                onError={(e) => { e.target.closest('.ad-hero-bg').style.display = 'none'; }}
                            />
                            <div className="ad-hero-bg-overlay" />
                        </div>
                        <div className="ad-hero-text">
                            <div className="ad-hero-eyebrow">Performer</div>
                            <h1 className="ad-hero-name">
                                {actor.name.split(' ').map((word, i) => (
                                    <motion.span
                                        key={i}
                                        className="ad-hero-name-word"
                                        initial={{ opacity: 0, y: 30 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: 0.15 + i * 0.08 }}
                                    >
                                        {word}
                                    </motion.span>
                                ))}
                            </h1>
                            <div className="ad-hero-stats">
                                <div className="ad-stat">
                                    <span className="ad-stat-value">{actor.videoCount}</span>
                                    <span className="ad-stat-label">Videos</span>
                                </div>
                                <div className="ad-stat-divider" />
                                <div className="ad-stat">
                                    <span className="ad-stat-value">{actor.studioCount}</span>
                                    <span className="ad-stat-label">Studios</span>
                                </div>
                                <button
                                    className="shuffle-btn"
                                    onClick={shufflePlay}
                                    title="Shuffle play"
                                >
                                    <Shuffle size={15} />
                                    Shuffle
                                </button>
                            </div>
                        </div>

                        <motion.div
                            className="ad-hero-portrait"
                            initial={{ opacity: 0, scale: 0.9, x: 30 }}
                            animate={{ opacity: 1, scale: 1, x: 0 }}
                            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
                        >
                            <div className="ad-portrait-glow" />
                            <div className="ad-portrait-frame">
                                <img
                                    src={`${API_BASE}/api/actors/${encodeURIComponent(actor.name)}/avatar?v=3`}
                                    alt={actor.name}
                                    className="ad-portrait-img"
                                    onError={(e) => {
                                        e.target.style.display = 'none';
                                        e.target.closest('.ad-portrait-frame').classList.add('no-photo');
                                    }}
                                />
                                <span className="ad-portrait-initials">{initials}</span>
                                <div className="ad-portrait-overlay" />
                            </div>
                            <div className="ad-portrait-accent" />
                        </motion.div>
                    </div>
                </Reveal>

                {/* ─── Studio Filter ─── */}
                <Reveal>
                    <div className="ad-filters">
                        <span className="ad-filters-label">Filter by studio</span>
                        <div className="ad-filter-pills">
                            <motion.button
                                className={`ad-pill ${!studioFilter ? 'active' : ''}`}
                                onClick={() => setStudioFilter(null)}
                                whileHover={{ scale: 1.04 }}
                                whileTap={{ scale: 0.96 }}
                            >
                                All <span className="ad-pill-count">{actor.videoCount}</span>
                            </motion.button>
                            {actor.studios.map(s => {
                                const count = actor.videos.filter(v => v.studio === s).length;
                                return (
                                    <motion.button
                                        key={s}
                                        className={`ad-pill ${studioFilter === s ? 'active' : ''}`}
                                        onClick={() => setStudioFilter(studioFilter === s ? null : s)}
                                        whileHover={{ scale: 1.04 }}
                                        whileTap={{ scale: 0.96 }}
                                    >
                                        {s} <span className="ad-pill-count">{count}</span>
                                    </motion.button>
                                );
                            })}
                        </div>
                    </div>
                </Reveal>

                {/* ─── Filmography Section ─── */}
                <Reveal>
                    <div className="ad-section-header">
                        <h2 className="ad-section-title">Filmography</h2>
                        <span className="ad-section-count">{sortedVideos.length} video{sortedVideos.length !== 1 ? 's' : ''}</span>
                        <div className="ad-section-line" />
                        {/* Sort dropdown */}
                        <div style={{ position: 'relative', marginLeft: 'auto' }}>
                            <button
                                className="vp-sort-btn"
                                onClick={() => setSortOpen(o => !o)}
                                style={{ fontSize: '12px', padding: '6px 12px' }}
                            >
                                <SlidersHorizontal size={12} />
                                {SORT_OPTIONS.find(o => o.value === sort)?.label}
                                <ChevronDown size={12} className={`vp-sort-chevron ${sortOpen ? 'open' : ''}`} />
                            </button>
                            {sortOpen && (
                                <motion.div
                                    className="vp-sort-dropdown"
                                    style={{ right: 0, left: 'auto', top: '110%' }}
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

                <div className="video-grid">
                    {sortedVideos.map((video, i) => (
                        <Reveal key={`${video.studio}-${video.filename}`} delay={i * 0.03}>
                            <VideoCard
                                video={video}
                                showActor={false}
                            />
                        </Reveal>
                    ))}
                </div>
            </div>
        </>
    );
}
