import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Play, Film, Search, ArrowUp } from 'lucide-react';
import { Reveal } from '../components/Animations';
import { SkeletonStarGrid, Skeleton } from '../components/Skeleton';
import SplitText from '../components/SplitText';
import './Stars.css';

import { API_BASE } from '../lib/api';
const SCROLL_KEY = 'stars-scroll-pos';


export default function Stars() {
    const [actors, setActors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [query, setQuery] = useState('');
    const [showScrollTop, setShowScrollTop] = useState(false);
    const navigate = useNavigate();
    const inputRef = useRef(null);

    // Check if returning (saved scroll position exists)
    const savedPos = sessionStorage.getItem(SCROLL_KEY);
    const isReturning = useRef(savedPos && parseInt(savedPos, 10) > 10);
    const [skipReveal] = useState(!!isReturning.current);

    useEffect(() => {
        fetch(`${API_BASE}/api/actors`)
            .then(r => r.json())
            .then(data => setActors(data.sort((a, b) => a.name.localeCompare(b.name))))
            .catch(err => console.error(err))
            .finally(() => setLoading(false));
    }, []);

    // Continuously track scroll, but NEVER save values near zero
    // (zero values come from route transition animations resetting scroll)
    useEffect(() => {
        let lastValidPos = 0;
        const onScroll = () => {
            const y = window.scrollY;
            // Show scroll-to-top button after scrolling 300px
            setShowScrollTop(y > 300);
            if (y > 50) {
                lastValidPos = y;
                sessionStorage.setItem(SCROLL_KEY, String(y));
            }
        };
        window.addEventListener('scroll', onScroll, { passive: true });

        // On unmount (navigating away), save the last known good position
        return () => {
            window.removeEventListener('scroll', onScroll);
            if (lastValidPos > 50) {
                sessionStorage.setItem(SCROLL_KEY, String(lastValidPos));
            }
        };
    }, []);

    // Restore scroll position after data loads
    useEffect(() => {
        if (!loading && isReturning.current) {
            const saved = sessionStorage.getItem(SCROLL_KEY);
            if (saved) {
                const pos = parseInt(saved, 10);
                if (pos > 10) {
                    // Try multiple times with increasing delays
                    const attempts = [50, 200, 500];
                    attempts.forEach(delay => {
                        setTimeout(() => {
                            if (Math.abs(window.scrollY - pos) > 100) {
                                if (window.__lenis) {
                                    window.__lenis.scrollTo(pos, { immediate: true });
                                } else {
                                    window.scrollTo({ top: pos, behavior: 'instant' });
                                }
                            }
                        }, delay);
                    });
                }
            }
            isReturning.current = false;
        }
    }, [loading]);

    // Navigate to actor and save scroll position BEFORE navigating
    const goToActor = (actorName) => {
        const currentPos = window.scrollY;
        if (currentPos > 50) {
            sessionStorage.setItem(SCROLL_KEY, String(currentPos));
        }
        navigate(`/actor/${encodeURIComponent(actorName)}`);
    };

    // Scroll smoothly to top
    const scrollToTop = () => {
        if (window.__lenis) {
            window.__lenis.scrollTo(0, { duration: 1.2 });
        } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    // Wrapper: skip Reveal animations when returning to page
    const MaybeReveal = skipReveal
        ? ({ children }) => <div>{children}</div>
        : Reveal;

    if (loading) {
        return (
            <div className="stars-page">
                <div className="home-skeleton-hero" style={{ marginBottom: '40px' }}>
                    <Skeleton width="30%" height={14} radius={6} />
                    <Skeleton width="50%" height={56} radius={12} />
                    <Skeleton width="40%" height={14} radius={6} />
                </div>
                <SkeletonStarGrid count={16} />
            </div>
        );
    }

    const filtered = query.trim()
        ? actors.filter(a => a.name.toLowerCase().includes(query.toLowerCase()))
        : actors;

    // Group by first letter for the directory feel
    const grouped = {};
    filtered.forEach(a => {
        const letter = a.name[0].toUpperCase();
        if (!grouped[letter]) grouped[letter] = [];
        grouped[letter].push(a);
    });
    const letters = Object.keys(grouped).sort();

    return (
        <>
            <div className="stars-page">
                {/* ─── Cinematic Header ─── */}
                <Reveal>
                    <div className="stars-hero">
                        <div
                            className="stars-hero-bg"
                            style={{ backgroundImage: `url(${API_BASE}/api/stars/background)` }}
                        >
                            <div className="stars-hero-bg-overlay" />
                        </div>
                        <div className="stars-hero-content">
                            <div className="stars-hero-eyebrow">Collection</div>
                            <h1 className="stars-hero-title">
                                <span className="stars-hero-title-line">
                                    <span className="gradient-text"><SplitText delay={0.1}>Stars</SplitText></span>
                                </span>
                            </h1>
                            <div className="stars-hero-stats">
                                <div className="stars-hero-stat">
                                    <span className="stars-hero-stat-number">{actors.length}</span>
                                    <span className="stars-hero-stat-label">Performers</span>
                                </div>
                                <div className="stars-hero-stat-divider" />
                                <div className="stars-hero-stat">
                                    <span className="stars-hero-stat-number">{actors.reduce((s, a) => s + a.videoCount, 0)}</span>
                                    <span className="stars-hero-stat-label">Videos</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </Reveal>

                {/* ─── Search Bar ─── */}
                <Reveal>
                    <div className="stars-search-bar" onClick={() => inputRef.current?.focus()}>
                        <Search size={18} className="stars-search-icon" />
                        <input
                            ref={inputRef}
                            type="text"
                            className="stars-search-input"
                            placeholder="Search stars…"
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                        />
                        {query && (
                            <span className="stars-search-count">{filtered.length} result{filtered.length !== 1 ? 's' : ''}</span>
                        )}
                    </div>
                </Reveal>

                {/* ─── Letter-Grouped Grid ─── */}
                {letters.map(letter => (
                    <div key={letter} className="stars-letter-group">
                        <div className="stars-letter-marker">
                            <span className="stars-letter">{letter}</span>
                            <span className="stars-letter-count">{grouped[letter].length}</span>
                            <div className="stars-letter-line" />
                        </div>
                        <div className="stars-grid">
                            {grouped[letter].map((actor, i) => (
                                <MaybeReveal key={actor.name}>
                                    <motion.div
                                        className="star-tile"
                                        onClick={() => goToActor(actor.name)}
                                        whileHover={{ y: -6 }}
                                        whileTap={{ scale: 0.97 }}
                                        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                                    >
                                        <div className="star-tile-image">
                                            <img
                                                src={`${API_BASE}/api/actors/${encodeURIComponent(actor.name)}/avatar?v=3`}
                                                alt={actor.name}
                                                loading="lazy"
                                                onError={(e) => {
                                                    e.target.style.display = 'none';
                                                    e.target.parentElement.classList.add('no-photo');
                                                }}
                                            />
                                            <span className="star-tile-initials">
                                                {actor.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                                            </span>
                                            <div className="star-tile-gradient" />
                                        </div>
                                        <div className="star-tile-info">
                                            <h3 className="star-tile-name">{actor.name}</h3>
                                            <div className="star-tile-meta">
                                                <span><Play size={12} /> {actor.videoCount}</span>
                                                <span><Film size={12} /> {actor.studioCount}</span>
                                            </div>
                                        </div>
                                    </motion.div>
                                </MaybeReveal>
                            ))}
                        </div>
                    </div>
                ))}

                {filtered.length === 0 && (
                    <div className="stars-empty">
                        <p>No stars match "<strong>{query}</strong>"</p>
                    </div>
                )}
            </div>

            {/* Scroll to Top Button */}
            {showScrollTop && (
                <motion.button
                    className="scroll-to-top"
                    onClick={scrollToTop}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: 0.3 }}
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    aria-label="Scroll to top"
                >
                    <ArrowUp size={20} />
                </motion.button>
            )}
        </>
    );
}
