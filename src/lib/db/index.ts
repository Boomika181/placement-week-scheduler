import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient(): PrismaClient {
  let databaseUrl = process.env.DATABASE_URL;

  // Fix: Handle literal brackets in the password
  // We try to be smart: if they are present, we might need to remove them (placeholder) 
  // or encode them (literal password). 
  if (databaseUrl && (databaseUrl.includes('[') || databaseUrl.includes(']'))) {
    // If it looks like a placeholder [PASSWORD], remove them
    // Otherwise encode them
    if (databaseUrl.includes(':[') && databaseUrl.includes(']@')) {
      databaseUrl = databaseUrl.replace(':[', ':').replace(']@', '@');
    } else {
      databaseUrl = databaseUrl.replace(/\[/g, '%5B').replace(/\]/g, '%5D');
    }
  }

  // Supabase Pooler Optimization: Add pgbouncer=true if using the transaction pooler (port 6543)
  if (databaseUrl && databaseUrl.includes(':6543/') && !databaseUrl.includes('pgbouncer=')) {
    const separator = databaseUrl.includes('?') ? '&' : '?';
    databaseUrl = `${databaseUrl}${separator}pgbouncer=true&connect_timeout=60&pool_timeout=60&statement_timeout=60000`;
  }

  try {
    const client = new PrismaClient({
      datasources: {
        db: {
          url: databaseUrl,
        },
      },
      log: [
        { emit: 'event', level: 'error' },
        { emit: 'event', level: 'warn' },
      ],
    });

    // Handle events silently so unhandled event errors are not thrown
    (client as any).$on?.('error', () => {});
    (client as any).$on?.('warn', () => {});

    return client;
  } catch (err) {
    return new Proxy({} as PrismaClient, {
      get() {
        return () => Promise.reject(new Error('Database client not initialized'));
      },
    });
  }
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

let lastCheckTime = 0;
let lastCheckResult = false;
let isChecking = false;
const CHECK_CACHE_TTL_MS = 20000; // Cache connection status for 20 seconds

export async function checkDatabaseConnection(): Promise<boolean> {
  const now = Date.now();
  if (now - lastCheckTime < CHECK_CACHE_TTL_MS && !isChecking) {
    return lastCheckResult;
  }

  if (isChecking) {
    return lastCheckResult;
  }

  if (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('USER:PASSWORD')) {
    lastCheckTime = now;
    lastCheckResult = false;
    return false;
  }

  isChecking = true;
  try {
    // Timeout connectivity test within 5 seconds for initial pooler connections
    const queryPromise = prisma.$queryRaw`SELECT 1`;
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('DB connection timeout')), 5000)
    );

    await Promise.race([queryPromise, timeoutPromise]);
    lastCheckResult = true;
  } catch (err: any) {
    console.error('[DB Connection Check Failed]:', err.message);
    lastCheckResult = false;
  } finally {
    lastCheckTime = Date.now();
    isChecking = false;
  }

  return lastCheckResult;
}

export default prisma;

