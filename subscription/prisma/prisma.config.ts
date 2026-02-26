import dotenv from "dotenv";

// Load environment variables so migrate can read DATABASE_URL here
dotenv.config();

/**
 * Prisma v7-style config for migrations.
 *
 * Move connection URLs out of schema.prisma and put them here so prisma migrate can read them.
 *
 * Usage: Prisma CLI / Migrate will read this file for the `migrate.url` value.
 */
const config = {
  migrate: {
    // Use DATABASE_URL for direct database migrations. If using Prisma Accelerate set PRISMA_ACCELERATE_URL.
    url: process.env.PRISMA_ACCELERATE_URL || process.env.DATABASE_URL,
  },
};

export default config;
