import { describe, expect, it } from "vitest";
import { resolveAppEnv } from "./app-env";
import { resolveSiteUrl } from "./site-url";

describe("resolveAppEnv", () => {
  it("uses APP_ENV when set", () => {
    expect(resolveAppEnv({ APP_ENV: "development", VERCEL_ENV: "production", NODE_ENV: "production" })).toBe("development");
  });
  it("falls back to Vercel's environment, safe side first", () => {
    expect(resolveAppEnv({ VERCEL_ENV: "production" })).toBe("production");
    expect(resolveAppEnv({ VERCEL_ENV: "preview", NODE_ENV: "production" })).toBe("staging");
  });
  it("falls back to NODE_ENV elsewhere", () => {
    expect(resolveAppEnv({ NODE_ENV: "production" })).toBe("production");
    expect(resolveAppEnv({ NODE_ENV: "development" })).toBe("development");
    expect(resolveAppEnv({ APP_ENV: "prod" })).toBe("development");
  });
});

describe("resolveSiteUrl", () => {
  it("prefers the explicit public URL", () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://hidaya.ma/", NEXT_PUBLIC_VERCEL_URL: "x.vercel.app" })).toBe("https://hidaya.ma");
  });
  it("uses the production domain on a Vercel production deployment", () => {
    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_VERCEL_ENV: "production",
        NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL: "carrental-pro.vercel.app",
        NEXT_PUBLIC_VERCEL_URL: "carrental-pro-abc123.vercel.app",
      }),
    ).toBe("https://carrental-pro.vercel.app");
  });
  it("uses the deployment URL on a preview", () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_VERCEL_ENV: "preview", NEXT_PUBLIC_VERCEL_URL: "carrental-pro-git-x.vercel.app" })).toBe(
      "https://carrental-pro-git-x.vercel.app",
    );
  });
  it("returns nothing locally (localhost default applies)", () => {
    expect(resolveSiteUrl({})).toBeUndefined();
  });
});
