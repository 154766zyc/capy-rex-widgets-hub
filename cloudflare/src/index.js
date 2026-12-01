const routes = new Map([
  ["/healthz", { ok: true }],
  ["/s/demo/", { name: "demo", message: "你好，Cloudflare Workers！" }],
]);

function json(request, data, status, extraHeaders = {}) {
  return new Response(request.method === "HEAD" ? null : JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

export default {
  fetch(request) {
    const route = routes.get(new URL(request.url).pathname);
    if (!route) return json(request, { error: "not_found" }, 404);
    if (request.method !== "GET" && request.method !== "HEAD") {
      return json(request, { error: "method_not_allowed" }, 405, { Allow: "GET, HEAD" });
    }
    return json(request, route, 200);
  },
};
