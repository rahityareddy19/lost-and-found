import fs from "fs";
import os from "os";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { isDemoMode, isProduction, isServerless } from "@/lib/env";

/** Pre-seeded SQLite snapshot shipped with the app (see `outputFileTracingIncludes`). */
const TEMPLATE_DB_PATH = path.join(
  /*turbopackIgnore: true*/ process.cwd(),
  "prisma",
  "template.db"
);
const LOCAL_DB_PATH = path.join(/*turbopackIgnore: true*/ process.cwd(), "prisma", "dev.db");
/** Prisma resolves relative SQLite paths against `prisma/schema.prisma`. */
const LOCAL_DB_URL = "file:./dev.db";
const SERVERLESS_DB_FILE_NAME = "lfd-demo.db";

/**
 * Copies the template database into the writable temp directory used on
 * read-only serverless platforms. The copy is staged under a unique name and
 * atomically renamed, so concurrent cold starts never observe a partial file.
 */
function stageServerlessDatabase(): string {
  const tmpDb = path.join(os.tmpdir(), SERVERLESS_DB_FILE_NAME);
  const needsCopy = !fs.existsSync(tmpDb) || fs.statSync(tmpDb).size === 0;
  if (needsCopy && fs.existsSync(TEMPLATE_DB_PATH)) {
    const staged = `${tmpDb}.${process.pid}.${Date.now()}.tmp`;
    fs.copyFileSync(TEMPLATE_DB_PATH, staged);
    try {
      fs.renameSync(staged, tmpDb);
    } catch {
      // Another concurrent invocation completed the copy first.
      fs.rmSync(staged, { force: true });
    }
  }
  return `file:${tmpDb}`;
}

/** Creates `prisma/dev.db` from the template on first local run. */
function ensureLocalDatabase(): string {
  if (!fs.existsSync(LOCAL_DB_PATH) && fs.existsSync(TEMPLATE_DB_PATH)) {
    fs.copyFileSync(TEMPLATE_DB_PATH, LOCAL_DB_PATH);
  }
  return LOCAL_DB_URL;
}

/**
 * Resolves the database URL: an explicit `DATABASE_URL` always wins; otherwise
 * the zero-config SQLite file is prepared for the current platform.
 */
function resolveDatabaseUrl(): string {
  const configured = process.env.DATABASE_URL?.trim();
  if (configured) return configured;

  if (!isDemoMode()) {
    console.warn(
      "[db] DATABASE_URL is not set; using the bundled demo SQLite template. Configure DATABASE_URL for a real deployment."
    );
  }
  const url = isServerless() ? stageServerlessDatabase() : ensureLocalDatabase();
  process.env.DATABASE_URL = url;
  return url;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/** Shared Prisma client, reused across hot reloads in development. */
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: { db: { url: resolveDatabaseUrl() } },
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (!isProduction()) {
  globalForPrisma.prisma = prisma;
}
