import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Application } from 'express';
import { env } from '@/config/env.config';
import { errorHandler } from '@/middlewares/errorHandler.middleware';
import { fail } from '@/helpers/response.helper';
import routes from '@/routes';

export class Server {
  public app: Application;
  private readonly port: number;

  constructor() {
    this.app = express();
    this.port = env.PORT;

    this.middlewares();
    this.routes();
  }

  /**
   * Registers body-parsers -> cors -> cookie-parser -> static, in that
   * exact order, BEFORE routes() is called.
   *
   * `/uploads` is served statically and PUBLICLY (no `validarJwt` gate,
   * same posture as `/api/v1/health`) because it only ever contains
   * server-generated, re-encoded image files (company logo, future
   * product images) written by `saveCompanyLogoFile` — never raw
   * client-controlled filenames or buffers. `express.static` itself
   * rejects `..` traversal attempts in the request path.
   */
  private middlewares(): void {
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));
    this.app.use(cors());
    this.app.use(cookieParser());
    this.app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads')));
  }

  /**
   * Mounts the versioned router tree, then a global 404 handler for any
   * request outside /api/v1, then errorHandler LAST. errorHandler must
   * be the final middleware registered in the whole stack — Express
   * only treats a 4-arg handler as an error handler, and only requests
   * reaching it after routes/404 will be caught. Registering it earlier
   * (the ported SMARTPOS_API bug) makes it dead code.
   */
  private routes(): void {
    this.app.use('/api/v1', routes);

    this.app.use((req, res) => {
      res.status(404).json(fail(`Not Found: ${req.originalUrl}`, 404));
    });

    this.app.use(errorHandler);
  }

  public start(): void {
    this.app.listen(this.port, () => {
      console.log(`[rms_api] Server listening on port ${this.port}`);
    });
  }
}
