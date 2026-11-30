import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../services/api.js';

const REFETCH_INTERVAL_MS = 60 * 1000;
const PULSE_DURATION_MS = 6000; // 2s per cycle * 3 cycles

const isReducedMotionPreferred = () => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

const stripTitlePrefix = (title = '') => title.replace(/^\(\d+\)\s*/, '');

export const useEnquiryCounts = ({ enableFetch = true } = {}) => {
  const { hasPermission } = useAuth();
  const canReadEnquiries = hasPermission('enquiries:read');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['enquiries', 'counts'],
    queryFn: async () => {
      const res = await api.get('/enquiries/counts');
      return res?.data?.data || { New: 0, 'In Progress': 0, Resolved: 0, Archived: 0, total: 0 };
    },
    enabled: canReadEnquiries && enableFetch,
    refetchInterval: REFETCH_INTERVAL_MS,
    refetchOnWindowFocus: true
  });

  const counts = data || { New: 0, 'In Progress': 0, Resolved: 0, Archived: 0, total: 0 };
  const newCount = canReadEnquiries ? (Number(counts.New) || 0) : 0;

  const prevCountRef = useRef(null);
  const [isPulsing, setIsPulsing] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);

  // Trigger pulse ONLY when New count increases after initial load (and reduced motion is off)
  useEffect(() => {
    if (!canReadEnquiries || data === undefined) return;

    if (prevCountRef.current === null) {
      prevCountRef.current = newCount;
      return;
    }

    if (newCount > prevCountRef.current) {
      prevCountRef.current = newCount;
      if (!isReducedMotionPreferred()) {
        setIsPulsing(true);
        setPulseKey((k) => k + 1);
      }
    } else if (newCount !== prevCountRef.current) {
      prevCountRef.current = newCount;
      if (newCount === 0) {
        setIsPulsing(false);
      }
    }
  }, [canReadEnquiries, data, newCount]);

  // Stop pulse state after 3 cycles (6s)
  useEffect(() => {
    if (!isPulsing) return undefined;
    const timer = setTimeout(() => {
      setIsPulsing(false);
    }, PULSE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [isPulsing, pulseKey]);

  // Prefix browser tab title with "(N) ..." while newCount > 0
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;

    const baseTitle = stripTitlePrefix(document.title || 'Admin Portal');
    if (canReadEnquiries && newCount > 0) {
      document.title = `(${newCount}) ${baseTitle}`;
    } else {
      document.title = baseTitle;
    }

    return () => {
      document.title = stripTitlePrefix(document.title);
    };
  }, [canReadEnquiries, newCount]);

  const shouldPulse = isPulsing && newCount > 0 && !isReducedMotionPreferred();

  return {
    counts,
    newCount,
    canReadEnquiries,
    shouldPulse,
    pulseKey,
    isLoading,
    isError,
    refetch
  };
};

export default useEnquiryCounts;
