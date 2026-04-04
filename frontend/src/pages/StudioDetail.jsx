import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Film, Users, Play, ChevronRight, Shuffle } from 'lucide-react';
import { Reveal, WordReveal } from '../components/Animations';
import VideoCard from '../components/VideoCard';
import './StudioDetail.css';

import { API_BASE } from '../lib/api';


export default function StudioDetail() {
    const { name } = useParams();
    const [studio, setStudio] = useState(null);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        setLoading(true);
        fetch(`${API_BASE}/api/studios/${encodeURIComponent(name)}`)
            .then(r => r.json())
            .then(data => setStudio(data))
            .catch(err => console.error(err))
            .finally(() => setLoading(false));
    }, [name]);

    if (loading) {
        return (
            <div className="loading-container">
                <div className="loading-spinner" />
                <p className="loading-text">Loading studio…</p>
            </div>
        );
    }

    if (!studio || studio.error) {
        return (
            <div className="empty-state">
                <motion.div
                    className="empty-state-icon"
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 200, damping: 15 }}
                >
                    <Film size={32} />
                </motion.div>
                <h2 className="empty-state-title">Studio not found</h2>
                <p className="empty-state-description">"{decodeURIComponent(name)}" doesn't exist in your library.</p>
            </div>
        );
    }

    const totalVideos = studio.actors.reduce((sum, a) => sum + a.videoCount, 0);
    const realActors = studio.actors.filter(a => a.name !== '_direct');
    const directVideos = studio.actors.find(a => a.name === '_direct');

    const shufflePlay = () => {
        const allVideos = [];
        for (const a of studio.actors) allVideos.push(...a.videos);
        if (allVideos.length === 0) return;
        const v = allVideos[Math.floor(Math.random() * allVideos.length)];
        navigate(`/play/${encodeURIComponent(v.studio)}/${encodeURIComponent(v.actor)}/${encodeURIComponent(v.filename)}`);
    };

    return (
        <>
            <div className="studio-detail">
                <Reveal>
                    <div className="detail-hero">
                        <div className="detail-hero-bg">
                            <img
                                src={`${API_BASE}/api/studios/${encodeURIComponent(studio.name)}/banner`}
                                alt=""
                                onError={(e) => { e.target.closest('.detail-hero-bg').style.display = 'none'; }}
                            />
                            <div className="detail-hero-bg-overlay" />
                        </div>
                        <div className="detail-hero-content">
                            <div className="detail-breadcrumb">
                                <Link to="/">Home</Link>
                                <ChevronRight size={14} />
                                <span>{studio.name}</span>
                            </div>
                            <h1 className="detail-name">
                                <WordReveal text={studio.name} delay={0.2} />
                            </h1>
                            <div className="detail-meta">
                                {realActors.length > 0 && (
                                    <div className="detail-meta-item">
                                        <Users size={16} />
                                        {realActors.length} actor{realActors.length !== 1 ? 's' : ''}
                                    </div>
                                )}
                                <div className="detail-meta-item">
                                    <Play size={16} />
                                    {totalVideos} video{totalVideos !== 1 ? 's' : ''}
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
                    </div>
                </Reveal>

                {/* Direct videos (no actor subfolder) */}
                {directVideos && (
                    <section className="actor-section">
                        <Reveal>
                            <div className="section-header">
                                <h2 className="section-title">Videos</h2>
                            </div>
                        </Reveal>
                        <div className="video-grid">
                            {directVideos.videos.map((video, i) => (
                                <Reveal key={video.filename} delay={i * 0.04}>
                                    <VideoCard
                                        video={video}
                                        showStudio={false}
                                        showActor={false}
                                    />
                                </Reveal>
                            ))}
                        </div>
                    </section>
                )}

                {/* Actor sections */}
                {realActors.map((actor, ai) => (
                    <section key={actor.name} className="actor-section">
                        <Reveal delay={ai * 0.1}>
                            <div className="actor-section-header">
                                <h2 className="actor-section-name">{actor.name}</h2>
                                <span className="actor-section-count">{actor.videoCount} video{actor.videoCount !== 1 ? 's' : ''}</span>
                                <span
                                    className="actor-section-link"
                                    onClick={() => navigate(`/actor/${encodeURIComponent(actor.name)}`)}
                                >
                                    View all →
                                </span>
                            </div>
                        </Reveal>
                        <div className="video-grid">
                            {actor.videos.map((video, i) => (
                                <Reveal key={video.filename} delay={i * 0.04}>
                                    <VideoCard
                                        video={video}
                                        showStudio={false}
                                    />
                                </Reveal>
                            ))}
                        </div>
                    </section>
                ))}
            </div>
        </>
    );
}
