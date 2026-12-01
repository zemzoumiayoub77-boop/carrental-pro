/**
 * Deployment environment, independent of NODE_ENV (a local `next start` is
 * NODE_ENV=production but still a development machine).
 *   APP_ENV=development | staging | production
 * Unset:
 *   - on Vercel: production deployment → "production", preview → "staging";
 *   - elsewhere: "production" when NODE_ENV=production, else "development".
 * A forgotten variable on a real server therefore fails on the safe side.
 */
export type AppEnv = "development" | "staging" | "production";

export function resolveAppEnv(env: { APP_ENV?: string; VERCEL_ENV?: string; NODE_ENV?: string }): AppEnv {
  const v = env.APP_ENV;
  if (v === "development" || v === "staging" || v === "production") return v;
  if (env.VERCEL_ENV === "production") return "production";
  if (env.VERCEL_ENV === "preview") return "staging";
  return env.NODE_ENV === "production" ? "production" : "development";
}

export function appEnv(): AppEnv {
  return resolveAppEnv({ APP_ENV: process.env.APP_ENV, VERCEL_ENV: process.env.VERCEL_ENV, NODE_ENV: process.env.NODE_ENV });
}
