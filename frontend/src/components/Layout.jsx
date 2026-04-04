import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useState, useCallback } from 'react';
import { Home, Search, Star, Film, Play, Heart, Clock, Menu, X } from 'lucide-react';
import './Layout.css';

import { API_BASE } from '../lib/api';

export default function Layout() {
    const [searchQuery, setSearchQuery] = useState('');
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();

    const handleSearch = useCallback((e) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
            setIsMenuOpen(false);
        }
    }, [searchQuery, navigate]);

    const navItems = [
        { to: '/', icon: Home, label: 'Home' },
        { to: '/videos', icon: Play, label: 'Videos' },
        { to: '/stars', icon: Star, label: 'Stars' },
        { to: '/studios', icon: Film, label: 'Studios' },
        { to: '/favorites', icon: Heart, label: 'Favorites' },
        { to: '/history', icon: Clock, label: 'History' },
    ];

    return (
        <div className="app-layout">
            <header className="app-header">
                <div className="header-content">
                    <div className="logo">
                        <h1>Zephyr</h1>
                    </div>

                    <nav className="main-nav">
                        {navItems.map(({ to, icon: Icon, label }) => (
                            <NavLink
                                key={to}
                                to={to}
                                end={to === '/'}
                                className="nav-link"
                            >
                                <Icon size={18} />
                                <span>{label}</span>
                            </NavLink>
                        ))}
                    </nav>

                    <div className="header-actions">
                        <form onSubmit={handleSearch} className="search-form">
                            <input
                                type="text"
                                placeholder="Search videos..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="search-input"
                            />
                            <button type="submit" className="search-btn">
                                <Search size={16} />
                            </button>
                        </form>

                        <button
                            onClick={() => setIsMenuOpen(!isMenuOpen)}
                            className="menu-toggle"
                        >
                            {isMenuOpen ? <X size={20} /> : <Menu size={20} />}
                        </button>
                    </div>
                </div>
            </header>

            {isMenuOpen && (
                <div className="mobile-menu">
                    <div className="mobile-nav">
                        {navItems.map(({ to, icon: Icon, label }) => (
                            <NavLink
                                key={to}
                                to={to}
                                end={to === '/'}
                                className="mobile-nav-link"
                                onClick={() => setIsMenuOpen(false)}
                            >
                                <Icon size={20} />
                                <span>{label}</span>
                            </NavLink>
                        ))}
                    </div>
                </div>
            )}

            <main className="main-content">
                <Outlet />
            </main>
        </div>
    );
}
