import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search as SearchIcon, Film, Users, Play, SearchX } from 'lucide-react';
import { Reveal } from '../components/Animations';
import VideoCard from '../components/VideoCard';
import GlassCard from '../components/GlassCard';
import './Search.css';

import { API_BASE } from '../lib/api';


export default function Search() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [query, setQuery] = useState(searchParams.get('q') || '');
    const [results, setResults] = useState(null);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const debounceRef = useRef(null);

    const doSearch = useCallback(async (q) => {
        if (!q.trim()) {
            setResults(null);
            return;
        }
        setLoading(true);
        try {
            const res = await fetch(`${API_BASE}/api/search?q=${encodeURIComponent(q.trim())}`);
            setResults(await res.json());
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const q = searchParams.get('q');
        if (q) {
            setQuery(q);
            doSearch(q);
        }
    }, [searchParams, doSearch]);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (query.trim()) {
            setSearchParams({ q: query.trim() });
        }
    };

    const handleInputChange = (e) => {
        setQuery(e.target.value);
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
            if (e.target.value.trim()) {
                setSearchParams({ q: e.target.value.trim() });
            }
        }, 400);
    };

    const hasResults = results && (
        results.studios.length > 0 ||
        results.actors.length > 0 ||
        results.videos.length > 0
    );

    return (
        <>
            <div className="search-page">
                <Reveal>
                    <div className="search-hero">
                        <h1 className="search-hero-title">
                            Search your <span className="gradient-text">library</span>
                        </h1>
                        <form onSubmit={handleSubmit}>
                            <div className="search-input-wrapper">
                                <SearchIcon className="search-input-icon" size={20} />
                                <input
                                    className="search-input-big"
                                    type="text"
                                    placeholder="Search studios, actors, videos…"
                                    value={query}
                                    onChange={handleInputChange}
                                    autoFocus
                                />
                            </div>
                        </form>
                    </div>
                </Reveal>

                {loading && (
                    <div className="loading-container" style={{ padding: '2rem 0' }}>
                        <div className="loading-spinner" />
                    </div>
                )}

                {results && !loading && (
                    <div className="search-results">
                        {!hasResults && (
                            <Reveal>
                                <div className="search-no-results">
                                    <motion.div
                                        className="search-no-results-icon"
                                        initial={{ scale: 0.5, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        transition={{ type: 'spring', stiffness: 200, damping: 15 }}
                                    >
                                        <SearchX size={28} />
                                    </motion.div>
                                    <h3 className="search-no-results-title">No results</h3>
                                    <p>No matches found for "{query}"</p>
                                </div>
                            </Reveal>
                        )}

                        {results.studios.length > 0 && (
                            <Reveal>
                                <div className="search-category">
                                    <div className="search-category-header">
                                        <h2 className="search-category-title">Studios</h2>
                                        <span className="search-category-count">{results.studios.length}</span>
                                    </div>
                                    <div className="glass-card-grid">
                                        {results.studios.map((studio, i) => (
                                            <Reveal key={studio.name} delay={i * 0.05}>
                                                <GlassCard
                                                    icon={<Film size={22} />}
                                                    iconColor="violet"
                                                    title={studio.name}
                                                    subtitle={`${studio.actorCount} actors`}
                                                    badge={`${studio.videoCount} videos`}
                                                    onClick={() => navigate(`/studio/${encodeURIComponent(studio.name)}`)}
                                                />
                                            </Reveal>
                                        ))}
                                    </div>
                                </div>
                            </Reveal>
                        )}

                        {results.actors.length > 0 && (
                            <Reveal>
                                <div className="search-category">
                                    <div className="search-category-header">
                                        <h2 className="search-category-title">Actors</h2>
                                        <span className="search-category-count">{results.actors.length}</span>
                                    </div>
                                    <div className="glass-card-grid">
                                        {results.actors.map((actor, i) => (
                                            <Reveal key={actor.name} delay={i * 0.05}>
                                                <GlassCard
                                                    icon={<Users size={22} />}
                                                    iconColor="cyan"
                                                    title={actor.name}
                                                    subtitle={`${actor.studioCount} studios`}
                                                    badge={`${actor.videoCount} videos`}
                                                    onClick={() => navigate(`/actor/${encodeURIComponent(actor.name)}`)}
                                                />
                                            </Reveal>
                                        ))}
                                    </div>
                                </div>
                            </Reveal>
                        )}

                        {results.videos.length > 0 && (
                            <Reveal>
                                <div className="search-category">
                                    <div className="search-category-header">
                                        <h2 className="search-category-title">Videos</h2>
                                        <span className="search-category-count">{results.videos.length}</span>
                                    </div>
                                    <div className="video-grid">
                                        {results.videos.map((video, i) => (
                                            <Reveal key={`${video.studio}-${video.actor}-${video.filename}`} delay={i * 0.04}>
                                                <VideoCard video={video} />
                                            </Reveal>
                                        ))}
                                    </div>
                                </div>
                            </Reveal>
                        )}
                    </div>
                )}
            </div>
        </>
    );
}
