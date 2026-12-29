/** British mission narrator for in-game scenes. No on-screen talking characters. */

const CLIPS = [
  { id: "stage1_brief", match: ["fly around to the moon's far side", "cislunar survey"] },
  { id: "stage1_radio", match: ["the far side never faces earth"] },
  { id: "stage2_brief", match: ["circle behind phobos", "red frontier"] },
  { id: "stage2_radio", match: ["phobos laps mars"] },
  { id: "stage3_brief", match: ["skim europa's ridge", "jovian siege"] },
  { id: "stage3_radio", match: ["tidal heating keeps an ocean"] },
  { id: "stage4_brief", match: ["deliver power cells to the saturn", "ringward patrol"] },
  { id: "stage4_radio", match: ["the rings orbit inside the roche"] },
  { id: "mars_orbit", match: ["mars orbit reached"] },
];

const FILES = {
  stage1_brief: "assets/narration/stage1_brief.mp3",
  stage1_radio: "assets/narration/stage1_radio.mp3",
  stage2_brief: "assets/narration/stage2_brief.mp3",
  stage2_radio: "assets/narration/stage2_radio.mp3",
  stage3_brief: "assets/narration/stage3_brief.mp3",
  stage3_radio: "assets/narration/stage3_radio.mp3",
  stage4_brief: "assets/narration/stage4_brief.mp3",
  stage4_radio: "assets/narration/stage4_radio.mp3",
  loyalty_battle: "assets/narration/loyalty_battle.mp3",
  loyalty_rescue: "assets/narration/loyalty_rescue.mp3",
  stage_clear: "assets/narration/stage_clear.mp3",
  mars_ambush: "assets/narration/mars_ambush.mp3",
  mars_orbit: "assets/narration/mars_orbit.mp3",
};

const SECTOR_STAGE = { earth: 1, mars: 2, jupiter: 3, saturn: 4 };

export function createNarrator() {
  let unlocked = false;
  let current = null;
  let lastKey = "";
  let queue = [];
  let bossSpoken = new Set();
  let clearSpoken = new Set();
  let marsSpoken = false;
  let chainSpoken = new Set();
  let briefSpoken = new Set();
  let radioSpoken = new Set();
  const played = [];

  function unlock() {
    unlocked = true;
    pump();
  }
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock);

  function pump() {
    if (!unlocked || current || !queue.length) return;
    const item = queue.shift();
    const audio = new Audio(item.src);
    audio.preload = "auto";
    current = audio;
    played.push(item.id);
    window.__vrNarration = { last: item.id, played: played.slice(), speaking: true };
    audio.onended = () => {
      if (current === audio) current = null;
      if (window.__vrNarration) window.__vrNarration.speaking = false;
      pump();
    };
    audio.onerror = () => {
      if (current === audio) current = null;
      if (window.__vrNarration) window.__vrNarration.speaking = false;
      pump();
    };
    const p = audio.play();
    if (p && p.catch) p.catch(() => {
      if (current === audio) current = null;
    });
  }

  function enqueue(id) {
    if (!FILES[id]) return;
    if (queue.some((q) => q.id === id)) return;
    if (played.includes(id) && (id.endsWith("_brief") || id.endsWith("_radio") || id === "mars_orbit")) return;
    queue.push({ id, src: FILES[id] });
    pump();
  }

  function clipFor(text) {
    const t = (text || "").toLowerCase();
    for (const c of CLIPS) {
      if (c.match.some((m) => t.includes(m))) return c.id;
    }
    return null;
  }

  function onRadio(text) {
    const clean = (text || "").trim();
    if (!clean || clean === lastKey) return;
    lastKey = clean;
    const id = clipFor(clean);
    if (id) enqueue(id);
  }

  function onState(state) {
    if (!state) return;
    const stage = state.stage || 1;
    const sector = state.sector || "";
    const name = String(state.stageName || "");
    const free = /free flight/i.test(name);
    const key = stage + ":" + sector + ":" + name;

    if (state.phase === "briefing" || state.phase === "stage") {
      if (free && sector === "mars" && !briefSpoken.has(key)) {
        briefSpoken.add(key);
        enqueue("mars_orbit");
      } else if (!free && SECTOR_STAGE[sector]) {
        const n = SECTOR_STAGE[sector];
        if (state.phase === "briefing" && !briefSpoken.has(key)) {
          briefSpoken.add(key);
          enqueue("stage" + n + "_brief");
        }
        if (state.phase === "stage" && !radioSpoken.has(key)) {
          radioSpoken.add(key);
          enqueue("stage" + n + "_radio");
        }
      }
    }

    if (state.boss && !bossSpoken.has(stage)) {
      bossSpoken.add(stage);
      enqueue("loyalty_battle");
    }
    if (state.phase === "clear" && !clearSpoken.has(stage)) {
      clearSpoken.add(stage);
      enqueue("loyalty_rescue");
      enqueue("stage_clear");
    }
    if (state.chainDone && !chainSpoken.has(key)) {
      chainSpoken.add(key);
      enqueue("loyalty_rescue");
    }
  }

  function onMarsAmbush() {
    if (marsSpoken) return;
    marsSpoken = true;
    enqueue("mars_ambush");
    enqueue("loyalty_battle");
  }

  return { onRadio, onState, onMarsAmbush, unlock };
}
