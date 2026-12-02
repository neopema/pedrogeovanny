// Local placeholder stub for the gitignored blog secret module.
// Fails closed when unconfigured so the blog form remains locked.
export const MASTER_PASSWORD: string =
  globalThis.crypto?.randomUUID?.() ?? String(Math.random());
