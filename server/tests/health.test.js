import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

describe('System Health & Deployment Infrastructure', () => {
  it('GET /api/v1/health returns 200 OK with healthy status and timestamp', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'healthy');
    expect(res.body).toHaveProperty('timestamp');
    expect(res.body).toHaveProperty('uptime');
    expect(typeof res.body.uptime).toBe('number');
  });

  it('express app has trust proxy configured to 2 for Vercel + Render proxy hops', () => {
    expect(app.get('trust proxy')).toBe(2);
  });

  it('returns 404 with standardized error envelope for non-existent routes', async () => {
    const res = await request(app).get('/api/v1/non-existent-endpoint');

    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('success', false);
    expect(res.body.error).toHaveProperty('code', 'NOT_FOUND');
  });

  it('GET / serves the interactive workflow console HTML with project motto', async () => {
    const res = await request(app).get('/');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain('Service Above Self • We Serve');
    expect(res.text).toContain('Club Management Platform');
  });

  it('GET /api/v1/public/settings returns whitelisted public club profile', async () => {
    const res = await request(app).get('/api/v1/public/settings');

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(res.body.data).toHaveProperty('motto', 'Service Above Self • We Serve');
    expect(res.body.data).toHaveProperty('clubName');
  });

  it('GET /api/v1/public/workflow returns 5-stage workflow overview & modules', async () => {
    const res = await request(app).get('/api/v1/public/workflow');

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(res.body.data).toHaveProperty('modules');
    expect(res.body.data.modules.length).toBe(13);
    expect(res.body.data.counters).toHaveProperty('nextReceiptPreview');
  });
});
