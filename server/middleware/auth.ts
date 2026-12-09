import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { serverConfig, systemCapabilities } from '../config.js';
import { getSupabaseAdmin, upsertSupabaseProfile } from '../services/storeService.js';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    isDemo: boolean;
  };
}

export function signLocalToken(payload: { id: string; email: string; isDemo?: boolean }): string {
  return jwt.sign(
    { sub: payload.id, email: payload.email, isDemo: Boolean(payload.isDemo) },
    serverConfig.jwtSecret,
    { expiresIn: '7d' }
  );
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const queryToken = typeof req.query.token === 'string' ? req.query.token : undefined;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : queryToken;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  // Try Supabase token first when configured
  const supabase = getSupabaseAdmin();
  if (systemCapabilities.supabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.auth.getUser(token);
      if (!error && data.user) {
        await upsertSupabaseProfile({
          id: data.user.id,
          email: data.user.email || '',
          fullName: data.user.user_metadata?.full_name,
        });
        req.user = {
          id: data.user.id,
          email: data.user.email || '',
          isDemo: false,
        };
        return next();
      }
    } catch {
      // Fall through to check local demo token if running demo session
    }
  }

  // Verify local signed JWT
  try {
    const decoded = jwt.verify(token, serverConfig.jwtSecret) as {
      sub: string;
      email: string;
      isDemo?: boolean;
    };
    if (!decoded?.sub) {
      return res.status(401).json({ error: 'Invalid session token.' });
    }
    req.user = {
      id: decoded.sub,
      email: decoded.email,
      isDemo: Boolean(decoded.isDemo),
    };
    return next();
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
}
