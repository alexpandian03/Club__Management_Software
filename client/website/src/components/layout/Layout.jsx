import React from 'react';
import { Outlet } from 'react-router-dom';
import Header from './Header.jsx';
import Footer from './Footer.jsx';

export const Layout = () => {
  return (
    <div className="min-h-screen flex flex-col bg-canvas text-slate-900 font-sans selection:bg-gold-500/20 selection:text-navy-950">
      {/* Accessibility Skip-to-content Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2.5 focus:bg-navy-900 focus:text-white focus:rounded-lg focus:shadow-xl focus:ring-2 focus:ring-gold-500 focus:outline-none text-sm font-semibold"
      >
        Skip to main content
      </a>

      {/* Main Header */}
      <Header />

      {/* Page Content Landmark */}
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>

      {/* Main Footer */}
      <Footer />
    </div>
  );
};

export default Layout;
