import { useEffect, useRef } from 'react';

// Shared module-level cache (same as the vttCache in VideoCard)
// We import from the same module to share the cache — but since VideoCard
// manages its own cache map, we use a separate lighter mechanism here:
// we just trigger the same fetch+decode that VideoCard would do on hover,
// so if it's already cached by the time the user hovers, it's instant.

const prefetchedUrls = new Set();

/**
 * usePrefetchSprite
 * Watches `cardRef` with an IntersectionObserver. When the card enters
 * the viewport extended by 300px, pre-fetches the VTT and decodes the
 * sprite image off the main thread — so hover preview is instantaneous.
 */
export function usePrefetchSprite(cardRef, vttUrl, spriteUrl, vttCache) {
    const didPrefetch = useRef(false);

    useEffect(() => {
        const el = cardRef.current;
        if (!el) return;

        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting && !didPrefetch.current) {
                        didPrefetch.current = true;
                        observer.disconnect();

                        // Already cached or being fetched?
                        if (vttCache.has(vttUrl) || prefetchedUrls.has(vttUrl)) return;
                        prefetchedUrls.add(vttUrl);

                        fetch(vttUrl)
                            .then(r => r.ok ? r.text() : null)
                            .then(text => {
                                if (!text) return;
                                // Parse VTT for cache (inline minimal parser)
                                const cues = [];
                                let duration = 0;
                                const lines = text.replace(/\r\n/g, '\n').split('\n');
                                for (let i = 0; i < lines.length; i++) {
                                    const tm = lines[i].match(/(\d{1,2}:\d{2}[:\d]*[.,]\d+)\s+-->\s+(\d{1,2}:\d{2}[:\d]*[.,]\d+)/);
                                    if (tm) {
                                        const parts = tm[2].replace(',', '.').split(':').map(Number);
                                        const end = parts.length === 3
                                            ? parts[0] * 3600 + parts[1] * 60 + parts[2]
                                            : parts[0] * 60 + parts[1];
                                        if (end > duration) duration = end;
                                        for (let j = i + 1; j <= i + 3 && j < lines.length; j++) {
                                            const m = lines[j].match(/#xywh=(\d+),(\d+),(\d+),(\d+)/);
                                            if (m) { cues.push({ x: +m[1], y: +m[2], w: +m[3], h: +m[4] }); break; }
                                        }
                                    }
                                }
                                vttCache.set(vttUrl, { cues, duration });

                                // Decode sprite image off main thread
                                const img = new Image();
                                img.src = spriteUrl;
                                img.decode().catch(() => { });
                            })
                            .catch(() => { });
                    }
                }
            },
            { rootMargin: '300px' }
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, [cardRef, vttUrl, spriteUrl, vttCache]);
}
