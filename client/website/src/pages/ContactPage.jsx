import React from 'react';
import { MapPin, Phone, Mail, Clock, Shield } from 'lucide-react';
import { usePublicSettings } from '../services/publicQueries.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import EnquiryForm from '../components/enquiry/EnquiryForm.jsx';
import GoogleMapBlock from '../components/common/GoogleMapBlock.jsx';

export const ContactPage = () => {
  useDocumentTitle('Contact Us');
  const { data: settings } = usePublicSettings();

  const clubName = settings?.clubName || 'Club Management Software';
  const address = settings?.address;
  const phone = settings?.phone;
  const email = settings?.email;
  const officeInfo = settings?.officeInfo;
  const contactPerson = settings?.contactPerson;
  const googleMapsUrl = settings?.googleMapsUrl;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12">
      {/* Header */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold-100 text-gold-600 text-xs font-semibold uppercase tracking-wider">
          <Shield className="w-3.5 h-3.5" />
          <span>Connect With Our Team</span>
        </div>
        <h1 className="font-serif font-bold text-3xl sm:text-5xl text-navy-950 tracking-tight">
          Contact Us
        </h1>
        <p className="text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
          We welcome your inquiries regarding civic partnerships, membership applications, and community drives.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left Column: Office & Contact Information */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
            <h2 className="font-serif font-bold text-xl text-navy-950 border-b border-slate-100 pb-3">
              Office Information
            </h2>

            <div className="space-y-4 text-sm">
              {address && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-gold-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Address
                    </span>
                    <span className="text-slate-700 leading-snug">{address}</span>
                  </div>
                </div>
              )}

              {phone && (
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-gold-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Telephone
                    </span>
                    <a href={`tel:${phone}`} className="text-navy-900 font-semibold hover:underline">
                      {phone}
                    </a>
                  </div>
                </div>
              )}

              {email && (
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-gold-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Email
                    </span>
                    <a href={`mailto:${email}`} className="text-navy-900 font-semibold hover:underline">
                      {email}
                    </a>
                  </div>
                </div>
              )}

              {officeInfo && (
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-gold-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Office Timings
                    </span>
                    <span className="text-slate-700">{officeInfo}</span>
                  </div>
                </div>
              )}

              {contactPerson && (
                <div className="pt-2 border-t border-slate-100 text-xs text-slate-500">
                  Contact Officer: <strong className="text-slate-800">{contactPerson}</strong>
                </div>
              )}
            </div>
          </div>

          {/* Map Block */}
          {googleMapsUrl && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Location Map
              </h3>
              <GoogleMapBlock url={googleMapsUrl} address={address} />
            </div>
          )}
        </div>

        {/* Right Column: Public Enquiry Form */}
        <div className="lg:col-span-7">
          <EnquiryForm />
        </div>
      </div>
    </div>
  );
};

export default ContactPage;
