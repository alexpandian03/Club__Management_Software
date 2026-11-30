import React, { useState } from 'react';
import { Send, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { useSubmitEnquiry } from '../../services/publicQueries.js';

export const EnquiryForm = ({ className = '' }) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: ''
  });
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState('');
  const [apiError, setApiError] = useState('');

  const submitMutation = useSubmitEnquiry();

  const validate = () => {
    const newErrors = {};
    const name = formData.name.trim();
    const email = formData.email.trim();
    const phone = formData.phone.trim();
    const subject = formData.subject.trim();
    const message = formData.message.trim();

    if (!name) {
      newErrors.name = 'Name is required.';
    } else if (name.length > 60) {
      newErrors.name = 'Name cannot exceed 60 characters.';
    }

    if (!email) {
      newErrors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = 'Please provide a valid email address.';
    }

    if (phone && phone.length > 30) {
      newErrors.phone = 'Phone number cannot exceed 30 characters.';
    }

    if (!subject) {
      newErrors.subject = 'Subject is required.';
    } else if (subject.length > 100) {
      newErrors.subject = 'Subject cannot exceed 100 characters.';
    }

    if (!message) {
      newErrors.message = 'Message is required.';
    } else if (message.length > 1000) {
      newErrors.message = 'Message cannot exceed 1000 characters.';
    }

    return newErrors;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (apiError) setApiError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccessMessage('');
    setApiError('');

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const payload = {
      name: formData.name.trim(),
      email: formData.email.trim().toLowerCase(),
      phone: formData.phone.trim(),
      subject: formData.subject.trim(),
      message: formData.message.trim(),
      website_hp: honeypot
    };

    try {
      const res = await submitMutation.mutateAsync(payload);
      setSuccessMessage(res?.message || 'Thank you! Your enquiry has been submitted successfully.');
      // Clear form on success; do not echo back data
      setFormData({
        name: '',
        email: '',
        phone: '',
        subject: '',
        message: ''
      });
      setHoneypot('');
      setErrors({});
    } catch (err) {
      if (err.status === 429 || err.code === 'RATE_LIMITED') {
        setApiError('Too many requests, please try again in a few minutes.');
      } else if (err.status === 400 && err.details) {
        setErrors(err.details);
      } else {
        setApiError(err.message || 'Unable to submit enquiry at this time. Please try again.');
      }
      // Note: formData remains preserved on error so visitor can retry
    }
  };

  return (
    <div className={`bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 ${className}`}>
      <h3 className="font-serif font-bold text-xl sm:text-2xl text-navy-950 mb-2">
        Send Us a Message
      </h3>
      <p className="text-sm text-slate-600 mb-6 leading-relaxed">
        Have questions about our initiatives, membership, or upcoming events? Fill out the form below and our team will get back to you.
      </p>

      {successMessage && (
        <div
          role="status"
          className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3"
        >
          <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="text-sm text-emerald-900 font-medium">{successMessage}</div>
        </div>
      )}

      {apiError && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="text-sm text-red-900 font-medium">{apiError}</div>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Anti-spam Honeypot: strictly hidden from users and non-focusable */}
        <div
          aria-hidden="true"
          style={{
            opacity: 0,
            position: 'absolute',
            top: 0,
            left: 0,
            height: 0,
            width: 0,
            zIndex: -1,
            pointerEvents: 'none'
          }}
        >
          <label htmlFor="website_hp">Leave this field blank</label>
          <input
            id="website_hp"
            type="text"
            name="website_hp"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Full Name */}
          <div>
            <label htmlFor="enquiry-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Your Name <span className="text-red-500">*</span>
            </label>
            <input
              id="enquiry-name"
              name="name"
              type="text"
              required
              maxLength={60}
              value={formData.name}
              onChange={handleChange}
              disabled={submitMutation.isPending}
              placeholder="e.g. Deepak Sharma"
              className={`w-full px-3.5 py-2 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-navy-900 ${
                errors.name ? 'border-red-500 focus:ring-red-500' : 'border-slate-300'
              }`}
            />
            {errors.name && <p className="text-xs text-red-600 mt-1 font-medium">{errors.name}</p>}
          </div>

          {/* Email */}
          <div>
            <label htmlFor="enquiry-email" className="block text-xs font-semibold text-slate-700 mb-1">
              Email Address <span className="text-red-500">*</span>
            </label>
            <input
              id="enquiry-email"
              name="email"
              type="email"
              required
              value={formData.email}
              onChange={handleChange}
              disabled={submitMutation.isPending}
              placeholder="name@example.com"
              className={`w-full px-3.5 py-2 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-navy-900 ${
                errors.email ? 'border-red-500 focus:ring-red-500' : 'border-slate-300'
              }`}
            />
            {errors.email && <p className="text-xs text-red-600 mt-1 font-medium">{errors.email}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Phone (Optional) */}
          <div>
            <label htmlFor="enquiry-phone" className="block text-xs font-semibold text-slate-700 mb-1">
              Phone Number <span className="text-xs font-normal text-slate-500">(Optional)</span>
            </label>
            <input
              id="enquiry-phone"
              name="phone"
              type="tel"
              maxLength={30}
              value={formData.phone}
              onChange={handleChange}
              disabled={submitMutation.isPending}
              placeholder="+91 98765 43210"
              className={`w-full px-3.5 py-2 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-navy-900 ${
                errors.phone ? 'border-red-500 focus:ring-red-500' : 'border-slate-300'
              }`}
            />
            {errors.phone && <p className="text-xs text-red-600 mt-1 font-medium">{errors.phone}</p>}
          </div>

          {/* Subject */}
          <div>
            <label htmlFor="enquiry-subject" className="block text-xs font-semibold text-slate-700 mb-1">
              Subject <span className="text-red-500">*</span>
            </label>
            <input
              id="enquiry-subject"
              name="subject"
              type="text"
              required
              maxLength={100}
              value={formData.subject}
              onChange={handleChange}
              disabled={submitMutation.isPending}
              placeholder="e.g. Membership Application"
              className={`w-full px-3.5 py-2 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-navy-900 ${
                errors.subject ? 'border-red-500 focus:ring-red-500' : 'border-slate-300'
              }`}
            />
            {errors.subject && <p className="text-xs text-red-600 mt-1 font-medium">{errors.subject}</p>}
          </div>
        </div>

        {/* Message */}
        <div>
          <label htmlFor="enquiry-message" className="block text-xs font-semibold text-slate-700 mb-1">
            Message <span className="text-red-500">*</span>
          </label>
          <textarea
            id="enquiry-message"
            name="message"
            required
            rows={5}
            maxLength={1000}
            value={formData.message}
            onChange={handleChange}
            disabled={submitMutation.isPending}
            placeholder="Write your message here (up to 1,000 characters)..."
            className={`w-full px-3.5 py-2 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-navy-900 resize-y ${
              errors.message ? 'border-red-500 focus:ring-red-500' : 'border-slate-300'
            }`}
          />
          <div className="flex justify-between items-center mt-1">
            {errors.message ? (
              <p className="text-xs text-red-600 font-medium">{errors.message}</p>
            ) : (
              <span />
            )}
            <span className="text-xs text-slate-400">
              {formData.message.length} / 1000
            </span>
          </div>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={submitMutation.isPending}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-xs focus:outline-none focus:ring-2 focus:ring-navy-900 focus:ring-offset-2"
        >
          {submitMutation.isPending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Sending Message...</span>
            </>
          ) : (
            <>
              <Send className="w-4 h-4 text-gold-500" />
              <span>Submit Enquiry</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};

export default EnquiryForm;
