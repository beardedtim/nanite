// A throwaway HTTP server standing in for the API: answers every request with
// the method, path and the headers the proxy sent, as JSON.
// Usage: node echo-server.mjs <port>
import { createServer } from "node:http";

const port = Number(process.argv[2] ?? 18787);
createServer((request, response) => {
  response.writeHead(401, { "content-type": "application/json" });
  response.end(
    JSON.stringify({
      error: "Sign in to use the API.",
      reached: { method: request.method, path: request.url, host: request.headers.host, authorization: request.headers.authorization ?? null },
    }),
  );
}).listen(port, () => console.log(`echo server on ${port}`));
