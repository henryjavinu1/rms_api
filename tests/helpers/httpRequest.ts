import http from 'node:http';

export interface TestResponse {
  status: number;
  body: unknown;
}

/**
 * Minimal HTTP request helper for smoke tests. Avoids adding a new
 * dependency (e.g. supertest) beyond the dependency list already fixed
 * in Phase 1 — Node's built-in `http` module is sufficient for these
 * boot/404/error-shape smoke assertions.
 *
 * An optional JSON-serializable `body` is sent with a
 * `Content-Type: application/json` header (needed for POST routes such
 * as /security/auth/login and /login-pin).
 */
export function request(
  server: http.Server,
  method: string,
  path: string,
  body?: unknown,
): Promise<TestResponse> {
  return new Promise((resolve, reject) => {
    const address = server.address();
    if (address === null || typeof address === 'string') {
      reject(new Error('Server is not listening on a network port'));
      return;
    }

    const payload = body === undefined ? undefined : JSON.stringify(body);

    const req = http.request(
      {
        host: '127.0.0.1',
        port: address.port,
        path,
        method,
        headers:
          payload === undefined
            ? undefined
            : {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload),
              },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          let parsedBody: unknown = null;
          try {
            parsedBody = raw.length > 0 ? JSON.parse(raw) : null;
          } catch {
            parsedBody = raw;
          }
          resolve({ status: res.statusCode ?? 0, body: parsedBody });
        });
      },
    );

    req.on('error', reject);
    if (payload !== undefined) {
      req.write(payload);
    }
    req.end();
  });
}
