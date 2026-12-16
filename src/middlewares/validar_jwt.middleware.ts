import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '@/config/env.config';
import { query } from '@/helpers/db.helper';
import { fail } from '@/helpers/response.helper';
import { AuthPayload } from '@/types/express';

interface AuthStatusRow {
  o_is_valid: boolean;
  o_permissions: string[] | null;
}

/**
 * Routes that must remain publicly reachable without a Bearer token.
 * Exact-path match against req.originalUrl (no prefix/wildcard matching).
 */
const PUBLIC_PATHS = [
  '/api/v1/health',
  '/api/v1/security/auth/login',
  '/api/v1/security/auth/login-pin',
];

export async function validarJwt(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (PUBLIC_PATHS.includes(req.originalUrl)) {
    next();
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json(fail('Missing or invalid Authorization header', 401));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json(fail('Missing or invalid Authorization header', 401));
    return;
  }

  let payload: AuthPayload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET) as unknown as AuthPayload;
  } catch {
    res.status(401).json(fail('Invalid or expired token', 401));
    return;
  }

  try {
    const rows = await query<AuthStatusRow>(
      'SELECT * FROM security.fn_get_user_auth_status(p_id_user => $1)',
      [payload.idUser],
    );
    const status = rows[0];

    if (!status || !status.o_is_valid) {
      res.status(401).json(fail('User is no longer valid', 401));
      return;
    }

    req.auth = {
      idUser: payload.idUser,
      nickName: payload.nickName,
      idRole: payload.idRole,
      permissions: status.o_permissions ?? [],
    };

    next();
  } catch {
    res.status(401).json(fail('Unable to verify user status', 401));
  }
}
