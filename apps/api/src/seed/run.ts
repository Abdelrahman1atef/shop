import { PrismaClient } from "@prisma/client";
import { readEnv } from "../env.js";
import { seed } from "./seed.js";

/**
 * `npm run db:seed` — safe to run twice, and safe to run against a database somebody has been
 * clicking in: it adds the seed rows and leaves everything else alone.
 */
const env = readEnv();
const prisma = new PrismaClient({ datasourceUrl: env.DATABASE_URL });

try {
  await seed(prisma);
  console.log("seed complete");
} finally {
  await prisma.$disconnect();
}
