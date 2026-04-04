import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';

/**
 * SplitText — character-by-character reveal animation
 * Usage: <SplitText>Your Heading</SplitText>
 */
export default function SplitText({
    children,
    className = '',
    as: Tag = 'span',
    delay = 0,
    stagger = 0.03,
    duration = 0.5,
    once = true,
}) {
    const ref = useRef(null);
    const isInView = useInView(ref, { once, margin: '-50px' });

    const text = typeof children === 'string' ? children : String(children);
    const words = text.split(' ');

    return (
        <Tag ref={ref} className={className} style={{ display: 'inline' }}>
            {words.map((word, wi) => (
                <span key={wi} style={{ display: 'inline-block', whiteSpace: 'nowrap' }}>
                    {word.split('').map((char, ci) => {
                        const charIndex = words.slice(0, wi).join(' ').length + (wi > 0 ? 1 : 0) + ci;
                        return (
                            <motion.span
                                key={`${wi}-${ci}`}
                                style={{
                                    display: 'inline-block',
                                    willChange: 'transform',
                                }}
                                initial={{ y: '100%', opacity: 0 }}
                                animate={isInView ? { y: 0, opacity: 1 } : { y: '100%', opacity: 0 }}
                                transition={{
                                    delay: delay + charIndex * stagger,
                                    duration,
                                    ease: [0.16, 1, 0.3, 1],
                                }}
                            >
                                {char}
                            </motion.span>
                        );
                    })}
                    {wi < words.length - 1 && (
                        <span style={{ display: 'inline-block', width: '0.3em' }}>&nbsp;</span>
                    )}
                </span>
            ))}
        </Tag>
    );
}
