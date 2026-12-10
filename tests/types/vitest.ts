// Values provided by the global setup of the integration project (tests/integration/support/).
declare module 'vitest' {
  export interface ProvidedContext {
    testDatabaseUrl: string;
  }
}

export {};
