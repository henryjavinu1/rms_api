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
 */
export function request(
  server: http.Server,
  method: string,
  path: string,
): Promise<TestResponse> {
  return new Promise((resolve, reject) => {
    const address = server.address();
    if (address === null || typeof address === 'string') {
      reject(new Error('Server is not listening on a network port'));
      return;
    }

    const req = http.request(
      {
        host: '127.0.0.1',
        port: address.port,
        path,
        method,
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          let body: unknown = null;
          try {
            body = raw.length > 0 ? JSON.parse(raw) : null;
          } catch {
            body = raw;
          }
          resolve({ status: res.statusCode ?? 0, body });
        });
      },
    );

    req.on('error', reject);
    req.end();
  });
}
