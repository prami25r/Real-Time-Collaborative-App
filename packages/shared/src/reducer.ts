import type {
  BoardCard,
  BoardState,
  ClientMutation,
} from "./index.js";

function normalizeCards(cards: BoardCard[]): BoardCard[] {
  return [...cards].sort((a, b) => {
    if (a.status !== b.status) {
      return a.status.localeCompare(b.status);
    }

    return a.position - b.position;
  });
}

export function applyMutation(
  state: BoardState,
  mutation: ClientMutation,
): BoardState {
  const now = new Date().toISOString();
  const cards = [...state.cards];

  switch (mutation.type) {
    case "card:create": {
      if (cards.some((card) => card.id === mutation.payload.cardId)) {
        return state;
      }

      cards.push({
        id: mutation.payload.cardId!,
        title: mutation.payload.title?.trim() || "Untitled",
        description: mutation.payload.description?.trim() || "",
        status: mutation.payload.status || "todo",
        position: mutation.payload.position ?? Date.now(),
        updatedAt: now,
        updatedBy: mutation.actorId,
      });

      return {
        ...state,
        cards: normalizeCards(cards),
        updatedAt: now,
      };
    }

    case "card:update": {
      const cardIndex = cards.findIndex(
        (card) => card.id === mutation.payload.cardId,
      );

      if (cardIndex === -1) return state;

      cards[cardIndex] = {
        ...cards[cardIndex],
        title: mutation.payload.title ?? cards[cardIndex].title,
        description:
          mutation.payload.description ?? cards[cardIndex].description,
        updatedAt: now,
        updatedBy: mutation.actorId,
      };

      return { ...state, cards: normalizeCards(cards), updatedAt: now };
    }

    case "card:move": {
      const cardIndex = cards.findIndex(
        (card) => card.id === mutation.payload.cardId,
      );

      if (cardIndex === -1) return state;

      cards[cardIndex] = {
        ...cards[cardIndex],
        status: mutation.payload.status ?? cards[cardIndex].status,
        position: mutation.payload.position ?? cards[cardIndex].position,
        updatedAt: now,
        updatedBy: mutation.actorId,
      };

      return { ...state, cards: normalizeCards(cards), updatedAt: now };
    }

    case "card:delete": {
      return {
        ...state,
        cards: cards.filter((card) => card.id !== mutation.payload.cardId),
        updatedAt: now,
      };
    }

    default:
      return state;
  }
}
