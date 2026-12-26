import net from "node:net";

const VERSION = "0.1.0";
const REDIS_HOST = process.env.REDIS_HOST || "demo-stateful-redis";
const REDIS_PORT = Number(process.env.REDIS_PORT || "6379");

function encodeResp(args: string[]): string {
  let out = `*${args.length}\r\n`;
  for (const arg of args) {
    out += `$${Buffer.byteLength(arg)}\r\n${arg}\r\n`;
  }
  return out;
}

function redisCommand(...args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: REDIS_HOST, port: REDIS_PORT });
    let buffer = "";
    let settled = false;

    const done = (err: Error | null, val?: string) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (err) reject(err);
      else resolve(val ?? "");
    };

    socket.setTimeout(3000);
    socket.on("timeout", () => done(new Error("Redis timeout")));
    socket.on("error", (err) => done(err));
    socket.on("connect", () => {
      socket.write(encodeResp(args));
    });
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      const idx = buffer.indexOf("\r\n");
      if (idx !== -1) {
        const line = buffer.slice(0, idx);
        if (line.startsWith("-")) {
          done(new Error(`Redis error: ${line.slice(1)}`));
        } else {
          done(null, line);
        }
      }
    });
  });
}

Bun.serve({
  port: 8080,
  async fetch(req) {
    const url = new URL(req.url);

    if (url.pathname === "/health") {
      try {
        const res = await redisCommand("PING");
        if (res === "+PONG") {
          return new Response("ok\n", { status: 200 });
        }
        return new Response(`unexpected redis response: ${res}\n`, { status: 503 });
      } catch (err) {
        return new Response(`redis error: ${(err as Error).message}\n`, { status: 503 });
      }
    }

    if (url.pathname === "/") {
      try {
        const res = await redisCommand("INCR", "hits");
        const hits = Number(res.slice(1));
        return Response.json({ version: VERSION, hits });
      } catch (err) {
        return Response.json(
          { version: VERSION, error: (err as Error).message },
          { status: 503 }
        );
      }
    }

    return new Response("not found\n", { status: 404 });
  },
});

console.log(`demo-stateful v${VERSION} listening on :8080 (redis=${REDIS_HOST}:${REDIS_PORT})`);
