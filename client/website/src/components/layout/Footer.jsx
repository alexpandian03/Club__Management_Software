import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, Clock, User, ExternalLink, ChevronDown } from 'lucide-react';
import { usePublicSettings, usePublicPages } from '../../services/publicQueries.js';
import { sanitizeSocialLink } from '../../utils/urlValidator.js';

export const Footer = () => {
  const { data: settings } = usePublicSettings();
  const { data: publishedPages = [] } = usePublicPages();
  const [moreOpen, setMoreOpen] = useState(false);
  const currentYear = new Date().getFullYear();

  const clubName = settings?.clubName || 'Club Management Software';
  const logoUrl = settings?.logoUrl;
  const motto = settings?.motto || 'Service Above Self • We Serve';
  const address = settings?.address;
  const phone = settings?.phone;
  const email = settings?.email;
  const officeInfo = settings?.officeInfo;
  const contactPerson = settings?.contactPerson;

  // Social Links mapping with HTTPS validation
  const socialConfig = [
    { key: 'facebook', label: 'Facebook' },
    { key: 'instagram', label: 'Instagram' },
    { key: 'linkedin', label: 'LinkedIn' },
    { key: 'youtube', label: 'YouTube' },
    { key: 'twitter', label: 'Twitter / X' }
  ];

  const validSocialLinks = socialConfig
    .map(({ key, label }) => {
      const raw = settings?.socialLinks?.[key];
      const safe = sanitizeSocialLink(raw);
      return safe ? { label, url: safe } : null;
    })
    .filter(Boolean);

  return (
    <footer className="bg-navy-950 text-slate-300 border-t border-navy-900 mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
          {/* Club Identity */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              {logoUrl && (
                <img
                  src={logoUrl}
                  alt={`${clubName} Logo`}
                  className="w-9 h-9 object-contain rounded-md bg-white/95 p-0.5 shrink-0"
                  width="36"
                  height="36"
                />
              )}
              <h2 className="font-serif font-bold text-xl text-white tracking-tight">
                {clubName}
              </h2>
            </div>
            <p className="text-sm text-slate-400 italic leading-relaxed">
              &ldquo;{motto}&rdquo;
            </p>
            {contactPerson && (
              <div className="flex items-center gap-2 text-xs text-slate-300 pt-2">
                <User className="w-4 h-4 text-gold-500 shrink-0" />
                <span>Contact Person: <strong className="text-white font-medium">{contactPerson}</strong></span>
              </div>
            )}
          </div>

          {/* Quick Links */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-gold-500">
              Navigation
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/" className="hover:text-white transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/projects" className="hover:text-white transition-colors">
                  Community Projects
                </Link>
              </li>
              <li>
                <Link to="/meetings" className="hover:text-white transition-colors">
                  Club Meetings
                </Link>
              </li>
              <li>
                <Link to="/members" className="hover:text-white transition-colors">
                  Member Directory
                </Link>
              </li>
              <li>
                <Link to="/news" className="hover:text-white transition-colors">
                  News & Announcements
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition-colors">
                  Contact & Enquiries
                </Link>
              </li>
              {publishedPages.length > 0 && (
                <li className="pt-1">
                  <button
                    type="button"
                    onClick={() => setMoreOpen((prev) => !prev)}
                    aria-expanded={moreOpen}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-200 hover:text-white transition-colors focus:outline-none focus:ring-2 focus:ring-gold-500 rounded"
                  >
                    <span>More</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${moreOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {moreOpen && (
                    <ul className="mt-2 ml-3 pl-3 border-l border-navy-800 space-y-1.5">
                      {publishedPages.map((p) => (
                        <li key={p._id || p.slug}>
                          <Link
                            to={`/pages/${p.slug}`}
                            onClick={() => setMoreOpen(false)}
                            className="text-slate-300 hover:text-white transition-colors block"
                          >
                            {p.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              )}
            </ul>
          </div>

          {/* Office & Contact Details */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-gold-500">
              Get in Touch
            </h3>
            <div className="space-y-3 text-sm">
              {address && (
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-gold-500 shrink-0 mt-0.5" />
                  <span className="text-slate-300 leading-snug">{address}</span>
                </div>
              )}
              {phone && (
                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-gold-500 shrink-0" />
                  <a href={`tel:${phone}`} className="hover:text-white transition-colors">
                    {phone}
                  </a>
                </div>
              )}
              {email && (
                <div className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-gold-500 shrink-0" />
                  <a href={`mailto:${email}`} className="hover:text-white transition-colors">
                    {email}
                  </a>
                </div>
              )}
              {officeInfo && (
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-gold-500 shrink-0 mt-0.5" />
                  <span className="text-slate-300">{officeInfo}</span>
                </div>
              )}
            </div>

            {/* Social Links */}
            {validSocialLinks.length > 0 && (
              <div className="pt-2">
                <div className="text-xs font-medium text-slate-400 mb-2">Connect with us:</div>
                <div className="flex flex-wrap gap-2">
                  {validSocialLinks.map((s) => (
                    <a
                      key={s.label}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-navy-900 hover:bg-navy-800 text-xs text-slate-200 hover:text-white transition-colors border border-navy-800 focus:outline-none focus:ring-2 focus:ring-gold-500"
                    >
                      <span>{s.label}</span>
                      <ExternalLink className="w-3 h-3 text-slate-400" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Bar & Copyright */}
        <div className="border-t border-navy-900 mt-12 pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <p>
            &copy; {currentYear} {clubName}. All rights reserved.
          </p>
          <div className="text-slate-500 text-center sm:text-right">
            Dedicated to community service and fellowship.
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
