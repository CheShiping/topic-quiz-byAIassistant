// 本地假 KV：只实现共享状态用到的 GET / SET / DEL，验证跨浏览器链路
import { createServer } from "node:http";

const store = new Map();

const server = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  let result = null;
  try {
    const [command, key, value] = JSON.parse(body || "[]");
    const cmd = String(command ?? "").toUpperCase();
    if (cmd === "GET") {
      result = store.has(key) ? store.get(key) : null;
    } else if (cmd === "SET") {
      store.set(key, String(value));
      result = "OK";
    } else if (cmd === "DEL") {
      store.delete(key);
      result = 1;
    } else {
      res.writeHead(400, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: `unsupported command: ${cmd}` }));
      return;
    }
  } catch (error) {
    res.writeHead(400, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: String(error) }));
    return;
  }
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ result }));
});

server.listen(4199, () => console.log("mock kv on 4199"));
