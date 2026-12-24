/** Standard W3C Gamepad API controller support for Vanguard Rift. */

const DEFAULT_DEADZONE = 0.14;
const TRIGGER_DEADZONE = 0.08;
const BOOST_THRESHOLD = 0.85;

let sharedState = {
  connected: false,
  engaged: false,
  pitch: 0,
  roll: 0,
  yaw: 0,
  lookX: 0,
  lookY: 0,
  throttle: 0,
  reverse: 0,
  fire: false,
  dash: false,
  lastAction: "",
  name: "",
  mapping: "",
  deadzone: DEFAULT_DEADZONE,
};

export function getGamepadState() {
  return { ...sharedState };
}

function applyRadialDeadzone(x, y, dz) {
  const mag = Math.hypot(x || 0, y || 0);
  if (mag <= dz) return { x: 0, y: 0 };
  const scaled = Math.min(1, (mag - dz) / (1 - dz));
  const curved = scaled * (0.65 + 0.35 * scaled);
  const scale = curved / mag;
  return { x: x * scale, y: y * scale };
}

function btnPressed(pad, idx) {
  const b = pad && pad.buttons && pad.buttons[idx];
  return !!(b && (b.pressed || b.value > 0.5));
}

function btnValue(pad, idx) {
  const b = pad && pad.buttons && pad.buttons[idx];
  if (!b) return 0;
  return Math.max(0, Math.min(1, Number(b.value) || (b.pressed ? 1 : 0)));
}

function safeGetGamepads() {
  try {
    if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") return [];
    return Array.from(navigator.getGamepads() || []).filter(Boolean);
  } catch {
    return [];
  }
}

function pickGamepad(list) {
  const standard = list.find((g) => g && g.connected && g.mapping === "standard");
  if (standard) return standard;
  return list.find((g) => g && g.connected && (g.axes?.length || 0) >= 2 && (g.buttons?.length || 0) >= 8) || null;
}

export function createGamepad(options = {}) {
  const deadzone = typeof options.deadzone === "number" ? options.deadzone : DEFAULT_DEADZONE;
  const onAction = typeof options.onAction === "function" ? options.onAction : () => {};

  let activeIndex = -1;
  let engaged = false;
  let prevButtons = new Array(20).fill(false);
  let lastAction = "";
  let pillEl = null;

  function ensurePill() {
    if (pillEl || typeof document === "undefined") return pillEl;
    const host = document.getElementById("stage") || document.body;
    if (!host) return null;
    pillEl = document.createElement("div");
    pillEl.id = "gamepad-pill";
    pillEl.className = "gamepad-pill hidden";
    pillEl.setAttribute("role", "status");
    pillEl.setAttribute("aria-live", "polite");
    pillEl.textContent = "Controller connected";
    host.appendChild(pillEl);
    return pillEl;
  }

  function syncPill(visible, padName) {
    const el = ensurePill();
    if (!el) return;
    el.classList.toggle("hidden", !visible);
    if (visible) {
      el.textContent = "Controller connected";
      if (padName) el.title = padName;
    }
  }

  function resetState() {
    engaged = false;
    activeIndex = -1;
    prevButtons.fill(false);
    lastAction = "";
    syncPill(false, "");
    sharedState = {
      connected: false,
      engaged: false,
      pitch: 0,
      roll: 0,
      yaw: 0,
      lookX: 0,
      lookY: 0,
      throttle: 0,
      reverse: 0,
      fire: false,
      dash: false,
      lastAction: "",
      name: "",
      mapping: "",
      deadzone,
    };
    if (typeof window !== "undefined") window.__vrGamepad = getGamepadState();
  }

  if (typeof window !== "undefined") {
    window.__vrGamepad = getGamepadState();
    window.addEventListener("gamepadconnected", (e) => {
      if (e && e.gamepad && activeIndex < 0) activeIndex = e.gamepad.index;
    });
    window.addEventListener("gamepaddisconnected", () => {
      const remaining = safeGetGamepads();
      const next = pickGamepad(remaining);
      if (!next) resetState();
      else activeIndex = next.index;
    });
  }

  function poll() {
    const pads = safeGetGamepads();
    let pad = activeIndex >= 0 ? pads.find((g) => g.index === activeIndex && g.connected) : null;
    if (!pad) pad = pickGamepad(pads);
    if (!pad) {
      if (sharedState.connected || engaged) resetState();
      return {
        active: false,
        connected: false,
        steerX: 0,
        steerY: 0,
        lookX: 0,
        lookY: 0,
        throttle: 0,
        reverse: 0,
        throttleUp: false,
        throttleDown: false,
        dash: false,
        fire: false,
        stop: false,
        scan: false,
        missile: false,
        nova: false,
      };
    }

    activeIndex = pad.index;
    const left = applyRadialDeadzone(pad.axes[0] || 0, pad.axes[1] || 0, deadzone);
    const right = applyRadialDeadzone(pad.axes[2] || 0, pad.axes[3] || 0, deadzone);

    const rtRaw = btnValue(pad, 7);
    const ltRaw = btnValue(pad, 6);
    const throttle = rtRaw > TRIGGER_DEADZONE ? (rtRaw - TRIGGER_DEADZONE) / (1 - TRIGGER_DEADZONE) : 0;
    const reverse = ltRaw > TRIGGER_DEADZONE ? (ltRaw - TRIGGER_DEADZONE) / (1 - TRIGGER_DEADZONE) : 0;

    const curButtons = [];
    let anyButton = false;
    for (let i = 0; i < 18; i++) {
      const down = btnPressed(pad, i);
      curButtons[i] = down;
      if (down) anyButton = true;
    }

    const edge = (idx) => curButtons[idx] && !prevButtons[idx];
    const anyMotion = Math.abs(left.x) > 0 || Math.abs(left.y) > 0 || Math.abs(right.x) > 0 || Math.abs(right.y) > 0 || throttle > 0 || reverse > 0 || anyButton;

    if (anyMotion && !engaged) {
      engaged = true;
      syncPill(true, pad.id || "Standard Gamepad");
    }

    const fireAction = (name) => {
      lastAction = name;
      onAction(name);
    };

    if (edge(2)) fireAction("cycleTarget");
    if (edge(5)) fireAction("toggleGravity");
    if (edge(8)) fireAction("toggleNav");
    if (edge(9)) fireAction("toggleMenu");
    if (edge(11)) fireAction("resetLook");
    if (edge(12)) fireAction("camCockpit");
    if (edge(13)) fireAction("camChase");
    if (edge(14)) fireAction("camBird");
    if (edge(15)) fireAction("camInterior");

    prevButtons = curButtons;

    const pitch = -left.y;
    const roll = left.x;
    const yaw = right.x;
    const fire = curButtons[0];
    const stop = curButtons[1];
    const scan = curButtons[3];
    const missile = curButtons[4];
    const nova = curButtons[10];
    const dash = rtRaw >= BOOST_THRESHOLD;

    sharedState = {
      connected: true,
      engaged,
      pitch,
      roll,
      yaw,
      lookX: right.x,
      lookY: right.y,
      throttle,
      reverse,
      fire,
      dash,
      lastAction,
      name: pad.id || "Standard Gamepad",
      mapping: pad.mapping || "fallback",
      deadzone,
    };
    if (typeof window !== "undefined") window.__vrGamepad = getGamepadState();

    return {
      active: anyMotion,
      connected: true,
      steerX: roll,
      steerY: pitch,
      lookX: right.x,
      lookY: right.y,
      throttle,
      reverse,
      throttleUp: throttle > 0,
      throttleDown: reverse > 0,
      dash,
      fire,
      stop,
      scan,
      missile,
      nova,
    };
  }

  return {
    poll,
    getState: getGamepadState,
    reset: resetState,
  };
}
