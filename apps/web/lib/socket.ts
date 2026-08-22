"use client";

import { io, type Socket } from "socket.io-client";
import type {
  ClientMutation,
  PresenceUser,
  RoomSnapshot,
} from "@realtime-collab/shared";

type ServerToClientEvents = {
  "room:update": (payload: {
    operation: ClientMutation & { revision: number };
    state: RoomSnapshot["state"];
  }) => void;
  "room:conflict": (payload: {
    operationId: string;
    roomId: string;
    currentRevision: number;
    reason: string;
  }) => void;
  "presence:update": (users: PresenceUser[]) => void;
};

type ClientToServerEvents = {
  "room:join": (
    payload: {
      roomId: string;
      actorId: string;
      name: string;
      color: string;
    },
    ack: (response: {
      ok: boolean;
      state?: RoomSnapshot["state"];
      users?: PresenceUser[];
      error?: string;
    }) => void,
  ) => void;
  "room:sync": (
    payload: { roomId: string },
    ack: (response: {
      ok: boolean;
      state?: RoomSnapshot["state"];
      users?: PresenceUser[];
      error?: string;
    }) => void,
  ) => void;
  "room:mutate": (
    mutation: ClientMutation,
    ack: (response: {
      ok: boolean;
      revision?: number;
      state?: RoomSnapshot["state"];
      error?: string;
    }) => void,
  ) => void;
};

export type CollabSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: CollabSocket | null = null;

export function getSocket(): CollabSocket {
  if (socket) return socket;

  const url =
    process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000";

  socket = io(url, {
    autoConnect: false,
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
  });

  return socket;
}
