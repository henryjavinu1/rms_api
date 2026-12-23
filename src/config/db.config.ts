import { Pool } from 'pg';
import { env } from '@/config/env.config';

export const db = new Pool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  ssl: env.DB_SSL_MODE === 'require' ? { rejectUnauthorized: false } : false,
  max: 20,
});
