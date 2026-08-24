import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../app';

describe('API foundation routes', () => {
  const app = createApp();

  it('returns the health response', async () => {
    const response = await request(app).get('/api/v1/health').expect(200);

    expect(response.body).toEqual({
      success: true,
      message: 'Service is healthy',
      data: {
        status: 'UP',
      },
    });
    expect(response.headers['x-request-id']).toBeDefined();
  });

  it('returns the standard 404 response for unknown API routes', async () => {
    const response = await request(app).get('/api/v1/unknown').expect(404);

    expect(response.body).toEqual({
      success: false,
      message: 'Route not found',
      code: 'ROUTE_NOT_FOUND',
    });
  });
});
