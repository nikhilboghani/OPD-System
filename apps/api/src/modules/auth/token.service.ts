import {
  createHmac,
  randomBytes,
  timingSafeEqual,
  createHash,
} from 'node:crypto';

import { env } from '@/config/env';
import type { UserDocument } from '@/modules/users/user.model';

type AccessTokenPayload = {
  sub: string;
  role: string;
  clinicId?: string;
  sessionVersion: number;
  exp: number;
};

const base64Url = (value: Buffer | string) => Buffer.from(value).toString('base64url');

const sign = (data: string, secret: string) =>
  createHmac('sha256', secret).update(data).digest('base64url');

export const refreshCookieName = 'opd_refresh_token';

export const createAccessToken = (user: UserDocument) => {
  const payload: AccessTokenPayload = {
    sub: user.id,
    role: user.role,
    clinicId: user.clinicId?.toString(),
    sessionVersion: user.sessionVersion,
    exp: Math.floor(Date.now() / 1000) + env.accessTokenExpiresInSeconds,
  };
  const header = { alg: 'HS256', typ: 'JWT' };
  const unsigned = `${base64Url(JSON.stringify(header))}.${base64Url(JSON.stringify(payload))}`;
  return `${unsigned}.${sign(unsigned, env.accessTokenSecret)}`;
};

export const verifyAccessToken = (token: string): AccessTokenPayload | null => {
  const [header, payload, signature] = token.split('.');

  if (!header || !payload || !signature) {
    return null;
  }

  const unsigned = `${header}.${payload}`;
  const expected = sign(unsigned, env.accessTokenSecret);
  const provided = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  if (provided.length !== expectedBuffer.length || !timingSafeEqual(provided, expectedBuffer)) {
    return null;
  }

  const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString()) as AccessTokenPayload;

  if (parsed.exp < Math.floor(Date.now() / 1000)) {
    return null;
  }

  return parsed;
};

export const createRefreshToken = () => randomBytes(48).toString('base64url');

export const hashRefreshToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

export const getRefreshExpiry = () => {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + env.refreshTokenExpiresInDays);
  return expiresAt;
};

export const getCookieValue = (cookieHeader: string | undefined, name: string) => {
  if (!cookieHeader) {
    return undefined;
  }

  const cookies = cookieHeader.split(';').map((part) => part.trim());
  const prefix = `${name}=`;
  const match = cookies.find((cookie) => cookie.startsWith(prefix));

  return match ? decodeURIComponent(match.slice(prefix.length)) : undefined;
};

export const refreshCookieOptions = {
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.isProduction ? 'strict' : 'lax',
  path: '/api/v1/auth',
  maxAge: env.refreshTokenExpiresInDays * 24 * 60 * 60 * 1000,
} as const;
