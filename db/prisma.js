import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import prismaModule from "@prisma/client";

const { PrismaClient } = prismaModule;
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL must be set");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

export { prisma };
