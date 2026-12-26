import "client-only";

import axios, {
  AxiosError,
  isAxiosError,
  isCancel,
  type AxiosRequestConfig,
} from "axios";

import { env } from "@/lib/env";

import { fileNameFromContentDisposition } from "./content-disposition";

declare module "axios" {
  interface AxiosRequestConfig {
    skipUnauthorizedHandler?: boolean;
  }
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    options?: ErrorOptions & { body?: Record<string, unknown> | null },
  ) {
    super(message, options);
    this.name = "ApiError";
    this.body = options?.body ?? null;
  }

  readonly body: Record<string, unknown> | null;
}

export const isApiError = (error: unknown): error is ApiError =>
  error instanceof ApiError;

const REQUEST_TIMEOUT_MS = 15_000;
const TRANSFER_TIMEOUT_MS = 5 * 60_000;

export const http = axios.create({
  baseURL: env.apiUrl,
  withCredentials: true,
  timeout: REQUEST_TIMEOUT_MS,
  headers: { Accept: "application/json" },
});

let unauthorizedHandler: (() => void) | null = null;

export const setUnauthorizedHandler = (handler: () => void) => {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = null;
  };
};

const parseBody = async (
  data: unknown,
): Promise<Record<string, unknown> | null> => {
  // Blob downloads (responseType "blob") also receive their error body as a Blob.
  if (data instanceof Blob) {
    try {
      return await parseBody(JSON.parse(await data.text()));
    } catch {
      return null;
    }
  }
  return data && typeof data === "object" && !Array.isArray(data)
    ? (data as Record<string, unknown>)
    : null;
};

const messageFromBody = (body: Record<string, unknown> | null) => {
  const message = body?.message;
  if (Array.isArray(message)) return message.join(", ");
  return typeof message === "string" ? message : null;
};

const toApiError = async (error: AxiosError): Promise<ApiError> => {
  if (
    error.code === AxiosError.ECONNABORTED ||
    error.code === AxiosError.ETIMEDOUT
  ) {
    return new ApiError(0, "The server took too long to respond.", {
      cause: error,
    });
  }
  if (!error.response) {
    return new ApiError(
      0,
      "Could not reach the server. Check your connection.",
      { cause: error },
    );
  }

  const { status, statusText, data } = error.response;
  const body = await parseBody(data);
  const message =
    messageFromBody(body) ??
    (statusText || `Request failed with status ${status}`);
  return new ApiError(status, message, { cause: error, body });
};

http.interceptors.response.use(undefined, async (error: unknown) => {
  if (isCancel(error) || !isAxiosError(error)) throw error;

  const apiError = await toApiError(error);
  if (apiError.status === 401 && !error.config?.skipUnauthorizedHandler) {
    unauthorizedHandler?.();
  }
  throw apiError;
});

const withBodyTimeout = (
  body: unknown,
  config: AxiosRequestConfig = {},
): AxiosRequestConfig =>
  body instanceof FormData
    ? { ...config, timeout: config.timeout ?? TRANSFER_TIMEOUT_MS }
    : config;

export const api = {
  get: async <T>(url: string, config?: AxiosRequestConfig) =>
    (await http.get<T>(url, config)).data,
  post: async <T>(url: string, body?: unknown, config?: AxiosRequestConfig) =>
    (await http.post<T>(url, body, withBodyTimeout(body, config))).data,
  put: async <T>(url: string, body?: unknown, config?: AxiosRequestConfig) =>
    (await http.put<T>(url, body, withBodyTimeout(body, config))).data,
  patch: async <T>(url: string, body?: unknown, config?: AxiosRequestConfig) =>
    (await http.patch<T>(url, body, withBodyTimeout(body, config))).data,
  delete: async <T>(url: string, config?: AxiosRequestConfig) =>
    (await http.delete<T>(url, config)).data,
};

export type DownloadedFile = {
  blob: Blob;
  fileName: string;
};

export const apiDownload = async (
  url: string,
  config: AxiosRequestConfig = {},
): Promise<DownloadedFile> => {
  const response = await http.request<Blob>({
    method: "GET",
    timeout: TRANSFER_TIMEOUT_MS,
    ...config,
    url,
    responseType: "blob",
    headers: { Accept: "*/*", ...config.headers },
  });
  const disposition = response.headers["content-disposition"];
  return {
    blob: response.data,
    fileName:
      fileNameFromContentDisposition(
        typeof disposition === "string" ? disposition : null,
      ) ?? "download",
  };
};
