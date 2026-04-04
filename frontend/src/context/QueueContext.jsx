import { createContext, useContext, useState, useCallback } from 'react';

const QueueContext = createContext();
const STORAGE_KEY = 'zephyr-queue';

function getStored() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; }
}
function save(q) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(q)); } catch { }
}
function videoKey(v) { return `${v.studio}/${v.actor}/${v.filename}`; }

export function QueueProvider({ children }) {
    const [queue, setQueue] = useState(getStored);

    const addToQueue = useCallback((video) => {
        setQueue(prev => {
            if (prev.some(v => videoKey(v) === videoKey(video))) return prev;
            const next = [...prev, video];
            save(next);
            return next;
        });
    }, []);

    const removeFromQueue = useCallback((video) => {
        setQueue(prev => {
            const next = prev.filter(v => videoKey(v) !== videoKey(video));
            save(next);
            return next;
        });
    }, []);

    const moveUp = useCallback((index) => {
        setQueue(prev => {
            if (index <= 0) return prev;
            const next = [...prev];
            [next[index - 1], next[index]] = [next[index], next[index - 1]];
            save(next);
            return next;
        });
    }, []);

    const clearQueue = useCallback(() => { setQueue([]); save([]); }, []);

    const isInQueue = useCallback((video) => queue.some(v => videoKey(v) === videoKey(video)), [queue]);

    const nextInQueue = useCallback(() => {
        if (queue.length === 0) return null;
        const next = queue[0];
        setQueue(prev => { const q = prev.slice(1); save(q); return q; });
        return next;
    }, [queue]);

    return (
        <QueueContext.Provider value={{ queue, addToQueue, removeFromQueue, moveUp, clearQueue, isInQueue, nextInQueue }}>
            {children}
        </QueueContext.Provider>
    );
}

export function useQueue() {
    const ctx = useContext(QueueContext);
    if (!ctx) throw new Error('useQueue must be used within QueueProvider');
    return ctx;
}
