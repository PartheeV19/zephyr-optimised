import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FolderOpen, Play, Sparkles, Zap, Film, Star, Tv, MonitorPlay } from 'lucide-react';
import './EmptyStateHero.css';

/* ═══════════════════════════════════════════════════════════════════════════
   EMPTY STATE HERO — A jaw-dropping cinematic experience for when there 
   are no videos. Features:
   - Animated holographic card with 3D tilt
   - Floating geometric shapes with parallax
   - Typewriter text with glowing cursor
   - Interactive mouse-reactive particles
   - Breathing ambient glow effects
   ═══════════════════════════════════════════════════════════════════════════ */

const TIPS = [
    "Set VIDEO_ROOT in server.js to your video library path",
    "Videos should be organized: Studio → Actor → Files",
    "Supported formats: MP4, MKV, AVI, MOV, WEBM",
    "Thumbnails are auto-generated on first scan",
    "Use the refresh button to re-scan your library",
];

const FLOATING_ICONS = [
    { Icon: Play, x: '10%', y: '20%', size: 20, delay: 0, color: '#f6a6ac' },
    { Icon: Film, x: '85%', y: '15%', size: 18, delay: 0.5, color: '#f7c9cc' },
    { Icon: Star, x: '75%', y: '75%', size: 16, delay: 1, color: '#f472b6' },
    { Icon: Tv, x: '15%', y: '70%', size: 22, delay: 1.5, color: '#34d399' },
    { Icon: Sparkles, x: '50%', y: '8%', size: 14, delay: 2, color: '#fbbf24' },
    { Icon: MonitorPlay, x: '90%', y: '50%', size: 20, delay: 0.8, color: '#a78bfa' },
    { Icon: Zap, x: '5%', y: '45%', size: 16, delay: 1.3, color: '#22d3ee' },
];

export default function EmptyStateHero() {
    const [tipIndex, setTipIndex] = useState(0);
    const [displayText, setDisplayText] = useState('');
    const [isTyping, setIsTyping] = useState(true);
    const cardRef = useRef(null);
    const [cardRotate, setCardRotate] = useState({ x: 0, y: 0 });

    // Typewriter effect
    useEffect(() => {
        const tip = TIPS[tipIndex];
        let i = 0;
        setIsTyping(true);
        setDisplayText('');

        const typeInterval = setInterval(() => {
            if (i <= tip.length) {
                setDisplayText(tip.slice(0, i));
                i++;
            } else {
                setIsTyping(false);
                clearInterval(typeInterval);
                setTimeout(() => {
                    setTipIndex(prev => (prev + 1) % TIPS.length);
                }, 3000);
            }
        }, 40);

        return () => clearInterval(typeInterval);
    }, [tipIndex]);

    // 3D card tilt on mouse
    const handleMouseMove = (e) => {
        if (!cardRef.current) return;
        const rect = cardRef.current.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const x = (e.clientY - cy) / (rect.height / 2) * -8;
        const y = (e.clientX - cx) / (rect.width / 2) * 8;
        setCardRotate({ x, y });
    };

    const handleMouseLeave = () => {
        setCardRotate({ x: 0, y: 0 });
    };

    return (
        <div className="esh" onMouseMove={handleMouseMove} onMouseLeave={handleMouseLeave}>

            {/* Floating geometric shapes */}
            <div className="esh-geo">
                {[...Array(6)].map((_, i) => (
                    <div
                        key={i}
                        className={`esh-shape esh-shape-${i + 1}`}
                        style={{
                            '--delay': `${i * 0.8}s`,
                            '--dur': `${15 + i * 3}s`,
                        }}
                    />
                ))}
            </div>

            {/* Floating Icons */}
            {FLOATING_ICONS.map(({ Icon, x, y, size, delay, color }, i) => (
                <motion.div
                    key={i}
                    className="esh-float-icon"
                    style={{ left: x, top: y }}
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{
                        opacity: [0, 0.4, 0.2, 0.4],
                        scale: [0, 1, 0.8, 1],
                        y: [0, -15, 5, -10, 0],
                    }}
                    transition={{
                        delay: delay + 0.5,
                        duration: 6,
                        repeat: Infinity,
                        repeatType: 'reverse',
                        ease: 'easeInOut',
                    }}
                >
                    <Icon size={size} color={color} />
                </motion.div>
            ))}

            {/* Ring pulse */}
            <div className="esh-rings">
                <div className="esh-ring esh-ring-1" />
                <div className="esh-ring esh-ring-2" />
                <div className="esh-ring esh-ring-3" />
            </div>

            {/* Main Holographic Card */}
            <motion.div
                ref={cardRef}
                className="esh-card"
                style={{
                    rotateX: cardRotate.x,
                    rotateY: cardRotate.y,
                    transformPerspective: 1200,
                }}
                initial={{ opacity: 0, y: 60, scale: 0.8 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
            >
                <div className="esh-card-shine" />
                <div className="esh-card-border" />

                <motion.div
                    className="esh-icon-wrap"
                    animate={{
                        boxShadow: [
                            '0 0 30px rgba(139, 92, 246, 0.2)',
                            '0 0 60px rgba(139, 92, 246, 0.4)',
                            '0 0 30px rgba(139, 92, 246, 0.2)',
                        ],
                    }}
                    transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                >
                    <motion.div
                        animate={{ rotate: [0, 5, -5, 0] }}
                        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                    >
                        <FolderOpen size={40} strokeWidth={1.5} />
                    </motion.div>
                </motion.div>

                <motion.h2
                    className="esh-title"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5, duration: 0.8 }}
                >
                    Your Cinema Awaits
                </motion.h2>

                <motion.p
                    className="esh-subtitle"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.7, duration: 0.8 }}
                >
                    Point Zephyr to your video library and<br />
                    watch the magic unfold
                </motion.p>

                {/* Typewriter tip */}
                <motion.div
                    className="esh-tip"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 1.2 }}
                >
                    <div className="esh-tip-label">
                        <Zap size={10} />
                        <span>Quick Tip</span>
                    </div>
                    <div className="esh-tip-text">
                        {displayText}
                        <span className={`esh-cursor ${isTyping ? 'typing' : 'idle'}`}>|</span>
                    </div>
                </motion.div>

                {/* Steps */}
                <motion.div
                    className="esh-steps"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 1, duration: 0.8 }}
                >
                    {['Configure Path', 'Scan Library', 'Start Streaming'].map((step, i) => (
                        <motion.div
                            key={step}
                            className="esh-step"
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 1.2 + i * 0.15 }}
                        >
                            <div className="esh-step-num">{i + 1}</div>
                            <span>{step}</span>
                        </motion.div>
                    ))}
                </motion.div>
            </motion.div>

            {/* Bottom light beam */}
            <div className="esh-beam" />
        </div>
    );
}
