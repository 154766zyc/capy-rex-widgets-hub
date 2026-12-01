// Worker部署详解 — Docker compatibility patch, authored by 芜湖.
// The unmodified upstream source is obtained from the upstream image at build time.
'use strict';
const {readFileSync, writeFileSync} = require('node:fs');
const {createHash} = require('node:crypto');
const file = process.argv[2];
let source = readFileSync(file, 'utf8');
const expected = '47d5126011b0c9bc8ee72fa7e1ca1d4bda40e0eb2f4bcb8309368ec541c79b80';
if (createHash('sha256').update(source).digest('hex') !== expected) throw new Error('Unexpected upstream source; review the patch before updating the base image');
function replace(pattern, value, count = 1) {
  let seen = 0;
  source = source.replace(pattern, () => { seen++; return value; });
  if (seen !== count) throw new Error(`Unexpected patch match count ${seen} (expected ${count})`);
}
replace(/const VERSION = [^\n]+\n/g, 'const VERSION = "1.3.1-wuhu-release.1";\n');
replace(/const CODE_MAX = [^\n]+\nconst BODY_MAX_JSON = [^\n]+\n/g, `function readLimit(name, fallback) {
  const value = process.env[name] ?? String(fallback);
  if (!/^\\d+$/.test(value) || !Number.isSafeInteger(Number(value))) throw new Error(name + " must be a nonnegative integer");
  return Number(value);
}
const CODE_MAX = readLimit("WORKER_CODE_MAX_BYTES", 64 * 1024 * 1024);
const BODY_MAX_JSON = readLimit("WORKER_ADMIN_BODY_MAX_BYTES", 128 * 1024 * 1024);
`);
replace(/^\s*if \((?:body\.)?code\.length > CODE_MAX\)[^\n]+$/gm, '', 2);
replace(/    const tmp = path\.join\(SCRIPT_DIR, "\.verify-"/g, '    if (!acceptCode(res, code)) return;\n    const tmp = path.join(SCRIPT_DIR, ".verify-"');
replace(/^    const env = sanitizeEnv\(body.env\);/gm, '    if (!acceptCode(res, code)) return;\n    const env = sanitizeEnv(body.env);');
replace(/^    if \(body.id !== undefined/gm, '    if (typeof body.code === "string" && !acceptCode(res, body.code)) return;\n    if (body.id !== undefined');
replace(/JSON\.parse\(\(await readBody\(req, BODY_MAX_JSON\)\)\.toString\("utf8"\) \|\| "\{\}"\)/g, 'await readAdminJson(req, res)', 3);
replace(/async function handleApi\(req, res, url\) \{/g, `function acceptCode(res, code) {
  if (!CODE_MAX || Buffer.byteLength(code, "utf8") <= CODE_MAX) return true;
  sendJson(res, {error: "脚本超过配置上限（" + CODE_MAX + " 字节）"}, 413);
  return false;
}
async function readAdminJson(req, res) {
  const chunks = [];
  let n = 0;
  const tooLarge = () => {
    res.setHeader("Connection", "close");
    return Object.assign(new Error("管理请求体超过配置上限"), {status: 413});
  };
  if (BODY_MAX_JSON && Number(req.headers["content-length"]) > BODY_MAX_JSON) {
    req.resume();
    throw tooLarge();
  }
  const stream = req.iterator({destroyOnReturn: false});
  for await (const chunk of stream) {
    n += chunk.length;
    if (BODY_MAX_JSON && n > BODY_MAX_JSON) throw tooLarge();
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks, n).toString("utf8") || "{}"); }
  catch { throw Object.assign(new Error("无效的 JSON 请求体"), {status: 400}); }
}
let managementBusy = false;
async function handleApi(req, res, url) {`);
replace(/  \/\/ GET \/api\/services\n/g, `  if (req.method === "GET" || req.method === "HEAD") return handleAuthorizedApi(req, res, seg);
  if (managementBusy) return sendJson(res, {error: "另一个管理请求正在处理"}, 429, {"Retry-After": "1", Connection: "close"});
  managementBusy = true;
  try { return await handleAuthorizedApi(req, res, seg); }
  finally { managementBusy = false; }
}
async function handleAuthorizedApi(req, res, seg) {
  // GET /api/services
`);
replace(/server\.listen\(PORT, \(\) => \{/g, 'server.listen(PORT, process.env.WORKER_BIND_IP || "0.0.0.0", () => {');
// Preserve first-start random token creation, but do not seed the upstream sample.
replace(/if \(services\.length === 0\) \{/g, 'if (services.length === 0 && process.env.WORKER_SEED_SAMPLE === "1") {');
writeFileSync(file, source);
