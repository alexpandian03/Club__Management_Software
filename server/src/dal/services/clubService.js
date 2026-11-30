import mongoose from 'mongoose';
import { findClubSettings, updateClubSettingsDocument } from '../repositories/clubRepository.js';
import { hasAnyPayment } from '../repositories/paymentRepository.js';
import { invalidateCacheByTag } from '../../utils/publicCache.js';

let cachedClub = null;
let cacheExpiry = 0;

/**
 * Centralized Club Singleton Provider
 * Invariant: All club profile details, fiscal settings, and branding must be fetched via getClub().
 * In-memory cache with 60s TTL; invalidated immediately on administrative updates.
 */
export const getClub = async () => {
  const now = Date.now();
  if (cachedClub && now < cacheExpiry) {
    return cachedClub;
  }

  // If database connection is not established (e.g. isolated route testing), return fallback defaults
  if (mongoose.connection.readyState !== 1) {
    return {
      clubName: 'Service Club of Greater Heritage',
      logoUrl: '',
      email: 'info@ourclub.org',
      phone: '+91 98765 43210',
      address: '123 Civic Center Road, Bangalore - 560001',
      contactPerson: 'Secretary',
      officeInfo: 'Open Mon-Fri 10:00 to 17:00',
      websiteUrl: 'https://ourclub.org',
      socialLinks: {},
      googleMapsUrl: '',
      fiscalYearStartMonth: 1,
      charterNumber: '',
      bankDetails: {
        accountName: '',
        accountNumber: '',
        bankName: '',
        ifscCode: '',
        branch: ''
      }
    };
  }

  const club = await findClubSettings();
  if (club) {
    cachedClub = club;
    cacheExpiry = now + 60000; // 60s TTL
  }
  return club;
};

/**
 * Invalidates the in-memory cache of ClubSettings.
 * Must be invoked whenever ClubSettings is updated.
 */
export const invalidateClubCache = () => {
  cachedClub = null;
  cacheExpiry = 0;
};

/**
 * Update Club Configuration
 * Enforces fiscalYearStartMonth lock once any payment exists.
 * Updates updatedBy and invalidates cache.
 */
export const updateClubSettings = async (updateData, userId) => {
  const currentSettings = await getClub();

  if (
    updateData.fiscalYearStartMonth !== undefined &&
    currentSettings &&
    updateData.fiscalYearStartMonth !== currentSettings.fiscalYearStartMonth
  ) {
    const paymentExists = await hasAnyPayment();
    if (paymentExists) {
      const err = new Error('Fiscal year start month cannot be changed once payments have been recorded.');
      err.statusCode = 422;
      err.code = 'FISCAL_YEAR_LOCKED';
      throw err;
    }
  }

  const payload = {
    ...updateData,
    updatedBy: userId
  };

  const updated = await updateClubSettingsDocument(payload);
  invalidateClubCache();
  invalidateCacheByTag('settings');
  return updated;
};
