import React, { useState, useEffect } from 'react';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import RichTextEditor from '../../components/common/RichTextEditor.jsx';
import SponsorsBuilder from '../../components/common/SponsorsBuilder.jsx';
import GuestsBuilder from '../../components/common/GuestsBuilder.jsx';
import MultiMediaUpload from '../../components/common/MultiMediaUpload.jsx';
import api from '../../services/api.js';

export const MeetingFormModal = ({
  isOpen,
  onClose,
  meeting = null,
  onSuccess
}) => {
  const isEditing = Boolean(meeting?._id);

  const getInitialState = (m) => {
    if (m && m._id) {
      return {
        title: m.title || '',
        meetingType: m.meetingType || 'Regular',
        meetingDate: m.meetingDate ? new Date(m.meetingDate).toISOString().slice(0, 10) : '',
        startTime: m.startTime || '',
        endTime: m.endTime || '',
        venue: m.venue || '',
        description: m.description || '',
        minutesOfMeeting: m.minutesOfMeeting || '',
        guests: Array.isArray(m.guests) ? m.guests : [],
        specialGuests: Array.isArray(m.specialGuests) ? m.specialGuests : [],
        sponsors: Array.isArray(m.sponsors) ? m.sponsors : [],
        photos: Array.isArray(m.photos) ? m.photos : [],
        documents: Array.isArray(m.documents) ? m.documents : [],
        isApprovedForWebsite: Boolean(m.isApprovedForWebsite)
      };
    }
    return {
      title: '',
      meetingType: 'Regular',
      meetingDate: new Date().toISOString().slice(0, 10),
      startTime: '19:00',
      endTime: '20:30',
      venue: '',
      description: '',
      minutesOfMeeting: '',
      guests: [],
      specialGuests: [],
      sponsors: [],
      photos: [],
      documents: [],
      isApprovedForWebsite: false
    };
  };

  const [formData, setFormData] = useState(() => getInitialState(meeting));
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    setFormData(getInitialState(meeting));
    setErrors({});
    setApiError('');
  }, [meeting, isEditing, isOpen]);

  const validate = () => {
    const errs = {};
    if (!formData.title?.trim()) errs.title = 'Meeting title is required';
    if (!formData.meetingDate) errs.meetingDate = 'Meeting date is required';
    if (!formData.startTime?.trim()) errs.startTime = 'Start time is required (HH:mm)';
    if (!formData.venue?.trim()) errs.venue = 'Venue is required';

    if (formData.startTime && formData.endTime && formData.endTime <= formData.startTime) {
      errs.endTime = 'End time must be after start time';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');

    if (!validate()) return;

    const payload = {
      title: formData.title.trim(),
      meetingType: formData.meetingType,
      meetingDate: formData.meetingDate,
      startTime: formData.startTime.trim(),
      endTime: formData.endTime?.trim() || '',
      venue: formData.venue.trim(),
      description: formData.description?.trim() || '',
      minutesOfMeeting: formData.minutesOfMeeting || '',
      guests: formData.guests.filter((g) => g.name?.trim()),
      specialGuests: formData.specialGuests.filter((g) => g.name?.trim()),
      sponsors: formData.sponsors.filter((s) => s.name?.trim()),
      photos: formData.photos,
      documents: formData.documents,
      isApprovedForWebsite: formData.isApprovedForWebsite
    };

    setIsSubmitting(true);
    try {
      if (isEditing) {
        await api.put(`/meetings/${meeting._id}`, payload);
      } else {
        await api.post('/meetings', payload);
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      if (err.details && Array.isArray(err.details)) {
        const fieldErrors = {};
        err.details.forEach((d) => {
          if (d.field) fieldErrors[d.field] = d.message;
        });
        setErrors(fieldErrors);
      } else {
        setApiError(err.message || 'Failed to save meeting. Please check your inputs.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass = (hasError) =>
    `w-full h-[40px] px-3.5 text-[14px] bg-white border rounded-[10px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 transition-colors ${
      hasError ? 'border-red-500 focus:border-red-600 focus:ring-red-200' : 'border-slate-300 focus:border-slate-900'
    }`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Meeting Record' : 'Record New Club Meeting'}
      subtitle="Manage meeting schedule, minutes, guests, and website calendar visibility."
      size="custom"
      maxWidth="1120px"
      bodyClassName="p-0 overflow-hidden flex flex-col flex-1 min-h-0"
    >
      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden text-[14px]">
        {/* Independently Scrollable Two-Column Body */}
        <div className="flex-1 min-h-0 overflow-y-auto min-[860px]:overflow-hidden flex flex-col min-[860px]:flex-row">
          {/* LEFT COLUMN (62%) */}
          <div className="w-full min-[860px]:w-[62%] min-[860px]:max-h-[calc(90vh-135px)] min-[860px]:overflow-y-auto p-6 space-y-6 bg-white">
            {apiError && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-[10px] text-xs text-red-700 font-medium">
                {apiError}
              </div>
            )}

            {/* SECTION 1: MEETING DETAILS */}
            <div className="space-y-[14px]">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                MEETING DETAILS
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-[14px]">
                <div className="sm:col-span-2">
                  <label htmlFor="meeting-title" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Meeting Title <span className="text-red-500" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="meeting-title"
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g. Weekly Fellowship Meeting #15"
                    maxLength={100}
                    required
                    aria-invalid={Boolean(errors.title)}
                    className={inputClass(errors.title)}
                  />
                  {errors.title && (
                    <p className="text-xs text-red-600 font-medium mt-1">{errors.title}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="meeting-type" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Meeting Type <span className="text-red-500" aria-hidden="true">*</span>
                  </label>
                  <select
                    id="meeting-type"
                    value={formData.meetingType}
                    onChange={(e) => setFormData({ ...formData, meetingType: e.target.value })}
                    className={inputClass(errors.meetingType)}
                  >
                    <option value="Regular">Regular</option>
                    <option value="Board">Board</option>
                    <option value="AGM">AGM (Annual General Meeting)</option>
                    <option value="Fellowship">Fellowship</option>
                    <option value="Committee">Committee</option>
                  </select>
                  {errors.meetingType && (
                    <p className="text-xs text-red-600 font-medium mt-1">{errors.meetingType}</p>
                  )}
                </div>
              </div>
            </div>

            {/* SECTION 2: SCHEDULE & VENUE */}
            <div className="space-y-[14px]">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                SCHEDULE & VENUE
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-[14px]">
                <div>
                  <label htmlFor="meeting-date" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Meeting Date <span className="text-red-500" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="meeting-date"
                    type="date"
                    value={formData.meetingDate}
                    onChange={(e) => setFormData({ ...formData, meetingDate: e.target.value })}
                    required
                    aria-invalid={Boolean(errors.meetingDate)}
                    className={inputClass(errors.meetingDate)}
                  />
                  {errors.meetingDate && (
                    <p className="text-xs text-red-600 font-medium mt-1">{errors.meetingDate}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="meeting-start-time" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Start Time (HH:mm) <span className="text-red-500" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="meeting-start-time"
                    type="time"
                    value={formData.startTime}
                    onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                    required
                    aria-invalid={Boolean(errors.startTime)}
                    className={inputClass(errors.startTime)}
                  />
                  {errors.startTime && (
                    <p className="text-xs text-red-600 font-medium mt-1">{errors.startTime}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="meeting-end-time" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Adjournment Time (HH:mm)
                  </label>
                  <input
                    id="meeting-end-time"
                    type="time"
                    value={formData.endTime}
                    onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                    aria-invalid={Boolean(errors.endTime)}
                    className={inputClass(errors.endTime)}
                  />
                  {errors.endTime && (
                    <p className="text-xs text-red-600 font-medium mt-1">{errors.endTime}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="meeting-venue" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                  Meeting Venue <span className="text-red-500" aria-hidden="true">*</span>
                </label>
                <input
                  id="meeting-venue"
                  type="text"
                  value={formData.venue}
                  onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                  placeholder="e.g. Club House Emerald Hall"
                  maxLength={150}
                  required
                  aria-invalid={Boolean(errors.venue)}
                  className={inputClass(errors.venue)}
                />
                {errors.venue && (
                  <p className="text-xs text-red-600 font-medium mt-1">{errors.venue}</p>
                )}
              </div>

              <div>
                <label htmlFor="meeting-description" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                  Agenda Outline / Summary
                </label>
                <input
                  id="meeting-description"
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="e.g. Induction of new members and annual gala planning"
                  maxLength={500}
                  className={inputClass(errors.description)}
                />
                {errors.description && (
                  <p className="text-xs text-red-600 font-medium mt-1">{errors.description}</p>
                )}
              </div>
            </div>

            {/* SECTION 3: MINUTES OF MEETING (MOM) */}
            <div className="space-y-[14px]">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                MINUTES OF MEETING (MOM)
              </h3>
              <div>
                <RichTextEditor
                  id="meeting-minutes"
                  value={formData.minutesOfMeeting}
                  onChange={(html) => setFormData({ ...formData, minutesOfMeeting: html })}
                  placeholder="Record proceedings, motions passed, and administrative decisions..."
                  minHeight="160px"
                  error={errors.minutesOfMeeting}
                />
                <p className="text-xs text-slate-500 mt-1">
                  Formal meeting minutes. Sanitized server-side; private to administrative members.
                </p>
                {errors.minutesOfMeeting && (
                  <p className="text-xs text-red-600 font-medium mt-1">{errors.minutesOfMeeting}</p>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (38%, Light Grey Panel) */}
          <div className="w-full min-[860px]:w-[38%] min-[860px]:max-h-[calc(90vh-135px)] min-[860px]:overflow-y-auto bg-[#F9FAFB] p-6 space-y-6 border-t min-[860px]:border-t-0 min-[860px]:border-l border-slate-200">
            {/* 1. SPECIAL GUESTS */}
            <div className="p-4 bg-white border border-slate-200 rounded-[10px]">
              <GuestsBuilder
                title="Special Guests / Dignitaries"
                subtitle="Chief guests, guest speakers, or district officials. (Public if approved)"
                value={formData.specialGuests}
                onChange={(specialGuests) => setFormData({ ...formData, specialGuests })}
              />
            </div>

            {/* 2. VISITING GUESTS */}
            <div className="p-4 bg-white border border-slate-200 rounded-[10px]">
              <GuestsBuilder
                title="Visiting Guests (Private)"
                subtitle="Visiting rotarians or personal guests of members. (Strictly internal)"
                value={formData.guests}
                onChange={(guests) => setFormData({ ...formData, guests })}
              />
            </div>

            {/* 3. SPONSORS */}
            <div className="p-4 bg-white border border-slate-200 rounded-[10px]">
              <SponsorsBuilder
                value={formData.sponsors}
                onChange={(sponsors) => setFormData({ ...formData, sponsors })}
              />
            </div>

            {/* 4. MEDIA */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                MEDIA
              </h4>
              <div className="p-4 bg-white border border-slate-200 rounded-[10px]">
                <MultiMediaUpload
                  label="Meeting Photos"
                  folder="meetings"
                  accept="image/jpeg,image/png,image/webp"
                  value={formData.photos}
                  onChange={(photos) => setFormData({ ...formData, photos })}
                  helperText="Photo showcase from the gathering (Max 10)."
                />
              </div>
              <div className="p-4 bg-white border border-slate-200 rounded-[10px]">
                <MultiMediaUpload
                  label="Meeting Documents"
                  folder="meetings"
                  accept="application/pdf,image/jpeg,image/png"
                  value={formData.documents}
                  onChange={(documents) => setFormData({ ...formData, documents })}
                  helperText="Agenda notes, resolutions, presentations (Max 10)."
                />
              </div>
            </div>

            {/* 5. WEBSITE DISPLAY APPROVAL TOGGLE */}
            <div className="p-4 bg-white border border-slate-200 rounded-[10px]">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <label htmlFor="meeting-website-approval" className="text-[14px] font-semibold text-slate-900 block cursor-pointer select-none">
                    Approved for Public Website Calendar
                  </label>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Publishes title, meeting type, date, time, venue, description, photos, sponsors, and special guests. Minutes and attendance remain private.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                  <input
                    id="meeting-website-approval"
                    type="checkbox"
                    checked={formData.isApprovedForWebsite}
                    onChange={(e) => setFormData({ ...formData, isApprovedForWebsite: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-slate-900/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* STICKY FOOTER */}
        <div className="h-[60px] px-6 bg-white border-t border-slate-200 flex items-center justify-between shrink-0">
          <p className="text-[13px] text-slate-500">
            All fields saved locally until you {isEditing ? 'update' : 'create'}.
          </p>
          <div className="flex items-center gap-3">
            <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving Meeting...' : isEditing ? 'Update Meeting' : 'Create Meeting'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

export default MeetingFormModal;
