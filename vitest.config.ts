import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  test: {
    environment: "node",
    globals: true,
    env: {
      DB_HOST: "localhost",
      DB_PORT: "5432",
      DB_NAME: "test_db",
      DB_USER: "test_user",
      DB_PASSWORD: "test_password",
      DB_SSL_MODE: "false",
      JWT_SECRET: "test_secret",
      JWT_EXPIRES_IN: "8h",
      PORT: "0",
    },
  },
});
