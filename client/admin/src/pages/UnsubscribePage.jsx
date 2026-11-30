import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, MailX } from 'lucide-react';
import api from '../services/api.js';

export const UnsubscribePage = () => {
  const [status, setStatus] = useState('loading'); // loading | success | error
  const [message, setMessage] = useState('');

  useEffect(() => {
    let mounted = true;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token')?.trim() || '';

    if (!token) {
      setStatus('error');
      setMessage('Invalid or missing unsubscribe link.');
      return () => {
        mounted = false;
      };
    }

    api
      .post('/public/unsubscribe', { token })
      .then((res) => {
        if (!mounted) return;
        setStatus('success');
        setMessage(
          res.data?.message || 'You have been unsubscribed from subscription reminder emails.'
        );
      })
      .catch((err) => {
        if (!mounted) return;
        setStatus('error');
        setMessage(err.message || 'This unsubscribe link is invalid or has been tampered with.');
      });

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-sm p-6 sm:p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center mx-auto">
          <MailX className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-semibold text-slate-900">Reminder Email Preferences</h1>

        {status === 'loading' && (
          <p className="text-xs text-slate-500">Updating your email preferences...</p>
        )}

        {status === 'success' && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg flex items-start gap-2.5 text-left text-xs text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{message}</span>
          </div>
        )}

        {status === 'error' && (
          <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-left text-xs text-red-800">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{message}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default UnsubscribePage;
