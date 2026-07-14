// Global declarations for Deno namespace to satisfy standard TypeScript compiler checks in the editor

declare namespace Deno {
  export interface Env {
    get(key: string): string | undefined;
  }
  export const env: Env;
  export function serve(handler: (request: Request) => Response | Promise<Response>): any;
}
