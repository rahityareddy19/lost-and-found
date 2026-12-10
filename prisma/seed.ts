import { seedDatabase } from "../src/lib/seed";
import { prisma } from "../src/lib/prisma";

async function main() {
  const force = process.argv.includes("--reset");
  await seedDatabase(force);
  console.log("Lost & Found Detective database seeded successfully.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
