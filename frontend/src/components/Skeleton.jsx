import './Skeleton.css';

/**
 * Skeleton shimmer block — replaces spinners with layout-aware placeholders.
 * 
 * Usage:
 *   <Skeleton width="100%" height={200} radius={24} />
 *   <Skeleton circle size={120} />
 *   <SkeletonGrid count={12} />            // video grid skeleton
 *   <SkeletonStarGrid count={16} />        // stars page skeleton
 */

export function Skeleton({ width = '100%', height = 20, radius = 8, circle = false, size, className = '' }) {
    const style = circle
        ? { width: size || height, height: size || height, borderRadius: '50%' }
        : { width, height, borderRadius: radius };

    return <div className={`skeleton ${className}`} style={style} />;
}

export function SkeletonText({ lines = 3, widths = [], gap = 8 }) {
    const defaultWidths = ['100%', '90%', '70%', '85%', '60%'];
    return (
        <div className="skeleton-text" style={{ gap }}>
            {Array.from({ length: lines }, (_, i) => (
                <Skeleton
                    key={i}
                    width={widths[i] || defaultWidths[i % defaultWidths.length]}
                    height={12}
                    radius={6}
                />
            ))}
        </div>
    );
}

/* Video grid skeleton — replaces spinner on Home, ActorDetail */
export function SkeletonGrid({ count = 12 }) {
    return (
        <div className="video-grid">
            {Array.from({ length: count }, (_, i) => (
                <div key={i} className="skeleton-card">
                    <Skeleton height={0} className="skeleton-card-thumb" radius={20} />
                    <div className="skeleton-card-info">
                        <Skeleton width="80%" height={14} radius={6} />
                        <Skeleton width="50%" height={10} radius={6} />
                    </div>
                </div>
            ))}
        </div>
    );
}

/* Stars page skeleton */
export function SkeletonStarGrid({ count = 16 }) {
    return (
        <div className="stars-grid">
            {Array.from({ length: count }, (_, i) => (
                <div key={i} className="skeleton-star-tile">
                    <Skeleton height={0} className="skeleton-star-img" radius={20} />
                    <div className="skeleton-star-info">
                        <Skeleton width="70%" height={12} radius={6} />
                        <Skeleton width="40%" height={10} radius={6} />
                    </div>
                </div>
            ))}
        </div>
    );
}
