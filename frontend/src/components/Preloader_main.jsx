import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import './Preloader.css';

export default function Preloader({ onComplete }) {
    const [progress, setProgress] = useState(0);
    const [phase, setPhase] = useState('loading');

    useEffect(() => {
        const duration = 2800;
        const start = Date.now();

        const tick = () => {
            const elapsed = Date.now() - start;
            const p = Math.min(1, elapsed / duration);
            const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
            setProgress(Math.round(eased * 100));

            if (p < 1) {
                requestAnimationFrame(tick);
            } else {
                setTimeout(() => setPhase('reveal'), 300);
                setTimeout(() => {
                    setPhase('done');
                    onComplete?.();
                }, 1200);
            }
        };
        requestAnimationFrame(tick);
    }, [onComplete]);

    return (
        <AnimatePresence>
            {phase !== 'done' && (
                <motion.div
                    className="pl"
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.6, ease: [0.76, 0, 0.24, 1] }}
                >
                    {/* Cinematic letterbox bars */}
                    <motion.div
                        className="pl-letterbox pl-letterbox-top"
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ delay: 0.1, duration: 0.8, ease: [0.76, 0, 0.24, 1] }}
                    />
                    <motion.div
                        className="pl-letterbox pl-letterbox-bot"
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ delay: 0.1, duration: 0.8, ease: [0.76, 0, 0.24, 1] }}
                    />

                    {/* The "Z" ribbon — Netflix-style dramatic logo */}
                    <div className="pl-center">
                        <motion.div
                            className="pl-ribbon-wrap"
                            initial={{ scale: 0.6, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ delay: 0.3, duration: 1, ease: [0.16, 1, 0.3, 1] }}
                        >
                            {/* Shadow / glow behind */}
                            <div className="pl-ribbon-glow" />

                            <svg className="pl-ribbon" viewBox="0 0 100 120" fill="none">
                                {/* The Z ribbon shape — 3 strokes assembling */}
                                <motion.path
                                    d="M25 15 L75 15"
                                    stroke="url(#grad1)"
                                    strokeWidth="8"
                                    strokeLinecap="round"
                                    initial={{ pathLength: 0 }}
                                    animate={{ pathLength: 1 }}
                                    transition={{ delay: 0.5, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                                />
                                <motion.path
                                    d="M75 15 L25 105"
                                    stroke="url(#grad2)"
                                    strokeWidth="8"
                                    strokeLinecap="round"
                                    initial={{ pathLength: 0 }}
                                    animate={{ pathLength: 1 }}
                                    transition={{ delay: 0.8, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                                />
                                <motion.path
                                    d="M25 105 L75 105"
                                    stroke="url(#grad3)"
                                    strokeWidth="8"
                                    strokeLinecap="round"
                                    initial={{ pathLength: 0 }}
                                    animate={{ pathLength: 1 }}
                                    transition={{ delay: 1.2, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                                />

                                {/* Fill behind — fades in after strokes complete */}
                                <motion.polygon
                                    points="25,11 79,11 79,19 33,97 75,97 79,97 79,109 21,109 21,101 67,23 25,23"
                                    fill="url(#gradFill)"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ delay: 1.6, duration: 0.5 }}
                                />

                                <defs>
                                    <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="0%">
                                        <stop offset="0%" stopColor="#f6a6ac" />
                                        <stop offset="100%" stopColor="#f7c9cc" />
                                    </linearGradient>
                                    <linearGradient id="grad2" x1="100%" y1="0%" x2="0%" y2="100%">
                                        <stop offset="0%" stopColor="#f7c9cc" />
                                        <stop offset="100%" stopColor="#f6a6ac" />
                                    </linearGradient>
                                    <linearGradient id="grad3" x1="0%" y1="0%" x2="100%" y2="0%">
                                        <stop offset="0%" stopColor="#f6a6ac" />
                                        <stop offset="100%" stopColor="#f7c9cc" />
                                    </linearGradient>
                                    <linearGradient id="gradFill" x1="0%" y1="0%" x2="100%" y2="100%">
                                        <stop offset="0%" stopColor="#f6a6ac" />
                                        <stop offset="50%" stopColor="#f7c9cc" />
                                        <stop offset="100%" stopColor="#fcedee" />
                                    </linearGradient>
                                </defs>
                            </svg>
                        </motion.div>

                        {/* Light sweep across logo */}
                        <motion.div
                            className="pl-sweep"
                            initial={{ x: '-100%' }}
                            animate={{ x: '200%' }}
                            transition={{ delay: 1.7, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                        />

                        {/* Brand text */}
                        <div className="pl-brand">
                            {'ZEPHYR'.split('').map((char, i) => (
                                <motion.span
                                    key={i}
                                    className="pl-char"
                                    initial={{ y: 30, opacity: 0, filter: 'blur(8px)' }}
                                    animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
                                    transition={{
                                        delay: 1.5 + i * 0.06,
                                        duration: 0.6,
                                        ease: [0.16, 1, 0.3, 1],
                                    }}
                                >
                                    {char}
                                </motion.span>
                            ))}
                        </div>
                    </div>

                    {/* Bottom HUD — progress */}
                    <div className="pl-hud">
                        <div className="pl-hud-line">
                            <motion.div
                                className="pl-hud-fill"
                                style={{ width: `${progress}%` }}
                            />
                        </div>
                        <div className="pl-hud-row">
                            <motion.span
                                className="pl-hud-label"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 0.3 }}
                                transition={{ delay: 0.5 }}
                            >
                                LOADING EXPERIENCE
                            </motion.span>
                            <motion.span
                                className="pl-hud-num"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 0.6 }}
                                transition={{ delay: 0.5 }}
                            >
                                {String(progress).padStart(3, '0')}%
                            </motion.span>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
