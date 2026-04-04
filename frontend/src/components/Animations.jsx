import { useRef, useEffect, useCallback, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform, AnimatePresence } from 'framer-motion';

/* ═══════════════════════════════════════════════════════════════════════════
   AURORA BACKGROUND — Mouse-following gradient mesh
   ═══════════════════════════════════════════════════════════════════════════ */
export function AuroraBackground({ className = '' }) {
    const containerRef = useRef(null);
    const mouseX = useMotionValue(0.5);
    const mouseY = useMotionValue(0.5);
    const smoothX = useSpring(mouseX, { stiffness: 30, damping: 20 });
    const smoothY = useSpring(mouseY, { stiffness: 30, damping: 20 });

    useEffect(() => {
        const handleMove = (e) => {
            mouseX.set(e.clientX / window.innerWidth);
            mouseY.set(e.clientY / window.innerHeight);
        };
        window.addEventListener('mousemove', handleMove);
        return () => window.removeEventListener('mousemove', handleMove);
    }, [mouseX, mouseY]);

    const bg = useTransform(
        [smoothX, smoothY],
        ([x, y]) => `
            radial-gradient(800px circle at ${x * 100}% ${y * 100}%, rgba(139, 92, 246, 0.12), transparent 50%),
            radial-gradient(600px circle at ${(1 - x) * 100}% ${(1 - y) * 100}%, rgba(6, 182, 212, 0.08), transparent 50%),
            radial-gradient(500px circle at ${x * 60 + 20}% ${y * 60 + 20}%, rgba(244, 114, 182, 0.06), transparent 50%)
        `
    );

    return (
        <motion.div
            ref={containerRef}
            className={`aurora-bg ${className}`}
            style={{ background: bg }}
        />
    );
}

/* ═══════════════════════════════════════════════════════════════════════════
   FLOATING PARTICLES — Canvas-based particle system
   ═══════════════════════════════════════════════════════════════════════════ */
export function ParticleField({ count = 50, className = '' }) {
    const canvasRef = useRef(null);
    const particles = useRef([]);
    const animId = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        let w = 0, h = 0;

        const resize = () => {
            w = canvas.width = canvas.parentElement.offsetWidth;
            h = canvas.height = canvas.parentElement.offsetHeight;
        };
        resize();
        window.addEventListener('resize', resize);

        // Initialize particles
        particles.current = Array.from({ length: count }, () => ({
            x: Math.random() * w,
            y: Math.random() * h,
            vx: (Math.random() - 0.5) * 0.3,
            vy: (Math.random() - 0.5) * 0.3,
            r: Math.random() * 2 + 0.5,
            alpha: Math.random() * 0.4 + 0.1,
            pulse: Math.random() * Math.PI * 2,
        }));

        const draw = () => {
            ctx.clearRect(0, 0, w, h);
            for (const p of particles.current) {
                p.x += p.vx;
                p.y += p.vy;
                p.pulse += 0.01;
                if (p.x < 0) p.x = w;
                if (p.x > w) p.x = 0;
                if (p.y < 0) p.y = h;
                if (p.y > h) p.y = 0;

                const a = p.alpha * (0.5 + 0.5 * Math.sin(p.pulse));
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(139, 92, 246, ${a})`;
                ctx.fill();
            }

            // Draw connections
            for (let i = 0; i < particles.current.length; i++) {
                for (let j = i + 1; j < particles.current.length; j++) {
                    const a = particles.current[i];
                    const b = particles.current[j];
                    const dx = a.x - b.x;
                    const dy = a.y - b.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < 120) {
                        ctx.beginPath();
                        ctx.moveTo(a.x, a.y);
                        ctx.lineTo(b.x, b.y);
                        ctx.strokeStyle = `rgba(139, 92, 246, ${0.06 * (1 - dist / 120)})`;
                        ctx.lineWidth = 0.5;
                        ctx.stroke();
                    }
                }
            }

            animId.current = requestAnimationFrame(draw);
        };
        draw();

        return () => {
            cancelAnimationFrame(animId.current);
            window.removeEventListener('resize', resize);
        };
    }, [count]);

    return <canvas ref={canvasRef} className={`particle-field ${className}`} />;
}

/* ═══════════════════════════════════════════════════════════════════════════
   TEXT REVEAL — Character-by-character animation
   ═══════════════════════════════════════════════════════════════════════════ */
export function TextReveal({ text, className = '', delay = 0, tag: Tag = 'span', charDelay = 0.03 }) {
    const chars = text.split('');
    return (
        <Tag className={`text-reveal ${className}`}>
            {chars.map((char, i) => (
                <motion.span
                    key={i}
                    className="text-reveal-char"
                    initial={{ opacity: 0, y: 40, rotateX: -40 }}
                    animate={{ opacity: 1, y: 0, rotateX: 0 }}
                    transition={{
                        delay: delay + i * charDelay,
                        duration: 0.6,
                        ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{ display: 'inline-block', whiteSpace: char === ' ' ? 'pre' : 'normal' }}
                >
                    {char}
                </motion.span>
            ))}
        </Tag>
    );
}

/* ═══════════════════════════════════════════════════════════════════════════
   WORD REVEAL — Staggered word reveal
   ═══════════════════════════════════════════════════════════════════════════ */
export function WordReveal({ text, className = '', delay = 0, tag: Tag = 'span' }) {
    const words = text.split(' ');
    return (
        <Tag className={`word-reveal ${className}`} style={{ display: 'flex', flexWrap: 'wrap', gap: '0 0.35em' }}>
            {words.map((word, i) => (
                <span key={i} style={{ overflow: 'hidden', display: 'inline-block' }}>
                    <motion.span
                        style={{ display: 'inline-block' }}
                        initial={{ y: '110%' }}
                        animate={{ y: '0%' }}
                        transition={{
                            delay: delay + i * 0.08,
                            duration: 0.8,
                            ease: [0.16, 1, 0.3, 1],
                        }}
                    >
                        {word}
                    </motion.span>
                </span>
            ))}
        </Tag>
    );
}

/* ═══════════════════════════════════════════════════════════════════════════
   INFINITE MARQUEE — Scrolling text strip
   ═══════════════════════════════════════════════════════════════════════════ */
export function Marquee({ children, speed = 30, className = '' }) {
    return (
        <div className={`marquee ${className}`}>
            <motion.div
                className="marquee-inner"
                animate={{ x: ['0%', '-50%'] }}
                transition={{
                    x: { repeat: Infinity, repeatType: 'loop', duration: speed, ease: 'linear' },
                }}
            >
                {children}
                {children}
            </motion.div>
        </div>
    );
}

/* ═══════════════════════════════════════════════════════════════════════════
   SCROLL REVEAL — IntersectionObserver-based
   ═══════════════════════════════════════════════════════════════════════════ */
export function Reveal({
    children,
    direction = 'up',
    delay = 0,
    duration = 0.7,
    once = true,
    amount = 0.05,
    className = '',
    style,
}) {
    const ref = useRef(null);
    const [inView, setInView] = useState(false);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setInView(true);
                    if (once) observer.unobserve(el);
                } else if (!once) setInView(false);
            },
            { threshold: amount }
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, [amount, once]);

    const variants = {
        up: { hidden: { y: 60, opacity: 0 }, visible: { y: 0, opacity: 1 } },
        down: { hidden: { y: -60, opacity: 0 }, visible: { y: 0, opacity: 1 } },
        left: { hidden: { x: -60, opacity: 0 }, visible: { x: 0, opacity: 1 } },
        right: { hidden: { x: 60, opacity: 0 }, visible: { x: 0, opacity: 1 } },
        scale: { hidden: { scale: 0.8, opacity: 0 }, visible: { scale: 1, opacity: 1 } },
    };

    return (
        <motion.div
            ref={ref}
            className={className}
            style={style}
            initial="hidden"
            animate={inView ? 'visible' : 'hidden'}
            variants={variants[direction]}
            transition={{ duration, delay, ease: [0.16, 1, 0.3, 1] }}
        >
            {children}
        </motion.div>
    );
}

/* ═══════════════════════════════════════════════════════════════════════════
   3D TILT CARD
   ═══════════════════════════════════════════════════════════════════════════ */
export function TiltCard({ children, className = '', style, onClick, intensity = 10 }) {
    const ref = useRef(null);
    const rotateX = useMotionValue(0);
    const rotateY = useMotionValue(0);
    const springX = useSpring(rotateX, { stiffness: 200, damping: 20 });
    const springY = useSpring(rotateY, { stiffness: 200, damping: 20 });
    const shineX = useTransform(springY, [-intensity, intensity], [0, 100]);
    const shineY = useTransform(springX, [-intensity, intensity], [100, 0]);

    const handleMouse = (e) => {
        const el = ref.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const px = (e.clientX - rect.left - rect.width / 2) / (rect.width / 2);
        const py = (e.clientY - rect.top - rect.height / 2) / (rect.height / 2);
        rotateY.set(px * intensity);
        rotateX.set(-py * intensity);
    };

    const handleLeave = () => {
        rotateX.set(0);
        rotateY.set(0);
    };

    return (
        <motion.div
            ref={ref}
            className={className}
            style={{
                ...style,
                rotateX: springX,
                rotateY: springY,
                transformPerspective: 800,
                transformStyle: 'preserve-3d',
            }}
            onMouseMove={handleMouse}
            onMouseLeave={handleLeave}
            onClick={onClick}
        >
            {children}
            <motion.div
                className="tilt-shine"
                style={{
                    background: useTransform(
                        [shineX, shineY],
                        ([x, y]) => `radial-gradient(circle at ${x}% ${y}%, rgba(255,255,255,0.08) 0%, transparent 60%)`
                    ),
                }}
            />
        </motion.div>
    );
}

/* ═══════════════════════════════════════════════════════════════════════════
   ANIMATED COUNTER
   ═══════════════════════════════════════════════════════════════════════════ */
export function AnimatedCounter({ value, className = '', duration = 1.5 }) {
    const [count, setCount] = useState(0);
    const ref = useRef(null);
    const animated = useRef(false);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting && !animated.current) {
                    animated.current = true;
                    const start = Date.now();
                    const tick = () => {
                        const t = Math.min(1, (Date.now() - start) / (duration * 1000));
                        const eased = 1 - Math.pow(1 - t, 4);
                        setCount(Math.round(eased * value));
                        if (t < 1) requestAnimationFrame(tick);
                    };
                    tick();
                }
            },
            { threshold: 0.3 }
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, [value, duration]);

    return <span ref={ref} className={className}>{count}</span>;
}

/* ═══════════════════════════════════════════════════════════════════════════
   PAGE TRANSITION
   ═══════════════════════════════════════════════════════════════════════════ */
export function PageTransition({ children }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
            {children}
        </motion.div>
    );
}
