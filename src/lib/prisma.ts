import { PrismaClient } from "@prisma/client";
import { PrismaD1 } from "@prisma/adapter-d1";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { cache } from "react";

const globalForPrisma = globalThis as unknown as {
  __localPrisma?: PrismaClient;
};

function getLocalPrisma(): PrismaClient {
  if (!globalForPrisma.__localPrisma) {
    globalForPrisma.__localPrisma = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  }
  return globalForPrisma.__localPrisma;
}

const getRequestD1Prisma = cache((): PrismaClient | null => {
  try {
    const ctx = getCloudflareContext();
    const env = ctx?.env as unknown as { DB?: ConstructorParameters<typeof PrismaD1>[0] } | undefined;
    if (env?.DB) {
      const adapter = new PrismaD1(env.DB);
      return new PrismaClient({ adapter });
    }
  } catch {
    // Not running inside a Cloudflare Workers request context; fall back to local SQLite
  }
  return null;
});

function resolveClient(): PrismaClient {
  return getRequestD1Prisma() ?? getLocalPrisma();
}

export const getDb = resolveClient;

// Dual-mode Proxy so existing `prisma.<model>` calls work transparently on BOTH
// local Node.js SQLite AND Cloudflare Workers + D1 without rewriting every API route.
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = resolveClient();
    const value = Reflect.get(client, prop, receiver);
    if (typeof value === "function") {
      return value.bind(client);
    }
    return value;
  },
});
