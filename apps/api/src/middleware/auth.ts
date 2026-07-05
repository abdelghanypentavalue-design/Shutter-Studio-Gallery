import crypto from 'node:crypto';
import { Request, Response, NextFunction } from 'express';
import { ADMIN_EMAIL, ADMIN_PASSWORD } from '../config/index.js';

const AUTH_SECRET = process.env.AUTH_SECRET || 'shutter-studio-local-dev-secret';

function sign(payload: string): string {
  return crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
}

function createSessionToken(email: string, expiresAt: number): string {
  const payload = `${email}|${expiresAt}`;
  return Buffer.from(`${payload}|${sign(payload)}`).toString('base64url');
}

function verifySessionToken(token: string): { email: string; expiresAt: number } | null {
  try {
    const decoded = Buffer.from(token, 'base64url').toString('utf8');
    const parts = decoded.split('|');
    if (parts.length !== 3) return null;

    const [email, expiresAtStr, signature] = parts;
    const expiresAt = Number(expiresAtStr);
    if (!email || !Number.isFinite(expiresAt) || expiresAt < Date.now()) return null;
    if (signature !== sign(`${email}|${expiresAt}`)) return null;

    return { email, expiresAt };
  } catch {
    return null;
  }
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: 'Unauthorized' });
    return;
  }

  const session = verifySessionToken(authHeader.slice(7));
  if (!session) {
    res.status(401).json({ success: false, error: 'Session expired' });
    return;
  }

  (req as Request & { user: { email: string } }).user = { email: session.email };
  next();
}

export function login(email: string, password: string): { token: string; email: string; expires_at: number } | null {
  if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
    return {
      token: createSessionToken(email, expiresAt),
      email,
      expires_at: expiresAt,
    };
  }
  return null;
}

export function logout(_token: string): void {
  // Stateless tokens — client discards on logout
}
