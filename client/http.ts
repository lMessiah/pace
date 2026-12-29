export class ApiResponseError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiResponseError";
  }
}

export async function readJsonResponse<T>(
  response: Response,
  label = "Game server",
): Promise<T> {
  const raw = (await response.text()).replace(/^\uFEFF/, "");
  let value: any;
  try {
    value = JSON.parse(raw);
  } catch {
    const type = response.headers.get("content-type") || "unknown content type";
    const format = type.toLowerCase().includes("text/html")
      ? "an HTML page"
      : "an unreadable reply";
    throw new ApiResponseError(
      `${label} returned ${format} (HTTP ${response.status}). Refresh the page and try again.`,
      response.status,
    );
  }
  if (!response.ok)
    throw new ApiResponseError(
      typeof value?.error === "string"
        ? value.error
        : `${label} request failed (HTTP ${response.status}).`,
      response.status,
    );
  return value as T;
}
