import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { API_BASE } from '../lib/api';

const WatchHistoryContext = createContext();

function videoKey(video) {
    return `${video.studio}/${video.actor}/${video.filename}`;
}

export function WatchHistoryProvider({ children }) {
    const [history, setHistory] = useState({});
    const [isLoaded, setIsLoaded] = useState(false);

    const apiBase = API_BASE;

    // Fetch on mount
    useEffect(() => {
        fetch(`${apiBase}/api/history`)
            .then(res => res.json())
            .then(data => {
                setHistory(data || {});
                setIsLoaded(true);
            })
            .catch(err => {
                console.error('Failed to load history:', err);
                setIsLoaded(true); // Still mark loaded to unblock UI
            });
    }, [apiBase]);

    const saveToServer = useCallback((nextHistory) => {
        if (!isLoaded) return;
        fetch(`${apiBase}/api/history`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(nextHistory)
        })
            .then(async res => {
                if (!res.ok) {
                    const text = await res.text();
                    console.error('Failed to save history on server:', res.status, text);
                }
            })
            .catch(err => console.error('Network error saving history:', err));
    }, [isLoaded, apiBase]);

    const setProgress = useCallback((video, position, duration) => {
        if (!duration || duration <= 0) return;
        const key = videoKey(video);
        const pct = position / duration;
        setHistory(prev => {
            let next = {
                ...prev,
                [key]: {
                    key,
                    studio: video.studio,
                    actor: video.actor,
                    filename: video.filename,
                    title: video.title,
                    position,
                    duration,
                    pct,
                    watchedAt: Date.now(),
                },
            };
            // Cap at 500 entries — prune 100 oldest by watchedAt
            const entries = Object.values(next);
            if (entries.length > 500) {
                entries.sort((a, b) => a.watchedAt - b.watchedAt);
                const toRemove = entries.slice(0, entries.length - 500);
                for (const e of toRemove) delete next[e.key];
            }
            saveToServer(next);
            return next;
        });
    }, [saveToServer]);

    const getProgress = useCallback((video) => {
        return history[videoKey(video)] ?? null;
    }, [history]);

    const isWatched = useCallback((video) => {
        const p = history[videoKey(video)];
        return p ? p.pct >= 0.95 : false;
    }, [history]);

    const markWatched = useCallback((video) => {
        setProgress(video, 1, 1); // pct = 1
    }, [setProgress]);

    const removeFromHistory = useCallback((video) => {
        const key = videoKey(video);
        setHistory(prev => {
            const next = { ...prev };
            delete next[key];
            saveToServer(next);
            return next;
        });
    }, [saveToServer]);

    // Videos in progress (5% < pct < 95%), most recently watched first
    const inProgress = Object.values(history)
        .filter(e => e.pct > 0.05 && e.pct < 0.95)
        .sort((a, b) => b.watchedAt - a.watchedAt);

    // All watched (pct >= 95%), most recently watched first
    const watched = Object.values(history)
        .filter(e => e.pct >= 0.95)
        .sort((a, b) => b.watchedAt - a.watchedAt);

    if (!isLoaded) return null;

    return (
        <WatchHistoryContext.Provider value={{
            getProgress, setProgress, isWatched,
            markWatched, removeFromHistory,
            inProgress, watched,
        }}>
            {children}
        </WatchHistoryContext.Provider>
    );
}

export function useWatchHistory() {
    const ctx = useContext(WatchHistoryContext);
    if (!ctx) throw new Error('useWatchHistory must be used within WatchHistoryProvider');
    return ctx;
}
