import { defineConfig } from 'drizzle-kit';

// Load web/.env so DATABASE_URL is available to drizzle-kit commands
// (CI can keep setting it as a real environment variable instead).
try {
  process.loadEnvFile();
} catch {
  /* no .env file — fine for `generate`, required for migrate/studio */
}

// `drizzle-kit generate` needs no database — it diffs ./db/schema.ts into SQL
// migrations under ./db/migrations. DATABASE_URL is only required for
// `drizzle-kit migrate` / `push` / `studio`.
export default defineConfig({
  dialect: 'postgresql',
  schema: './db/schema.ts',
  out: './db/migrations',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgres://localhost:5432/tripsplit',
  },
  verbose: true,
  strict: true,
});
