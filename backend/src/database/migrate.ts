import fs from "fs";
import path from "path";
import { pool } from "./database.provider";

export async function migrate(): Promise<void> {
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (id text PRIMARY KEY)`);
  const dir = [path.join(__dirname, "../../migrations"), path.join(__dirname, "../../../migrations")].find((candidate) =>
    fs.existsSync(candidate),
  );

  if (!dir) throw new Error("Migrations directory was not found");

  const files = fs.readdirSync(dir).filter((name) => name.endsWith(".sql")).sort();

  for (const file of files) {
    const applied = await pool.query("SELECT 1 FROM schema_migrations WHERE id = $1", [file]);

    if (applied.rowCount) continue;

    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    await pool.query(sql);
    await pool.query("INSERT INTO schema_migrations (id) VALUES ($1)", [file]);
  }
}

if (require.main === module) {
  migrate()
    .then(() => pool.end())
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}
