import { describe, expect, it } from "vitest";
import { applyMutation } from "./reducer.js";
import type { BoardState, ClientMutation } from "./index.js";

const base: BoardState = {
  id: "room-1",
  name: "Product",
  revision: 1,
  cards: [],
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const mutation = (overrides: Partial<ClientMutation>): ClientMutation => ({
  operationId: "op-1",
  roomId: "room-1",
  actorId: "alice",
  baseRevision: 1,
  type: "card:create",
  payload: {
    cardId: "c-1",
    title: "Design sync",
    status: "todo",
    position: 1,
  },
  createdAt: "2026-01-01T00:00:00.000Z",
  ...overrides,
});

describe("applyMutation", () => {
  it("creates a card", () => {
    const next = applyMutation(base, mutation({}));
    expect(next.cards[0]?.title).toBe("Design sync");
  });

  it("is idempotent for a duplicate card id", () => {
    const created = applyMutation(base, mutation({}));
    const duplicate = applyMutation(created, mutation({ operationId: "op-2" }));
    expect(duplicate.cards).toHaveLength(1);
  });
});
