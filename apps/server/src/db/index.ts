import { Pool } from "pg";
import type {
  BoardState,
  ClientMutation,
  AcceptedMutation,
} from "@realtime-collab/shared";
import { applyMutation } from "@realtime-collab/shared";
import { config } from "../config.js";

export const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

export async function getRoom(roomId: string): Promise<BoardState | null> {
  const result = await pool.query(
    `SELECT id, state, revision, updated_at
     FROM rooms
     WHERE id = $1`,
    [roomId],
  );

  const row = result.rows[0];
  if (!row) return null;

  return {
    ...(row.state as BoardState),
    id: row.id,
    revision: Number(row.revision),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function seedCards(): BoardState["cards"] {
  const updatedAt = new Date().toISOString();

  return [
    {
      id: "seed-1",
      title: "Try offline mode",
      description: "Turn the network off and edit this card.",
      status: "todo",
      position: 100,
      updatedAt,
      updatedBy: "system",
    },
    {
      id: "seed-2",
      title: "Open a second browser tab",
      description: "Move a card and watch presence + state sync.",
      status: "doing",
      position: 100,
      updatedAt,
      updatedBy: "system",
    },
  ];
}

export async function ensureRoom(roomId: string): Promise<BoardState> {
  const existing = await getRoom(roomId);
  if (existing) return existing;

  const now = new Date().toISOString();
  const state: BoardState = {
    id: roomId,
    name: roomId,
    revision: 0,
    cards: seedCards(),
    updatedAt: now,
  };

  await pool.query(
    `INSERT INTO rooms (id, revision, state, updated_at)
     VALUES ($1, $2, $3::jsonb, NOW())
     ON CONFLICT (id) DO NOTHING`,
    [roomId, state.revision, JSON.stringify(state)],
  );

  return (await getRoom(roomId))!;
}

export async function commitMutation(
  mutation: ClientMutation,
): Promise<
  | { ok: true; state: BoardState; operation: AcceptedMutation }
  | { ok: false; reason: "REVISION_CONFLICT" | "DUPLICATE"; state: BoardState }
> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const room = await client.query(
      `SELECT id, state, revision, updated_at
       FROM rooms
       WHERE id = $1
       FOR UPDATE`,
      [mutation.roomId],
    );

    if (!room.rows[0]) {
      throw new Error("ROOM_NOT_FOUND");
    }

    const currentState = room.rows[0].state as BoardState;
    const currentRevision = Number(room.rows[0].revision);

    const existing = await client.query(
      `SELECT 1
       FROM operations
       WHERE operation_id = $1
       LIMIT 1`,
      [mutation.operationId],
    );

    if (existing.rowCount === 1) {
      await client.query("COMMIT");
      return {
        ok: false,
        reason: "DUPLICATE",
        state: {
          ...currentState,
          revision: currentRevision,
        },
      };
    }

    if (currentRevision !== mutation.baseRevision) {
      await client.query("COMMIT");
      return {
        ok: false,
        reason: "REVISION_CONFLICT",
        state: {
          ...currentState,
          revision: currentRevision,
        },
      };
    }

    const nextState = applyMutation(currentState, mutation);
    const nextRevision = currentRevision + 1;
    nextState.revision = nextRevision;
    nextState.updatedAt = new Date().toISOString();

    await client.query(
      `UPDATE rooms
       SET revision = $2, state = $3::jsonb, updated_at = NOW()
       WHERE id = $1`,
      [mutation.roomId, nextRevision, JSON.stringify(nextState)],
    );

    await client.query(
      `INSERT INTO operations (
         operation_id, room_id, revision, actor_id, type, payload
       )
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
      [
        mutation.operationId,
        mutation.roomId,
        nextRevision,
        mutation.actorId,
        mutation.type,
        JSON.stringify(mutation.payload),
      ],
    );

    await client.query("COMMIT");

    return {
      ok: true,
      state: nextState,
      operation: {
        operationId: mutation.operationId,
        roomId: mutation.roomId,
        actorId: mutation.actorId,
        revision: nextRevision,
        type: mutation.type,
        payload: mutation.payload,
        createdAt: mutation.createdAt,
      },
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function closeDb() {
  await pool.end();
}
