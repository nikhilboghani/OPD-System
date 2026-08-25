import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { buildDefaultPassword, hashPassword, verifyPassword } from '@/modules/users/credential.service';
import { UserRole } from '@/modules/users/user-role';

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

  it('blocks protected routes without authentication', async () => {
    const response = await request(app).get('/api/v1/clinics').expect(401);

    expect(response.body).toMatchObject({
      success: false,
      code: 'AUTHENTICATION_REQUIRED',
    });
  });
});

describe('credential rules', () => {
  it('builds the required default password from the last name', () => {
    expect(buildDefaultPassword(' Patel ')).toBe('patel@123');
  });

  it('stores password hashes without keeping plain text', async () => {
    const hash = await hashPassword('patel@123');

    expect(hash).not.toBe('patel@123');
    expect(await verifyPassword('patel@123', hash)).toBe(true);
    expect(await verifyPassword('wrong-password', hash)).toBe(false);
  });
});

describe('role constants', () => {
  it('keeps supported roles centralized', () => {
    expect(UserRole).toEqual({
      SUPER_ADMIN: 'SUPER_ADMIN',
      ADMIN: 'ADMIN',
      DOCTOR: 'DOCTOR',
      RECEPTIONIST: 'RECEPTIONIST',
    });
  });
});
