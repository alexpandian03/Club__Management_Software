import { useEffect } from 'react';
import { usePublicSettings } from '../services/publicQueries.js';

export const useDocumentTitle = (title) => {
  const { data: settings } = usePublicSettings();
  const clubName = settings?.clubName || 'Club Management Software';
  const logoUrl = settings?.logoUrl;

  useEffect(() => {
    const prevTitle = document.title;
    if (title) {
      document.title = `${clubName} | ${title}`;
    } else {
      document.title = clubName;
    }

    return () => {
      document.title = prevTitle;
    };
  }, [title, clubName]);

  // Sync browser tab favicon with Official Club Emblem / Crest
  useEffect(() => {
    if (!logoUrl || typeof document === 'undefined') return;
    let link = document.querySelector("link[rel~='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = logoUrl;
  }, [logoUrl]);
};

export default useDocumentTitle;
