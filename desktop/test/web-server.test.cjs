const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { startWebServer } = require("../web-server.cjs");

test("serves app files safely and keeps the same origin between launches", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "imran-ezan-"));
  const webRoot = path.join(root, "www");
  const portFile = path.join(root, "server-port");
  fs.mkdirSync(webRoot);
  fs.writeFileSync(path.join(webRoot, "index.html"), "app");
  fs.writeFileSync(path.join(root, "secret.txt"), "private");

  let runningServer;
  t.after(async () => {
    if (runningServer) {
      await new Promise((resolve) => runningServer.close(resolve));
    }
    fs.rmSync(root, { recursive: true, force: true });
  });

  runningServer = (await startWebServer(webRoot, portFile)).server;
  const port = Number(fs.readFileSync(portFile, "utf8"));
  const origin = `http://127.0.0.1:${port}`;
  const response = await fetch(`${origin}/`);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "app");

  const traversalStatus = await new Promise((resolve, reject) => {
    http.get(`${origin}/..%2fsecret.txt`, (result) => {
      result.resume();
      result.on("end", () => resolve(result.statusCode));
    }).on("error", reject);
  });
  assert.equal(traversalStatus, 403);

  await new Promise((resolve) => runningServer.close(resolve));
  const restarted = await startWebServer(webRoot, portFile);
  runningServer = restarted.server;
  assert.equal(new URL(restarted.url).port, String(port));
});
