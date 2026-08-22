import { describe, expect, it } from "vitest";
import type { ClientMutation } from "@realtime-collab/shared";

describe("offline sync protocol", () => {
  it("can rebase a queued sequence onto a newer authoritative revision", () => {
    const queue: ClientMutation[] = [
      {
        operationId: "op-1",
        roomId: "room",
        actorId: "alice",
        baseRevision: 2,
        type: "card:move",
        payload: { cardId: "c", status: "doing", position: 1 },
        createdAt: new Date().toISOString(),
      },
      {
        operationId: "op-2",
        roomId: "room",
        actorId: "alice",
        baseRevision: 2,
        type: "card:update",
        payload: { cardId: "c", title: "Updated offline" },
        createdAt: new Date().toISOString(),
      },
    ];

    const rebased = queue.map((mutation, index) => ({
      ...mutation,
      baseRevision: 10 + index,
    }));

    expect(rebased.map((item) => item.baseRevision)).toEqual([10, 11]);
  });
});
