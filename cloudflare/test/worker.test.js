import assert from "node:assert/strict";
import test from "node:test";
import worker from "../src/index.js";

const request = (path, options) => worker.fetch(new Request(`https://worker.test${path}`, options));

test("GET /healthz returns JSON and disables caching", async () => {
  const response = await request("/healthz");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "application/json; charset=utf-8");
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(await response.json(), { ok: true });
});

test("GET /s/demo/ returns fixed data even with query parameters", async () => {
  const response = await request("/s/demo/?name=override");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { name: "demo", message: "你好，Cloudflare Workers！" });
});

test("HEAD has no response body for both successful and missing routes", async () => {
  for (const [path, status] of [["/healthz", 200], ["/s/demo/", 200], ["/missing", 404]]) {
    const response = await request(path, { method: "HEAD" });
    assert.equal(response.status, status);
    assert.equal(response.body, null);
  }
});

test("paths outside the exact route list return 404", async () => {
  for (const path of ["/", "/healthz/", "/s/demo", "/s/other/"]) {
    const response = await request(path);
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { error: "not_found" });
  }
});

test("POST on either route returns 405 and declares allowed methods", async () => {
  for (const path of ["/healthz", "/s/demo/"]) {
    const response = await request(path, { method: "POST", body: "ignored" });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get("allow"), "GET, HEAD");
    assert.deepEqual(await response.json(), { error: "method_not_allowed" });
  }
});
