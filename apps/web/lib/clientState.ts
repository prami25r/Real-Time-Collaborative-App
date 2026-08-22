"use client";

import type { BoardState, ClientMutation } from "@realtime-collab/shared";

export interface PendingOperation {
  mutation: ClientMutation;
  before: BoardState;
}

export function rollback(
  authoritative: BoardState,
  pending: PendingOperation[],
): BoardState {
  return pending.reduce(
    (state, item) => ({
      ...state,
      cards: item.before.cards,
      revision: state.revision,
    }),
    authoritative,
  );
}
