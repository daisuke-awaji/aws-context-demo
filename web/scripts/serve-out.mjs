import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const root = join(import.meta.dirname, "..", "out");
const port = Number(process.env.PORT ?? 4173);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".png": "image/png",
};

// Mirrors the CloudFront Function in infra/: "/x/" and "/x" -> "/x/index.html"
export function rewrite(uri) {
  if (uri.endsWith("/")) return `${uri}index.html`;
  if (!extname(uri)) return `${uri}/index.html`;
  return uri;
}

createServer((req, res) => {
  const uri = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
  const file = normalize(join(root, rewrite(uri)));
  if (!file.startsWith(root)) {
    res.writeHead(400).end();
    return;
  }
  let path = file;
  let status = 200;
  try {
    if (!statSync(path).isFile()) throw new Error("not a file");
  } catch {
    path = join(root, "404.html");
    status = 404;
  }
  res.writeHead(status, { "content-type": types[extname(path)] ?? "application/octet-stream" });
  createReadStream(path).pipe(res);
}).listen(port, () => console.log(`serving ${root} on http://localhost:${port}`));
