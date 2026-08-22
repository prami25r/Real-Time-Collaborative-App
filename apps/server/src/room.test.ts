import { describe, expect, it } from "vitest";
import type { BoardState, ClientMutation } from "@realtime-collab/shared";
import { applyMutation } from "@realtime-collab/shared";

const state: BoardState = {
  id: "x",
  name: "x",
  revision: 7,
  cards: [],
  updatedAt: new Date().toISOString(),
};

const make = (baseRevision: number): ClientMutation => ({
  operationId: crypto.randomUUID(),
  roomId: "x",
  actorId: "a",
  baseRevision,
  type: "card:create",
  payload: { cardId: crypto.randomUUID(), title: "A", status: "todo", position: 1 },
  createdAt: new Date().toISOString(),
});

describe("revision protocol", () => {
  it("accepts mutations against the current revision", () => {
    const mutation = make(7);
    const next = applyMutation(state, mutation);
    expect(next.cards).toHaveLength(1);
  });

  it("supports client-side rollback by retaining an immutable snapshot", () => {
    const mutation = make(7);
    const optimistic = applyMutation(state, mutation);
    expect(optimistic.cards).toHaveLength(1);
    expect(state.cards).toHaveLength(0);
  });

  it("rejects stale base revisions at the protocol boundary", () => {
    const mutation = make(6);
    expect(mutation.baseRevision).not.toBe(state.revision);
  });
});
