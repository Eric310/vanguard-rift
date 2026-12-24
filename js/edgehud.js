/** Combined v4 auto-hide translucent HUD & Captions/Intel drawer (desktop + mobile).
 * Keeps the flying screen wide open on both desktop and mobile:
 * - Left edge handle opens the Left Menu Panel (HOME, MAIN MENU, QUALITY, HUD stack, ACTIONS, OBJECTIVE).
 * - Right edge handle opens the Right System Panel (SYSTEM, RADIO transcript, RADAR).
 * - Top-left corner INTEL/CAPTIONS button opens a translucent glass drawer with live objective,
 *   radio captions, body/surface facts, and low-power alerts (with a subtle unread dot when updated).
 * - All panels auto-hide after idle (~4.8 s), on outside click/tap, or via H key on desktop.
 * - Preserves v3 MutationObserver guard (only mutates classes when state actually changes).
 */
const EDGE = 28;
const SWIPE = 32;
const AUTO_HIDE_MS = 4800;
const BANNER_FLASH_MS = 2400;

export function initEdgeHud() {
  if (typeof document === "undefined" || window.__edgeHudInit) return;
  window.__edgeHudInit = true;
  const $ = (id) => document.getElementById(id);
  const body = document.body;

  const mk = (tag, id, cls, html) => {
    const el = document.createElement(tag);
    if (id) el.id = id;
    if (cls) el.className = cls;
    if (html != null) el.innerHTML = html;
    return el;
  };

  const setClass = (el, cls, on) => {
    if (!el) return;
    if (el.classList.contains(cls) !== !!on) el.classList.toggle(cls, !!on);
  };

  const leftPanel = mk("aside", "edge-panel-left", "edge-panel left", null);
  leftPanel.setAttribute("aria-label", "Left menu panel");
  leftPanel.innerHTML =
    '<div class="edge-panel-title">MENU</div>' +
    '<div class="edge-top-row" id="edge-top-row"></div>' +
    '<div class="edge-section-title">HUD</div>' +
    '<div id="edge-left-hud"></div>' +
    '<div class="edge-section-title">ACTIONS</div>' +
    '<div id="edge-left-actions"></div>' +
    '<div id="edge-left-mission"></div>';

  const rightPanel = mk("aside", "edge-panel-right", "edge-panel right", null);
  rightPanel.setAttribute("aria-label", "Right menu panel");
  rightPanel.innerHTML =
    '<div class="edge-panel-title">SYSTEM</div>' +
    '<div id="edge-right-system"></div>' +
    '<div class="edge-section-title">RADIO</div>' +
    '<div id="edge-right-radio"></div>' +
    '<div class="edge-section-title">RADAR</div>' +
    '<div id="edge-right-radar"></div>';

  // Translucent Captions / Intel corner button + panel (tucks away objectives, radio captions & facts)
  const captionsBtn = mk(
    "button",
    "edge-captions-btn",
    "edge-captions-btn",
    '<span class="edge-cap-label">INTEL</span><b class="edge-unread hidden"></b>'
  );
  captionsBtn.type = "button";
  captionsBtn.setAttribute("aria-label", "Toggle captions, facts, and objectives");
  captionsBtn.setAttribute("aria-expanded", "false");

  const captionsPanel = mk("aside", "edge-captions-panel", "edge-captions-panel", null);
  captionsPanel.setAttribute("aria-label", "Captions, objectives, and facts");
  captionsPanel.setAttribute("aria-hidden", "true");
  captionsPanel.innerHTML =
    '<div class="edge-cap-head"><span>INTEL / CAPTIONS</span><button type="button" id="edge-captions-close" class="edge-cap-close" aria-label="Close captions">×</button></div>' +
    '<div id="edge-cap-power" class="edge-cap-power hidden"></div>' +
    '<div class="edge-cap-block"><div class="edge-cap-sub">OBJECTIVE</div><div id="edge-cap-obj" class="edge-cap-text">No active objective.</div></div>' +
    '<div class="edge-cap-block"><div class="edge-cap-sub">RADIO / CAPTION</div><div id="edge-cap-radio" class="edge-cap-text">Standing by.</div></div>' +
    '<div id="edge-cap-facts" class="edge-cap-facts"></div>';

  const leftHandle = mk("button", "edge-handle-left", "edge-handle left", '<i></i><span class="edge-handle-tag">MENU</span>');
  leftHandle.type = "button";
  leftHandle.setAttribute("aria-label", "Open left menu");
  const rightHandle = mk("button", "edge-handle-right", "edge-handle right", '<i></i><span class="edge-handle-tag">SYS</span><b class="edge-unread hidden"></b>');
  rightHandle.type = "button";
  rightHandle.setAttribute("aria-label", "Open right menu");

  body.append(leftPanel, rightPanel, captionsPanel, leftHandle, rightHandle, captionsBtn);

  const moved = [];
  function moveInto(el, dest) {
    if (!el || !dest || el.parentElement === dest) return;
    if (!moved.find((m) => m.el === el)) moved.push({ el, parent: el.parentElement, next: el.nextSibling });
    dest.appendChild(el);
  }

  let mounted = false;
  function mount() {
    if (mounted) return;
    moveInto($("btn-home"), $("edge-top-row"));
    moveInto($("btn-menu"), $("edge-top-row"));
    moveInto($("btn-quality-hud"), $("edge-top-row"));
    moveInto($("hud-center-panel"), $("edge-left-hud"));
    moveInto($("hud-cluster-left"), $("edge-left-actions"));
    moveInto($("mission-guide"), $("edge-left-mission"));
    moveInto($("hud-cluster-right"), $("edge-right-system"));
    moveInto($("hud-radio-drawer"), $("edge-right-radio"));
    moveInto($("radar"), $("edge-right-radar"));
    moveInto($("fact-card"), $("edge-cap-facts"));
    moveInto($("eva-fact"), $("edge-cap-facts"));
    mounted = true;
  }

  let openSide = null; // "left" | "right" | null
  let captionsOpen = false;
  let hideTimer = 0;
  let wasLive = false;

  function isMobile() {
    return body.classList.contains("mobile-hud");
  }
  function inFlight() {
    const hud = $("hud");
    return !!(hud && !hud.classList.contains("hidden"));
  }
  function overlayOpen() {
    return ["codex-screen", "debrief-screen", "galaxy-screen", "mission-screen", "lobby-screen", "title-screen", "dock-screen", "nav-screen", "launcher-screen"].some((id) => {
      const el = $(id);
      return el && !el.classList.contains("hidden");
    });
  }
  function active() {
    return body.classList.contains("edge-hud") && inFlight() && !overlayOpen();
  }

  function clearTimer() {
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = 0;
  }
  function isAwake() {
    return body.classList.contains("edge-awake");
  }
  function armTimer() {
    clearTimer();
    if (!active()) return;
    if (!isAwake() && !openSide && !captionsOpen) return;
    hideTimer = setTimeout(() => {
      hideTimer = 0;
      hideAll();
    }, AUTO_HIDE_MS);
  }
  function wake() {
    if (!active()) return;
    setClass(body, "edge-awake", true);
    armTimer();
  }
  function setCaptionsOpen(on) {
    captionsOpen = !!on;
    setClass(body, "edge-captions-open", captionsOpen);
    captionsPanel.setAttribute("aria-hidden", captionsOpen ? "false" : "true");
    captionsBtn.setAttribute("aria-expanded", captionsOpen ? "true" : "false");
    if (captionsOpen) {
      setCaptionsUnread(false);
      syncCaptionsMirror();
      armTimer();
    }
  }
  function hideAll() {
    openSide = null;
    captionsOpen = false;
    clearTimer();
    setClass(body, "edge-awake", false);
    setClass(body, "edge-left-open", false);
    setClass(body, "edge-right-open", false);
    setClass(body, "edge-captions-open", false);
    leftPanel.setAttribute("aria-hidden", "true");
    rightPanel.setAttribute("aria-hidden", "true");
    captionsPanel.setAttribute("aria-hidden", "true");
    captionsBtn.setAttribute("aria-expanded", "false");
  }

  function openPanel(side) {
    if (!active()) return;
    if (captionsOpen) setCaptionsOpen(false);
    openSide = side;
    setClass(body, "edge-awake", true);
    setClass(body, "edge-left-open", side === "left");
    setClass(body, "edge-right-open", side === "right");
    leftPanel.setAttribute("aria-hidden", side === "left" ? "false" : "true");
    rightPanel.setAttribute("aria-hidden", side === "right" ? "false" : "true");
    if (side === "right") setUnread(false);
    armTimer();
  }
  function closePanel() {
    openSide = null;
    setClass(body, "edge-left-open", false);
    setClass(body, "edge-right-open", false);
    leftPanel.setAttribute("aria-hidden", "true");
    rightPanel.setAttribute("aria-hidden", "true");
    if (isAwake() || captionsOpen) armTimer();
  }
  function toggleHud() {
    if (!active()) return;
    if (openSide || captionsOpen) hideAll();
    else openPanel("left");
  }

  leftPanel.setAttribute("aria-hidden", "true");
  rightPanel.setAttribute("aria-hidden", "true");

  function syncMode() {
    if (!mounted) mount();
    setClass(body, "edge-hud", true);
    const show = active();
    setClass(body, "edge-live", show);
    if (show && !wasLive) {
      if (isMobile()) {
        setClass(body, "edge-awake", true);
        armTimer();
      } else {
        // Desktop starts clean & clear immediately (all floating boxes/captions tucked away)
        hideAll();
      }
      syncCaptionsMirror();
    }
    if (!show) {
      hideAll();
    }
    wasLive = show;
  }

  // Click handlers for handles & captions corner button
  leftHandle.addEventListener("click", (e) => {
    if (e.detail !== 0 && isMobile()) return; // mobile pointer taps handled on pointerup
    e.stopPropagation();
    if (openSide === "left") closePanel();
    else openPanel("left");
  });
  rightHandle.addEventListener("click", (e) => {
    if (e.detail !== 0 && isMobile()) return;
    e.stopPropagation();
    if (openSide === "right") closePanel();
    else openPanel("right");
  });
  captionsBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!active()) return;
    if (openSide) closePanel();
    setCaptionsOpen(!captionsOpen);
  });
  const capClose = $("edge-captions-close");
  if (capClose) {
    capClose.addEventListener("click", (e) => {
      e.stopPropagation();
      setCaptionsOpen(false);
    });
  }

  function inStickZone(x, y, target) {
    if (target && target.closest && target.closest("#touch-controls")) return true;
    const stick = $("touch-stick");
    if (!stick) return false;
    const r = stick.getBoundingClientRect();
    const pad = 12;
    return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
  }

  let gesture = null;
  const closest = (t, sel) => (t && t.closest ? t.closest(sel) : null);

  document.addEventListener("pointerdown", (e) => {
    if (!active()) { gesture = null; return; }
    const t = e.target;
    if (closest(t, ".edge-panel") || closest(t, ".edge-captions-panel")) {
      gesture = { kind: "panel", side: openSide, x: e.clientX, y: e.clientY, id: e.pointerId };
      armTimer();
      return;
    }
    if (closest(t, "#edge-captions-btn")) {
      gesture = null;
      return;
    }
    // On desktop, clicking outside an open panel closes it, without interfering with canvas mouse-steer when closed.
    if (!isMobile()) {
      if (closest(t, ".edge-handle")) return;
      if (openSide || captionsOpen) {
        closePanel();
        setCaptionsOpen(false);
      }
      return;
    }

    const onHandle = closest(t, ".edge-handle");
    if (onHandle) {
      const hSide = onHandle.id === "edge-handle-left" ? "left" : "right";
      gesture = { kind: "edge", side: hSide, handle: hSide, x: e.clientX, y: e.clientY, id: e.pointerId, onControls: false, onLabel: false, awakeAtStart: isAwake(), openAtStart: openSide };
      return;
    }
    const x = e.clientX;
    let side = null;
    if (!inStickZone(x, e.clientY, t)) {
      if (x <= EDGE) side = "left";
      else if (x >= window.innerWidth - EDGE) side = "right";
    }
    const onControls = !!closest(t, "#touch-controls");
    const onLabel = !!closest(t, ".body-label");
    gesture = { kind: "edge", side, x, y: e.clientY, id: e.pointerId, onControls, onLabel, awakeAtStart: isAwake(), openAtStart: openSide };
    if (onControls) {
      if (!isAwake()) wake();
      else armTimer();
    }
  }, true);

  document.addEventListener("pointermove", (e) => {
    if (!gesture || e.pointerId !== gesture.id || !active() || !isMobile()) return;
    const dx = e.clientX - gesture.x;
    const dy = e.clientY - gesture.y;
    if (gesture.onControls) { armTimer(); return; }
    if (Math.abs(dy) > Math.abs(dx) * 1.5 && Math.abs(dy) > 20) return;
    if (gesture.kind === "edge" && gesture.side === "left" && dx >= SWIPE) {
      gesture.done = true;
      openPanel("left");
    } else if (gesture.kind === "edge" && gesture.side === "right" && dx <= -SWIPE) {
      gesture.done = true;
      openPanel("right");
    } else if (gesture.kind === "panel" && gesture.side === "left" && dx <= -SWIPE) {
      gesture.done = true;
      closePanel();
    } else if (gesture.kind === "panel" && gesture.side === "right" && dx >= SWIPE) {
      gesture.done = true;
      closePanel();
    }
  }, true);

  document.addEventListener("pointerup", (e) => {
    if (!gesture || e.pointerId !== gesture.id) { gesture = null; return; }
    const g = gesture;
    gesture = null;
    if (!active() || g.done || !isMobile()) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    const tap = Math.abs(dx) < 10 && Math.abs(dy) < 10;
    if (!tap || g.kind === "panel" || g.onControls) return;
    if (g.handle) {
      if (openSide === g.handle) closePanel();
      else openPanel(g.handle);
      return;
    }
    if (g.onLabel) return;
    if (captionsOpen) {
      setCaptionsOpen(false);
    } else if (g.openAtStart) {
      closePanel();
    } else if (g.awakeAtStart) {
      hideAll();
    } else {
      wake();
    }
  }, true);
  document.addEventListener("pointercancel", () => { gesture = null; }, true);

  for (const p of [leftPanel, rightPanel, captionsPanel]) {
    for (const ev of ["scroll", "click", "input", "touchstart"]) {
      p.addEventListener(ev, () => { if (openSide || captionsOpen) armTimer(); }, { passive: true, capture: true });
    }
  }
  document.addEventListener("click", (e) => {
    if ((openSide || captionsOpen) && e.target && e.target.closest && e.target.closest(".edge-panel button") && !e.target.closest("[data-close-drawer]")) {
      setTimeout(() => { if (!active()) hideAll(); }, 50);
    }
  }, true);

  // Unread indicators for right handle & captions corner button
  function setUnread(on) {
    const dot = rightHandle.querySelector(".edge-unread");
    setClass(dot, "hidden", !on);
  }
  function setCaptionsUnread(on) {
    const dot = captionsBtn.querySelector(".edge-unread");
    setClass(dot, "hidden", !on);
  }

  let lastObj = "";
  let lastRadio = "";
  let lastPowerWarn = false;

  function syncCaptionsMirror() {
    const objEl = $("mission-objective-text");
    const rngEl = $("mission-range");
    const capObj = $("edge-cap-obj");
    const objTxt = ((objEl && objEl.textContent) || "").trim();
    const rngTxt = ((rngEl && rngEl.textContent) || "").trim();
    if (capObj) capObj.textContent = objTxt ? (rngTxt ? `${objTxt} (${rngTxt})` : objTxt) : "No active objective.";

    const radioEl = $("hud-radio");
    const drawerBody = $("hud-radio-drawer-body");
    const capRadio = $("edge-cap-radio");
    const rTxt = ((radioEl && radioEl.textContent) || (drawerBody && drawerBody.textContent) || "").trim();
    if (capRadio) capRadio.textContent = rTxt || "Standing by.";

    const pAlert = $("hud-power-alert");
    const capPow = $("edge-cap-power");
    const lowPow = !!(pAlert && !pAlert.classList.contains("hidden"));
    if (capPow) {
      setClass(capPow, "hidden", !lowPow);
      if (lowPow) capPow.textContent = pAlert.textContent || "LOW POWER — DOCK HAVEN TO RECHARGE";
    }
    if (lowPow && !lastPowerWarn && !captionsOpen) setCaptionsUnread(true);
    lastPowerWarn = lowPow;
  }

  const radioEl = $("hud-radio");
  if (radioEl) {
    new MutationObserver(() => {
      const txt = (radioEl.textContent || "").trim();
      if (txt && txt !== lastRadio) {
        lastRadio = txt;
        if (openSide !== "right") setUnread(true);
        if (!captionsOpen) setCaptionsUnread(true);
        syncCaptionsMirror();
      }
    }).observe(radioEl, { childList: true, characterData: true, subtree: true });
  }

  const objEl = $("mission-objective-text");
  if (objEl) {
    new MutationObserver(() => {
      const txt = (objEl.textContent || "").trim();
      if (txt && txt !== lastObj) {
        lastObj = txt;
        if (!captionsOpen) setCaptionsUnread(true);
        syncCaptionsMirror();
      }
    }).observe(objEl, { childList: true, characterData: true, subtree: true });
  }

  const pAlertEl = $("hud-power-alert");
  if (pAlertEl) {
    new MutationObserver(syncCaptionsMirror).observe(pAlertEl, { attributes: true, attributeFilter: ["class"] });
  }

  // Banner: brief flash only on brand-new banner text; never stays stuck in center
  const banner = $("hud-banner");
  let bannerTimer = 0;
  let lastBanner = banner ? banner.textContent : "";
  if (banner) {
    new MutationObserver(() => {
      const txt = (banner.textContent || "").trim();
      if (txt === lastBanner) return;
      lastBanner = txt;
      if (!body.classList.contains("edge-hud") || !txt) return;
      setClass(body, "edge-banner-flash", true);
      if (bannerTimer) clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => setClass(body, "edge-banner-flash", false), BANNER_FLASH_MS);
    }).observe(banner, { childList: true, characterData: true, subtree: true });
  }

  const touchRoot = $("touch-controls");
  if (touchRoot) {
    const on = () => { setClass(body, "edge-controls-active", true); if (active() && isMobile()) { if (!isAwake()) wake(); else armTimer(); } };
    const off = () => setTimeout(() => setClass(body, "edge-controls-active", false), 600);
    touchRoot.addEventListener("pointerdown", on, true);
    touchRoot.addEventListener("pointerup", off, true);
    touchRoot.addEventListener("pointercancel", off, true);
  }

  new MutationObserver(syncMode).observe(body, { attributes: true, attributeFilter: ["class"] });
  const hud = $("hud");
  if (hud) new MutationObserver(syncMode).observe(hud, { attributes: true, attributeFilter: ["class"] });
  for (const id of ["title-screen", "nav-screen", "galaxy-screen", "codex-screen", "mission-screen", "dock-screen", "debrief-screen", "launcher-screen", "lobby-screen"]) {
    const el = $(id);
    if (el) new MutationObserver(syncMode).observe(el, { attributes: true, attributeFilter: ["class"] });
  }
  // Keep open drawers above the bottom status bar (height measured live per viewport).
  function syncBottomClear() {
    const bar = document.querySelector(".hud-bottom");
    let clear = 48;
    if (bar) {
      const r = bar.getBoundingClientRect();
      if (r.height > 0) clear = Math.max(36, Math.round(window.innerHeight - r.top) + 8);
    }
    document.documentElement.style.setProperty("--edge-bottom-clear", clear + "px");
  }
  window.addEventListener("resize", syncBottomClear);
  if (typeof ResizeObserver !== "undefined") {
    const bar = document.querySelector(".hud-bottom");
    if (bar) new ResizeObserver(syncBottomClear).observe(bar);
  }
  setInterval(syncBottomClear, 1000);
  syncBottomClear();

  window.addEventListener("resize", syncMode);
  syncMode();

  window.__edgeHud = {
    open: openPanel,
    close: closePanel,
    openCaptions: () => setCaptionsOpen(true),
    closeCaptions: () => setCaptionsOpen(false),
    toggleCaptions: () => setCaptionsOpen(!captionsOpen),
    toggleHud,
    wake,
    hideAll,
    state: () => ({
      openSide,
      captionsOpen,
      mounted,
      active: active(),
      awake: isAwake(),
      leftOpen: body.classList.contains("edge-left-open"),
      rightOpen: body.classList.contains("edge-right-open"),
    }),
  };
}
