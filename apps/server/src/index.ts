import http from "node:http";
import cors from "cors";
import express from "express";
import { createSocketServer } from "./socket.js";
import { closeDb } from "./db/index.js";
import { config } from "./config.js";

const app = express();
app.disable("x-powered-by");
app.use(cors({ origin: config.corsOrigins }));
app.get("/health", (_req, res) => {
  res.status(200).json({
    ok: true,
    service: "realtime-collab-server",
    time: new Date().toISOString(),
  });
});

const server = http.createServer(app);
createSocketServer(server);

server.listen(config.port, () => {
  console.log(`Realtime server listening on :${config.port}`);
});

async function shutdown(signal: string) {
  console.log(`Received ${signal}, shutting down...`);
  server.close(async () => {
    await closeDb();
    process.exit(0);
  });
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
