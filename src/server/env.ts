import 'server-only';

/** Read a required server env var. Throws at call time, never at import/build time. */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var ${name}. Run \`neon env pull\` or set it with \`wrangler secret put\`.`);
  return value;
}
