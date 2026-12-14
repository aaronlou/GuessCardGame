import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import type { AppConfig } from "../src/config.js";

const config: AppConfig = {
  port: 0,
  host: "127.0.0.1",
  isProduction: false,
  corsOrigins: ["http://localhost:5173"],
  webDist: "/tmp/cibudayi-no-web-build",
  dataFile: "/tmp/cibudayi-test-ledger.json",
  accessPasscode: "test-code",
  sessionSecret: "test-session-secret",
  deepseek: {
    apiKey: undefined,
    baseUrl: "https://api.deepseek.com",
    model: "deepseek-chat",
    timeoutMs: 1000,
  },
};

describe("family passcode gate", () => {
  let app: Awaited<ReturnType<typeof createApp>>;

  beforeAll(async () => {
    app = await createApp({ config, logger: false });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("rejects a wrong passcode", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/access/unlock",
      payload: { code: "000000" },
    });
    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe("WRONG_PASSCODE");
  });

  it("unlocks with the configured test passcode, sets a cookie and allows game APIs", async () => {
    const unlock = await app.inject({
      method: "POST",
      url: "/api/access/unlock",
      payload: { code: "test-code" },
    });
    expect(unlock.statusCode).toBe(200);
    const setCookie = unlock.headers["set-cookie"];
    const raw = Array.isArray(setCookie) ? setCookie[0] : setCookie;
    const cookie = String(raw).split(";")[0] ?? "";
    expect(cookie).toContain("cibudayi_access=");

    const session = await app.inject({
      method: "GET",
      url: "/api/access/session",
      headers: { cookie },
    });
    expect(session.json().unlocked).toBe(true);

    const packs = await app.inject({
      method: "GET",
      url: "/api/packs",
      headers: { cookie },
    });
    expect(packs.statusCode).toBe(200);
    expect(packs.json().packs).toHaveLength(9);
  });

  it("can lock the device again", async () => {
    const lock = await app.inject({ method: "POST", url: "/api/access/lock" });
    expect(lock.statusCode).toBe(200);
    const session = await app.inject({ method: "GET", url: "/api/access/session" });
    expect(session.json().unlocked).toBe(false);
  });
});
