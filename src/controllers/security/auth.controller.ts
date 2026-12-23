import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '@/config/env.config';
import { fail, ok } from '@/helpers/response.helper';
import { LoginByPinDto } from '@/models/security/loginByPin.dto';
import { LoginDto } from '@/models/security/login.dto';
import * as authService from '@/services/security/auth.service';
import { AuthPayload } from '@/types/express';

interface PgError extends Error {
  code?: string;
}

/** `RAISE EXCEPTION` in plpgsql always maps to SQLSTATE P0001. */
const CREDENTIALS_ERROR_CODE = 'P0001';
const INVALID_CREDENTIALS_MESSAGE = 'Usuario o contraseña incorrectos.';

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  const dto = req.body as LoginDto;

  try {
    const result = await authService.login(dto);

    const payload: AuthPayload = {
      idUser: result.id_user,
      nickName: result.nick_name,
      idRole: result.id_role,
    };
    const token = jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN,
    } as jwt.SignOptions);

    res.json(ok({ token, user: result }));
  } catch (err) {
    const pgError = err as PgError;
    if (pgError.code === CREDENTIALS_ERROR_CODE) {
      res.status(401).json(fail(pgError.message || INVALID_CREDENTIALS_MESSAGE, 401));
      return;
    }
    next(err);
  }
}

export async function loginByPin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const dto = req.body as LoginByPinDto;

  try {
    const result = await authService.loginByPin(dto);

    const payload: AuthPayload = {
      idUser: result.id_user,
      nickName: result.nick_name,
      idRole: result.id_role,
    };
    const token = jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN,
    } as jwt.SignOptions);

    res.json(ok({ token, user: result }));
  } catch (err) {
    const pgError = err as PgError;
    if (pgError.code === CREDENTIALS_ERROR_CODE) {
      res.status(401).json(fail(pgError.message || INVALID_CREDENTIALS_MESSAGE, 401));
      return;
    }
    next(err);
  }
}
