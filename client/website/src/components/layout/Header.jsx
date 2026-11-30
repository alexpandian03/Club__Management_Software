import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { Menu, X, Shield, ChevronDown } from 'lucide-react';
import { usePublicSettings, usePublicPages } from '../../services/publicQueries.js';

export const Header = () => {
  const { data: settings } = usePublicSettings();
  const { data: publishedPages = [] } = usePublicPages();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pagesDropdownOpen, setPagesDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setPagesDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const clubName = settings?.clubName || 'Club Management Software';
  const logoUrl = settings?.logoUrl;

  const navLinks = [
    { label: 'Home', to: '/' },
    { label: 'About', to: '/about' },
    { label: 'Projects', to: '/projects' },
    { label: 'Meetings', to: '/meetings' },
    { label: 'Members', to: '/members' },
    { label: 'News', to: '/news' },
    { label: 'Contact', to: '/contact' }
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20">
          {/* Brand Logo & Name */}
          <Link
            to="/"
            className="flex items-center gap-3 focus:outline-none focus:ring-2 focus:ring-navy-900 rounded-lg p-1"
          >
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={`${clubName} Logo`}
                className="w-10 h-10 object-contain rounded-md"
                width="40"
                height="40"
              />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-navy-900 flex items-center justify-center text-gold-500 font-bold shadow-xs">
                <Shield className="w-6 h-6" />
              </div>
            )}
            <span className="font-serif font-bold text-lg sm:text-xl text-navy-950 tracking-tight line-clamp-1">
              {clubName}
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Main Navigation" className="hidden md:flex items-center gap-1 lg:gap-2">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-lg text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-navy-900 ${
                    isActive
                      ? 'text-navy-950 font-semibold bg-slate-100/80 border-b-2 border-gold-500 rounded-b-none'
                      : 'text-slate-600 hover:text-navy-950 hover:bg-slate-50'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}

            {publishedPages.length > 0 && (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setPagesDropdownOpen((o) => !o)}
                  aria-expanded={pagesDropdownOpen}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:text-navy-950 hover:bg-slate-50 transition-colors focus:outline-none focus:ring-2 focus:ring-navy-900"
                >
                  <span>More</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${pagesDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
                {pagesDropdownOpen && (
                  <div className="absolute right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-50">
                    {publishedPages.map((p) => (
                      <NavLink
                        key={p._id || p.slug}
                        to={`/pages/${p.slug}`}
                        onClick={() => setPagesDropdownOpen(false)}
                        className={({ isActive }) =>
                          `block px-4 py-2 text-sm transition-colors ${
                            isActive
                              ? 'bg-slate-100 text-navy-950 font-semibold'
                              : 'text-slate-700 hover:bg-slate-50 hover:text-navy-950'
                          }`
                        }
                      >
                        {p.title}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            )}
          </nav>

          {/* Mobile Menu Button */}
          <div className="flex md:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
              aria-label={mobileMenuOpen ? 'Close main menu' : 'Open main menu'}
              className="p-2 rounded-lg text-slate-700 hover:text-navy-950 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-navy-900"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <nav
          id="mobile-navigation"
          aria-label="Mobile Navigation"
          className="md:hidden border-t border-slate-200 bg-white px-4 pt-2 pb-4 space-y-1 shadow-lg"
        >
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `block px-3 py-2.5 rounded-lg text-base font-medium transition-colors ${
                  isActive
                    ? 'text-navy-950 font-semibold bg-slate-100'
                    : 'text-slate-600 hover:text-navy-950 hover:bg-slate-50'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}

          {publishedPages.length > 0 && (
            <div className="pt-2 mt-2 border-t border-slate-100 space-y-1">
              <span className="block px-3 py-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Pages
              </span>
              {publishedPages.map((p) => (
                <NavLink
                  key={p._id || p.slug}
                  to={`/pages/${p.slug}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `block px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'text-navy-950 font-semibold bg-slate-100'
                        : 'text-slate-600 hover:text-navy-950 hover:bg-slate-50'
                    }`
                  }
                >
                  {p.title}
                </NavLink>
              ))}
            </div>
          )}
        </nav>
      )}
    </header>
  );
};

export default Header;
