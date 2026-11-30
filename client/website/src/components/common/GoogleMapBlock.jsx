import React from 'react';
import { MapPin, ExternalLink } from 'lucide-react';
import { isGoogleMapsEmbedUrl, isValidExternalUrl } from '../../utils/urlValidator.js';

export const GoogleMapBlock = ({ url, address = '', className = '' }) => {
  if (!url) return null;

  const isEmbed = isGoogleMapsEmbedUrl(url);

  if (isEmbed) {
    return (
      <div className={`w-full overflow-hidden rounded-xl border border-slate-200 shadow-sm bg-slate-100 ${className}`}>
        <iframe
          src={url}
          title="Club Location Map"
          width="100%"
          height="320"
          style={{ border: 0 }}
          loading="lazy"
          allowFullScreen={false}
          referrerPolicy="no-referrer-when-downgrade"
          sandbox="allow-scripts allow-same-origin"
          className="w-full h-80"
        />
      </div>
    );
  }

  // Not an embed URL: render safe plain link if valid URL
  if (isValidExternalUrl(url)) {
    return (
      <div className={`p-4 bg-white rounded-xl border border-slate-200 shadow-sm flex items-center justify-between ${className}`}>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-navy-50 text-navy-900">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900">Find Us on Google Maps</div>
            {address && <div className="text-xs text-slate-500 mt-0.5">{address}</div>}
          </div>
        </div>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-navy-900 bg-navy-50 hover:bg-navy-100 transition-colors focus:outline-none focus:ring-2 focus:ring-navy-900"
        >
          <span>Open Map</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    );
  }

  return null;
};

export default GoogleMapBlock;
