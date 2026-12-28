export type CardStatus = "backlog" | "todo" | "doing" | "done";

export interface BoardCard {
  id: string;
  title: string;
  description: string;
  status: CardStatus;
  position: number;
  updatedAt: string;
  updatedBy: string;
}

export interface BoardState {
  id: string;
  name: string;
  revision: number;
  cards: BoardCard[];
  updatedAt: string;
}

export type MutationType =
  | "card:create"
  | "card:update"
  | "card:move"
  | "card:delete";

export interface MutationPayload {
  cardId?: string;
  title?: string;
  description?: string;
  status?: CardStatus;
  position?: number;
}

export interface ClientMutation {
  operationId: string;
  roomId: string;
  actorId: string;
  baseRevision: number;
  type: MutationType;
  payload: MutationPayload;
  createdAt: string;
}

export interface AcceptedMutation {
  operationId: string;
  roomId: string;
  actorId: string;
  revision: number;
  type: MutationType;
  payload: MutationPayload;
  createdAt: string;
}

export interface PresenceUser {
  actorId: string;
  name: string;
  color: string;
  connectedAt: string;
}

export interface RoomSnapshot {
  state: BoardState;
  users: PresenceUser[];
}

export interface RoomConflict {
  operationId: string;
  roomId: string;
  currentRevision: number;
  reason: "REVISION_CONFLICT" | "VALIDATION_ERROR";
}

export * from "./reducer.js";
