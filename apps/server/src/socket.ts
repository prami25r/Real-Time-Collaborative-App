import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import type { Socket } from "socket.io";
import type { ClientMutation, PresenceUser } from "@realtime-collab/shared";
import { config } from "./config.js";
import { addPresence, getPresence, loadRoom, removePresence } from "./room.js";
import { commitMutation } from "./db/index.js";
import { joinSchema, mutationSchema } from "./validation.js";

const roomRate = new Map<string, { count: number; resetAt: number }>();

function allowed(socketId: string): boolean {
  const now = Date.now();
  const current = roomRate.get(socketId);

  if (!current || current.resetAt <= now) {
    roomRate.set(socketId, { count: 1, resetAt: now + 1000 });
    return true;
  }

  if (current.count >= 30) return false;
  current.count += 1;
  return true;
}

export function createSocketServer(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: config.corsOrigins,
      credentials: true,
    },
    transports: ["websocket", "polling"],
    maxHttpBufferSize: 50_000,
  });

  io.on("connection", (socket) => registerSocket(io, socket));
  return io;
}

function registerSocket(io: Server, socket: Socket) {
  socket.on("room:join", async (raw, ack) => {
    try {
      const input = joinSchema.parse(raw);
      const state = await loadRoom(input.roomId);

      socket.data.roomId = input.roomId;
      socket.data.actorId = input.actorId;
      socket.data.name = input.name;
      socket.data.color = input.color;
      await socket.join(input.roomId);

      const user: PresenceUser = {
        actorId: input.actorId,
        name: input.name,
        color: input.color,
        connectedAt: new Date().toISOString(),
      };

      const users = addPresence(user, input.roomId);
      io.to(input.roomId).emit("presence:update", users);
      ack({ ok: true, state, users });
    } catch {
      ack({ ok: false, error: "INVALID_JOIN" });
    }
  });

  socket.on("room:sync", async (raw, ack) => {
    try {
      const roomId = String(raw?.roomId || socket.data.roomId);
      const state = await loadRoom(roomId);
      ack({ ok: true, state, users: getPresence(roomId) });
    } catch {
      ack({ ok: false, error: "SYNC_FAILED" });
    }
  });

  socket.on("room:mutate", async (raw, ack) => {
    if (!allowed(socket.id)) {
      ack({ ok: false, error: "RATE_LIMITED" });
      return;
    }

    try {
      const mutation = mutationSchema.parse(raw) as ClientMutation;

      if (mutation.actorId !== socket.data.actorId) {
        ack({ ok: false, error: "ACTOR_MISMATCH" });
        return;
      }

      const result = await commitMutation(mutation);

      if (!result.ok) {
        socket.emit("room:conflict", {
          operationId: mutation.operationId,
          roomId: mutation.roomId,
          currentRevision: result.state.revision,
          reason: "REVISION_CONFLICT",
        });
        ack({ ok: false, error: result.reason, state: result.state });
        return;
      }

      io.to(mutation.roomId).emit("room:update", {
        operation: result.operation,
        state: result.state,
      });

      ack({
        ok: true,
        revision: result.state.revision,
        state: result.state,
      });
    } catch {
      ack({ ok: false, error: "INVALID_MUTATION" });
    }
  });

  socket.on("disconnect", () => {
    const roomId = socket.data.roomId;
    const actorId = socket.data.actorId;

    if (!roomId || !actorId) return;

    const users = removePresence(actorId, roomId);
    io.to(roomId).emit("presence:update", users);
  });
}
