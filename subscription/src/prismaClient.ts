// Use runtime require to avoid TypeScript import issues with different Prisma client shapes
const pkg = require("@prisma/client");
const PrismaCtor = pkg?.PrismaClient || pkg?.default || pkg;

const accelerateUrl = process.env.PRISMA_ACCELERATE_URL;
const databaseUrl = process.env.DATABASE_URL;

let prisma: any;

if (accelerateUrl) {
  prisma = new PrismaCtor({ accelerateUrl } as any);
} else {
  prisma = new PrismaCtor({ adapter: { connectionString: databaseUrl } } as any);
}

export default prisma;
