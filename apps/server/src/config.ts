import { randomBytes } from "node:crypto";
import { config as loadDotenv } from "dotenv";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const moduleDir = dirname(fileURLToPath(import.meta.url));
const ephemeralSessionSecret = randomBytes(32).toString("hex");

/** Load env files from the server package and the workspace root, without overriding real env. */
const envCandidates = [
  resolve(moduleDir, "../.env"),
  resolve(process.cwd(), ".env"),
  resolve(process.cwd(), "../../.env"),
];

for (const path of envCandidates) {
  if (existsSync(path)) loadDotenv({ path, override: false, quiet: true });
}

export interface DeepSeekConfig {
  apiKey?: string;
  baseUrl: string;
  model: string;
  timeoutMs: number;
}

export interface AppConfig {
  port: number;
  host: string;
  isProduction: boolean;
  corsOrigins: string[];
  webDist: string;
  dataFile: string;
  accessPasscode: string;
  sessionSecret: string;
  deepseek: DeepSeekConfig;
}

const numberFromEnv = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const readConfig = (env: NodeJS.ProcessEnv = process.env): AppConfig => {
  const isProduction = env.NODE_ENV === "production";
  const corsOrigins = (env.CORS_ORIGIN ?? "http://localhost:5173,http://127.0.0.1:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  const accessPasscode = env.GAME_PASSCODE?.trim();
  if (!accessPasscode) {
    throw new Error("GAME_PASSCODE is not configured. Add it to apps/server/.env or the container environment.");
  }

  return {
    port: numberFromEnv(env.PORT, 8787),
    host: env.HOST ?? "127.0.0.1",
    isProduction,
    corsOrigins,
    webDist: env.WEB_DIST ?? resolve(moduleDir, "../../web/dist"),
    dataFile: env.DATA_FILE ?? resolve(moduleDir, "../../../data/seen-words.json"),
    accessPasscode,
    sessionSecret: env.SESSION_SECRET?.trim() || ephemeralSessionSecret,
    deepseek: {
      apiKey: env.DEEPSEEK_API_KEY?.trim() || undefined,
      baseUrl: env.DEEPSEEK_BASE_URL?.trim() || "https://api.deepseek.com",
      model: env.DEEPSEEK_MODEL?.trim() || "deepseek-chat",
      timeoutMs: numberFromEnv(env.DEEPSEEK_TIMEOUT_MS, 28_000),
    },
  };
};
