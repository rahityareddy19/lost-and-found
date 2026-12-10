import { seedDatabase } from "../src/lib/seed";
import { prisma } from "../src/lib/prisma";
import { isDemoMode } from "../src/lib/env";

/** `npm run db:reset`: wipe all tables before seeding. */
const RESET_FLAG = "--reset";
/** Explicit opt-in to load demo personas (public passwords) outside demo mode. */
const ALLOW_NON_DEMO_FLAG = "--allow-non-demo";

/**
 * CLI entry point for `npm run db:seed` / `npm run db:reset`.
 * Refuses to plant demo accounts when demo mode is disabled unless the
 * operator passes `--allow-non-demo`.
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (!isDemoMode() && !args.includes(ALLOW_NON_DEMO_FLAG)) {
    console.error(
      `Refusing to seed demo accounts with NEXT_PUBLIC_DEMO_MODE="false". Re-run with ${ALLOW_NON_DEMO_FLAG} if this is intentional.`
    );
    process.exitCode = 1;
    return;
  }

  await seedDatabase(args.includes(RESET_FLAG));
  console.log("Lost & Found Detective database seeded successfully.");
}

main()
  .catch((err: unknown) => {
    console.error("Seed error:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
