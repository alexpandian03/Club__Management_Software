/**
 * Converts integer paise into standardized Indian Currency Words string.
 * Example:
 *   600000 paise -> "Rupees Six Thousand Only"
 *   1000000 paise -> "Rupees Ten Thousand Only"
 *   1234567800 paise -> "Rupees One Crore Twenty-Three Lakh Forty-Five Thousand Six Hundred Seventy-Eight Only"
 *   50 paise -> "Fifty Paise Only"
 *   10050 paise -> "Rupees One Hundred and Fifty Paise Only"
 */

const UNITS = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen'
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety'
];

const convertTwoDigits = (num) => {
  if (num === 0) return '';
  if (num < 20) return UNITS[num];
  const tensPart = TENS[Math.floor(num / 10)];
  const unitsPart = UNITS[num % 10];
  return unitsPart ? `${tensPart} ${unitsPart}` : tensPart;
};

const convertThreeDigits = (num) => {
  const hundreds = Math.floor(num / 100);
  const remainder = num % 100;
  const parts = [];

  if (hundreds > 0) {
    parts.push(`${UNITS[hundreds]} Hundred`);
  }
  if (remainder > 0) {
    parts.push(convertTwoDigits(remainder));
  }

  return parts.join(' ');
};

const convertIntegerRupees = (num) => {
  if (num === 0) return 'Zero';

  const parts = [];

  const crores = Math.floor(num / 10000000);
  const remCrores = num % 10000000;

  const lakhs = Math.floor(remCrores / 100000);
  const remLakhs = remCrores % 100000;

  const thousands = Math.floor(remLakhs / 1000);
  const remThousands = remLakhs % 1000;

  if (crores > 0) {
    parts.push(`${convertIntegerRupees(crores)} Crore`);
  }
  if (lakhs > 0) {
    parts.push(`${convertTwoDigits(lakhs)} Lakh`);
  }
  if (thousands > 0) {
    parts.push(`${convertTwoDigits(thousands)} Thousand`);
  }
  if (remThousands > 0) {
    parts.push(convertThreeDigits(remThousands));
  }

  return parts.join(' ');
};

/**
 * Converts integer paise into words using Indian Numbering System.
 * @param {number} paise Non-negative integer paise.
 * @returns {string} Formatted words string ending in "Only".
 */
export const amountInWords = (paise) => {
  if (typeof paise !== 'number' || !Number.isInteger(paise) || paise < 0) {
    throw new Error('Invalid paise amount: must be a non-negative integer.');
  }

  if (paise === 0) {
    return 'Rupees Zero Only';
  }

  const rupees = Math.floor(paise / 100);
  const remPaise = paise % 100;

  const rupeeText = rupees > 0 ? convertIntegerRupees(rupees) : '';
  const paiseText = remPaise > 0 ? convertTwoDigits(remPaise) : '';

  if (rupeeText && paiseText) {
    return `Rupees ${rupeeText} and ${paiseText} Paise Only`;
  }
  if (rupeeText) {
    return `Rupees ${rupeeText} Only`;
  }
  return `${paiseText} Paise Only`;
};

export default amountInWords;
