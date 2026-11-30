import { incrementCounter } from '../repositories/counterRepository.js';
import { getClub } from './clubService.js';

/**
 * Calculates the fiscal year label based on the club's fiscalYearStartMonth in Asia/Kolkata time.
 * - Month 1 (January): Calendar year format, e.g. "2026"
 * - Other months (e.g., 4 for April in India, 7 for July in Rotary): Fiscal year range, e.g. "2026-27"
 */
export const calculateFiscalYearLabel = (date = new Date(), fiscalYearStartMonth = 1) => {
  const formatter = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'numeric'
  });
  const parts = formatter.formatToParts(date);
  const year = parseInt(parts.find((p) => p.type === 'year').value, 10);
  const month = parseInt(parts.find((p) => p.type === 'month').value, 10);

  if (fiscalYearStartMonth === 1) {
    return `${year}`;
  }

  if (month >= fiscalYearStartMonth) {
    const nextYearShort = String((year + 1) % 100).padStart(2, '0');
    return `${year}-${nextYearShort}`;
  } else {
    const yearShort = String(year % 100).padStart(2, '0');
    return `${year - 1}-${yearShort}`;
  }
};

/**
 * Generates the next sequential payment receipt number.
 * Format: REC-{yearLabel}-{00001}
 * Counter ID: receipt_{yearLabel}
 *
 * @param {import('mongoose').ClientSession} session - Active MongoDB transaction session
 * @returns {Promise<string>} e.g. "REC-2026-00001"
 */
export const generateReceiptNumber = async (session = null) => {
  const club = await getClub();
  const fiscalMonth = club?.fiscalYearStartMonth || 1;
  const yearLabel = calculateFiscalYearLabel(new Date(), fiscalMonth);
  const counterId = `receipt_${yearLabel}`;

  const counter = await incrementCounter(counterId, session);

  return `REC-${yearLabel}-${String(counter.seq).padStart(5, '0')}`;
};

/**
 * Generates the next sequential payment reversal voucher number.
 * Format: REV-{yearLabel}-{00001}
 * Counter ID: reversal_{yearLabel}
 *
 * @param {import('mongoose').ClientSession} session - Active MongoDB transaction session
 * @returns {Promise<string>} e.g. "REV-2026-00001"
 */
export const generateReversalNumber = async (session = null) => {
  const club = await getClub();
  const fiscalMonth = club?.fiscalYearStartMonth || 1;
  const yearLabel = calculateFiscalYearLabel(new Date(), fiscalMonth);
  const counterId = `reversal_${yearLabel}`;

  const counter = await incrementCounter(counterId, session);

  return `REV-${yearLabel}-${String(counter.seq).padStart(5, '0')}`;
};
