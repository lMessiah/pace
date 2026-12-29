import { createServer } from "node:http";
import worker from "../dist/server/index.js";
import { LocalD1 } from "./local-d1";

const DB = new LocalD1();
const port = Number(process.env.PORT || 5181);
const server = createServer(async (req, res) => {
  try {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(Buffer.from(chunk));
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (typeof value === "string") headers.set(key, value);
    }
    const method = req.method || "GET";
    const request = new Request(`http://${req.headers.host || `127.0.0.1:${port}`}${req.url || "/"}`, {
      method,
      headers,
      ...(method === "GET" || method === "HEAD" ? {} : { body: Buffer.concat(chunks) }),
    });
    const response = await worker.fetch(request, { DB });
    res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    res.writeHead(500, { "content-type": "text/plain" });
    res.end("Worker preview failed");
  }
});
server.listen(port, "127.0.0.1", () => console.log(`Pace Worker preview on http://127.0.0.1:${port}`));
