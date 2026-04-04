import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, CheckCircle, Link, Plus, X } from 'lucide-react';
import { useFavorites } from '../context/FavoritesContext';
import { useWatchHistory } from '../context/WatchHistoryContext';
import { useQueue } from '../context/QueueContext';
import { useToast } from '../context/ToastContext';
import './ContextMenu.css';

export default function ContextMenu({ video, position, onClose }) {
    const { isFavorite, toggleFavorite } = useFavorites();
    const { isWatched, markWatched, removeFromHistory } = useWatchHistory();
    const { isInQueue, addToQueue, removeFromQueue } = useQueue();
    const { toast } = useToast();
    const menuRef = useRef(null);

    // Close on outside click or Escape
    useEffect(() => {
        const handleClick = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) onClose();
        };
        const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('mousedown', handleClick);
        document.addEventListener('keydown', handleKey);
        return () => {
            document.removeEventListener('mousedown', handleClick);
            document.removeEventListener('keydown', handleKey);
        };
    }, [onClose]);

    // Smart positioning — keep menu inside viewport
    const menuStyle = {
        left: Math.min(position.x, window.innerWidth - 210),
        top: Math.min(position.y, window.innerHeight - 200),
    };

    const enc = (s) => encodeURIComponent(s);

    const handleCopyLink = () => {
        const url = `${window.location.origin}/play/${enc(video.studio)}/${enc(video.actor)}/${enc(video.filename)}`;
        navigator.clipboard.writeText(url).catch(() => { });
        toast('Link copied to clipboard', { type: 'default', icon: '🔗' });
        onClose();
    };

    const handleToggleFavorite = (e) => {
        e.stopPropagation();
        const adding = !isFavorite(video);
        toggleFavorite(video);
        toast(adding ? 'Added to favorites ❤️' : 'Removed from favorites', { type: adding ? 'success' : 'default' });
        onClose();
    };

    const handleMarkWatched = (e) => {
        e.stopPropagation();
        if (isWatched(video)) {
            removeFromHistory(video);
            toast('Marked as unwatched', { type: 'default', icon: '↩️' });
        } else {
            markWatched(video);
            toast('Marked as watched ✓', { type: 'success' });
        }
        onClose();
    };

    const items = [
        {
            icon: <Heart size={14} />,
            label: isFavorite(video) ? 'Remove from Favorites' : 'Add to Favorites',
            action: handleToggleFavorite,
            accent: isFavorite(video) ? 'danger' : '',
        },
        {
            icon: <CheckCircle size={14} />,
            label: isWatched(video) ? 'Mark as Unwatched' : 'Mark as Watched',
            action: handleMarkWatched,
            accent: isWatched(video) ? 'muted' : '',
        },
        { divider: true },
        {
            icon: <Link size={14} />,
            label: 'Copy Link',
            action: handleCopyLink,
        },
        { divider: true },
        {
            icon: isInQueue(video) ? <X size={14} /> : <Plus size={14} />,
            label: isInQueue(video) ? 'Remove from Queue' : 'Add to Queue',
            action: (e) => {
                e.stopPropagation();
                if (isInQueue(video)) {
                    removeFromQueue(video);
                    toast('Removed from queue', { type: 'default' });
                } else {
                    addToQueue(video);
                    toast('Added to queue', { type: 'info', icon: '➕' });
                }
                onClose();
            },
        },
    ];

    return createPortal(
        <AnimatePresence>
            <motion.ul
                ref={menuRef}
                className="context-menu"
                style={menuStyle}
                initial={{ opacity: 0, scale: 0.92, y: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: -6 }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Video title header */}
                <li className="context-menu-title" title={video.title}>
                    {video.title}
                </li>
                <li className="context-menu-divider" />

                {items.map((item, i) =>
                    item.divider
                        ? <li key={i} className="context-menu-divider" />
                        : (
                            <li key={i}>
                                <button
                                    className={`context-menu-item${item.accent ? ` context-menu-item--${item.accent}` : ''}`}
                                    onClick={item.action}
                                >
                                    {item.icon}
                                    <span>{item.label}</span>
                                </button>
                            </li>
                        )
                )}
            </motion.ul>
        </AnimatePresence>,
        document.body
    );
}
