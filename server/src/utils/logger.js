import pino from 'pino';

const isProduction = process.env.NODE_ENV === 'production';

export const logger = pino({
  level: process.env.LOG_LEVEL || (isProduction ? 'info' : 'debug'),
  redact: {
    paths: [
      'req.headers.cookie',
      'req.headers.authorization',
      'req.headers["set-cookie"]',
      'password',
      'passwordHash',
      'token',
      'resetLink',
      'refreshToken',
      'accessToken',
      'email',
      'phone',
      'accountNumber',
      'ifscCode',
      'bankDetails',
      'message',
      '*.password',
      '*.passwordHash',
      '*.token',
      '*.resetLink',
      '*.refreshToken',
      '*.accessToken',
      '*.email',
      '*.phone',
      '*.accountNumber',
      '*.ifscCode',
      '*.bankDetails',
      '*.message'
    ],
    censor: '[REDACTED]'
  },
  transport: !isProduction && process.env.NODE_ENV !== 'test'
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname'
        }
      }
    : undefined
});
