import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Clock, Trash2 } from 'lucide-react';
import { useWatchHistory } from '../context/WatchHistoryContext';
import VideoCard from '../components/VideoCard';
import './History.css';

// Group entries by date bucket
function groupByDate(entries) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const yesterday = today - 86400000;
    const thisWeek = today - 6 * 86400000;

    const groups = { Today: [], Yesterday: [], 'This Week': [], Earlier: [] };
    for (const e of entries) {
        const d = e.watchedAt;
        if (d >= today) groups['Today'].push(e);
        else if (d >= yesterday) groups['Yesterday'].push(e);
        else if (d >= thisWeek) groups['This Week'].push(e);
        else groups['Earlier'].push(e);
    }
    return groups;
}

export default function History() {
    const navigate = useNavigate();
    const { watched, inProgress, removeFromHistory } = useWatchHistory();

    const allHistory = useMemo(() => {
        // Merge watched + in-progress, sorted by watchedAt desc
        const combined = [...watched, ...inProgress].sort((a, b) => b.watchedAt - a.watchedAt);
        return combined;
    }, [watched, inProgress]);

    const groups = useMemo(() => groupByDate(allHistory), [allHistory]);
    const hasHistory = allHistory.length > 0;

    return (
        <div className="history-page">
            <div className="history-header">
                <h1 className="history-title">
                    <Clock size={24} />
                    Watch History
                </h1>
                {hasHistory && (
                    <button
                        className="history-clear-btn"
                        onClick={() => allHistory.forEach(e => removeFromHistory(e))}
                    >
                        <Trash2 size={14} />
                        Clear All
                    </button>
                )}
            </div>

            {!hasHistory && (
                <div className="history-empty">
                    <Clock size={48} opacity={0.2} />
                    <p>No watch history yet.</p>
                    <p className="history-empty-sub">Videos you watch will appear here.</p>
                </div>
            )}

            {Object.entries(groups).map(([label, entries]) => {
                if (entries.length === 0) return null;
                return (
                    <section key={label} className="history-group">
                        <h2 className="history-group-label">{label}</h2>
                        <motion.div
                            className="history-grid"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.3 }}
                        >
                            {entries.map(entry => {
                                // Reconstruct minimal video object from history entry
                                const video = {
                                    studio: entry.studio,
                                    actor: entry.actor,
                                    filename: entry.filename,
                                    title: entry.title,
                                    actors: [entry.actor],
                                    size: 0,
                                };
                                return (
                                    <div key={entry.key} className="history-card-wrapper">
                                        <VideoCard video={video} />
                                        <button
                                            className="history-remove-btn"
                                            onClick={(e) => { e.stopPropagation(); removeFromHistory(video); }}
                                            title="Remove from history"
                                        >
                                            <Trash2 size={12} />
                                        </button>
                                    </div>
                                );
                            })}
                        </motion.div>
                    </section>
                );
            })}
        </div>
    );
}
