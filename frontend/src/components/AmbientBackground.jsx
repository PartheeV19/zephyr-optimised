import { useEffect, useRef } from 'react';
import './AmbientBackground.css';

/* ═══════════════════════════════════════════════════════════════════════════
   AMBIENT BACKGROUND — Cinematic living canvas with:
   - Mouse-reactive floating orbs 
   - Animated gradient mesh 
   - Shooting stars
   - Interactive particle constellation
   ═══════════════════════════════════════════════════════════════════════════ */

export default function AmbientBackground() {
    const canvasRef = useRef(null);
    const starsRef = useRef([]);
    const animRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d', { alpha: true });
        let w, h;

        const resize = () => {
            w = canvas.width = window.innerWidth;
            h = canvas.height = window.innerHeight;
        };
        resize();
        window.addEventListener('resize', resize);

        // Create shooting stars
        const createStar = () => ({
            x: Math.random() * w * 1.5 - w * 0.25,
            y: -20,
            length: 80 + Math.random() * 120,
            speed: 4 + Math.random() * 6,
            angle: Math.PI / 4 + (Math.random() - 0.5) * 0.2,
            alpha: 0.4 + Math.random() * 0.4,
            life: 0,
            maxLife: 100 + Math.random() * 80,
            active: false,
            delay: Math.random() * 1200, // randomized appearance
        });

        starsRef.current = Array.from({ length: 3 }, createStar);

        const draw = () => {
            ctx.clearRect(0, 0, w, h);

            // Draw shooting stars
            for (const star of starsRef.current) {
                if (star.delay > 0) {
                    star.delay--;
                    continue;
                }
                if (!star.active) star.active = true;

                star.life++;
                const progress = star.life / star.maxLife;
                const alpha = star.alpha * (progress < 0.2 ? progress * 5 : progress > 0.8 ? (1 - progress) * 5 : 1);

                const tx = star.x + Math.cos(star.angle) * star.speed * star.life;
                const ty = star.y + Math.sin(star.angle) * star.speed * star.life;
                const tx2 = tx - Math.cos(star.angle) * star.length;
                const ty2 = ty - Math.sin(star.angle) * star.length;

                const gradient = ctx.createLinearGradient(tx, ty, tx2, ty2);
                gradient.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
                gradient.addColorStop(0.5, `rgba(139, 92, 246, ${alpha * 0.5})`);
                gradient.addColorStop(1, 'transparent');

                ctx.beginPath();
                ctx.moveTo(tx, ty);
                ctx.lineTo(tx2, ty2);
                ctx.strokeStyle = gradient;
                ctx.lineWidth = 1.2;
                ctx.stroke();

                if (star.life >= star.maxLife) {
                    Object.assign(star, createStar());
                }
            }

            animRef.current = requestAnimationFrame(draw);
        };

        draw();

        return () => {
            cancelAnimationFrame(animRef.current);
            window.removeEventListener('resize', resize);
        };
    }, []);

    return (
        <>
            <div className="ambient-orbs">
                <div className="ambient-orb ambient-orb-1" />
                <div className="ambient-orb ambient-orb-2" />
                <div className="ambient-orb ambient-orb-3" />
            </div>
            <canvas ref={canvasRef} className="ambient-canvas" />
            <div className="ambient-grid-overlay" />
            <div className="ambient-vignette" />
        </>
    );
}
