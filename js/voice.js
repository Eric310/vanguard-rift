/** Squadron voice chat over WebRTC, signaled through the hangar WebSocket. */

const ICE = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };

export function createVoice(sendSignal) {
  let localId = null;
  let enabled = false;
  let muted = false;
  let talking = false;
  let stream = null;
  let notice = "";
  const peers = new Map();
  const remoteAudio = new Map();
  const levels = new Map();
  let localLevel = 0;
  let audioCtx = null;
  let localAnalyser = null;

  function setNotice(text) {
    notice = text || "";
    const el = document.getElementById("voice-notice");
    if (!el) return;
    el.textContent = notice;
    el.classList.toggle("hidden", !notice);
  }

  function ensureContext() {
    if (audioCtx) return audioCtx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
    return audioCtx;
  }

  function watchLevel(id, mediaStream) {
    const ctx = ensureContext();
    if (!ctx || !mediaStream) return;
    try {
      const source = ctx.createMediaStreamSource(mediaStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        if (id === "local" && !stream) return;
        if (id !== "local" && !peers.has(id)) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const level = Math.sqrt(sum / data.length);
        if (id === "local") localLevel = level;
        else levels.set(id, level);
        requestAnimationFrame(tick);
      };
      if (id === "local") localAnalyser = analyser;
      tick();
    } catch {
      // Level meters are optional; voice can continue without them.
    }
  }

  function applyTransmit() {
    if (!stream) return;
    const live = enabled && !muted && talking;
    for (const track of stream.getAudioTracks()) track.enabled = live;
  }

  function closePeer(id) {
    const peer = peers.get(id);
    if (peer) {
      try { peer.close(); } catch { /* already closed */ }
    }
    peers.delete(id);
    levels.delete(id);
    const audio = remoteAudio.get(id);
    if (audio) {
      audio.srcObject = null;
      audio.remove();
      remoteAudio.delete(id);
    }
  }

  function attachRemote(id, mediaStream) {
    let audio = remoteAudio.get(id);
    if (!audio) {
      audio = document.createElement("audio");
      audio.autoplay = true;
      audio.playsInline = true;
      audio.dataset.voice = id;
      document.body.appendChild(audio);
      remoteAudio.set(id, audio);
    }
    audio.srcObject = mediaStream;
    audio.play().catch(() => {});
    watchLevel(id, mediaStream);
  }

  function makePeer(id, polite) {
    if (peers.has(id)) return peers.get(id);
    const peer = new RTCPeerConnection(ICE);
    peers.set(id, peer);
    peer.polite = polite;
    peer.makingOffer = false;
    if (stream) {
      for (const track of stream.getTracks()) peer.addTrack(track, stream);
    }
    peer.onicecandidate = (event) => {
      if (event.candidate) sendSignal(id, { candidate: event.candidate });
    };
    peer.ontrack = (event) => {
      const media = event.streams && event.streams[0] ? event.streams[0] : new MediaStream([event.track]);
      attachRemote(id, media);
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === "failed" || peer.connectionState === "closed") closePeer(id);
    };
    peer.onnegotiationneeded = async () => {
      try {
        peer.makingOffer = true;
        await peer.setLocalDescription();
        sendSignal(id, { description: peer.localDescription });
      } catch {
        // A later signal or peer refresh can retry negotiation.
      } finally {
        peer.makingOffer = false;
      }
    };
    return peer;
  }

  async function ensureMic() {
    if (stream) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setNotice("Microphone unavailable. Squadron voice stays off. This browser cannot open a microphone.");
      return false;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      setNotice("");
      watchLevel("local", stream);
      applyTransmit();
      return true;
    } catch {
      stream = null;
      setNotice("Microphone permission was not granted. Squadron voice stays off. Allow the microphone, then turn VOICE on again.");
      return false;
    }
  }

  return {
    get enabled() {
      return enabled;
    },
    get muted() {
      return muted;
    },
    notice() {
      return notice;
    },
    setLocalId(id) {
      localId = id;
    },
    speaking(id) {
      if (id === localId || id === "local") return enabled && !muted && talking;
      return (levels.get(id) || 0) > 0.04;
    },
    async setEnabled(next) {
      if (!next) {
        enabled = false;
        talking = false;
        applyTransmit();
        for (const id of [...peers.keys()]) closePeer(id);
        if (stream) {
          for (const track of stream.getTracks()) track.stop();
          stream = null;
        }
        setNotice("");
        return false;
      }
      const ok = await ensureMic();
      enabled = ok;
      applyTransmit();
      return ok;
    },
    setMuted(next) {
      muted = !!next;
      applyTransmit();
    },
    setTalking(next) {
      talking = !!next;
      applyTransmit();
    },
    syncPeers(ids) {
      if (!enabled || !localId) return;
      const wanted = new Set((ids || []).filter((id) => id && id !== localId));
      for (const id of [...peers.keys()]) if (!wanted.has(id)) closePeer(id);
      for (const id of wanted) {
        if (peers.has(id)) continue;
        const polite = String(localId) > String(id);
        makePeer(id, polite);
      }
    },
    async handleSignal(from, data) {
      if (!enabled || !from || !data) return;
      const polite = String(localId) > String(from);
      const peer = makePeer(from, polite);
      try {
        if (data.description) {
          const offerCollision = data.description.type === "offer" && (peer.makingOffer || peer.signalingState !== "stable");
          if (offerCollision && !peer.polite) return;
          await peer.setRemoteDescription(data.description);
          if (data.description.type === "offer") {
            await peer.setLocalDescription();
            sendSignal(from, { description: peer.localDescription });
          }
        } else if (data.candidate) {
          try {
            await peer.addIceCandidate(data.candidate);
          } catch {
            // Candidates can arrive before the remote description; the next one can succeed.
          }
        }
      } catch {
        setNotice("Squadron voice could not finish connecting to a wingmate. Flight continues.");
      }
    },
    shutdown() {
      this.setEnabled(false);
      if (audioCtx) {
        audioCtx.close().catch(() => {});
        audioCtx = null;
      }
      localAnalyser = null;
    },
  };
}
