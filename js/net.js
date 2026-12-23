/** WebSocket client for hangar rooms and co-op snapshots. */

const RAILWAY_WS = "wss://vanguard-rift-ws-production.up.railway.app/ws";
const RAILWAY_HTTP = "https://vanguard-rift-ws-production.up.railway.app";

export function apiBase() {
  try {
    const override = new URLSearchParams(location.search).get("ws");
    if (override) {
      const u = new URL(override);
      if (u.protocol === "ws:" || u.protocol === "wss:") {
        return `${u.protocol === "wss:" ? "https:" : "http:"}//${u.host}`;
      }
    }
  } catch {}
  if (location.hostname.endsWith(".github.io")) return RAILWAY_HTTP;
  return "";
}

export function createNet() {
  let socket = null;
  let handlers = {};
  let playerId = null;
  const CONNECT_TIMEOUT_MS = 20000;
  const RETRY_DELAY_MS = 1000;

  function url() {
    try {
      const override = new URLSearchParams(location.search).get("ws");
      if (override) {
        const u = new URL(override);
        if (u.protocol === "ws:" || u.protocol === "wss:") return u.href;
      }
    } catch {}
    if (location.hostname.endsWith(".github.io")) return RAILWAY_WS;
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${location.host}/ws`;
  }

  function onMessage(ev) {
    let msg;
    try {
      msg = JSON.parse(ev.data);
    } catch {
      return;
    }
    if (msg.type === "welcome") playerId = msg.id;
    const fn = handlers[msg.type];
    if (fn) fn(msg);
  }

  function onClose() {
    if (handlers.close) handlers.close();
  }

  function detach(s) {
    if (!s) return;
    s.removeEventListener("message", onMessage);
    s.removeEventListener("close", onClose);
    try {
      s.close();
    } catch {}
  }

  function attempt() {
    return new Promise((resolve, reject) => {
      let s;
      try {
        s = new WebSocket(url());
      } catch (err) {
        reject(err);
        return;
      }
      socket = s;
      let done = false;
      const finish = (err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        s.removeEventListener("open", onOpen);
        s.removeEventListener("error", onError);
        if (err) {
          detach(s);
          if (socket === s) socket = null;
          reject(err);
        } else resolve();
      };
      const onOpen = () => finish(null);
      const onError = () => finish(new Error("Could not reach the rift server"));
      const timer = setTimeout(() => finish(new Error("Connection timed out")), CONNECT_TIMEOUT_MS);
      s.addEventListener("open", onOpen);
      s.addEventListener("error", onError);
      s.addEventListener("message", onMessage);
      s.addEventListener("close", onClose);
    });
  }

  let pending = null;

  function send(msg) {
    if (socket && socket.readyState === 1) socket.send(JSON.stringify(msg));
  }

  return {
    get playerId() {
      return playerId;
    },
    get connected() {
      return !!(socket && socket.readyState === 1);
    },
    on(map) {
      handlers = map || {};
    },
    connect() {
      if (socket && socket.readyState === 1) return Promise.resolve();
      if (pending) return pending;
      pending = attempt()
        .catch(() => new Promise((res) => setTimeout(res, RETRY_DELAY_MS)).then(attempt))
        .finally(() => {
          pending = null;
        });
      return pending;
    },
    create(name, color, shipClass, fit, look) {
      send({ type: "create", name, color, shipClass, fit, pattern: look && look.pattern, trailColor: look && look.trailColor, shipName: look && look.shipName, shipLogo: look && look.shipLogo });
    },
    join(code, name, color, shipClass, fit, look) {
      send({ type: "join", code, name, color, shipClass, fit, pattern: look && look.pattern, trailColor: look && look.trailColor, shipName: look && look.shipName, shipLogo: look && look.shipLogo });
    },
    update(name, color, shipClass, fit, look) {
      send({ type: "profile", name, color, shipClass, fit, pattern: look && look.pattern, trailColor: look && look.trailColor, shipName: look && look.shipName, shipLogo: look && look.shipLogo });
    },
    launch(scenario, missionId, dest) {
      send({ type: "launch", scenario: scenario || "", missionId: missionId || "", dest: dest || "" });
    },
    warp(dest) {
      send({ type: "warp", dest });
    },
    dest(dest) {
      send({ type: "dest", dest });
    },
    recon() {
      send({ type: "recon" });
    },
    dyson() {
      send({ type: "dyson" });
    },
    liftoff() {
      send({ type: "liftoff" });
    },
    land() {
      send({ type: "land" });
    },
    landExplore(dest) {
      send({ type: "landexplore", dest });
    },
    board() {
      send({ type: "board" });
    },
    flyover(body) {
      send({ type: "flyover", body: body || "" });
    },
    maintain(task) {
      send({ type: "maintain", task });
    },
    mission(mission) {
      send({ type: "mission", mission });
    },
    dock(city) {
      send({ type: "dock", city });
    },
    service(action) {
      send({ type: "service", action });
    },
    refit(fit, look) {
      send({ type: "refit", fit, color: look && look.color, pattern: look && look.pattern, trailColor: look && look.trailColor, shipName: look && look.shipName, shipLogo: look && look.shipLogo });
    },
    undock() {
      send({ type: "undock" });
    },
    sector(stage) {
      send({ type: "sector", stage });
    },
    input(input) {
      send({ type: "input", input });
    },
    signal(to, data) {
      send({ type: "signal", to, data });
    },
    leave() {
      send({ type: "leave" });
    },
    close() {
      if (socket) socket.close();
      socket = null;
    },
  };
}
