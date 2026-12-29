import test from "node:test";
import assert from "node:assert/strict";
import { ApiResponseError, readJsonResponse } from "../client/http";

test("API response reader accepts JSON and preserves structured service errors", async () => {
  const ok = await readJsonResponse<{ ready: boolean }>(
    new Response('{"ready":true}', {
      headers: { "content-type": "application/json; charset=utf-8" },
    }),
  );
  assert.deepEqual(ok, { ready: true });

  await assert.rejects(
    readJsonResponse(new Response('{"error":"Room expired"}', {
      status: 404,
      headers: { "content-type": "application/json" },
    })),
    (error: unknown) =>
      error instanceof ApiResponseError &&
      error.status === 404 &&
      error.message === "Room expired",
  );
});

test("API response reader turns HTML and malformed bodies into actionable errors", async () => {
  await assert.rejects(
    readJsonResponse(
      new Response("<!doctype html><title>Not found</title>", {
        status: 404,
        headers: { "content-type": "text/html" },
      }),
      "Room service",
    ),
    (error: unknown) =>
      error instanceof ApiResponseError &&
      error.status === 404 &&
      error.message.includes("HTML page (HTTP 404)"),
  );
  await assert.rejects(
    readJsonResponse(
      new Response("not-json", {
        status: 502,
        headers: { "content-type": "text/plain" },
      }),
    ),
    (error: unknown) =>
      error instanceof ApiResponseError &&
      error.message.includes("unreadable reply (HTTP 502)"),
  );
  assert.deepEqual(
    await readJsonResponse(new Response("\uFEFF{\"ok\":true}")),
    { ok: true },
  );
});
