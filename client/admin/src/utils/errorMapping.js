/**
 * Error Mapping Utility per Task 13B (USABILITY FIX g)
 * Translates raw server codes and technical messages into plain-language instructional messages,
 * while keeping the code accessible in small grey text for debugging/support.
 */
const ERROR_CODE_MAP = {
  INTERNAL_SERVER_ERROR: 'Something went wrong on our end. Please try again in a moment.',
  SERVER_ERROR: 'Something went wrong on our end. Please try again in a moment.',
  ECONNREFUSED: 'Unable to connect to the server. Please check your internet connection.',
  ERR_NETWORK: 'Unable to connect to the server. Please check your internet connection.',
  NOT_FOUND: 'The requested record could not be found.',
  FORBIDDEN: 'You do not have permission to view or modify this record.',
  UNAUTHORIZED: 'Your session has expired. Please log in again.',
  OVERPAYMENT: 'Payment amount exceeds the remaining outstanding balance on this subscription.',
  PAYMENT_ALREADY_REVERSED: 'This payment has already been reversed and cannot be reversed again.',
  CANNOT_DEACTIVATE_LAST_SUPER_ADMIN: 'The last active Super Admin account cannot be deactivated or demoted.',
  CONFLICT: 'A record with these details already exists.',
  PASSWORD_CHANGE_REQUIRED: 'Please change your temporary password before proceeding.',
  VALIDATION_ERROR: 'Some of the entered details are invalid. Please check the highlighted fields.'
};

export const getHumanErrorMessage = (errOrMessage) => {
  if (!errOrMessage) {
    return {
      humanMessage: 'An unexpected error occurred while communicating with the server.',
      code: null
    };
  }

  // If string passed directly
  if (typeof errOrMessage === 'string') {
    const raw = errOrMessage.trim();
    if (ERROR_CODE_MAP[raw]) {
      return { humanMessage: ERROR_CODE_MAP[raw], code: raw };
    }
    if (/internal server error/i.test(raw)) {
      return { humanMessage: 'Something went wrong on our end. Please try again in a moment.', code: 'SERVER_ERROR' };
    }
    return { humanMessage: raw, code: null };
  }

  // Extract from error object
  const code = errOrMessage.code || errOrMessage.response?.data?.error?.code || null;
  const rawMsg = errOrMessage.response?.data?.error?.message || errOrMessage.message || '';

  if (code && ERROR_CODE_MAP[code]) {
    return { humanMessage: ERROR_CODE_MAP[code], code };
  }

  if (/internal server error/i.test(rawMsg) || errOrMessage.response?.status === 500) {
    return {
      humanMessage: 'Something went wrong on our end. Please try again in a moment.',
      code: code || 'HTTP_500'
    };
  }

  if (/network/i.test(rawMsg) || (errOrMessage.isAxiosError && !errOrMessage.response)) {
    return {
      humanMessage: 'Unable to connect to the server. Please check your network connection.',
      code: 'NETWORK_ERROR'
    };
  }

  return {
    humanMessage: rawMsg || 'An unexpected error occurred. Please try again.',
    code: code || (errOrMessage.response?.status ? `HTTP_${errOrMessage.response.status}` : null)
  };
};

export default getHumanErrorMessage;
