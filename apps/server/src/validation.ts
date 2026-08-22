import { z } from "zod";

export const mutationSchema = z.object({
  operationId: z.string().min(8).max(128),
  roomId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),
  actorId: z.string().min(1).max(128),
  baseRevision: z.number().int().nonnegative(),
  type: z.enum(["card:create", "card:update", "card:move", "card:delete"]),
  payload: z.object({
    cardId: z.string().min(1).max(128).optional(),
    title: z.string().max(200).optional(),
    description: z.string().max(2000).optional(),
    status: z.enum(["backlog", "todo", "doing", "done"]).optional(),
    position: z.number().finite().optional(),
  }),
  createdAt: z.string().datetime(),
});

export const joinSchema = z.object({
  roomId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),
  actorId: z.string().min(1).max(128),
  name: z.string().min(1).max(64),
  color: z.string().min(1).max(32),
});
