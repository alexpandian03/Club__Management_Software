import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, disconnectTestDb } from './testDb.js';
import { seedDatabase } from '../scripts/seed.js';
import { User, RefreshToken, RotatedRefreshToken, Role } from '../src/models/index.js';
import { hashRefreshToken, getAccessTokenExpiry } from '../src/utils/tokenHelper.js';
import { logger } from '../src/utils/logger.js';

const getSuperAdminCredentials = () => ({
  email: process.env.SUPER_ADMIN_EMAIL || 'superadmin@test.org',
  password: process.env.SUPER_ADMIN_PASSWORD || 'TestSuperAdmin@1234'
});

const extractRefreshTokenValue = (setCookieHeader) => {
  const cookie = (setCookieHeader || []).find((c) => c.startsWith('refreshToken='));
  if (!cookie) return null;
  return cookie.split(';')[0].replace('refreshToken=', '');
};

describe('Refresh Token Rotation Grace Window & Reuse Detection', () => {
  const originalGrace = process.env.REFRESH_ROTATION_GRACE_SECONDS;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalAccessTtl = process.env.ACCESS_TOKEN_TTL_SECONDS;

  beforeAll(async () => {
    await connectTestDb();
    process.env.SUPER_ADMIN_EMAIL = process.env.SUPER_ADMIN_EMAIL || 'superadmin@test.org';
    process.env.SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || 'TestSuperAdmin@1234';
    await User.deleteMany({});
    await RefreshToken.deleteMany({});
    await RotatedRefreshToken.deleteMany({});
    await Role.deleteMany({});
    await seedDatabase();
  }, 30000);

  afterAll(async () => {
    await disconnectTestDb();
  });

  afterEach(() => {
    if (originalGrace === undefined) {
      delete process.env.REFRESH_ROTATION_GRACE_SECONDS;
    } else {
      process.env.REFRESH_ROTATION_GRACE_SECONDS = originalGrace;
    }
    process.env.NODE_ENV = originalNodeEnv;
    if (originalAccessTtl === undefined) {
      delete process.env.ACCESS_TOKEN_TTL_SECONDS;
    } else {
      process.env.ACCESS_TOKEN_TTL_SECONDS = originalAccessTtl;
    }
    vi.restoreAllMocks();
  });

  it('rotation deletes the old hash from RefreshToken and allows repeat within grace window without issuing new refresh cookie', async () => {
    process.env.REFRESH_ROTATION_GRACE_SECONDS = '10';
    const ua = 'Mozilla/5.0 Chrome/120.0.0.0 Safari/537.36';

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('User-Agent', ua)
      .send(getSuperAdminCredentials());
    expect(loginRes.status).toBe(200);

    const oldCookie = loginRes.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));
    const oldRaw = extractRefreshTokenValue(loginRes.headers['set-cookie']);
    const oldHash = hashRefreshToken(oldRaw);

    // First refresh rotates token and deletes oldHash from RefreshToken
    const refresh1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('User-Agent', ua)
      .set('Cookie', [oldCookie]);

    expect(refresh1.status).toBe(200);
    expect(refresh1.body.data.accessToken).toBeTruthy();
    expect(extractRefreshTokenValue(refresh1.headers['set-cookie'])).toBeTruthy();

    const deletedOld = await RefreshToken.findOne({ tokenHash: oldHash });
    expect(deletedOld).toBeNull();

    // Repeat with oldCookie within 10s grace window & same UA family succeeds WITHOUT new refresh cookie
    const refresh2 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('User-Agent', ua)
      .set('Cookie', [oldCookie]);

    expect(refresh2.status).toBe(200);
    expect(refresh2.body.data.accessToken).toBeTruthy();
    expect(refresh2.headers['set-cookie']).toBeUndefined();
  });

  it('rejects with 401, revokes all user tokens, and logs without raw tokens after grace window expires', async () => {
    process.env.REFRESH_ROTATION_GRACE_SECONDS = '10';
    const ua = 'Mozilla/5.0 Chrome/120.0.0.0 Safari/537.36';
    const warnSpy = vi.spyOn(logger, 'warn');

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('User-Agent', ua)
      .send(getSuperAdminCredentials());
    const oldCookie = loginRes.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));
    const oldRaw = extractRefreshTokenValue(loginRes.headers['set-cookie']);
    const oldHash = hashRefreshToken(oldRaw);

    const refresh1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('User-Agent', ua)
      .set('Cookie', [oldCookie]);
    expect(refresh1.status).toBe(200);
    const newCookie = refresh1.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));

    // Expire the grace window in DB
    await RotatedRefreshToken.updateOne(
      { tokenHash: oldHash },
      { $set: { graceExpiresAt: new Date(Date.now() - 5000) } }
    );

    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('User-Agent', ua)
      .set('Cookie', [oldCookie]);
    expect(replayRes.status).toBe(401);

    // All active refresh tokens (including newCookie) must be revoked
    const afterRevoke = await request(app)
      .post('/api/v1/auth/refresh')
      .set('User-Agent', ua)
      .set('Cookie', [newCookie]);
    expect(afterRevoke.status).toBe(401);

    // Security log contains no raw token
    expect(warnSpy).toHaveBeenCalled();
    const logSerialized = JSON.stringify(warnSpy.mock.calls);
    expect(logSerialized).toContain('REFRESH_TOKEN_REUSE_DETECTED');
    expect(logSerialized).not.toContain(oldRaw);
  });

  it('rejects reuse of a stolen old token from a different user-agent family even within grace window', async () => {
    process.env.REFRESH_ROTATION_GRACE_SECONDS = '10';

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('User-Agent', 'Mozilla/5.0 Chrome/120.0.0.0')
      .send(getSuperAdminCredentials());
    const oldCookie = loginRes.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));

    const refresh1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('User-Agent', 'Mozilla/5.0 Chrome/120.0.0.0')
      .set('Cookie', [oldCookie]);
    expect(refresh1.status).toBe(200);
    const newCookie = refresh1.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));

    // Attacker with Firefox replays oldCookie immediately
    const stolenReplay = await request(app)
      .post('/api/v1/auth/refresh')
      .set('User-Agent', 'Mozilla/5.0 Firefox/121.0')
      .set('Cookie', [oldCookie]);
    expect(stolenReplay.status).toBe(401);

    // Victim's newCookie is also revoked
    const victimRetry = await request(app)
      .post('/api/v1/auth/refresh')
      .set('User-Agent', 'Mozilla/5.0 Chrome/120.0.0.0')
      .set('Cookie', [newCookie]);
    expect(victimRetry.status).toBe(401);
  });

  it('REFRESH_ROTATION_GRACE_SECONDS=0 disables grace window and rejects immediate replay', async () => {
    process.env.REFRESH_ROTATION_GRACE_SECONDS = '0';
    const ua = 'Mozilla/5.0 Chrome/120.0.0.0';

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('User-Agent', ua)
      .send(getSuperAdminCredentials());
    const oldCookie = loginRes.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));

    const refresh1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('User-Agent', ua)
      .set('Cookie', [oldCookie]);
    expect(refresh1.status).toBe(200);

    const immediateReplay = await request(app)
      .post('/api/v1/auth/refresh')
      .set('User-Agent', ua)
      .set('Cookie', [oldCookie]);
    expect(immediateReplay.status).toBe(401);
  });

  it('refuses ACCESS_TOKEN_TTL_SECONDS below 15 minutes when NODE_ENV is production', () => {
    process.env.NODE_ENV = 'production';
    process.env.ACCESS_TOKEN_TTL_SECONDS = '60';
    expect(() => getAccessTokenExpiry()).toThrow(/15 minutes/i);
  });
});
