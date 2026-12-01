/**
 * Deployment environment, independent of NODE_ENV (a local `next start` is
 * NODE_ENV=production but still a development machine).
 *   APP_ENV=development | staging | production
 * Unset: "production" when NODE_ENV=production, else "development" — so a
 * forgotten variable on a real server fails on the safe side.
 */
export type AppEnv = "development" | "staging" | "production";

export function appEnv(): AppEnv {
  const v = process.env.APP_ENV;
  if (v === "development" || v === "staging" || v === "production") return v;
  return process.env.NODE_ENV === "production" ? "production" : "development";
}
