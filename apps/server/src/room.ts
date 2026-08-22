import type {
  BoardState,
  PresenceUser,
} from "@realtime-collab/shared";
import { ensureRoom, getRoom } from "./db/index.js";

const presence = new Map<string, Map<string, PresenceUser>>();

export async function loadRoom(roomId: string): Promise<BoardState> {
  return ensureRoom(roomId);
}

export async function refreshRoom(roomId: string): Promise<BoardState> {
  const state = await getRoom(roomId);
  if (!state) {
    return ensureRoom(roomId);
  }

  return state;
}

export function addPresence(
  user: PresenceUser,
  roomId: string,
): PresenceUser[] {
  const users = presence.get(roomId) ?? new Map<string, PresenceUser>();
  users.set(user.actorId, user);
  presence.set(roomId, users);

  return [...users.values()];
}

export function removePresence(
  actorId: string,
  roomId: string,
): PresenceUser[] {
  const users = presence.get(roomId);
  if (!users) return [];

  users.delete(actorId);

  if (users.size === 0) {
    presence.delete(roomId);
    return [];
  }

  return [...users.values()];
}

export function getPresence(roomId: string): PresenceUser[] {
  return [...(presence.get(roomId)?.values() ?? [])];
}
