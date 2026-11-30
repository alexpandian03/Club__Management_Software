/**
 * Date normalization utilities for Asia/Kolkata (IST: UTC+05:30)
 * Single Source of Truth for Subscription cycle and due date boundaries.
 */

/**
 * Converts a date-only string (YYYY-MM-DD), ISO date, or Date instance
 * to the exact end of that day in Asia/Kolkata (23:59:59.999 IST),
 * returned as a UTC Date object.
 *
 * In Asia/Kolkata (UTC+05:30):
 * 23:59:59.999 IST is 18:29:59.999 UTC of the same calendar date.
 *
 * @param {string|Date} input
 * @returns {Date}
 */
export const toEndOfDayKolkata = (input) => {
  if (!input) return null;

  let year, month, day;

  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    [year, month, day] = input.trim().split('-').map(Number);
  } else {
    const d = input instanceof Date ? input : new Date(input);
    if (isNaN(d.getTime())) {
      throw new Error(`Invalid date input: ${input}`);
    }
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    const parts = formatter.format(d); // "YYYY-MM-DD"
    [year, month, day] = parts.split('-').map(Number);
  }

  // 23:59:59.999 IST = 18:29:59.999 UTC
  return new Date(Date.UTC(year, month - 1, day, 18, 29, 59, 999));
};

/**
 * Converts a date-only string (YYYY-MM-DD), ISO date, or Date instance
 * to the exact start of that day in Asia/Kolkata (00:00:00.000 IST),
 * returned as a UTC Date object.
 *
 * In Asia/Kolkata (UTC+05:30):
 * 00:00:00.000 IST is 18:30:00.000 UTC of the previous calendar day.
 *
 * @param {string|Date} input
 * @returns {Date}
 */
export const toStartOfDayKolkata = (input) => {
  if (!input) return null;

  let year, month, day;

  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    [year, month, day] = input.trim().split('-').map(Number);
  } else {
    const d = input instanceof Date ? input : new Date(input);
    if (isNaN(d.getTime())) {
      throw new Error(`Invalid date input: ${input}`);
    }
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    const parts = formatter.format(d);
    [year, month, day] = parts.split('-').map(Number);
  }

  // 00:00:00.000 IST = 18:30:00.000 UTC previous day (UTC - 5.5 hours)
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - (5.5 * 3600 * 1000));
};

/**
 * Extracts { year, month, day } in Asia/Kolkata timezone.
 * month is 1-12, day is 1-31.
 */
export const getKolkataDateParts = (input = new Date()) => {
  const d = input instanceof Date ? input : new Date(input);
  if (isNaN(d.getTime())) {
    throw new Error(`Invalid date input: ${input}`);
  }
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  const parts = formatter.format(d);
  const [year, month, day] = parts.split('-').map(Number);
  return { year, month, day };
};

/**
 * Computes the exact UTC boundaries { startDate, endDate, fiscalYearLabel }
 * for the fiscal year containing referenceDate in Asia/Kolkata,
 * according to fiscalYearStartMonth (1-12, default 4).
 *
 * startDate: 00:00:00.000 IST on day 1 of startMonth in startYear.
 * endDate: 23:59:59.999 IST on the last day of the fiscal year
 *          (exact millisecond before start of the subsequent fiscal year).
 */
export const getFiscalYearRangeKolkata = (referenceDate = new Date(), startMonth = 4) => {
  const validStartMonth = Math.min(12, Math.max(1, parseInt(startMonth, 10) || 4));
  const { year, month } = getKolkataDateParts(referenceDate);

  const startYear = month >= validStartMonth ? year : year - 1;
  const nextStartYear = startYear + 1;

  // Start at 00:00:00.000 IST on day 1 of validStartMonth in startYear
  const startUtcMs = Date.UTC(startYear, validStartMonth - 1, 1, 0, 0, 0, 0) - (5.5 * 3600 * 1000);
  const startDate = new Date(startUtcMs);

  // Next fiscal year starts at 00:00:00.000 IST on day 1 of validStartMonth in nextStartYear
  const nextStartUtcMs = Date.UTC(nextStartYear, validStartMonth - 1, 1, 0, 0, 0, 0) - (5.5 * 3600 * 1000);
  const endDate = new Date(nextStartUtcMs - 1);

  const endYearShort = String((startYear + 1) % 100).padStart(2, '0');
  const fiscalYearLabel = `${startYear}-${endYearShort}`;

  return {
    startDate,
    endDate,
    fiscalYearLabel,
    startYear
  };
};

/**
 * Checks if a given date is strictly in the future relative to the end of today in Asia/Kolkata.
 */
export const isFutureDateKolkata = (input) => {
  if (!input) return false;
  const targetDate = input instanceof Date ? input : new Date(input);
  if (isNaN(targetDate.getTime())) return false;
  const endOfToday = toEndOfDayKolkata(new Date());
  return targetDate.getTime() > endOfToday.getTime();
};

/**
 * Automatically computes project lifecycle status based on current calendar date in Asia/Kolkata:
 * - 'Upcoming' if today < startDate
 * - 'Completed' if today > endDate
 * - 'Ongoing' if startDate <= today <= endDate
 *
 * @param {string|Date} startDate
 * @param {string|Date} endDate
 * @param {Date} [now=new Date()]
 * @returns {'Upcoming'|'Ongoing'|'Completed'}
 */
export const computeProjectStatus = (startDate, endDate, now = new Date()) => {
  if (!startDate || !endDate) return 'Upcoming';

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });

  const todayStr = formatter.format(now instanceof Date ? now : new Date(now));
  const startStr = formatter.format(startDate instanceof Date ? startDate : new Date(startDate));
  const endStr = formatter.format(endDate instanceof Date ? endDate : new Date(endDate));

  if (todayStr < startStr) {
    return 'Upcoming';
  } else if (todayStr > endStr) {
    return 'Completed';
  } else {
    return 'Ongoing';
  }
};

/**
 * Builds a MongoDB query filter matching projects whose dynamically computed
 * lifecycle status equals the requested status in Asia/Kolkata.
 *
 * @param {'Upcoming'|'Ongoing'|'Completed'} status
 * @param {Date} [now=new Date()]
 * @returns {Object} MongoDB filter conditions
 */
export const buildProjectStatusFilter = (status, now = new Date()) => {
  if (!status) return {};
  const startOfToday = toStartOfDayKolkata(now);
  const endOfToday = toEndOfDayKolkata(now);

  if (status === 'Upcoming') {
    return { startDate: { $gt: endOfToday } };
  }
  if (status === 'Completed') {
    return { endDate: { $lt: startOfToday } };
  }
  if (status === 'Ongoing') {
    return {
      startDate: { $lte: endOfToday },
      endDate: { $gte: startOfToday }
    };
  }
  return { status };
};
