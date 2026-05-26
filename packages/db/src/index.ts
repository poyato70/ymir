import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";
import type { Prisma } from "./generated/prisma/client.js";

export type YmirDbClient = PrismaClient;
export type YmirTransactionClient = Prisma.TransactionClient;

export interface DbClientOptions {
  readonly databaseUrl?: string;
  readonly logQueries?: boolean;
}

export const createDbClient = (options: DbClientOptions = {}): YmirDbClient => {
  const connectionString = options.databaseUrl ?? process.env.DATABASE_URL;

  if (connectionString === undefined) {
    throw new Error("DATABASE_URL is required to create the Ymir database client");
  }

  const adapter = new PrismaPg({
    connectionString
  });

  return new PrismaClient({
    adapter,
    log: options.logQueries ? ["query", "warn", "error"] : ["warn", "error"]
  });
};

export const closeDbClient = async (client: YmirDbClient): Promise<void> => {
  await client.$disconnect();
};

export { PrismaClient };
export type { Prisma };
