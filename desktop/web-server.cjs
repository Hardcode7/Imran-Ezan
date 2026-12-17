const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

function startWebServer(webRoot, portFile) {
  let savedPort = 0;
  try {
    const port = Number(fs.readFileSync(portFile, "utf8"));
    if (Number.isInteger(port) && port > 0 && port <= 65535) savedPort = port;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  return new Promise((resolve, reject) => {
    const server = http.createServer((request, response) => {
      if (request.method !== "GET" && request.method !== "HEAD") {
        response.writeHead(405).end();
        return;
      }

      let pathname;
      try {
        pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
      } catch {
        response.writeHead(400).end();
        return;
      }

      const filePath = path.resolve(webRoot, `.${pathname}`);
      if (filePath !== webRoot && !filePath.startsWith(`${webRoot}${path.sep}`)) {
        response.writeHead(403).end();
        return;
      }

      const resolvedPath = pathname.endsWith("/")
        ? path.join(filePath, "index.html")
        : filePath;
      fs.readFile(resolvedPath, (error, contents) => {
        if (error) {
          response.writeHead(error.code === "ENOENT" ? 404 : 500).end();
          return;
        }

        response.writeHead(200, {
          "Content-Type": contentTypes[path.extname(resolvedPath)] || "application/octet-stream",
          "X-Content-Type-Options": "nosniff",
        });
        response.end(request.method === "HEAD" ? undefined : contents);
      });
    });

    server.once("error", reject);
    server.listen(savedPort, "127.0.0.1", () => {
      const address = server.address();
      if (!savedPort) {
        try {
          fs.writeFileSync(portFile, String(address.port));
        } catch (error) {
          server.close();
          reject(error);
          return;
        }
      }
      resolve({ server, url: `http://127.0.0.1:${address.port}/` });
    });
  });
}

module.exports = { startWebServer };
