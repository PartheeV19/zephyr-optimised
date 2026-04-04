import { createContext, useContext, useState, useCallback, useRef } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const idRef = useRef(0);

    const toast = useCallback((message, { type = 'default', duration = 2800, icon } = {}) => {
        const id = ++idRef.current;
        setToasts(prev => [...prev, { id, message, type, icon }]);
        setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== id));
        }, duration);
    }, []);

    const dismiss = useCallback((id) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    }, []);

    return (
        <ToastContext.Provider value={{ toast }}>
            {children}
            <ToastContainer toasts={toasts} dismiss={dismiss} />
        </ToastContext.Provider>
    );
}

export function useToast() {
    const ctx = useContext(ToastContext);
    if (!ctx) throw new Error('useToast must be used inside ToastProvider');
    return ctx;
}

// ─── Internal renderer ───────────────────────────────────────────────────────
import { AnimatePresence, motion } from 'framer-motion';

function ToastContainer({ toasts, dismiss }) {
    return (
        <div className="toast-stack" aria-live="polite">
            <AnimatePresence mode="popLayout">
                {toasts.map(t => (
                    <motion.div
                        key={t.id}
                        className={`toast toast--${t.type}`}
                        layout
                        initial={{ opacity: 0, y: 40, scale: 0.92 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 16, scale: 0.88 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                        onClick={() => dismiss(t.id)}
                    >
                        {t.icon && <span className="toast-icon">{t.icon}</span>}
                        <span className="toast-msg">{t.message}</span>
                    </motion.div>
                ))}
            </AnimatePresence>
        </div>
    );
}
