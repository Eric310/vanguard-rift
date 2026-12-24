/** Touch steering stick, throttle controls, and combat buttons for phones and tablets. */

export function detectTouchDevice() {
  if (typeof window === "undefined") return false;
  if (navigator.maxTouchPoints > 0) return true;
  if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return true;
  return "ontouchstart" in window;
}

export const STICK_DEADZONE = 0.12;
export const STICK_RADIUS_RATIO = 0.46;

/** Map normalized radial stick displacement (dx, dy) in [-max, max] with 12% deadzone + quadratic curve. */
export function mapStickInput(dx, dy, max) {
  if (!max || max <= 0) return { x: 0, y: 0, mag: 0 };
  const len = Math.hypot(dx, dy);
  const clampedLen = Math.min(len, max);
  const rNorm = clampedLen / max;
  if (rNorm <= STICK_DEADZONE || len < 1e-6) {
    return { x: 0, y: 0, mag: 0 };
  }
  const scaled = (rNorm - STICK_DEADZONE) / (1 - STICK_DEADZONE);
  const curved = scaled * scaled; // gentle quadratic response near center, full at edge
  const ux = dx / len;
  const uy = -dy / len; // screen up -> positive pitch
  return {
    x: Math.max(-1, Math.min(1, ux * curved)),
    y: Math.max(-1, Math.min(1, uy * curved)),
    mag: curved,
  };
}

export function createTouch() {
  const root = document.getElementById("touch-controls");
  const stick = document.getElementById("touch-stick");
  const knob = document.getElementById("touch-knob");
  const fireBtn = document.getElementById("touch-fire");
  const boostBtn = document.getElementById("touch-boost");
  const missileBtn = document.getElementById("touch-missile");
  const thrDownBtn = document.getElementById("touch-thr-down");
  const thrStopBtn = document.getElementById("touch-thr-stop");
  const thrUpBtn = document.getElementById("touch-thr-up");
  const thrSlider = document.getElementById("touch-thr-slider");
  const thrVal = document.getElementById("touch-thr-val");

  const state = {
    steerX: 0,
    steerY: 0,
    targetX: 0,
    targetY: 0,
    fire: false,
    dash: false,
    missile: false,
    throttleUp: false,
    throttleDown: false,
    stop: false,
    throttleSet: null,
    active: false,
  };
  let enabled = false;
  let stickId = null;
  let sliderDragging = false;
  let lastReadAt = performance.now();

  function setKnob(dx, dy) {
    if (!knob) return;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  function resetStick() {
    stickId = null;
    state.targetX = 0;
    state.targetY = 0;
    state.steerX = 0;
    state.steerY = 0;
    state.active = false;
    setKnob(0, 0);
  }

  function onStick(event) {
    if (!stick || stickId == null || event.pointerId !== stickId) return;
    const rect = stick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const max = rect.width * STICK_RADIUS_RATIO;
    let dx = event.clientX - cx;
    let dy = event.clientY - cy;
    const len = Math.hypot(dx, dy) || 1;
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    const mapped = mapStickInput(dx, dy, max);
    state.targetX = mapped.x;
    state.targetY = mapped.y;
    state.active = true;
    setKnob(dx, dy);
  }

  if (stick) {
    stick.addEventListener("pointerdown", (event) => {
      if (!enabled) return;
      event.preventDefault();
      stickId = event.pointerId;
      try { stick.setPointerCapture(event.pointerId); } catch {}
      onStick(event);
    });
    stick.addEventListener("pointermove", onStick);
    stick.addEventListener("pointerup", (event) => {
      if (event.pointerId === stickId) resetStick();
    });
    stick.addEventListener("pointercancel", (event) => {
      if (event.pointerId === stickId) resetStick();
    });
  }

  function bindHold(button, key) {
    if (!button) return;
    const down = (event) => {
      if (!enabled) return;
      event.preventDefault();
      state[key] = true;
      button.classList.add("held");
    };
    const up = () => {
      state[key] = false;
      button.classList.remove("held");
    };
    button.addEventListener("pointerdown", down);
    button.addEventListener("pointerup", up);
    button.addEventListener("pointercancel", up);
    button.addEventListener("pointerleave", up);
  }

  bindHold(fireBtn, "fire");
  bindHold(boostBtn, "dash");
  bindHold(missileBtn, "missile");
  bindHold(thrUpBtn, "throttleUp");
  bindHold(thrDownBtn, "throttleDown");

  if (thrStopBtn) {
    const triggerStop = (event) => {
      if (!enabled) return;
      event.preventDefault();
      state.stop = true;
      state.throttleSet = 0;
      thrStopBtn.classList.add("held");
      if (thrSlider) thrSlider.value = "0";
      if (thrVal) thrVal.textContent = "0%";
      setTimeout(() => thrStopBtn.classList.remove("held"), 180);
    };
    thrStopBtn.addEventListener("pointerdown", triggerStop);
    thrStopBtn.addEventListener("click", triggerStop);
  }

  if (thrSlider) {
    const applySlider = () => {
      const pct = Math.max(0, Math.min(100, Number(thrSlider.value) || 0));
      state.throttleSet = pct / 100;
      if (thrVal) thrVal.textContent = `${Math.round(pct)}%`;
    };
    thrSlider.addEventListener("pointerdown", () => { sliderDragging = true; });
    thrSlider.addEventListener("pointerup", () => { sliderDragging = false; });
    thrSlider.addEventListener("pointercancel", () => { sliderDragging = false; });
    thrSlider.addEventListener("input", applySlider);
    thrSlider.addEventListener("change", () => {
      applySlider();
      sliderDragging = false;
    });
  }

  return {
    get enabled() {
      return enabled;
    },
    setEnabled(next) {
      enabled = !!next;
      if (root) root.classList.toggle("hidden", !enabled);
      if (!enabled) {
        resetStick();
        state.fire = false;
        state.dash = false;
        state.missile = false;
        state.throttleUp = false;
        state.throttleDown = false;
        state.stop = false;
        state.throttleSet = null;
      }
    },
    syncThrottle(throttleFrac) {
      if (sliderDragging || typeof throttleFrac !== "number") return;
      const pct = Math.max(0, Math.min(100, Math.round(throttleFrac * 100)));
      if (thrSlider && String(thrSlider.value) !== String(pct)) thrSlider.value = String(pct);
      if (thrVal) thrVal.textContent = `${pct}%`;
    },
    disarm() {
      resetStick();
      state.fire = false;
      state.dash = false;
      state.missile = false;
      state.throttleUp = false;
      state.throttleDown = false;
      state.stop = false;
      state.throttleSet = null;
    },
    read() {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastReadAt) / 1000));
      lastReadAt = now;
      const damp = 1 - Math.exp(-dt * 12);
      state.steerX += (state.targetX - state.steerX) * damp;
      state.steerY += (state.targetY - state.steerY) * damp;
      if (Math.abs(state.steerX) < 0.001 && state.targetX === 0) state.steerX = 0;
      if (Math.abs(state.steerY) < 0.001 && state.targetY === 0) state.steerY = 0;
      const out = {
        ...state,
        fire: enabled ? state.fire : false,
        throttleSet: enabled ? state.throttleSet : null,
      };
      // Consume one-shot stop & throttleSet after passing to sim
      state.stop = false;
      state.throttleSet = null;
      return out;
    },
  };
}
