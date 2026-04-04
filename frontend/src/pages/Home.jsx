import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Film, Users } from 'lucide-react';
import VideoCard from '../components/VideoCard';
import { SkeletonGrid } from '../components/Skeleton';
import './Home.css';

import { API_BASE } from '../lib/api';

export default function Home() {
    const [recentVideos, setRecentVideos] = useState([]);
    const [featuredVideos, setFeaturedVideos] = useState([]);
    const [studios, setStudios] = useState([]);
    const [actors, setActors] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        async function fetchData() {
            try {
                const [videosRes, featuredRes, studiosRes, actorsRes] = await Promise.all([
                    fetch(`${API_BASE}/api/videos?limit=12&sort=recent`),
                    fetch(`${API_BASE}/api/videos?limit=6&sort=popular`),
                    fetch(`${API_BASE}/api/studios?limit=8`),
                    fetch(`${API_BASE}/api/stars?limit=8`)
                ]);

                const videosData = await videosRes.json();
                const featuredData = await featuredRes.json();
                const studiosData = await studiosRes.json();
                const actorsData = await actorsRes.json();

                setRecentVideos(videosData);
                setFeaturedVideos(featuredData);
                setStudios(studiosData);
                setActors(actorsData);
                setLoading(false);
            } catch (err) {
                console.error('Failed to fetch data:', err);
                setLoading(false);
            }
        }

        fetchData();
    }, []);

    if (loading) {
        return <SkeletonGrid />;
    }

    return (
        <div className="home-page">
            {/* Hero Section */}
            <section className="hero-section">
                <div className="hero-content">
                    <h1>Welcome to Zephyr</h1>
                    <p>Discover and stream your favorite videos</p>
                    <button
                        onClick={() => navigate('/videos')}
                        className="hero-button"
                    >
                        <Play size={20} />
                        Browse Videos
                    </button>
                </div>
            </section>

            {/* Featured Videos */}
            {featuredVideos.length > 0 && (
                <section className="content-section">
                    <div className="section-header">
                        <h2>Featured Videos</h2>
                        <button
                            onClick={() => navigate('/videos')}
                            className="see-all-btn"
                        >
                            See All
                        </button>
                    </div>
                    <div className="videos-grid">
                        {featuredVideos.map(video => (
                            <VideoCard key={video.id} video={video} />
                        ))}
                    </div>
                </section>
            )}

            {/* Recent Videos */}
            {recentVideos.length > 0 && (
                <section className="content-section">
                    <div className="section-header">
                        <h2>Recent Videos</h2>
                        <button
                            onClick={() => navigate('/videos')}
                            className="see-all-btn"
                        >
                            See All
                        </button>
                    </div>
                    <div className="videos-grid">
                        {recentVideos.map(video => (
                            <VideoCard key={video.id} video={video} />
                        ))}
                    </div>
                </section>
            )}

            {/* Studios */}
            {studios.length > 0 && (
                <section className="content-section">
                    <div className="section-header">
                        <h2>Popular Studios</h2>
                        <button
                            onClick={() => navigate('/studios')}
                            className="see-all-btn"
                        >
                            See All
                        </button>
                    </div>
                    <div className="studios-grid">
                        {studios.slice(0, 6).map(studio => (
                            <div
                                key={studio.id}
                                className="studio-card"
                                onClick={() => navigate(`/studios/${studio.id}`)}
                            >
                                <div className="studio-icon">
                                    <Film size={24} />
                                </div>
                                <span>{studio.name}</span>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Actors */}
            {actors.length > 0 && (
                <section className="content-section">
                    <div className="section-header">
                        <h2>Popular Actors</h2>
                        <button
                            onClick={() => navigate('/stars')}
                            className="see-all-btn"
                        >
                            See All
                        </button>
                    </div>
                    <div className="actors-grid">
                        {actors.slice(0, 6).map(actor => (
                            <div
                                key={actor.id}
                                className="actor-card"
                                onClick={() => navigate(`/stars/${actor.id}`)}
                            >
                                <div className="actor-icon">
                                    <Users size={24} />
                                </div>
                                <span>{actor.name}</span>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}