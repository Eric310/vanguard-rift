/** Touch steering stick and combat buttons for phones and tablets. */

export function detectTouchDevice() {
  if (typeof window === "undefined") return false;
  if (navigator.maxTouchPoints > 0) return true;
  if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return true;
  return "ontouchstart" in window;
}

export function createTouch() {
  const root = document.getElementById("touch-controls");
  const stick = document.getElementById("touch-stick");
  const knob = document.getElementById("touch-knob");
  const fireBtn = document.getElementById("touch-fire");
  const boostBtn = document.getElementById("touch-boost");
  const missileBtn = document.getElementById("touch-missile");
  const state = { steerX: 0, steerY: 0, fire: false, dash: false, missile: false, active: false };
  let enabled = false;
  let stickId = null;

  function setKnob(dx, dy) {
    if (!knob) return;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  function resetStick() {
    stickId = null;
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
    const max = rect.width * 0.38;
    let dx = event.clientX - cx;
    let dy = event.clientY - cy;
    const len = Math.hypot(dx, dy) || 1;
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    state.steerX = Math.max(-1, Math.min(1, dx / max));
    state.steerY = Math.max(-1, Math.min(1, -dy / max));
    state.active = true;
    setKnob(dx, dy);
  }

  if (stick) {
    stick.addEventListener("pointerdown", (event) => {
      if (!enabled) return;
      event.preventDefault();
      stickId = event.pointerId;
      stick.setPointerCapture(event.pointerId);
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
      }
    },
    disarm() {
      resetStick();
      state.fire = false;
      state.dash = false;
      state.missile = false;
    },
    read() {
      return { ...state, fire: enabled ? state.fire : false };
    },
  };
}
