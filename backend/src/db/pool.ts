import { Pool } from "pg";

export function databaseUrl(): string {
  return process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/orders";
}

export const pool = new Pool({ connectionString: databaseUrl() });
