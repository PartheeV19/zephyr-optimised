import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import './Preloader.css';

/* ═══════════════════════════════════════════════════════════════════════════
   Preloader — Cinematic Awwwards-level intro
   ═══════════════════════════════════════════════════════════════════════════ */

const WORDS = ['STREAM', 'DISCOVER', 'EXPERIENCE'];

export default function Preloader({ onComplete }) {
    const [phase, setPhase] = useState('loading');  // loading → reveal → done
    const [wordIndex, setWordIndex] = useState(0);
    const progressRef = useRef(null);
    const countRef = useRef(null);
    const barRef = useRef(null);

    // Cycle through words
    useEffect(() => {
        if (phase !== 'loading') return;
        const interval = setInterval(() => {
            setWordIndex(prev => (prev + 1) % WORDS.length);
        }, 900);
        return () => clearInterval(interval);
    }, [phase]);

    // Smooth progress animation at 60fps
    useEffect(() => {
        const duration = 3200;
        const start = performance.now();

        const tick = (now) => {
            const elapsed = now - start;
            const raw = Math.min(1, elapsed / duration);
            // easeOutExpo curve
            const eased = raw === 1 ? 1 : 1 - Math.pow(2, -12 * raw);
            const pct = Math.round(eased * 100);

            if (countRef.current) countRef.current.textContent = pct;
            if (barRef.current) barRef.current.style.transform = `scaleX(${eased})`;

            if (raw < 1) {
                requestAnimationFrame(tick);
            } else {
                // Transition to reveal phase
                setTimeout(() => setPhase('reveal'), 300);
                setTimeout(() => {
                    setPhase('done');
                    onComplete?.();
                }, 1800);
            }
        };

        requestAnimationFrame(tick);
    }, [onComplete]);

    const containerVariants = {
        exit: {
            clipPath: 'inset(50% 0% 50% 0%)',
            transition: { duration: 1.2, ease: [0.76, 0, 0.24, 1] }
        }
    };

    return (
        <AnimatePresence>
            {phase !== 'done' && (
                <motion.div
                    className="pl"
                    exit="exit"
                    variants={containerVariants}
                >
                    {/* Film grain */}
                    <div className="pl-grain" />

                    {/* Floating particles */}
                    <div className="pl-particles">
                        {[...Array(20)].map((_, i) => (
                            <span key={i} className="pl-particle" style={{
                                '--x': `${Math.random() * 100}%`,
                                '--y': `${Math.random() * 100}%`,
                                '--dur': `${3 + Math.random() * 5}s`,
                                '--delay': `${Math.random() * 3}s`,
                                '--size': `${1 + Math.random() * 2}px`,
                            }} />
                        ))}
                    </div>

                    {/* Corner marks — editorial design language */}
                    <div className="pl-corner pl-corner-tl" />
                    <div className="pl-corner pl-corner-tr" />
                    <div className="pl-corner pl-corner-bl" />
                    <div className="pl-corner pl-corner-br" />

                    {/* Top bar: brand left, version right */}
                    <div className="pl-topbar">
                        <span className="pl-brand">ZEPHYR</span>
                        <span className="pl-version">v2.0</span>
                    </div>

                    {/* Center content — the dramatic hero */}
                    <div className="pl-center">
                        {/* Rotating word */}
                        <AnimatePresence mode="wait">
                            <motion.span
                                key={wordIndex}
                                className="pl-word"
                                initial={{ y: 40, opacity: 0, filter: 'blur(8px)' }}
                                animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
                                exit={{ y: -40, opacity: 0, filter: 'blur(8px)' }}
                                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                            >
                                {WORDS[wordIndex]}
                            </motion.span>
                        </AnimatePresence>

                        {/* Giant percentage counter */}
                        <div className="pl-counter">
                            <span ref={countRef} className="pl-count">0</span>
                            <span className="pl-percent">%</span>
                        </div>
                    </div>

                    {/* Bottom progress bar */}
                    <div className="pl-bottom">
                        <div className="pl-bar-track">
                            <div ref={barRef} className="pl-bar-fill" />
                        </div>
                        <div className="pl-bottom-row">
                            <span className="pl-bottom-label">LOADING EXPERIENCE</span>
                            <span className="pl-bottom-label">© 2026</span>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
