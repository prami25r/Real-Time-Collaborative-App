"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Cloud,
  CloudOff,
  GripVertical,
  Plus,
  RefreshCw,
  Users,
} from "lucide-react";
import type {
  BoardCard,
  BoardState,
  CardStatus,
  ClientMutation,
  PresenceUser,
} from "@realtime-collab/shared";
import { applyMutation } from "@realtime-collab/shared";
import { getSocket, type CollabSocket } from "../lib/socket";
import {
  enqueue,
  loadQueue,
  removeOperation,
  rebaseQueue,
  saveQueue,
} from "../lib/offlineQueue";

const columns: Array<{ id: CardStatus; label: string }> = [
  { id: "backlog", label: "Backlog" },
  { id: "todo", label: "Todo" },
  { id: "doing", label: "Doing" },
  { id: "done", label: "Done" },
];

const palette = ["#8b5cf6", "#06b6d4", "#f97316", "#10b981", "#f43f5e"];

function ensureIdentity() {
  if (typeof window === "undefined") {
    return { actorId: "", name: "" };
  }

  const stored = localStorage.getItem("realtime-collab:identity");
  if (stored) return JSON.parse(stored);

  const identity = {
    actorId: crypto.randomUUID(),
    name: `Guest ${Math.floor(Math.random() * 900 + 100)}`,
  };

  localStorage.setItem("realtime-collab:identity", JSON.stringify(identity));
  return identity;
}

function getRoomId() {
  const params = new URLSearchParams(window.location.search);
  return params.get("room") || process.env.NEXT_PUBLIC_DEMO_ROOM || "product";
}

function newMutation(
  actorId: string,
  roomId: string,
  baseRevision: number,
  type: ClientMutation["type"],
  payload: ClientMutation["payload"],
): ClientMutation {
  return {
    operationId: crypto.randomUUID(),
    roomId,
    actorId,
    baseRevision,
    type,
    payload,
    createdAt: new Date().toISOString(),
  };
}

export default function BoardShell() {
  const [state, setState] = useState<BoardState | null>(null);
  const [users, setUsers] = useState<PresenceUser[]>([]);
  const [online, setOnline] = useState(false);
  const [queue, setQueue] = useState<ClientMutation[]>([]);
  const [socket, setSocket] = useState<CollabSocket | null>(null);
  const [roomId] = useState(() => getRoomId());
  const identity = useMemo(() => ensureIdentity(), []);

  useEffect(() => {
    const nextSocket = getSocket();
    setSocket(nextSocket);
    setQueue(loadQueue(roomId));

    const connect = () => {
      setOnline(true);
      nextSocket.emit(
        "room:join",
        {
          roomId,
          actorId: identity.actorId,
          name: identity.name,
          color: palette[Math.floor(Math.random() * palette.length)],
        },
        (response) => {
          if (!response.ok || !response.state) return;
          setState(response.state);
          setUsers(response.users || []);
        },
      );
    };

    const disconnect = () => setOnline(false);

    nextSocket.on("connect", connect);
    nextSocket.on("disconnect", disconnect);

    nextSocket.on("room:update", ({ operation, state: nextState }) => {
      setState(nextState);
      setQueue((current) => {
        const next = current.filter(
          (item) => item.operationId !== operation.operationId,
        );
        saveQueue(roomId, next);
        return next;
      });
    });

    nextSocket.on("presence:update", setUsers);

    nextSocket.on("room:conflict", ({ operationId }) => {
      removeOperation(roomId, operationId);
      setQueue(loadQueue(roomId));
      nextSocket.emit("room:sync", { roomId }, (response) => {
        if (response.ok && response.state) {
          setState(response.state);
        }
      });
    });

    if (!nextSocket.connected) {
      nextSocket.connect();
    } else {
      connect();
    }

    const onOnline = () => {
      setOnline(true);
      flushQueue(nextSocket, roomId);
    };

    const onOffline = () => setOnline(false);

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    return () => {
      nextSocket.off("connect", connect);
      nextSocket.off("disconnect", disconnect);
      nextSocket.off("room:update");
      nextSocket.off("presence:update", setUsers);
      nextSocket.off("room:conflict");
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [identity.actorId, identity.name, roomId]);

  useEffect(() => {
    if (socket && online) {
      flushQueue(socket, roomId);
    }
  }, [socket, online, roomId]);

  function optimisticMutation(mutation: ClientMutation) {
    setState((current) => (current ? applyMutation(current, mutation) : current));
    enqueue(roomId, mutation);
    setQueue(loadQueue(roomId));

    if (socket?.connected && online) {
      socket.emit("room:mutate", mutation, (response) => {
        if (!response.ok && response.state) {
          setState(response.state);
        }
      });
    }
  }

  function addCard(status: CardStatus) {
    if (!state) return;

    const mutation = newMutation(
      identity.actorId,
      roomId,
      state.revision,
      "card:create",
      {
        cardId: crypto.randomUUID(),
        title: "New work item",
        description: "Edit this card",
        status,
        position: Date.now(),
      },
    );

    optimisticMutation(mutation);
  }

  function updateCard(card: BoardCard, title: string) {
    if (!state) return;

    const mutation = newMutation(
      identity.actorId,
      roomId,
      state.revision,
      "card:update",
      { cardId: card.id, title },
    );

    optimisticMutation(mutation);
  }

  function moveCard(card: BoardCard, status: CardStatus) {
    if (!state || card.status === status) return;

    const mutation = newMutation(
      identity.actorId,
      roomId,
      state.revision,
      "card:move",
      { cardId: card.id, status, position: Date.now() },
    );

    optimisticMutation(mutation);
  }

  async function copyInvite() {
    const url = new URL(window.location.href);
    url.searchParams.set("room", roomId);
    await navigator.clipboard.writeText(url.toString());
  }

  if (!state) {
    return (
      <main className="loading-shell">
        <RefreshCw className="spin" size={20} />
        <span>Connecting to room “{roomId}”...</span>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <div className="eyebrow">REALTIME COLLAB</div>
          <h1>{state.name} board</h1>
          <p>
            Revision {state.revision} · Room <code>{roomId}</code>
          </p>
        </div>

        <div className="top-actions">
          <div className={`connection-pill ${online ? "online" : ""}`}>
            {online ? <Cloud size={16} /> : <CloudOff size={16} />}
            {online ? "Online" : "Offline"}
          </div>

          <div className="presence-pill">
            <Users size={16} />
            {users.length}
          </div>

          <button onClick={copyInvite} className="secondary-btn">
            Share room
          </button>
        </div>
      </header>

      <section className="status-strip">
        <div className="status-item">
          <Activity size={15} />
          <span>{queue.length} pending change{queue.length === 1 ? "" : "s"}</span>
        </div>
        <div className="status-item muted">
          <span>Optimistic writes + revision checks + reconnect sync</span>
        </div>
      </section>

      <section className="board">
        {columns.map((column) => {
          const cards = state.cards
            .filter((card) => card.status === column.id)
            .sort((a, b) => a.position - b.position);

          return (
            <section key={column.id} className="column">
              <div className="column-head">
                <div>
                  <span className="column-kicker">{column.id}</span>
                  <h2>{column.label}</h2>
                </div>
                <span className="count">{cards.length}</span>
              </div>

              <div className="cards">
                {cards.map((card) => (
                  <article key={card.id} className="card">
                    <div className="card-grip">
                      <GripVertical size={16} />
                    </div>

                    <input
                      value={card.title}
                      onChange={(event) =>
                        setState((current) =>
                          current
                            ? applyMutation(
                                current,
                                newMutation(
                                  identity.actorId,
                                  roomId,
                                  current.revision,
                                  "card:update",
                                  {
                                    cardId: card.id,
                                    title: event.target.value,
                                  },
                                ),
                              )
                            : current,
                        )
                      }
                      onBlur={(event) => updateCard(card, event.target.value)}
                      className="card-title-input"
                    />

                    <p>{card.description}</p>

                    <div className="card-footer">
                      <select
                        value={card.status}
                        onChange={(event) =>
                          moveCard(card, event.target.value as CardStatus)
                        }
                      >
                        {columns.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.label}
                          </option>
                        ))}
                      </select>

                      <span className="updated-by">{card.updatedBy}</span>
                    </div>
                  </article>
                ))}

                <button className="add-card" onClick={() => addCard(column.id)}>
                  <Plus size={16} />
                  Add card
                </button>
              </div>
            </section>
          );
        })}
      </section>
    </main>
  );
}

function flushQueue(
  socket: CollabSocket,
  roomId: string,
) {
  if (!socket.connected) return;

  const pending = loadQueue(roomId);
  if (pending.length === 0) return;

  const [mutation] = pending;

  socket.emit("room:mutate", mutation, (response) => {
    if (response.ok && response.state) {
      removeOperation(roomId, mutation.operationId);
      const rebased = rebaseQueue(roomId, response.state.revision);
      if (rebased.length > 0) {
        queueMicrotask(() => flushQueue(socket, roomId));
      }
      return;
    }

    if (response.error === "REVISION_CONFLICT") {
      socket.emit("room:sync", { roomId }, (sync) => {
        if (!sync.ok || !sync.state) return;

        const rebased = rebaseQueue(roomId, sync.state.revision);
        if (rebased.length > 0) {
          queueMicrotask(() => flushQueue(socket, roomId));
        }
      });
      return;
    }

    removeOperation(roomId, mutation.operationId);
    queueMicrotask(() => flushQueue(socket, roomId));
  });
}
