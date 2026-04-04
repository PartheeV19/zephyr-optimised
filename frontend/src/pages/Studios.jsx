import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Film, ArrowRight } from 'lucide-react';
import { Reveal, TiltCard } from '../components/Animations';
import './Studios.css';

import { API_BASE } from '../lib/api';


const ICON_COLORS = ['violet', 'cyan', 'emerald', 'amber', 'rose'];

// Helper component to handle logo loading and fallback
const StudioLogo = ({ name, colorClass }) => {
    const [hasError, setHasError] = useState(false);

    // The API might return 204 (No Content) which acts as a successful load of an empty image in some browsers,
    // or a 404/broken pipe. We'll handle both by checking naturalWidth or just standard onError. 
    // To be perfectly safe, if the API returns 204, the browser will likely fire an error or produce an image of 0 size.

    if (hasError) {
        return (
            <div className={`studios-card-icon ${colorClass}`}>
                <Film size={28} />
            </div>
        );
    }

    return (
        <div className="studios-card-logo-wrapper">
            <img
                src={`${API_BASE}/api/studios/${encodeURIComponent(name)}/logo`}
                alt={`${name} logo`}
                className="studios-card-logo-img"
                onError={() => setHasError(true)}
                onLoad={(e) => {
                    // Treat 0-width images (like empty 204 responses) as errors
                    if (e.target.naturalWidth === 0) setHasError(true);
                }}
            />
        </div>
    );
};

export default function Studios() {
    const [studios, setStudios] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        fetch(`${API_BASE}/api/studios`)
            .then(r => r.json())
            .then(data => setStudios(data))
            .catch(err => console.error(err))
            .finally(() => setLoading(false));
    }, []);

    if (loading) {
        return (
            <div className="loading-container">
                <div className="loading-spinner" />
                <p className="loading-text">Loading studios…</p>
            </div>
        );
    }

    const totalVideos = studios.reduce((sum, s) => sum + s.videoCount, 0);

    return (
        <>
            <div className="studios-page">
                <Reveal>
                    <div className="studios-header">
                        <h1 className="studios-title">
                            All <span className="gradient-text">Studios</span>
                        </h1>
                        <p className="studios-subtitle">
                            {studios.length} studio{studios.length !== 1 ? 's' : ''} · {totalVideos} total videos
                        </p>
                    </div>
                </Reveal>

                <div className="studios-grid">
                    {studios.map((studio, i) => (
                        <Reveal key={studio.name} delay={i * 0.05}>
                            <TiltCard
                                className="studios-card"
                                onClick={() => navigate(`/studio/${encodeURIComponent(studio.name)}`)}
                                intensity={8}
                            >
                                <div className="studios-card-bg" style={{
                                    background: `linear-gradient(135deg, hsl(${(i * 37) % 360}, 40%, 12%), hsl(${(i * 37 + 40) % 360}, 30%, 8%))`,
                                }} />
                                <div className="studios-card-content">
                                    <StudioLogo name={studio.name} colorClass={ICON_COLORS[i % ICON_COLORS.length]} />
                                    <h3 className="studios-card-name">{studio.name}</h3>
                                    <div className="studios-card-meta">
                                        <span>{studio.videoCount} video{studio.videoCount !== 1 ? 's' : ''}</span>
                                        {studio.actorCount > 0 && (
                                            <>
                                                <span className="meta-dot" />
                                                <span>{studio.actorCount} actor{studio.actorCount !== 1 ? 's' : ''}</span>
                                            </>
                                        )}
                                    </div>
                                </div>
                                <div className="studios-card-arrow">
                                    <ArrowRight size={18} />
                                </div>
                            </TiltCard>
                        </Reveal>
                    ))}
                </div>
            </div>
        </>
    );
}
