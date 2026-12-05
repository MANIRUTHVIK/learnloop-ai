import "dotenv/config";
import { neon } from "@neondatabase/serverless";
import { eq } from "drizzle-orm";
import { getDb } from "./index";
import { users } from "./schema";
import { hashPassword } from "../lib/auth/password";

async function seed() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not set");
  }

  const email = process.env.SEED_USER_EMAIL;
  const password = process.env.SEED_USER_PASSWORD;
  const name = process.env.SEED_USER_NAME || "Student";

  if (!email || !password) {
    throw new Error(
      "SEED_USER_EMAIL and SEED_USER_PASSWORD must be set in .env before running seed"
    );
  }

  // Ensure pgvector extension is enabled on Neon PostgreSQL
  const sql = neon(databaseUrl);
  await sql`CREATE EXTENSION IF NOT EXISTS vector;`;
  console.log("Verified pgvector extension.");

  const db = getDb();
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  const passwordHash = hashPassword(password);

  if (existing.length > 0) {
    await db
      .update(users)
      .set({ name, passwordHash, updatedAt: new Date() })
      .where(eq(users.id, existing[0].id));
    console.log(`Updated existing user: ${normalizedEmail}`);
  } else {
    await db.insert(users).values({
      email: normalizedEmail,
      name,
      passwordHash,
    });
    console.log(`Created user: ${normalizedEmail}`);
  }
}

seed()
  .then(() => {
    console.log("Seed completed successfully.");
    process.exit(0);
  })
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
