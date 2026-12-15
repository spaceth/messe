import { initPayload } from "./payload.js";

const SEQ =
  "AGGTGTATGAGGATCGGGTAGGCCCGCATGGACAAAGACAGGACTTTGTACTGCTATCCTGATCGATATGTTGGACACTGGCTTTTTAGCGTCGAAAGGCATAACAAAGTTCCGTGGCCAATGTAACTTGAGCCTGATGTCCTGTGGGAGAATTGCATATGAGAACACCATGTCCGCAGATAGCTATCTCTCGTCGGATGTTCCGTCGTTACGGGTGAGAGGAGAGGCCGTAAACACAGCATGTGAAGGATAGGCCACAATCTGTCTGTAAGTTAGAACTAGAGCTTGCAAGATTTTGTAATGTAGAAAAACGAATATACTAGCATGAACTCCCGCTGGGTTAATTCAGGGCACGCATGTCCTGTAAAGGCGGCCCGTGACTCCAGACACAGAGTTAGCTAACCTCCCAGTCGCGATACCCGGGAATATGATCGGCCTCCAAGTACGACCAGCATCCGAGGTATCCGGAATGCTACCATTGCTGCCGAGGGGTGACCTATCGTTGGGTCTCACTTGAGGGGTGAACACGCTAGACCCGTGTACATTTTGCTGGGCAACGCAAGACCCACGACGAAACACCAATTTTTTTGGATGCAAGTAGAATCAACGAGGGGGAGTATTTGTGTTTACGAAATCGCTA";

const BASE = {
  A: "#ffffff",
  C: "#c8c8c8",
  G: "#8d8d8d",
  T: "#5a5a5a",
};

function setLang(lang) {
  document.documentElement.lang = lang === "en" ? "en" : "th";
  localStorage.setItem("messe-lang", document.documentElement.lang);
  document.querySelectorAll("[data-setlang]").forEach((btn) => {
    const on = btn.dataset.setlang === document.documentElement.lang;
    btn.classList.toggle("is-on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  });
}

function paintSequence(target, text) {
  const frag = document.createDocumentFragment();
  for (const ch of text) {
    const s = document.createElement("span");
    s.textContent = ch;
    s.style.color = BASE[ch] || "#fff";
    frag.appendChild(s);
  }
  target.appendChild(frag);
}

function initSequence() {
  const block = document.getElementById("sequence");
  if (block) paintSequence(block, SEQ);
  const tape = document.getElementById("tape");
  if (!tape) return;
  const row = document.createElement("div");
  row.className = "tape-row";
  paintSequence(row, SEQ + SEQ);
  tape.appendChild(row);
}

function initHelix() {
  const canvas = document.getElementById("helix");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let time = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function progress() {
    const section = document.getElementById("storage");
    if (!section) return 0;
    const total = section.offsetHeight - window.innerHeight;
    if (total <= 0) return 0;
    return Math.min(1, Math.max(0, -section.getBoundingClientRect().top / total));
  }

  function draw() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);
    const p = progress();
    const step = Math.min(3, Math.floor(p * 4));
    document.querySelectorAll("[data-encode]").forEach((el) => {
      el.classList.toggle("is-on", Number(el.dataset.encode) === step);
    });

    const amp = Math.min(w, h) * 0.16;
    const mid = w * (w < 800 ? 0.5 : 0.58);
    const top = h * 0.08;
    const bot = h * 0.92;
    const count = 42;
    const phase = reduced ? 0.6 : time * 0.7 + p * 2.2;
    ctx.lineWidth = 1.4;
    ctx.font = "600 13px aktiv-grotesk-thai, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (let i = 0; i < count; i += 1) {
      const u = i / (count - 1);
      const y = top + (bot - top) * u;
      const a = phase + u * Math.PI * 5.2;
      const x1 = mid + Math.sin(a) * amp;
      const x2 = mid + Math.sin(a + Math.PI) * amp;
      const depth = (Math.cos(a) + 1) / 2;
      const base = SEQ[i % SEQ.length];
      const pair = { A: "T", T: "A", C: "G", G: "C" }[base];
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();
      const r = 7 + depth * 3;
      [
        [x1, base, depth],
        [x2, pair, 1 - depth],
      ].forEach(([x, letter, d]) => {
        ctx.beginPath();
        ctx.fillStyle = BASE[letter];
        ctx.globalAlpha = 0.35 + d * 0.65;
        ctx.arc(x, y, r * (0.55 + d * 0.45), 0, Math.PI * 2);
        ctx.fill();
        if (d > 0.45 && i % 2 === 0) {
          ctx.fillStyle = "#111";
          ctx.globalAlpha = 0.9;
          ctx.fillText(letter, x, y + 0.5);
        }
      });
      ctx.globalAlpha = 1;
    }

    if (step >= 2) {
      const broken = [8, 17, 29];
      broken.forEach((i) => {
        const u = i / (count - 1);
        const y = top + (bot - top) * u;
        const a = phase + u * Math.PI * 5.2;
        const x = mid + Math.sin(a) * amp;
        const healed = step >= 3;
        ctx.globalAlpha = healed ? 0.9 : 0.35 + Math.sin(time * 6 + i) * 0.35;
        ctx.strokeStyle = healed ? "#ffffff" : "rgba(255,255,255,0.35)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.lineWidth = 1.4;
      });
    }
  }

  function loop() {
    if (!reduced) time += 0.016;
    resize();
    draw();
    requestAnimationFrame(loop);
  }
  loop();
}

function initReveal() {
  const nodes = document.querySelectorAll(".rise");
  if (!("IntersectionObserver" in window)) {
    nodes.forEach((n) => n.classList.add("is-in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.18 }
  );
  nodes.forEach((n) => io.observe(n));
}

function initNav() {
  const nav = document.querySelector(".nav");
  const onScroll = () => nav.classList.toggle("is-solid", window.scrollY > 24);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
  document.querySelectorAll("[data-setlang]").forEach((btn) => {
    btn.addEventListener("click", () => setLang(btn.dataset.setlang));
  });
  const saved = localStorage.getItem("messe-lang");
  setLang(saved === "en" ? "en" : "th");
}

initNav();
initSequence();
initReveal();
initHelix();
initPayload(document.getElementById("payload-canvas"));
