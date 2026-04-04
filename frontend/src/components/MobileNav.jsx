import { NavLink } from 'react-router-dom';
import { Home, Star, Play, Heart, Clock, Film, Search } from 'lucide-react';
import './MobileNav.css';

const navItems = [
    { to: '/', icon: Home, label: 'Home' },
    { to: '/search', icon: Search, label: 'Search' },
    { to: '/stars', icon: Star, label: 'Stars' },
    { to: '/videos', icon: Play, label: 'Videos' },
    { to: '/studios', icon: Film, label: 'Studios' },
    { to: '/favorites', icon: Heart, label: 'Favorites' },
    { to: '/history', icon: Clock, label: 'History' },
];

export default function MobileNav() {
    return (
        <nav className="mobile-nav" aria-label="Mobile navigation">
            {navItems.map(({ to, icon: Icon, label }) => (
                <NavLink
                    key={to}
                    to={to}
                    end={to === '/'}
                    className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}
                >
                    <Icon size={22} className="mobile-nav-icon" />
                    <span className="mobile-nav-label">{label}</span>
                </NavLink>
            ))}
        </nav>
    );
}
