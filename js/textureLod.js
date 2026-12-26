import * as THREE from "three";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";

export const LOD_BODIES = new Set([
  "earth",
  "moon",
  "mars",
  "mercury",
  "jupiter",
  "europa",
  "saturn",
  "titan",
  "pluto",
]);

const DEFAULT_BASE = "./textures/lod/";
const DEFAULT_TRANSCODER = "./js/vendor/basis/";

// Shared cached SphereGeometry instances for progressive subdivision without allocation churn
const geoCache = new Map();
function getSharedSphereGeo(segs) {
  const s = Math.max(48, segs | 0);
  let g = geoCache.get(s);
  if (!g) {
    g = new THREE.SphereGeometry(1, s, Math.max(32, Math.round(s * 0.5)));
    geoCache.set(s, g);
  }
  return g;
}

function vrIsAppleTouch() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1;
}

// Replace a large image with a downscaled canvas (longest side <= maxSide) before it is uploaded to the GPU.
function vrDownscaleTextureForMobile(tex, maxSide) {
  const img = tex && tex.image;
  if (!img) return;
  const w = img.width || img.naturalWidth || 0;
  const h = img.height || img.naturalHeight || 0;
  if (!w || !h || Math.max(w, h) <= maxSide) return;
  const k = maxSide / Math.max(w, h);
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, c.width, c.height);
  tex.image = c;
  tex.needsUpdate = true;
}

export function detectDeviceProfile(renderer) {
  const ua = (typeof navigator !== "undefined" && navigator.userAgent) || "";
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const touchNarrow =
    typeof navigator !== "undefined" &&
    typeof window !== "undefined" &&
    (navigator.maxTouchPoints || 0) > 0 &&
    Math.min(window.innerWidth || 1280, window.innerHeight || 720) <= 900;
  const lowMem =
    typeof navigator !== "undefined" &&
    typeof navigator.deviceMemory === "number" &&
    navigator.deviceMemory <= 4;
  const maxTexSize =
    renderer && renderer.capabilities && renderer.capabilities.maxTextureSize
      ? renderer.capabilities.maxTextureSize
      : 4096;

  const isMobile = isMobileUa || touchNarrow || lowMem;
  const appleTouch = vrIsAppleTouch();
  const maxTier = isMobile || maxTexSize < 4096 ? 1 : 2;

  return {
    isMobile,
    appleTouch,
    isMobileUa,
    touchNarrow,
    lowMem,
    maxTexSize,
    maxTier, // 1 = 2K (2048x1024), 2 = 4K (4096x2048)
    maxConcurrentLoads: isMobile ? 1 : 2,
    maxResidentHighRes: isMobile ? 2 : 4,
    maxGeoSegs: isMobile ? 96 : 160,
    detailVariant: isMobile ? "mobile" : "desktop",
  };
}

function configureTex(tex, srgb, aniso, repeatX = 1, repeatY = 1) {
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = aniso;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createTextureLodManager({
  renderer = null,
  maxAnisotropy = 16,
  basePath = DEFAULT_BASE,
  transcoderPath = DEFAULT_TRANSCODER,
} = {}) {
  const profile = detectDeviceProfile(renderer);
  const aniso = Math.max(4, Math.min(profile.isMobile ? 8 : 16, maxAnisotropy || 16));
  const fallbackLoader = new THREE.TextureLoader();

  let ktx2Loader = null;
  let ktx2Available = false;
  try {
    ktx2Loader = new KTX2Loader();
    ktx2Loader.setTranscoderPath(transcoderPath);
    ktx2Loader.setWorkerLimit(profile.isMobile ? 1 : 2);
    if (renderer) {
      ktx2Loader.detectSupport(renderer);
      ktx2Available = true;
    }
  } catch (err) {
    console.warn("[TextureLOD] KTX2Loader init failed, falling back to standard textures:", err);
    ktx2Available = false;
  }

  let manifest = null;
  function fetchManifest(attempt = 0) {
    if (typeof fetch !== "function") return Promise.resolve(null);
    return fetch(basePath + "manifest.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) manifest = data;
        return data;
      })
      .catch(() => (attempt < 2 ? new Promise((r) => setTimeout(r, 300 * (attempt + 1))).then(() => fetchManifest(attempt + 1)) : null));
  }
  const manifestPromise = fetchManifest(0);

  const entries = new Map();
  const warnedOnce = new Set();
  const loadedUrls = new Set();
  let inFlightCount = 0;
  let lastEvalMs = 0;
  let evictedCount = 0;
  const tmpPos = new THREE.Vector3();

  function warnOnce(key, msg, err) {
    if (warnedOnce.has(key)) return;
    warnedOnce.add(key);
    console.warn("[TextureLOD] " + msg, err || "");
  }

  function loadKtx2(relPath, srgb, repeatX = 1, repeatY = 1, attempt = 0) {
    const url = basePath + relPath;
    if (!ktx2Available || !ktx2Loader) {
      return Promise.reject(new Error("KTX2Loader unavailable"));
    }
    return new Promise((resolve, reject) => {
      ktx2Loader.load(
        url,
        (tex) => {
          configureTex(tex, srgb, aniso, repeatX, repeatY);
          loadedUrls.add(url);
          resolve(tex);
        },
        undefined,
        (err) => {
          if (attempt < 2) {
            setTimeout(() => {
              loadKtx2(relPath, srgb, repeatX, repeatY, attempt + 1).then(resolve, reject);
            }, 250 * (attempt + 1));
          } else {
            reject(err);
          }
        }
      );
    });
  }

  // Lightweight queue for tier0 startup loads so we don't saturate HTTP/1.1 connection pools at boot
  const tier0Queue = [];
  let tier0Active = 0;
  const maxTier0Concurrent = profile.isMobile ? 2 : 3;
  function pumpTier0Queue() {
    while (tier0Active < maxTier0Concurrent && tier0Queue.length > 0) {
      const task = tier0Queue.shift();
      tier0Active++;
      task().finally(() => {
        tier0Active--;
        pumpTier0Queue();
      });
    }
  }

  function applyMapsToBody(entry, albedoTex, normalTex) {
    const { group, options } = entry;
    if (!group) return;

    if (group.userData.jupiterMat && group.userData.jupiterMat.uniforms && group.userData.jupiterMat.uniforms.uMap) {
      if (albedoTex) group.userData.jupiterMat.uniforms.uMap.value = albedoTex;
      return;
    }
    if (group.userData.bandMat && group.userData.bandMat.uniforms && group.userData.bandMat.uniforms.uMap) {
      if (albedoTex) group.userData.bandMat.uniforms.uMap.value = albedoTex;
      return;
    }

    const surface = group.userData.surface;
    if (!surface) return;

    const applyMat = (m) => {
      if (!m) return;
      if (albedoTex) m.map = albedoTex;
      if (normalTex && ("normalMap" in m)) {
        m.normalMap = normalTex;
        if (m.normalScale && m.normalScale.set) {
          const ns = options.normalScale ?? (entry.id === "moon" ? 1.55 : entry.id === "earth" ? 0.55 : 1.1);
          m.normalScale.set(ns, ns);
        }
        // When a real UASTC normal map is bound, reduce redundant luminance bump so relief stays crisp
        if ("bumpScale" in m && m.bumpMap) {
          m.bumpScale = Math.min(m.bumpScale || 0.02, 0.015);
        }
      } else if (!normalTex && ("normalMap" in m) && entry.hadStreamedNormal) {
        m.normalMap = null;
      }
      m.needsUpdate = true;
    };

    if (surface.isMesh) {
      const mats = Array.isArray(surface.material) ? surface.material : [surface.material];
      for (const m of mats) applyMat(m);
    } else if (surface.traverse) {
      surface.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) applyMat(m);
      });
    }
  }

  function ensureDetailShell(entry) {
    if (entry.detailMesh) return entry.detailMesh;
    const mat = new THREE.MeshStandardMaterial({
      transparent: true,
      opacity: 0,
      roughness: entry.id === "jupiter" ? 0.92 : 0.9,
      metalness: 0.02,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      fog: false,
    });
    const mesh = new THREE.Mesh(getSharedSphereGeo(profile.isMobile ? 80 : 128), mat);
    mesh.scale.setScalar(1.0018);
    mesh.visible = false;
    mesh.renderOrder = 1;
    entry.group.add(mesh);
    entry.detailMesh = mesh;
    return mesh;
  }

  function updateDetailOverlay(entry, dNorm) {
    const bodyMeta = manifest && manifest.bodies && manifest.bodies[entry.id];
    if (!bodyMeta || !bodyMeta.detail) return;

    // Sync rotation with primary surface
    if (entry.detailMesh && entry.group.userData.surface) {
      entry.detailMesh.rotation.y = entry.group.userData.surface.rotation.y;
    }

    if (dNorm <= 2.4) {
      const variant = bodyMeta.detail[profile.detailVariant] || bodyMeta.detail.mobile;
      if (!entry.detailLoaded && !entry.detailLoading && variant && inFlightCount < profile.maxConcurrentLoads) {
        entry.detailLoading = true;
        inFlightCount++;
        const pAlbedo = loadKtx2(variant.albedo, true, 6, 3);
        const pNormal = variant.normal ? loadKtx2(variant.normal, false, 6, 3).catch(() => null) : Promise.resolve(null);
        Promise.all([pAlbedo, pNormal])
          .then(([dAlbedo, dNormal]) => {
            entry.detailAlbedo = dAlbedo;
            entry.detailNormal = dNormal;
            entry.detailLoaded = true;
            entry.detailVramBytes = variant.vramBytes || 0;
            const mesh = ensureDetailShell(entry);
            mesh.material.map = dAlbedo;
            if (dNormal) {
              mesh.material.normalMap = dNormal;
              mesh.material.normalScale = new THREE.Vector2(0.85, 0.85);
            }
            mesh.material.needsUpdate = true;
          })
          .catch((err) => {
            warnOnce(entry.id + ":detail", "Detail overlay load failed for " + entry.id, err);
          })
          .finally(() => {
            entry.detailLoading = false;
            inFlightCount = Math.max(0, inFlightCount - 1);
          });
      }
      if (entry.detailLoaded && entry.detailMesh) {
        const t = THREE.MathUtils.clamp((2.4 - dNorm) / (2.4 - 1.35), 0, 1);
        entry.detailMesh.visible = t > 0.01;
        entry.detailMesh.material.opacity = t * 0.36;
      }
    } else if (dNorm > 2.7 && entry.detailMesh) {
      entry.detailMesh.visible = false;
      entry.detailMesh.material.opacity = 0;
    }
  }

  function updateProgressiveGeometry(entry, dNorm) {
    // Do not replace physically displaced Blender GLB meshes or custom scaled irregular bodies
    if (entry.group.userData.blenderLoaded || entry.options.fixedGeometry) return;
    const surface = entry.group.userData.surface;
    if (!surface || !surface.isMesh) return;

    let targetSegs = 64;
    if (dNorm <= 2.2 && profile.maxGeoSegs >= 160) targetSegs = 160;
    else if (dNorm <= 3.8) targetSegs = Math.min(128, profile.maxGeoSegs);
    else if (dNorm <= 6.8) targetSegs = Math.min(96, profile.maxGeoSegs);

    // Hysteresis: only switch if different from current
    if (entry.currentGeoSegs !== targetSegs) {
      // Avoid rapid flip-flop near threshold
      if (
        entry.currentGeoSegs > targetSegs &&
        ((entry.currentGeoSegs === 160 && dNorm < 2.6) ||
          (entry.currentGeoSegs === 128 && dNorm < 4.5) ||
          (entry.currentGeoSegs === 96 && dNorm < 7.8))
      ) {
        return;
      }
      surface.geometry = getSharedSphereGeo(targetSegs);
      entry.currentGeoSegs = targetSegs;
    }
  }

  function disposeHighRes(entry) {
    if (entry.highAlbedo && entry.highAlbedo !== entry.tier0Tex) {
      entry.highAlbedo.dispose();
    }
    if (entry.highNormal) {
      entry.highNormal.dispose();
    }
    if (entry.detailAlbedo) {
      entry.detailAlbedo.dispose();
    }
    if (entry.detailNormal) {
      entry.detailNormal.dispose();
    }
    if (entry.detailMesh) {
      entry.detailMesh.visible = false;
      entry.detailMesh.material.map = null;
      entry.detailMesh.material.normalMap = null;
      entry.detailMesh.material.opacity = 0;
    }
    entry.highAlbedo = null;
    entry.highNormal = null;
    entry.detailAlbedo = null;
    entry.detailNormal = null;
    entry.detailLoaded = false;
    entry.detailVramBytes = 0;
    entry.currentTier = 0;
    entry.vramBytes = entry.tier0VramBytes;
    if (entry.tier0Tex) {
      applyMapsToBody(entry, entry.tier0Tex, null);
    }
    entry.hadStreamedNormal = false;
  }

  function enforceLruBudget() {
    const highResEntries = [];
    for (const e of entries.values()) {
      if (e.currentTier >= 1 || e.detailLoaded) {
        highResEntries.push(e);
      }
    }
    if (highResEntries.length <= profile.maxResidentHighRes) return;

    // Evict invisible bodies first, then oldest lastUsed
    highResEntries.sort((a, b) => {
      const av = a.group && a.group.visible ? 1 : 0;
      const bv = b.group && b.group.visible ? 1 : 0;
      if (av !== bv) return av - bv;
      return a.lastUsedMs - b.lastUsedMs;
    });

    while (highResEntries.length > profile.maxResidentHighRes) {
      const victim = highResEntries.shift();
      if (!victim) break;
      disposeHighRes(victim);
      evictedCount++;
    }
  }

  function requestTier(entry, targetTier) {
    const clampedTier = Math.min(targetTier, profile.maxTier);
    if (clampedTier <= 0) return;
    if (entry.currentTier === clampedTier || entry.loadingTier === clampedTier) return;
    if (inFlightCount >= profile.maxConcurrentLoads) return;

    const tierKey = String(clampedTier);
    const bodyMeta = manifest && manifest.bodies && manifest.bodies[entry.id];
    const tierMeta = bodyMeta && bodyMeta.tiers && bodyMeta.tiers[tierKey];
    const albedoRel = tierMeta ? tierMeta.albedo : entry.id + "/tier" + clampedTier + ".ktx2";
    const normalRel = tierMeta ? tierMeta.normal || null : null;

    entry.loadingTier = clampedTier;
    inFlightCount++;

    const pAlbedo = loadKtx2(albedoRel, true);
    const pNormal = normalRel ? loadKtx2(normalRel, false).catch(() => null) : Promise.resolve(null);

    Promise.all([pAlbedo, pNormal])
      .then(([newAlbedo, newNormal]) => {
        const prevAlbedo = entry.highAlbedo;
        const prevNormal = entry.highNormal;
        entry.highAlbedo = newAlbedo;
        entry.highNormal = newNormal;
        entry.hadStreamedNormal = Boolean(newNormal);
        entry.currentTier = clampedTier;
        entry.lastUsedMs = performance.now();
        entry.vramBytes =
          (tierMeta && tierMeta.vramBytes) ||
          (clampedTier === 2 ? 14680064 : 3670016);
        applyMapsToBody(entry, newAlbedo, newNormal);

        // Dispose replaced high-res textures atomically AFTER swap (never dispose tier0 fallback)
        if (prevAlbedo && prevAlbedo !== entry.tier0Tex && prevAlbedo !== newAlbedo) {
          prevAlbedo.dispose();
        }
        if (prevNormal && prevNormal !== newNormal) {
          prevNormal.dispose();
        }
        enforceLruBudget();
      })
      .catch((err) => {
        warnOnce(entry.id + ":t" + clampedTier, "Failed to stream tier " + clampedTier + " for " + entry.id, err);
      })
      .finally(() => {
        if (entry.loadingTier === clampedTier) entry.loadingTier = -1;
        inFlightCount = Math.max(0, inFlightCount - 1);
      });
  }

  function registerBody(id, group, options = {}) {
    if (!LOD_BODIES.has(id)) return null;
    const entry = {
      id,
      group,
      options,
      currentTier: 0,
      loadingTier: -1,
      tier0Tex: null,
      tier0VramBytes: 87381,
      highAlbedo: null,
      highNormal: null,
      hadStreamedNormal: false,
      detailMesh: null,
      detailAlbedo: null,
      detailNormal: null,
      detailLoaded: false,
      detailLoading: false,
      detailVramBytes: 0,
      currentGeoSegs: options.initialSegs || 64,
      lastDistNorm: Infinity,
      lastUsedMs: performance.now(),
      vramBytes: 87381,
    };
    entries.set(id, entry);

    // Queue lightweight 512x256 tier0 KTX2 load at startup (~24-30 KB per body)
    tier0Queue.push(() =>
      loadKtx2(id + "/tier0.ktx2", true)
        .then((tex) => {
          entry.tier0Tex = tex;
          if (entry.currentTier === 0) {
            applyMapsToBody(entry, tex, null);
          }
        })
        .catch((err) => {
          warnOnce(id + ":t0", "KTX2 tier0 failed for " + id + ", falling back to JPG", err);
          const fbFile = options.fallbackFile || id + ".jpg";
          const fbTex = fallbackLoader.load("./textures/" + fbFile, (t) => {
            // iOS/iPadOS (where KTX2/Basis often falls back to the full 3840x1920 JPG): downscale to <=1024 before GPU upload.
            if (profile.appleTouch) vrDownscaleTextureForMobile(t, 1024);
          });
          configureTex(fbTex, true, aniso);
          entry.tier0Tex = fbTex;
          if (entry.currentTier === 0) {
            applyMapsToBody(entry, fbTex, null);
          }
        })
    );
    setTimeout(pumpTier0Queue, 40);

    return entry;
  }

  // Re-apply active LOD textures if a Blender GLB finishes loading asynchronously
  function reapplyBody(id) {
    const entry = entries.get(id);
    if (!entry) return;
    const activeAlbedo = entry.highAlbedo || entry.tier0Tex;
    if (activeAlbedo) {
      applyMapsToBody(entry, activeAlbedo, entry.highNormal);
    }
  }

  function evaluate(cameraPos, force = false) {
    if (!cameraPos) return;
    const now = performance.now();
    if (!force && now - lastEvalMs < 200) return;
    lastEvalMs = now;

    // Collect visible bodies sorted nearest first so closest body gets priority
    const visible = [];
    for (const entry of entries.values()) {
      const g = entry.group;
      if (!g || !g.visible) continue;
      g.updateWorldMatrix(true, false);
      g.getWorldPosition(tmpPos);
      const radius = Math.max(0.001, g.scale.x || 1);
      const dNorm = cameraPos.distanceTo(tmpPos) / radius;
      entry.lastDistNorm = dNorm;
      entry.lastUsedMs = now;
      visible.push({ entry, dNorm });
    }

    visible.sort((a, b) => a.dNorm - b.dNorm);

    for (const { entry, dNorm } of visible) {
      let targetTier = entry.currentTier;

      if (profile.maxTier >= 2 && dNorm <= 3.8) {
        targetTier = 2;
      } else if (dNorm <= 6.8) {
        // Hysteresis when already at tier2
        targetTier = entry.currentTier === 2 && dNorm <= 4.6 ? 2 : 1;
      } else if (dNorm > 8.0) {
        targetTier = 0;
      } else {
        targetTier = Math.min(entry.currentTier, 1);
      }

      targetTier = Math.min(targetTier, profile.maxTier);

      if (targetTier > entry.currentTier) {
        requestTier(entry, targetTier);
      } else if (targetTier === 0 && entry.currentTier > 0) {
        disposeHighRes(entry);
      } else if (targetTier === 1 && entry.currentTier === 2) {
        requestTier(entry, 1);
      }

      updateProgressiveGeometry(entry, dNorm);
      updateDetailOverlay(entry, dNorm);
    }

    enforceLruBudget();
  }

  function getStats() {
    let totalVram = 0;
    const bodies = {};
    for (const [id, e] of entries.entries()) {
      const vram = (e.vramBytes || 0) + (e.detailVramBytes || 0);
      totalVram += vram;
      bodies[id] = {
        tier: e.currentTier,
        loadingTier: e.loadingTier,
        detailLoaded: e.detailLoaded,
        geoSegs: e.currentGeoSegs,
        visible: Boolean(e.group && e.group.visible),
        dNorm: Number.isFinite(e.lastDistNorm) ? Number(e.lastDistNorm.toFixed(2)) : null,
        vramBytes: vram,
      };
    }
    return {
      profile,
      ktx2Available,
      manifestLoaded: Boolean(manifest),
      inFlightCount,
      evictedCount,
      estimatedVramMB: Number((totalVram / (1024 * 1024)).toFixed(2)),
      loadedUrlCount: loadedUrls.size,
      bodies,
    };
  }

  const api = {
    profile,
    registerBody,
    reapplyBody,
    update: evaluate,
    getStats,
    getLoadedUrls: () => Array.from(loadedUrls),
    manifestPromise,
  };

  if (typeof window !== "undefined") {
    window.__vanguardLod = {
      profile,
      getStats,
      getBodyState: (id) => getStats().bodies[id] || null,
      getLoadedUrls: () => Array.from(loadedUrls),
      forceEvaluate: (pos) => {
        const v = pos && pos.isVector3 ? pos : new THREE.Vector3(pos.x, pos.y, pos.z);
        evaluate(v, true);
        return getStats();
      },
    };
  }

  return api;
}
