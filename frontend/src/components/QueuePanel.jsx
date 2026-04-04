import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Play, ChevronUp, Trash2, ListVideo } from 'lucide-react';
import { useQueue } from '../context/QueueContext';
import './QueuePanel.css';

import { API_BASE } from '../lib/api';

export default function QueuePanel() {
    const { queue, removeFromQueue, moveUp, clearQueue } = useQueue();
    const navigate = useNavigate();

    const enc = (s) => encodeURIComponent(s);

    return (
        <AnimatePresence>
            {queue.length > 0 && (
                <motion.div
                    className="queue-panel"
                    initial={{ x: '100%', opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    exit={{ x: '100%', opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 28 }}
                >
                    {/* Header */}
                    <div className="queue-header">
                        <div className="queue-title">
                            <ListVideo size={16} />
                            <span>Queue ({queue.length})</span>
                        </div>
                        <button className="queue-clear-btn" onClick={clearQueue} title="Clear queue">
                            <Trash2 size={13} />
                        </button>
                    </div>

                    {/* Items */}
                    <div className="queue-list">
                        {queue.map((video, i) => (
                            <motion.div
                                key={`${video.studio}-${video.actor}-${video.filename}`}
                                className="queue-item"
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, x: 60 }}
                                transition={{ delay: i * 0.04 }}
                                layout
                            >
                                {/* Thumbnail */}
                                <div className="queue-item-thumb">
                                    <img
                                        src={`${API_BASE}/api/thumbnail/${enc(video.studio)}/${enc(video.actor)}/${enc(video.filename)}`}
                                        alt=""
                                        onError={(e) => { e.target.style.display = 'none'; }}
                                    />
                                    <button
                                        className="queue-item-play"
                                        onClick={() => navigate(`/play/${enc(video.studio)}/${enc(video.actor)}/${enc(video.filename)}`)}
                                    >
                                        <Play size={12} fill="white" />
                                    </button>
                                </div>

                                {/* Info */}
                                <div className="queue-item-info">
                                    <p className="queue-item-title" title={video.title}>{video.title}</p>
                                    <p className="queue-item-meta">{video.studio}</p>
                                </div>

                                {/* Actions */}
                                <div className="queue-item-actions">
                                    {i > 0 && (
                                        <button className="queue-action-btn" onClick={() => moveUp(i)} title="Move up">
                                            <ChevronUp size={13} />
                                        </button>
                                    )}
                                    <button className="queue-action-btn" onClick={() => removeFromQueue(video)} title="Remove">
                                        <X size={13} />
                                    </button>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
