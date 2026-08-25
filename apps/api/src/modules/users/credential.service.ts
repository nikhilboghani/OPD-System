import { randomInt, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

import { UserModel } from '@/modules/users/user.model';

const scrypt = promisify(scryptCallback);
const keyLength = 64;

export const normalizeCredentialPart = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 40);

const normalizeUsernamePart = (value: string) => normalizeCredentialPart(value) || 'user';

export const buildDefaultPassword = (lastName: string) =>
  `${normalizeCredentialPart(lastName) || 'user'}@123`;

export const generateUniqueUsername = async (firstName: string, lastName: string) => {
  const base = `${normalizeUsernamePart(firstName)}.${normalizeUsernamePart(lastName)}`;
  let candidate = base;

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const existing = await UserModel.exists({ username: candidate });

    if (!existing) {
      return candidate;
    }

    candidate = `${base}${randomInt(100, 1000)}`;
  }

  return `${base}${Date.now().toString().slice(-6)}`;
};

export const hashPassword = async (password: string) => {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = (await scrypt(password, salt, keyLength)) as Buffer;
  return `scrypt:${salt}:${derivedKey.toString('hex')}`;
};

export const verifyPassword = async (password: string, storedHash: string) => {
  const [algorithm, salt, key] = storedHash.split(':');

  if (algorithm !== 'scrypt' || !salt || !key) {
    return false;
  }

  const derivedKey = (await scrypt(password, salt, keyLength)) as Buffer;
  const storedKey = Buffer.from(key, 'hex');

  return storedKey.length === derivedKey.length && timingSafeEqual(storedKey, derivedKey);
};

export const validateSelectedPassword = (password: string) =>
  password.length >= 8 && /[a-z]/i.test(password) && /\d/.test(password);
