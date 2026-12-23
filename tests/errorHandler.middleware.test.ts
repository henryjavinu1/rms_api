import http from 'node:http';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { errorHandler } from '@/middlewares/errorHandler.middleware';
import { request } from './helpers/httpRequest';

describe('errorHandler middleware', () => {
  let server: http.Server;

  beforeAll(() => {
    const app = express();

    app.get('/boom', (_req, _res, next) => {
      const err = Object.assign(new Error('Something exploded'), {
        statusCode: 422,
      });
      next(err);
    });

    app.get('/boom-default-status', (_req, _res, next) => {
      next(new Error('No explicit status'));
    });

    // errorHandler registered strictly last, after the routes that throw.
    app.use(errorHandler);

    server = app.listen(0);
  });

  afterAll(() => {
    server.close();
  });

  it('catches next(err) and responds with the fail() shape, no stack trace leaked', async () => {
    const res = await request(server, 'GET', '/boom');

    expect(res.status).toBe(422);
    expect(res.body).toEqual({
      success: false,
      status: 422,
      data: null,
      message: 'Something exploded',
    });

    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('at ');
    expect(serialized).not.toContain('.ts:');
  });

  it('falls back to status 400 when the error has no statusCode', async () => {
    const res = await request(server, 'GET', '/boom-default-status');

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      success: false,
      status: 400,
      message: 'No explicit status',
    });
  });
});
