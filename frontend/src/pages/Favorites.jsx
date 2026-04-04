import { motion } from 'framer-motion';
import { Heart, Trash2 } from 'lucide-react';
import { Reveal } from '../components/Animations';
import VideoCard from '../components/VideoCard';
import SplitText from '../components/SplitText';
import { useFavorites } from '../context/FavoritesContext';
import './Favorites.css';

export default function Favorites() {
    const { favoriteVideos, favoriteCount } = useFavorites();

    return (
        <div className="favorites-page">
            {/* ─── Header ─── */}
            <Reveal>
                <div className="fav-header">
                    <div className="fav-header-eyebrow">Collection</div>
                    <h1 className="fav-header-title">
                        <motion.span
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                        >
                            My{' '}<span className="gradient-text"><SplitText delay={0.2}>Favorites</SplitText></span>
                        </motion.span>
                    </h1>
                    <p className="fav-header-sub">
                        {favoriteCount > 0
                            ? `${favoriteCount} video${favoriteCount !== 1 ? 's' : ''} saved`
                            : 'No favorites yet'}
                    </p>
                </div>
            </Reveal>

            {/* ─── Content ─── */}
            {favoriteCount === 0 ? (
                <Reveal>
                    <div className="fav-empty">
                        <div className="fav-empty-icon">
                            <Heart size={40} />
                        </div>
                        <h2 className="fav-empty-title">No favorites yet</h2>
                        <p className="fav-empty-desc">
                            Tap the heart icon on any video card to save it here.
                        </p>
                    </div>
                </Reveal>
            ) : (
                <div className="video-grid">
                    {favoriteVideos.map((video, i) => (
                        <Reveal key={`${video.studio}-${video.actor}-${video.filename}`} delay={i * 0.03}>
                            <VideoCard video={video} />
                        </Reveal>
                    ))}
                </div>
            )}
        </div>
    );
}
