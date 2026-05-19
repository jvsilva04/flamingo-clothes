import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Logo from './Logo';
import { useCart } from '../context/CartContext';

export default function Navbar() {
  const { count, setOpen } = useCart();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchVal, setSearchVal] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handler);
    return () => window.removeEventListener('scroll', handler);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchVal.trim()) {
      navigate(`/?search=${encodeURIComponent(searchVal.trim())}`);
      setSearchOpen(false);
      setSearchVal('');
    }
  };

  return (
    <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? 'bg-primary-900 shadow-lg' : 'bg-primary-900'}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex-shrink-0">
            <Logo light size="sm" />
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-8">
            <Link
              to="/"
              className="text-cream-200 hover:text-cream-50 text-sm font-sans font-medium tracking-wide transition-colors"
            >
              Home
            </Link>
            <button
              onClick={() => document.getElementById('footer')?.scrollIntoView({ behavior: 'smooth' })}
              className="text-cream-200 hover:text-cream-50 text-sm font-sans font-medium tracking-wide transition-colors"
            >
              Contact
            </button>
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            {/* Search toggle */}
            {searchOpen ? (
              <form onSubmit={handleSearch} className="flex items-center gap-2">
                <input
                  autoFocus
                  value={searchVal}
                  onChange={e => setSearchVal(e.target.value)}
                  placeholder="Buscar..."
                  className="bg-white/15 text-cream-50 placeholder-cream-400 border border-cream-500/40 rounded px-3 py-1.5 text-sm w-44 focus:outline-none focus:bg-white/20"
                />
                <button type="button" onClick={() => setSearchOpen(false)} className="text-cream-300 hover:text-cream-50 p-1">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
                </button>
              </form>
            ) : (
              <button onClick={() => setSearchOpen(true)} className="text-cream-200 hover:text-cream-50 p-2 transition-colors">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
                </svg>
              </button>
            )}

            {/* Cart button */}
            <button
              onClick={() => setOpen(true)}
              className="relative text-cream-200 hover:text-cream-50 p-2 transition-colors"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
                <line x1="3" y1="6" x2="21" y2="6"/>
                <path d="M16 10a4 4 0 01-8 0"/>
              </svg>
              {count > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-cream-600 text-white text-xs w-4 h-4 rounded-full flex items-center justify-center font-bold leading-none">
                  {count > 9 ? '9+' : count}
                </span>
              )}
            </button>

            {/* Mobile menu */}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="md:hidden text-cream-200 hover:text-cream-50 p-2 transition-colors"
            >
              {menuOpen ? (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
              )}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="md:hidden border-t border-primary-700 py-4 space-y-1">
            <Link
              to="/"
              onClick={() => setMenuOpen(false)}
              className="block px-2 py-2.5 text-cream-200 hover:text-cream-50 text-sm font-medium"
            >
              Home
            </Link>
            <button
              onClick={() => {
                setMenuOpen(false);
                document.getElementById('footer')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="block w-full text-left px-2 py-2.5 text-cream-200 hover:text-cream-50 text-sm font-medium"
            >
              Contact
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
