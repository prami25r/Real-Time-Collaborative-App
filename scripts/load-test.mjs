const target = process.env.SOCKET_URL || "http://localhost:4000";
const users = Number(process.env.USERS || 25);
const room = process.env.ROOM || "load-test";

async function runUser(index) {
  const started = Date.now();
  const actorId = `load-${index}-${Math.random().toString(36).slice(2)}`;

  const ws = new WebSocket(
    `${target.replace(/^http/, "ws")}/socket.io/?EIO=4&transport=websocket`,
  );

  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      ws.close();
      resolve({ ok: false, elapsed: Date.now() - started });
    }, 10_000);

    ws.onopen = () => {
      ws.send("40");
      setTimeout(() => {
        ws.send(
          `42["room:join",${JSON.stringify({
            roomId: room,
            actorId,
            name: `Load ${index}`,
            color: "#8b5cf6",
          })}]`,
        );
      }, 200);
    };

    ws.onmessage = (event) => {
      if (String(event.data).includes("room")) {
        clearTimeout(timeout);
        ws.close();
        resolve({ ok: true, elapsed: Date.now() - started });
      }
    };
  });
}

const results = await Promise.all(
  Array.from({ length: users }, (_, index) => runUser(index)),
);

const passed = results.filter((result) => result.ok).length;
const p95 = results
  .map((result) => result.elapsed)
  .sort((a, b) => a - b)[Math.max(0, Math.floor(results.length * 0.95) - 1)];

console.log({
  target,
  users,
  passed,
  failed: users - passed,
  p95Ms: p95,
});
