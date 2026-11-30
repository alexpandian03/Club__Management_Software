import rateLimit from 'express-rate-limit';

const isTest = process.env.NODE_ENV === 'test';

/**
 * Global API Rate Limiter
 * 300 requests per 15 minutes per IP
 */
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 10000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many requests, please try again later.'
    }
  }
});

/**
 * Auth Login Rate Limiter (Per IP + Email)
 * Prevents automated brute-force attacks
 */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 1000 : 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const ip = req.ip || req.headers['x-forwarded-for'] || 'unknown_ip';
    const email = req.body?.email?.toLowerCase()?.trim() || 'anonymous';
    return `${ip}_${email}`;
  },
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many login attempts. Please try again after 15 minutes.'
    }
  }
});

/**
 * Media Upload Rate Limiter (Per User)
 * Limits file uploads to prevent resource exhaustion
 */
export const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    return req.user?._id ? String(req.user._id) : (req.ip || 'anonymous');
  },
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Upload rate limit exceeded. Please try again later.'
    }
  }
});

/**
 * General Public API Rate Limiter
 * 100 requests per 15 minutes per IP
 */
export const publicGeneralLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 10000 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many requests to public endpoints, please try again later.'
    }
  }
});

/**
 * Public Enquiry Submission Rate Limiter
 * Strict 5 requests per 15 minutes per IP (tested on 6th request)
 */
export const publicEnquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many enquiry submissions. Please try again after 15 minutes.'
    }
  }
});

/**
 * Forgot Password Rate Limiter (Per IP: 5 per 15 minutes)
 */
export const forgotPasswordIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 100 : 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many password reset requests from this IP. Please try again later.'
    }
  }
});

/**
 * Forgot Password Rate Limiter (Per Email: 3 per hour)
 */
export const forgotPasswordEmailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    return req.body?.email?.toLowerCase()?.trim() || req.ip || 'unknown_email';
  },
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many password reset requests for this email. Please try again after 1 hour.'
    }
  }
});

/**
 * Resend Receipt Email Rate Limiter (5 requests per 15 minutes per user/IP)
 */
export const resendReceiptLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 100 : 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user?._id || req.ip || 'unknown'),
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many resend receipt requests. Please try again later.'
    }
  }
});

/**
 * Annual Report PDF Generation Rate Limiter (5 requests per minute per user)
 */
export const reportPdfLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isTest ? 100 : 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user?._id || req.ip || 'unknown'),
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many PDF report requests. Please wait a minute and try again.'
    }
  }
});
