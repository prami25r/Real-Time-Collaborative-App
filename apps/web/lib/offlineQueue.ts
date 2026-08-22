"use client";

import type { ClientMutation } from "@realtime-collab/shared";

const key = (roomId: string) => `realtime-collab:queue:${roomId}`;

export function loadQueue(roomId: string): ClientMutation[] {
  if (typeof window === "undefined") return [];

  try {
    return JSON.parse(
      localStorage.getItem(key(roomId)) || "[]",
    ) as ClientMutation[];
  } catch {
    return [];
  }
}

export function saveQueue(roomId: string, queue: ClientMutation[]) {
  localStorage.setItem(key(roomId), JSON.stringify(queue));
}

export function enqueue(roomId: string, mutation: ClientMutation) {
  const queue = loadQueue(roomId);
  saveQueue(roomId, [...queue, mutation]);
}

export function removeOperation(roomId: string, operationId: string) {
  const queue = loadQueue(roomId).filter(
    (item) => item.operationId !== operationId,
  );
  saveQueue(roomId, queue);
}

export function rebaseQueue(
  roomId: string,
  revision: number,
): ClientMutation[] {
  const queue = loadQueue(roomId).map((mutation, index) => ({
    ...mutation,
    baseRevision: revision + index,
  }));

  saveQueue(roomId, queue);
  return queue;
}
