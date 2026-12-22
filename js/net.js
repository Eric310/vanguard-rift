/** WebSocket client for hangar rooms and co-op snapshots. */

export function createNet() {
  let socket = null;
  let handlers = {};
  let playerId = null;

  function url() {
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${location.host}/ws`;
  }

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
      if (socket && socket.readyState === 0) {
        return new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error("Connection timed out")), 5000);
          socket.addEventListener("open", () => {
            clearTimeout(timer);
            resolve();
          }, { once: true });
          socket.addEventListener("error", () => {
            clearTimeout(timer);
            reject(new Error("Could not reach the rift server"));
          }, { once: true });
        });
      }
      return new Promise((resolve, reject) => {
        try {
          socket = new WebSocket(url());
        } catch (err) {
          reject(err);
          return;
        }
        const timer = setTimeout(() => reject(new Error("Connection timed out")), 5000);
        socket.addEventListener("open", () => {
          clearTimeout(timer);
          resolve();
        });
        socket.addEventListener("error", () => {
          clearTimeout(timer);
          reject(new Error("Could not reach the rift server"));
        });
        socket.addEventListener("message", (ev) => {
          let msg;
          try {
            msg = JSON.parse(ev.data);
          } catch {
            return;
          }
          if (msg.type === "welcome") playerId = msg.id;
          const fn = handlers[msg.type];
          if (fn) fn(msg);
        });
        socket.addEventListener("close", () => {
          if (handlers.close) handlers.close();
        });
      });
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
