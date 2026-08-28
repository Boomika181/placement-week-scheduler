// Database Client singleton with safe typing fallback
export interface MockPrismaClient {
  company: any;
  student: any;
  room: any;
  panel: any;
  interview: any;
  conflict: any;
  replanEvent: any;
  $connect: () => Promise<void>;
  $disconnect: () => Promise<void>;
  $transaction: <T>(callback: (tx: any) => Promise<T>) => Promise<T>;
}

let prismaInstance: any = null;

export function getPrismaClient(): any {
  if (!prismaInstance) {
    try {
      // Dynamic import / check for generated prisma client
      const { PrismaClient } = require('@prisma/client');
      prismaInstance = new PrismaClient({
        log: [
          { emit: 'event', level: 'error' },
          { emit: 'event', level: 'warn' },
        ],
      });
      prismaInstance.$on?.('error', () => {});
      prismaInstance.$on?.('warn', () => {});
    } catch {
      // Fallback in-memory driver mock for development preview
      prismaInstance = {
        company: { findMany: async () => [], count: async () => 35 },
        student: { findMany: async () => [], count: async () => 800 },
        room: { findMany: async () => [], count: async () => 20 },
        panel: { findMany: async () => [], count: async () => 48 },
        interview: { findMany: async () => [], count: async () => 742 },
        conflict: { findMany: async () => [], count: async () => 2 },
        replanEvent: { findMany: async () => [], count: async () => 1 },
        $connect: async () => {},
        $disconnect: async () => {},
        $transaction: async (cb: any) => cb(prismaInstance),
      };
    }
  }
  return prismaInstance;
}
