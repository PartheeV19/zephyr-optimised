import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Play, Users, Film, Clock, Star, Hash } from 'lucide-react';
import './CommandPalette.css';

import { API_BASE } from '../lib/api';

// Prefix icons per result type
const TYPE_META = {
    video: { icon: <Play size={13} />, color: 'var(--accent-primary)' },
    actor: { icon: <Users size={13} />, color: '#f7c9cc' },
    studio: { icon: <Film size={13} />, color: 'var(--accent-secondary)' },
};

export default function CommandPalette({ open, onClose }) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState({ studios: [], actors: [], videos: [] });
    const [loading, setLoading] = useState(false);
    const [activeIdx, setActiveIdx] = useState(0);
    const inputRef = useRef(null);
    const listRef = useRef(null);
    const navigate = useNavigate();

    // Reset on open
    useEffect(() => {
        if (open) {
            setQuery('');
            setResults({ studios: [], actors: [], videos: [] });
            setActiveIdx(0);
            setTimeout(() => inputRef.current?.focus(), 30);
        }
    }, [open]);

    // Debounced search
    useEffect(() => {
        if (!query.trim()) {
            setResults({ studios: [], actors: [], videos: [] });
            return;
        }
        const timer = setTimeout(async () => {
            setLoading(true);
            try {
                const res = await fetch(`${API_BASE}/api/search?q=${encodeURIComponent(query.trim())}`);
                const data = await res.json();
                setResults(data);
                setActiveIdx(0);
            } catch { /* network error — silently ignore */ }
            finally { setLoading(false); }
        }, 180);
        return () => clearTimeout(timer);
    }, [query]);

    // Flatten results into one list for keyboard nav
    const flat = [
        ...results.studios.slice(0, 3).map(s => ({ type: 'studio', label: s.name, sub: `${s.videoCount} videos`, href: `/studio/${encodeURIComponent(s.name)}` })),
        ...results.actors.slice(0, 4).map(a => ({ type: 'actor', label: a.name, sub: `${a.videoCount} videos`, href: `/actor/${encodeURIComponent(a.name)}` })),
        ...results.videos.slice(0, 8).map(v => ({ type: 'video', label: v.title, sub: v.studio, href: `/play/${encodeURIComponent(v.studio)}/${encodeURIComponent(v.actor)}/${encodeURIComponent(v.filename)}` })),
    ];

    const go = useCallback((href) => {
        navigate(href);
        onClose();
    }, [navigate, onClose]);

    const handleKey = useCallback((e) => {
        if (e.key === 'Escape') { onClose(); return; }
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIdx(i => Math.min(i + 1, flat.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIdx(i => Math.max(i - 1, 0));
        } else if (e.key === 'Enter' && flat[activeIdx]) {
            e.preventDefault();
            go(flat[activeIdx].href);
        }
    }, [flat, activeIdx, go, onClose]);

    // Scroll active item into view
    useEffect(() => {
        const el = listRef.current?.querySelector(`[data-idx="${activeIdx}"]`);
        el?.scrollIntoView({ block: 'nearest' });
    }, [activeIdx]);

    return createPortal(
        <AnimatePresence>
            {open && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        className="cp-backdrop"
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        transition={{ duration: 0.18 }}
                        onClick={onClose}
                    />

                    {/* Panel */}
                    <motion.div
                        className="cp-panel"
                        initial={{ opacity: 0, y: -24, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -16, scale: 0.96 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        role="dialog"
                        aria-modal="true"
                        aria-label="Command palette"
                    >
                        {/* Input */}
                        <div className="cp-input-row">
                            <Search size={17} className="cp-input-icon" />
                            <input
                                ref={inputRef}
                                className="cp-input"
                                placeholder="Search videos, actors, studios…"
                                value={query}
                                onChange={e => setQuery(e.target.value)}
                                onKeyDown={handleKey}
                                autoComplete="off"
                                spellCheck={false}
                            />
                            <kbd className="cp-esc">Esc</kbd>
                        </div>

                        {/* Results */}
                        <div className="cp-results" ref={listRef}>
                            {!query.trim() && (
                                <div className="cp-empty">
                                    <Hash size={28} opacity={0.2} />
                                    <span>Type to search your library</span>
                                </div>
                            )}

                            {query.trim() && flat.length === 0 && !loading && (
                                <div className="cp-empty">
                                    <Search size={28} opacity={0.2} />
                                    <span>No results for "<strong>{query}</strong>"</span>
                                </div>
                            )}

                            {flat.length > 0 && (
                                <ul className="cp-list">
                                    {flat.map((item, i) => {
                                        const meta = TYPE_META[item.type];
                                        return (
                                            <li key={i}>
                                                <button
                                                    data-idx={i}
                                                    className={`cp-item ${i === activeIdx ? 'active' : ''}`}
                                                    onClick={() => go(item.href)}
                                                    onMouseEnter={() => setActiveIdx(i)}
                                                >
                                                    <span className="cp-item-icon" style={{ color: meta.color }}>
                                                        {meta.icon}
                                                    </span>
                                                    <span className="cp-item-label">{item.label}</span>
                                                    <span className="cp-item-sub">{item.sub}</span>
                                                    <span className="cp-item-type">{item.type}</span>
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>

                        {/* Footer hint */}
                        <div className="cp-footer">
                            <span><kbd>↑↓</kbd> navigate</span>
                            <span><kbd>↵</kbd> open</span>
                            <span><kbd>Esc</kbd> close</span>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>,
        document.body
    );
}
