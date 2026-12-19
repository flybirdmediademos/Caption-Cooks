interface CloudflareEnv {
  DB: D1Database;
  ASSETS: Fetcher;
  SESSION_SECRET?: string;
  NEXT_PUBLIC_APP_URL?: string;
  NEXT_PUBLIC_DEMO_MODE?: string;
  ALLOW_DEMO_LOGIN?: string;
  PAYMENT_MODE?: string;
  DELIVERY_MODE?: string;
  NOTIFICATION_MODE?: string;
  PRINT_MODE?: string;
}

declare global {
  interface D1Database {
    prepare(query: string): unknown;
    batch(statements: unknown[]): Promise<unknown[]>;
    exec(query: string): Promise<unknown>;
  }
  interface Fetcher {
    fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
  }
}

export type { CloudflareEnv };
