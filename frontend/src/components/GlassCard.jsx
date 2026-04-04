import './GlassCard.css';

export default function GlassCard({
    icon,
    iconColor = 'violet',
    title,
    subtitle,
    badge,
    onClick,
    children,
    className = '',
    style,
}) {
    return (
        <div
            className={`glass-card ${className}`}
            onClick={onClick}
            style={style}
        >
            {badge && <span className="glass-card-badge">{badge}</span>}
            {icon && (
                <div className={`glass-card-icon ${iconColor}`}>
                    {icon}
                </div>
            )}
            {title && <h3 className="glass-card-title">{title}</h3>}
            {subtitle && <p className="glass-card-subtitle">{subtitle}</p>}
            {children}
        </div>
    );
}
