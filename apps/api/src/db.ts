import { PrismaClient } from "@prisma/client";

/**
 * One client per process. Prisma pools the connections itself; creating a second client per
 * request is how a service runs out of them under load.
 */
let client: PrismaClient | undefined;

export function db(url?: string): PrismaClient {
  if (!client) client = new PrismaClient(url ? { datasourceUrl: url } : undefined);
  return client;
}

export async function disconnect(): Promise<void> {
  await client?.$disconnect();
  client = undefined;
}
