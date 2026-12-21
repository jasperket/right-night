import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import {
  testDatabaseUrl,
  testSigningSecret,
} from "./tests/integration/helpers/env";

const alias = { "@": fileURLToPath(new URL("./src", import.meta.url)) };

export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: "unit",
          include: ["src/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        resolve: { alias },
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          environment: "node",
          fileParallelism: false,
          env: {
            DATABASE_URL: testDatabaseUrl,
            N8N_SIGNING_SECRET: testSigningSecret,
            N8N_WEBHOOK_BASE_URL: "http://localhost:5678/webhook",
            APP_BASE_URL: "http://localhost:3000",
            BETTER_AUTH_SECRET: "integration-test-auth-secret-32-chars!",
            BETTER_AUTH_URL: "http://localhost:3000",
            SMTP_HOST: "localhost",
            SMTP_PORT: "1025",
            EMAIL_FROM: "Right Night <hello@rightnight.test>",
          },
        },
      },
    ],
  },
});
