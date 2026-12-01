import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const env = { RESEND_API_KEY: undefined as string | undefined, EMAIL_FROM: undefined as string | undefined };
vi.mock("./env.server", () => ({ getServerEnv: () => env }));

const { sendEmail, esc } = await import("./email.server");
const { emailLayout, detailRows } = await import("./email-layout.server");

const mail = { to: "client@example.ma", subject: "Réservation confirmée", html: "<p>x</p>", text: "x" };
const respond = (status: number, body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

afterEach(() => {
  env.RESEND_API_KEY = undefined;
  env.EMAIL_FROM = undefined;
  vi.restoreAllMocks();
});

describe("sendEmail", () => {
  it("skips (never pretends to send) when Resend is not configured", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const fetchImpl = respond(200, {});
    expect(await sendEmail(mail, fetchImpl)).toEqual({ status: "skipped", error: "not_configured" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("reports provider errors without throwing", async () => {
    env.RESEND_API_KEY = "re_test";
    env.EMAIL_FROM = "Agence <reservations@example.ma>";
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await sendEmail(mail, respond(403, { name: "validation_error" }))).toEqual({
      status: "failed",
      error: "provider_403_validation_error",
    });
  });

  it("reports network failures and timeouts without throwing", async () => {
    env.RESEND_API_KEY = "re_test";
    env.EMAIL_FROM = "Agence <reservations@example.ma>";
    vi.spyOn(console, "error").mockImplementation(() => {});
    const timeout = vi.fn(async () => {
      throw Object.assign(new Error("timed out"), { name: "TimeoutError" });
    });
    expect(await sendEmail(mail, timeout)).toEqual({ status: "failed", error: "timeout" });
    const offline = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    expect(await sendEmail(mail, offline)).toEqual({ status: "failed", error: "network" });
  });

  it("returns the provider id when sent", async () => {
    env.RESEND_API_KEY = "re_test";
    env.EMAIL_FROM = "Agence <reservations@example.ma>";
    const fetchImpl = respond(200, { id: "msg_123" });
    expect(await sendEmail(mail, fetchImpl)).toEqual({ status: "sent", providerId: "msg_123" });
    const body = JSON.parse(String((fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].body));
    expect(body).toMatchObject({ from: env.EMAIL_FROM, to: ["client@example.ma"], subject: mail.subject });
  });
});

describe("e-mail layout", () => {
  it("escapes user-provided text and supports RTL", () => {
    expect(esc(`<script>"x"</script>`)).toBe("&lt;script&gt;&quot;x&quot;&lt;/script&gt;");
    const html = emailLayout({
      company: { name: "Hidaya <Prestige>" },
      siteUrl: "https://hidaya.example/",
      title: "عنوان",
      body: detailRows([["Client", "<b>Ali</b>"]]),
      dir: "rtl",
      footer: "f",
    });
    expect(html).toContain('dir="rtl"');
    expect(html).toContain("https://hidaya.example/brand/hidaya-logo-gold.png");
    expect(html).toContain("Hidaya &lt;Prestige&gt;");
    expect(html).toContain("&lt;b&gt;Ali&lt;/b&gt;");
    expect(html).not.toContain("<b>Ali</b>");
  });
});
