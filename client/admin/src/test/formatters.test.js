import { describe, it, expect } from 'vitest';
import {
  formatCurrency,
  formatCurrencyWithDecimals,
  formatDerivedCurrency,
  parseRupeesToPaise,
  formatDate,
  formatDateTime,
  formatPhoneNumber,
  amountInWords
} from '../utils/formatters.js';

describe('Financial & Date Formatters', () => {
  describe('formatDerivedCurrency(paise)', () => {
    it('correctly formats positive and zero derived integer paise', () => {
      expect(formatDerivedCurrency(0)).toBe('₹ 0');
      expect(formatDerivedCurrency(1000000)).toBe('₹ 10,000');
    });

    it('correctly formats negative derived integer paise with minus sign', () => {
      expect(formatDerivedCurrency(-250000)).toBe('- ₹ 2,500');
      expect(formatDerivedCurrency(-1000050)).toBe('- ₹ 10,000.50');
    });

    it('rejects non-integer values', () => {
      expect(() => formatDerivedCurrency('1000')).toThrow('must be an integer');
      expect(() => formatDerivedCurrency(10.5)).toThrow('must be an integer');
    });
  });
  describe('formatCurrency(paise)', () => {
    it('correctly formats standard integer paise amounts into Indian Rupees', () => {
      expect(formatCurrency(0)).toBe('₹ 0');
      expect(formatCurrency(1)).toBe('₹ 0.01');
      expect(formatCurrency(99)).toBe('₹ 0.99');
      expect(formatCurrency(100)).toBe('₹ 1');
      expect(formatCurrency(1000000)).toBe('₹ 10,000');
      expect(formatCurrency(1000050)).toBe('₹ 10,000.50');
      expect(formatCurrency(50000000)).toBe('₹ 5,00,000');
    });

    it('rejects invalid, floating-point, or negative paise inputs', () => {
      expect(() => formatCurrency(-100)).toThrow('must be a non-negative integer');
      expect(() => formatCurrency(10.5)).toThrow('must be a non-negative integer');
      expect(() => formatCurrency('1000')).toThrow('must be a non-negative integer');
      expect(() => formatCurrency(null)).toThrow('must be a non-negative integer');
      expect(() => formatCurrency(undefined)).toThrow('must be a non-negative integer');
      expect(() => formatCurrency(NaN)).toThrow('must be a non-negative integer');
    });
  });

  describe('parseRupeesToPaise(input)', () => {
    it('correctly parses integer rupees into integer paise', () => {
      expect(parseRupeesToPaise('0')).toBe(0);
      expect(parseRupeesToPaise('1')).toBe(100);
      expect(parseRupeesToPaise('100')).toBe(10000);
      expect(parseRupeesToPaise('10,000')).toBe(1000000);
      expect(parseRupeesToPaise(10000)).toBe(1000000);
    });

    it('correctly parses fractional rupees into exact paise without floating point inaccuracy', () => {
      expect(parseRupeesToPaise('0.01')).toBe(1);
      expect(parseRupeesToPaise('0.99')).toBe(99);
      expect(parseRupeesToPaise('10.5')).toBe(1050);
      expect(parseRupeesToPaise('10,000.50')).toBe(1000050);
      expect(parseRupeesToPaise('₹ 10,000.50')).toBe(1000050);
      expect(parseRupeesToPaise('Rs. 5,000.75')).toBe(500075);
    });

    it('strictly rejects inputs with more than 2 decimal digits', () => {
      expect(() => parseRupeesToPaise('10.555')).toThrow('at most 2 decimal places');
      expect(() => parseRupeesToPaise('0.001')).toThrow('at most 2 decimal places');
      expect(() => parseRupeesToPaise('10,000.123')).toThrow('at most 2 decimal places');
    });

    it('strictly rejects negative, alphanumeric, or empty inputs', () => {
      expect(() => parseRupeesToPaise('-100')).toThrow('Invalid rupee format');
      expect(() => parseRupeesToPaise('abc')).toThrow('Invalid rupee format');
      expect(() => parseRupeesToPaise('')).toThrow('cannot be empty');
      expect(() => parseRupeesToPaise('   ')).toThrow('cannot be empty');
      expect(() => parseRupeesToPaise(null)).toThrow('is required');
      expect(() => parseRupeesToPaise(undefined)).toThrow('is required');
    });
  });

  describe('formatDate & formatDateTime (Asia/Kolkata)', () => {
    it('formats UTC ISO timestamp into Asia/Kolkata date', () => {
      const d = new Date('2026-11-17T10:00:00.000Z');
      const formatted = formatDate(d);
      expect(formatted).toContain('17');
      expect(formatted).toContain('Nov');
      expect(formatted).toContain('2026');
    });

    it('formats UTC ISO timestamp into Asia/Kolkata date & time', () => {
      const d = new Date('2026-11-17T10:00:00.000Z'); // 15:30 IST
      const formatted = formatDateTime(d);
      expect(formatted).toContain('17');
      expect(formatted).toContain('Nov');
      expect(formatted).toContain('2026');
      expect(formatted).toMatch(/03:30\s*(pm|PM)/);
    });

    it('returns empty string for null or invalid dates', () => {
      expect(formatDate(null)).toBe('');
      expect(formatDate('invalid-date')).toBe('');
      expect(formatDateTime(undefined)).toBe('');
    });
  });

  describe('formatPhoneNumber(phone)', () => {
    it('correctly formats 10-digit Indian numbers with 5+5 grouping', () => {
      expect(formatPhoneNumber('9840000001')).toBe('98400 00001');
      expect(formatPhoneNumber('+919840000001')).toBe('98400 00001');
      expect(formatPhoneNumber('919840000001')).toBe('98400 00001');
      expect(formatPhoneNumber('09840000001')).toBe('98400 00001');
    });

    it('returns empty string for null or empty input', () => {
      expect(formatPhoneNumber(null)).toBe('');
      expect(formatPhoneNumber('')).toBe('');
      expect(formatPhoneNumber(undefined)).toBe('');
    });

    it('returns original string if not a 10-digit number', () => {
      expect(formatPhoneNumber('12345')).toBe('12345');
    });
  });

  describe('formatCurrencyWithDecimals(paise)', () => {
    it('always formats with 2 decimals', () => {
      expect(formatCurrencyWithDecimals(0)).toBe('₹ 0.00');
      expect(formatCurrencyWithDecimals(1000000)).toBe('₹ 10,000.00');
      expect(formatCurrencyWithDecimals(1000050)).toBe('₹ 10,000.50');
    });
  });

  describe('amountInWords(paise)', () => {
    it('correctly converts integer paise into Indian currency words', () => {
      expect(amountInWords(0)).toBe('Rupees Zero Only');
      expect(amountInWords(100)).toBe('Rupees One Only');
      expect(amountInWords(10000)).toBe('Rupees One Hundred Only');
      expect(amountInWords(100000)).toBe('Rupees One Thousand Only');
      expect(amountInWords(600000)).toBe('Rupees Six Thousand Only');
      expect(amountInWords(1000000)).toBe('Rupees Ten Thousand Only');
      expect(amountInWords(10000000)).toBe('Rupees One Lakh Only');
      expect(amountInWords(100000000)).toBe('Rupees Ten Lakh Only');
      expect(amountInWords(1000000000)).toBe('Rupees One Crore Only');
    });

    it('correctly handles compound amounts and paise fractions', () => {
      expect(amountInWords(125400)).toBe('Rupees One Thousand Two Hundred Fifty Four Only');
      expect(amountInWords(600050)).toBe('Rupees Six Thousand and Fifty Paise Only');
      expect(amountInWords(50)).toBe('Fifty Paise Only');
      expect(amountInWords(1234567800)).toBe(
        'Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Only'
      );
    });

    it('rejects invalid or negative paise values', () => {
      expect(() => amountInWords(-100)).toThrow('must be a non-negative integer');
      expect(() => amountInWords(100.5)).toThrow('must be a non-negative integer');
      expect(() => amountInWords('1000')).toThrow('must be a non-negative integer');
      expect(() => amountInWords(null)).toThrow('must be a non-negative integer');
    });
  });
});
