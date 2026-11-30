import React from 'react';
import { Shield, MapPin, Phone, Mail, Clock, User, Globe } from 'lucide-react';
import { usePublicSettings } from '../services/publicQueries.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import GoogleMapBlock from '../components/common/GoogleMapBlock.jsx';
import ErrorState from '../components/common/ErrorState.jsx';
import { DetailSkeleton } from '../components/common/LoadingSkeleton.jsx';

export const AboutPage = () => {
  useDocumentTitle('About Us');
  const { data: settings, isLoading, isError, refetch } = usePublicSettings();

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <DetailSkeleton />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <ErrorState onRetry={refetch} />
      </div>
    );
  }

  const clubName = settings?.clubName || 'Club Management Software';
  const motto = settings?.motto || 'Service Above Self • We Serve';
  const address = settings?.address;
  const phone = settings?.phone;
  const email = settings?.email;
  const officeInfo = settings?.officeInfo;
  const contactPerson = settings?.contactPerson;
  const websiteUrl = settings?.websiteUrl;
  const googleMapsUrl = settings?.googleMapsUrl;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12">
      {/* Page Header */}
      <div className="text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold-100 text-gold-600 text-xs font-semibold uppercase tracking-wider">
          <Shield className="w-3.5 h-3.5" />
          <span>About Our Organization</span>
        </div>
        <h1 className="font-serif font-bold text-3xl sm:text-5xl text-navy-950 tracking-tight">
          {clubName}
        </h1>
        <p className="text-lg text-slate-600 italic max-w-2xl mx-auto">
          &ldquo;{motto}&rdquo;
        </p>
      </div>

      {/* Leadership & Contact Person Card */}
      {contactPerson && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 flex items-start gap-4">
          <div className="p-3 rounded-xl bg-navy-50 text-navy-900 shrink-0">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-serif font-bold text-lg text-navy-950 mb-1">
              Club Leadership & Point of Contact
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              For administrative inquiries, governance, or partnership proposals, please reach out to our primary contact officer:
            </p>
            <div className="mt-3 text-sm font-semibold text-navy-950">
              {contactPerson}
            </div>
          </div>
        </div>
      )}

      {/* Office & Administrative Information */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        <h2 className="font-serif font-bold text-xl text-navy-950 border-b border-slate-100 pb-3">
          Office & Location Details
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {address && (
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-gold-500 shrink-0 mt-0.5" />
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Headquarters
                </span>
                <span className="text-sm text-slate-700 leading-snug">{address}</span>
              </div>
            </div>
          )}

          {officeInfo && (
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-gold-500 shrink-0 mt-0.5" />
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Operating Hours
                </span>
                <span className="text-sm text-slate-700">{officeInfo}</span>
              </div>
            </div>
          )}

          {phone && (
            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-gold-500 shrink-0 mt-0.5" />
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Phone
                </span>
                <a href={`tel:${phone}`} className="text-sm text-navy-900 font-medium hover:underline">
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
                <a href={`mailto:${email}`} className="text-sm text-navy-900 font-medium hover:underline">
                  {email}
                </a>
              </div>
            </div>
          )}

          {websiteUrl && (
            <div className="flex items-start gap-3 sm:col-span-2">
              <Globe className="w-5 h-5 text-gold-500 shrink-0 mt-0.5" />
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Official Website
                </span>
                <a
                  href={websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-navy-900 font-medium hover:underline"
                >
                  {websiteUrl}
                </a>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Google Map Embed */}
      {googleMapsUrl && (
        <div className="space-y-3">
          <h2 className="font-serif font-bold text-xl text-navy-950">
            Interactive Map & Directions
          </h2>
          <GoogleMapBlock url={googleMapsUrl} address={address} />
        </div>
      )}
    </div>
  );
};

export default AboutPage;
