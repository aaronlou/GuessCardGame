import type {
  ApiErrorBody,
  GameDealRequest,
  GameDealResponse,
  PackMeta,
  PackListResponse,
} from "@cibudayi/shared";

const API_BASE = (import.meta.env.VITE_API_BASE ?? "").replace(/\/+$/, "");

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 0) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

const request = async <T>(
  path: string,
  init?: RequestInit,
  timeoutMs = 15_000,
): Promise<T> => {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const externalSignal = init?.signal;
  const forwardAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener("abort", forwardAbort, { once: true });
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}/api${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });
  } catch (error) {
    throw new ApiError(
      "NETWORK_ERROR",
      externalSignal?.aborted
        ? "请求已取消。"
        : "连不上后端服务器，请确认 API 已经启动。",
      0,
    );
  } finally {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener("abort", forwardAbort);
  }

  if (!response.ok) {
    let body: ApiErrorBody | null = null;
    try {
      body = (await response.json()) as ApiErrorBody;
    } catch {
      body = null;
    }
    throw new ApiError(
      body?.error.code ?? "REQUEST_FAILED",
      body?.error.message ?? "服务暂时开小差了，请稍后再试。",
      response.status,
    );
  }

  return (await response.json()) as T;
};

export interface AccessSession {
  unlocked: boolean;
}

export const fetchAccessSession = () => request<AccessSession>("/access/session");

export const unlockAccess = (code: string) =>
  request<AccessSession>("/access/unlock", {
    method: "POST",
    body: JSON.stringify({ code }),
  });

export interface HealthResponse {
  ok: boolean;
  name: string;
  version: string;
  aiConfigured: boolean;
  aiModel: string | null;
  packCount: number;
  uptime: number;
}

export const fetchHealth = () => request<HealthResponse>("/health");

export const fetchPacks = async (): Promise<PackMeta[]> =>
  (await request<PackListResponse>("/packs")).packs;

export const dealGameWords = async (
  input: GameDealRequest,
  signal?: AbortSignal,
): Promise<GameDealResponse> =>
  request<GameDealResponse>(
    "/game/deal",
    {
      method: "POST",
      body: JSON.stringify(input),
      signal,
    },
    55_000,
  );
