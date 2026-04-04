import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './VideoTooltip.css';

import { API_BASE } from '../lib/api';

function formatDuration(secs) {
    if (!secs || secs <= 0) return null;
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = Math.floor(secs % 60);
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * VideoTooltip
 * Renders a rich popover card anchored to `anchorEl` after a 1.3s hover delay.
 * Portal-rendered to <body> to escape any overflow:hidden ancestors.
 */
export default function VideoTooltip({ video, anchorEl, duration }) {
    const navigate = useNavigate();
    const [pos, setPos] = useState({ top: 0, left: 0, side: 'right' });
    const tooltipRef = useRef(null);

    const enc = (s) => encodeURIComponent(s);
    const thumbnailUrl = `${API_BASE}/api/thumbnail/${enc(video.studio)}/${enc(video.actor)}/${enc(video.filename)}`;

    // Position tooltip relative to anchor
    useEffect(() => {
        if (!anchorEl) return;
        const rect = anchorEl.getBoundingClientRect();
        const tipW = 280;
        const margin = 10;
        const spaceRight = window.innerWidth - rect.right;
        const spaceLeft = rect.left;

        let left, top, side;
        if (spaceRight >= tipW + margin) {
            left = rect.right + margin;
            side = 'right';
        } else if (spaceLeft >= tipW + margin) {
            left = rect.left - tipW - margin;
            side = 'left';
        } else {
            left = Math.max(8, Math.min(rect.left, window.innerWidth - tipW - 8));
            side = 'below';
        }
        top = side === 'below'
            ? rect.bottom + margin
            : Math.max(8, Math.min(rect.top, window.innerHeight - 300));

        setPos({ top, left, side });
    }, [anchorEl]);

    const dur = formatDuration(duration);
    const actors = video.actors && video.actors.length > 0 ? video.actors.join(', ') : video.actor !== '_direct' ? video.actor : '';

    return createPortal(
        <AnimatePresence>
            <motion.div
                ref={tooltipRef}
                className="video-tooltip"
                style={{ top: pos.top, left: pos.left }}
                initial={{ opacity: 0, scale: 0.90, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.90, y: 6 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                onMouseEnter={(e) => e.stopPropagation()}
            >
                {/* Thumbnail */}
                <div className="video-tooltip-thumb">
                    <img src={thumbnailUrl} alt="" />
                    {dur && (
                        <span className="video-tooltip-dur">{dur}</span>
                    )}
                </div>

                {/* Info */}
                <div className="video-tooltip-body">
                    <p className="video-tooltip-title">{video.title}</p>
                    {actors && <p className="video-tooltip-meta">{actors}</p>}
                    <p className="video-tooltip-studio">{video.studio}</p>

                    <button
                        className="video-tooltip-play-btn"
                        onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/play/${enc(video.studio)}/${enc(video.actor)}/${enc(video.filename)}`);
                        }}
                    >
                        <Play size={12} fill="white" />
                        Play Now
                    </button>
                </div>
            </motion.div>
        </AnimatePresence>,
        document.body
    );
}
