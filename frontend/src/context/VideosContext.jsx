import { createContext, useContext, useState, useEffect } from 'react';
import { API_BASE } from '../lib/api';

const VideosContext = createContext();

export function VideosProvider({ children }) {
    const [allVideos, setAllVideos] = useState([]);
    const [isLoaded, setIsLoaded] = useState(false);

    const apiBase = API_BASE;

    useEffect(() => {
        fetch(`${apiBase}/api/videos?limit=5000`)
            .then(r => r.json())
            .then(data => {
                setAllVideos(data);
                setIsLoaded(true);
            })
            .catch(err => {
                console.error('Failed to load videos globally:', err);
                setIsLoaded(true);
            });
    }, [apiBase]);

    return (
        <VideosContext.Provider value={{ allVideos, isLoaded }}>
            {children}
        </VideosContext.Provider>
    );
}

export function useVideos() {
    const ctx = useContext(VideosContext);
    if (!ctx) throw new Error('useVideos must be used within VideosProvider');
    return ctx;
}
