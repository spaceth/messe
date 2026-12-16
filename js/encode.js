const OPENING = "010000110000011100011000110000011100000000110001";

function xorshiftBits(length) {
  let state0 = 9111934;
  let state1 = 20121996;
  let out = "";
  for (let i = 0; i < length; i += 1) {
    let s1 = state0;
    const s0 = state1;
    state0 = s0;
    s1 ^= s1 << 23;
    s1 ^= s1 >> 17;
    s1 ^= s0;
    s1 ^= s0 >> 26;
    state1 = s1;
    out += Math.round((state0 + state1) / 4294967296).toString();
  }
  return out;
}

function grouped(bits) {
  return bits.replace(/(.{8})/g, "$1 ").trim();
}

function paintBytes(target, bits, hit) {
  const bytes = bits.match(/.{8}/g) || [];
  bytes.forEach((byte, index) => {
    const cell = document.createElement("span");
    cell.className = "byte" + (index === hit ? " is-hit" : "");
    cell.textContent = byte;
    target.appendChild(cell);
  });
}

const SEMI = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };
const BEAT = 0.36;
const REST = 0.45;
const SCORE = [
  { name: "E2", beats: 2, token: 0, hold: 1 },
  { name: "G2", beats: 1, token: 2 },
  { name: "F#2", beats: 2, token: 3, hold: 4 },
  { name: "G2", beats: 1, token: 5 },
  { name: "C2", beats: 4, token: 6, hold: 7 },
  { name: "G2", beats: 1, token: 8 },
  { name: "D2", beats: 1, token: 9 },
  { name: "B2", beats: 1, token: 10 },
  { name: "G2", beats: 1, token: 11 },
  { name: "F#2", beats: 1, token: 12 },
  { name: "D2", beats: 1, token: 13 },
];

function noteFreq(name) {
  const match = name.match(/^([A-G]#?)(\d)$/);
  const midi = (Number(match[2]) + 1) * 12 + SEMI[match[1]];
  return 440 * 2 ** ((midi - 69) / 12);
}

function loopLength() {
  return SCORE.reduce((sum, note) => sum + note.beats, 0) * BEAT + REST;
}

let audio = null;
let enabled = true;
let scoreStep = -1;
let wanted = false;
let playing = false;
let origin = 0;
let scheduledUntil = 0;
let visualOrigin = 0;
let visualOn = false;
let voices = [];

function tokens() {
  return document.querySelectorAll("[data-scene='0'] .tok");
}

function paintSound(button) {
  if (!button) return;
  button.classList.toggle("is-on", enabled);
  button.setAttribute("aria-pressed", enabled ? "true" : "false");
}

function light(elapsed) {
  let lit = -1;
  if (elapsed >= 0) {
    let acc = 0;
    for (const note of SCORE) {
      const dur = note.beats * BEAT;
      if (elapsed < acc + dur) {
        const into = (elapsed - acc) / BEAT;
        lit = note.hold != null && into >= 1 ? note.hold : note.token;
        break;
      }
      acc += dur;
    }
  }
  tokens().forEach((el, index) => el.classList.toggle("is-lit", index === lit));
}

function clearLights() {
  tokens().forEach((el) => el.classList.remove("is-lit"));
}

function voice(frequency, when, dur) {
  if (!audio || when + dur < audio.currentTime) return;
  const start = Math.max(when, audio.currentTime);
  const end = Math.max(when + dur, start + 0.08);
  const master = audio.createGain();
  master.gain.setValueAtTime(0.0001, start);
  master.gain.exponentialRampToValueAtTime(0.28, start + 0.02);
  master.gain.exponentialRampToValueAtTime(0.0001, end);
  master.connect(audio.destination);
  const partials = [1, 2, 4];
  const levels = [0.45, 1, 0.28];
  const nodes = partials.map((multiple, index) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(frequency * multiple, start);
    gain.gain.setValueAtTime(levels[index], start);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(end + 0.02);
    return osc;
  });
  const entry = { master, nodes };
  voices.push(entry);
  nodes[0].addEventListener("ended", () => {
    voices = voices.filter((item) => item !== entry);
  });
}

function stopVoices() {
  if (!audio) {
    voices = [];
    return;
  }
  const now = audio.currentTime;
  voices.forEach(({ master, nodes }) => {
    try {
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
      nodes.forEach((osc) => osc.stop(now + 0.05));
    } catch (err) {
      /* already stopped */
    }
  });
  voices = [];
}

function scheduleLoop(startAt) {
  let at = startAt;
  SCORE.forEach((note) => {
    voice(noteFreq(note.name), at, note.beats * BEAT * 0.94);
    at += note.beats * BEAT;
  });
}

function ensureScheduled() {
  if (!audio) return;
  const now = audio.currentTime;
  if (scheduledUntil < now - loopLength()) scheduledUntil = origin;
  const horizon = now + loopLength();
  while (scheduledUntil < horizon) {
    scheduleLoop(scheduledUntil);
    scheduledUntil += loopLength();
  }
}

function startAudio() {
  if (!audio || playing || !enabled || scoreStep !== 0) return;
  if (audio.state !== "running") return;
  playing = true;
  const elapsed = ((performance.now() - visualOrigin) / 1000) % loopLength();
  origin = audio.currentTime - elapsed;
  scheduledUntil = origin;
  ensureScheduled();
}

function stopAudio() {
  playing = false;
  scheduledUntil = 0;
  stopVoices();
}

function visualFrame() {
  if (!visualOn || scoreStep !== 0) return;
  if (playing && audio) {
    ensureScheduled();
    const len = loopLength();
    let elapsed = audio.currentTime - origin;
    if (elapsed < 0) elapsed = 0;
    if (elapsed >= len) {
      const cycles = Math.floor(elapsed / len);
      origin += cycles * len;
      elapsed -= cycles * len;
    }
    light(elapsed);
  } else {
    light(((performance.now() - visualOrigin) / 1000) % loopLength());
  }
  requestAnimationFrame(visualFrame);
}

function startVisual() {
  if (visualOn) return;
  visualOn = true;
  visualOrigin = performance.now();
  visualFrame();
}

function stopVisual() {
  visualOn = false;
  clearLights();
}

function unlock() {
  if (!audio) audio = new AudioContext();
  return audio.resume().then(() => {
    if (wanted && enabled && scoreStep === 0) startAudio();
  });
}

export function syncScore(step) {
  const entered = step === 0 && scoreStep !== 0;
  scoreStep = step;
  if (step !== 0) {
    wanted = false;
    stopAudio();
    stopVisual();
    return;
  }
  if (entered) visualOrigin = performance.now();
  startVisual();
  if (!enabled) return;
  wanted = true;
  startAudio();
}

function initScoreSound() {
  const button = document.getElementById("score-sound");
  enabled = localStorage.getItem("messe-sound") !== "0";
  paintSound(button);
  const gesture = (event) => {
    if (event.target instanceof Element && event.target.closest("#score-sound")) return;
    unlock();
  };
  window.addEventListener("pointerdown", gesture, { passive: true });
  window.addEventListener("keydown", gesture);
  button?.addEventListener("click", () => {
    const needsStart = enabled && (!audio || audio.state !== "running");
    if (needsStart && scoreStep === 0) {
      wanted = true;
      unlock();
      return;
    }
    enabled = !enabled;
    localStorage.setItem("messe-sound", enabled ? "1" : "0");
    paintSound(button);
    if (enabled && scoreStep === 0) {
      wanted = true;
      unlock();
    } else {
      wanted = false;
      stopAudio();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopAudio();
      return;
    }
    if (scoreStep === 0 && enabled) {
      wanted = true;
      startAudio();
    }
  });
}

export function initEncode() {
  initScoreSound();
  const score = document.getElementById("xor-score");
  const seed = document.getElementById("xor-seed");
  const mixed = document.getElementById("xor-out");
  if (score && seed && mixed) {
    const stream = xorshiftBits(24);
    const head = OPENING.slice(0, 24);
    const xor = [...head].map((bit, i) => (Number(bit) ^ Number(stream[i])).toString()).join("");
    score.textContent = grouped(head);
    seed.textContent = grouped(stream);
    mixed.textContent = grouped(xor);
  }

  const bytes = document.getElementById("byte-row");
  if (bytes) paintBytes(bytes, OPENING, 2);
  const parity = document.getElementById("parity-row");
  if (parity) {
    for (let i = 0; i < 16; i += 1) {
      const cell = document.createElement("span");
      cell.className = "byte";
      cell.textContent = "";
      parity.appendChild(cell);
    }
  }
}
