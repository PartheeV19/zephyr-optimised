import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { API_BASE } from '../lib/api';

const FavoritesContext = createContext();

export function FavoritesProvider({ children }) {
    const [favorites, setFavorites] = useState([]);
    const [isLoaded, setIsLoaded] = useState(false);

    const apiBase = API_BASE;

    // Fetch on mount
    useEffect(() => {
        fetch(`${apiBase}/api/favorites`)
            .then(res => res.json())
            .then(data => {
                setFavorites(Array.isArray(data) ? data : []);
                setIsLoaded(true);
            })
            .catch(err => {
                console.error('Failed to load favorites:', err);
                setIsLoaded(true); // Still mark loaded to unblock UI
            });
    }, [apiBase]);

    // Save on change, but only AFTER initial load is complete
    useEffect(() => {
        if (!isLoaded) return;

        fetch(`${apiBase}/api/favorites`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(favorites)
        }).catch(err => console.error('Failed to save favorites:', err));
    }, [favorites, isLoaded, apiBase]);

    const getVideoKey = useCallback((video) => {
        return `${video.studio}/${video.actor}/${video.filename}`;
    }, []);

    const isFavorite = useCallback((video) => {
        return favorites.some(f => f.key === getVideoKey(video));
    }, [favorites, getVideoKey]);

    const toggleFavorite = useCallback((video) => {
        const key = getVideoKey(video);
        setFavorites(prev => {
            const exists = prev.some(f => f.key === key);
            if (exists) {
                return prev.filter(f => f.key !== key);
            }
            return [...prev, { key, video, addedAt: Date.now() }];
        });
    }, [getVideoKey]);

    const favoriteVideos = favorites.filter(f => f && f.video).map(f => f.video);
    const favoriteCount = favoriteVideos.length;

    // Don't render children until loaded to prevent flash of empty state or overwriting data
    if (!isLoaded) return null;

    return (
        <FavoritesContext.Provider value={{ isFavorite, toggleFavorite, favoriteVideos, favoriteCount }}>
            {children}
        </FavoritesContext.Provider>
    );
}

export function useFavorites() {
    const ctx = useContext(FavoritesContext);
    if (!ctx) throw new Error('useFavorites must be used within FavoritesProvider');
    return ctx;
}
