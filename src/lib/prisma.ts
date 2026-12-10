import fs from "fs";
import os from "os";
import path from "path";
import { PrismaClient } from "@prisma/client";

function resolveDatabaseUrl(): string {
  const configured = process.env.DATABASE_URL?.trim();
  if (configured) {
    return configured;
  }

  const templatePath = path.join(/*turbopackIgnore: true*/ process.cwd(), "prisma", "template.db");
  const isServerless = Boolean(
    process.env.VERCEL ||
      process.env.VERCEL_ENV ||
      process.env.AWS_LAMBDA_FUNCTION_NAME
  );

  if (isServerless) {
    const tmpDb = path.join(os.tmpdir(), "lfd-demo.db");
    const needsCopy =
      !fs.existsSync(tmpDb) || fs.statSync(tmpDb).size === 0;
    if (needsCopy && fs.existsSync(templatePath)) {
      const staged = `${tmpDb}.${process.pid}.${Date.now()}.tmp`;
      fs.copyFileSync(templatePath, staged);
      try {
        fs.renameSync(staged, tmpDb);
      } catch {
        // Another concurrent invocation completed the copy first
        try {
          fs.unlinkSync(staged);
        } catch {
          // ignore cleanup failure
        }
      }
    }
    const url = `file:${tmpDb}`;
    process.env.DATABASE_URL = url;
    return url;
  }

  const localDb = path.join(/*turbopackIgnore: true*/ process.cwd(), "prisma", "dev.db");
  if (!fs.existsSync(localDb) && fs.existsSync(templatePath)) {
    fs.copyFileSync(templatePath, localDb);
  }
  const url = "file:./dev.db";
  process.env.DATABASE_URL = url;
  return url;
}

const resolvedUrl = resolveDatabaseUrl();

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: {
      db: {
        url: resolvedUrl,
      },
    },
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
