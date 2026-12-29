import { QueryClient } from "@tanstack/react-query";

const messages: Record<number, string> = {
  400: "Check the details you entered and try again.",
  401: "Check your sign-in details or request a new verification code.",
  403: "You do not have permission to do this.",
  404: "This item is no longer available. Refresh and try again.",
  409: "This information is already in use. Check your details and try again.",
  429: "Too many attempts. Wait a few minutes and try again.",
};

export class ApiError extends Error {
  constructor(readonly status: number, requestId: string | null) {
    const message = messages[status] ?? "UNiSO could not complete your request. Try again shortly.";
    super(requestId && status >= 500 ? `${message} Reference: ${requestId}` : message);
  }
}

export async function apiRequest(method: string, url: string, data?: unknown): Promise<Response> {
  const response = await fetch(url, {
    method,
    mode: "same-origin",
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      "X-UNiSO-Request": "1",
      ...(data !== undefined && { "Content-Type": "application/json" }),
    },
    body: data !== undefined ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(20000),
  }).catch(() => {
    throw new Error("Could not reach UNiSO. Check your connection and try again.");
  });
  if (!response.ok) throw new ApiError(response.status, response.headers.get("X-Request-ID"));
  if (response.status !== 204 && !response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("Unexpected server response. Refresh and try again.");
  }
  return response;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30000, retry: false },
    mutations: { retry: false },
  },
});
