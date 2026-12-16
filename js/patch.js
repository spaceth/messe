const EASE = "cubic-bezier(0.33, 0, 0.2, 1)";

const PHASES = {
  intro: {
    marks: [],
    th: ["ก่อนเส้นแรก", "รูปนี้ไม่ใช่ตราประดับ เส้นจะเข้ามาทีละความหมาย"],
    en: ["Before the first line", "This figure is not a decoration. Each line arrives with a meaning."],
  },
  square: {
    marks: ["analytical"],
    th: ["สี่เหลี่ยม", "ความคิดที่เป็นขั้น เป็นวิธี และคณิตศาสตร์ที่ใช้เข้าใจจักรวาล"],
    en: ["The square", "Structured thought. Method, mathematics, a way to understand the universe."],
  },
  hexagon: {
    marks: ["analytical", "humble"],
    th: ["หกเหลี่ยม", "ความถ่อม รู้ว่ามนุษย์เป็นส่วนเล็กของธรรมชาติ เส้นประคือเส้นที่ใช้ก่อรูป"],
    en: ["The hexagon", "Humility. We are a small part of nature. The dashed lines are how the shape was built."],
  },
  circle: {
    marks: ["analytical", "humble", "explorative"],
    th: ["วงกลม", "ความอยากรู้ ขอบเขตที่ยังอยากข้ามไป"],
    en: ["The circle", "Curiosity. A boundary we still want to cross."],
  },
  dna: {
    marks: ["analytical", "humble", "explorative"],
    th: ["เกลียวคู่", "ชีวิต คือโครงสร้างที่เล็กที่สุดที่เรายังเป็น"],
    en: ["The helix", "Life. The smallest structure we are still made of."],
  },
  waves: {
    marks: ["analytical", "humble", "explorative"],
    th: ["คลื่น", "คลื่นและเส้นก่อสร้างคือคณิตศาสตร์ที่มองไม่เห็น แต่จัดวางธรรมชาติ"],
    en: ["The waveforms", "Waveforms and construction lines are the mathematics you cannot see, and that still arranges nature."],
  },
  figures: {
    marks: ["analytical", "humble", "explorative"],
    th: ["สามท่า", "กางแขนผลักสี่เหลี่ยม ประนมมือในหกเหลี่ยม และก้าวออกสู่วงกลม"],
    en: ["Three postures", "Arms pushing the square, palms together in the hexagon, and a step out into the circle."],
  },
  sky: {
    marks: ["analytical", "humble", "explorative"],
    th: ["โลก ดวงจันทร์ ดาวอังคาร", "วงกลมกลายเป็นโลก จุดเริ่ม ดวงจันทร์กับดาวอังคารคือระยะถัดไป วงโคจรคือกลศาสตร์ที่เราวัดได้"],
    en: ["Earth, the Moon, Mars", "The circle becomes Earth, the place we start. The Moon and Mars are the next distance. The orbit is mechanics we have learned to measure."],
  },
  whole: {
    marks: ["analytical", "humble", "explorative"],
    th: ["รูปที่ประกอบเสร็จ", "มนุษย์ ชีวิต วิทยาศาสตร์ และจักรวาล อยู่ในรูปเดียวกัน"],
    en: ["The figure, complete", "Humanity, life, science, and the universe, held in one figure."],
  },
};

let current = "intro";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function lengthOf(el) {
  try {
    if (typeof el.getTotalLength === "function") {
      const n = el.getTotalLength();
      if (n > 1) return n;
    }
  } catch (err) {
    /* fall through to the geometry below */
  }
  const tag = el.tagName;
  if (tag === "rect") {
    return 2 * (Number(el.getAttribute("width")) + Number(el.getAttribute("height")));
  }
  if (tag === "circle") return 2 * Math.PI * Number(el.getAttribute("r"));
  if (tag === "ellipse") {
    const rx = Number(el.getAttribute("rx"));
    const ry = Number(el.getAttribute("ry"));
    const h = (rx - ry) ** 2 / (rx + ry) ** 2;
    return Math.PI * (rx + ry) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
  }
  return 0;
}

function hideSolid(el) {
  const len = lengthOf(el);
  if (!len) return 0;
  el.style.strokeDasharray = `${len}`;
  el.style.strokeDashoffset = `${len}`;
  return len;
}

function drawSolid(el, duration, delay = 0) {
  const len = hideSolid(el);
  el.style.opacity = "1";
  if (!len) return Promise.resolve();
  const anim = el.animate(
    [{ strokeDashoffset: len }, { strokeDashoffset: 0 }],
    { duration, delay, easing: EASE, fill: "forwards" }
  );
  return anim.finished.then(
    () => {
      anim.cancel();
      el.style.strokeDashoffset = "0";
      el.style.removeProperty("stroke-dasharray");
    },
    () => {}
  );
}

function drawThenDash(el, duration, delay = 0) {
  const len = lengthOf(el);
  el.style.opacity = "1";
  if (!len) return Promise.resolve();
  el.style.strokeDasharray = `${len} ${len}`;
  el.style.strokeDashoffset = `${len}`;
  const draw = el.animate(
    [{ strokeDashoffset: len }, { strokeDashoffset: 0 }],
    { duration, delay, easing: EASE, fill: "forwards" }
  );
  return draw.finished.then(
    () => {
      draw.cancel();
      el.style.strokeDashoffset = "0";
      el.style.strokeDasharray = "5 0";
      const open = el.animate(
        [{ strokeDasharray: "5 0" }, { strokeDasharray: "5 6" }],
        { duration: 480, easing: EASE, fill: "forwards" }
      );
      return open.finished.then(
        () => {
          open.cancel();
          el.style.strokeDasharray = "5 6";
          el.style.strokeDashoffset = "0";
        },
        () => {}
      );
    },
    () => {}
  );
}

function fadeIn(el, duration, delay = 0) {
  el.style.opacity = "0";
  const anim = el.animate(
    [
      { opacity: 0, strokeDashoffset: 22 },
      { opacity: 1, strokeDashoffset: 0 },
    ],
    { duration, delay, easing: EASE, fill: "forwards" }
  );
  return anim.finished.then(
    () => {
      anim.cancel();
      el.style.opacity = "1";
      el.style.strokeDashoffset = "0";
    },
    () => {}
  );
}

function renderPhase() {
  const phase = PHASES[current] || PHASES.intro;
  const lang = document.documentElement.lang === "en" ? "en" : "th";
  const [label, text] = phase[lang];
  const host = document.getElementById("patch-phase");
  if (!host) return;
  const title = document.createElement("b");
  const body = document.createElement("span");
  title.textContent = label;
  body.textContent = text;
  host.replaceChildren(title, body);
  document.querySelectorAll("[data-mark]").forEach((article) => {
    article.classList.toggle("is-on", phase.marks.includes(article.dataset.mark));
  });
}

function setPhase(id) {
  current = id;
  renderPhase();
}

function prepare(svg) {
  [
    "#square",
    "#hexagon",
    "#dna",
    "#signal",
    "#human-analytical",
    "#human-humble",
    "#human-explorative",
    "#orbit",
  ].forEach((sel) => {
    const el = svg.querySelector(sel);
    if (el) el.style.opacity = "0";
  });
  const earth = svg.querySelector("#earth");
  earth.style.opacity = "0";
  hideSolid(earth);
  hideSolid(svg.querySelector("#hexagon path"));
  svg.querySelectorAll("#dna > path").forEach(hideSolid);
  hideSolid(svg.querySelector("#signal path"));
  svg.querySelectorAll("#human-analytical path, #human-humble path, #human-explorative path").forEach(hideSolid);
  hideSolid(svg.querySelector("#mars"));
  hideSolid(svg.querySelector("#moon"));
  svg.querySelectorAll("#dna-rungs path").forEach((path) => {
    path.style.opacity = "0";
  });
}

function settle(svg) {
  svg.getAnimations({ subtree: true }).forEach((anim) => anim.cancel());
  svg.querySelectorAll("g, path, rect, circle, ellipse").forEach((el) => {
    el.style.opacity = "";
    el.style.strokeDasharray = "";
    el.style.strokeDashoffset = "";
  });
  const orbit = svg.querySelector("#orbit");
  if (orbit) orbit.removeAttribute("transform");
}

function startAmbient(svg) {
  const orbit = svg.querySelector("#orbit");
  const ellipse = orbit.querySelector("ellipse");
  const wave = svg.querySelectorAll("#signal path")[1];
  const section = document.getElementById("mark");
  let raf = 0;
  let onScreen = true;
  const t0 = performance.now();

  const frame = (now) => {
    raf = 0;
    if (!onScreen || document.hidden) return;
    const t = (now - t0) / 1000;
    orbit.setAttribute("transform", `rotate(${(Math.sin(t / 8) * 3.2).toFixed(3)} 581 205)`);
    ellipse.style.strokeDashoffset = `${(-t * 1.6).toFixed(2)}`;
    if (wave) wave.style.strokeDashoffset = `${(-t * 1.8).toFixed(2)}`;
    raf = requestAnimationFrame(frame);
  };

  const kick = () => {
    if (!raf && onScreen && !document.hidden) raf = requestAnimationFrame(frame);
  };

  const io = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) kick();
    else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }, { threshold: 0.08 });
  io.observe(section);
  document.addEventListener("visibilitychange", kick);
  kick();
}

function drawFigure(group, delay) {
  group.style.opacity = "1";
  const paths = [...group.querySelectorAll("path")].sort((a, b) => lengthOf(b) - lengthOf(a));
  return Promise.all(paths.map((path, i) => drawSolid(path, 560, delay + i * 7)));
}

async function play(svg) {
  const square = svg.querySelector("#square");
  const hex = svg.querySelector("#hexagon");
  const [outline, construction] = hex.querySelectorAll("path");
  const earth = svg.querySelector("#earth");
  const dna = svg.querySelector("#dna");
  const strands = [...dna.children].filter((node) => node.localName === "path");
  const rungs = [...dna.querySelectorAll("#dna-rungs path")];
  const signal = svg.querySelector("#signal");
  const waves = [...signal.querySelectorAll("path")];
  const figures = [
    svg.querySelector("#human-analytical"),
    svg.querySelector("#human-humble"),
    svg.querySelector("#human-explorative"),
  ];
  const orbit = svg.querySelector("#orbit");
  const ellipse = orbit.querySelector("ellipse");
  const moon = svg.querySelector("#moon");
  const mars = svg.querySelector("#mars");

  document.getElementById("patch-phase")?.setAttribute("aria-live", "polite");
  setPhase("square");
  square.style.opacity = "1";
  drawThenDash(square.querySelector("rect"), 1700);

  await sleep(1400);
  setPhase("hexagon");
  hex.style.opacity = "1";
  drawSolid(outline, 1800);
  drawThenDash(construction, 1500, 500);

  await sleep(1500);
  setPhase("circle");
  drawSolid(earth, 2200);

  await sleep(2200);
  setPhase("dna");
  dna.style.opacity = "1";
  strands.forEach((path, i) => drawSolid(path, 2400, i * 200));
  rungs.forEach((path, i) => fadeIn(path, 700, 900 + i * 50));

  await sleep(2700);
  setPhase("waves");
  signal.style.opacity = "1";
  drawSolid(waves[0], 1800);
  drawThenDash(waves[1], 1700, 360);

  await sleep(2000);
  setPhase("figures");
  figures.forEach((group, i) => drawFigure(group, i * 560));

  await sleep(2600);
  setPhase("sky");
  orbit.style.opacity = "1";
  const sky = Promise.all([
    drawThenDash(ellipse, 1600),
    drawSolid(moon, 800, 420),
    drawSolid(mars, 1000, 620),
  ]);
  await sky;

  setPhase("whole");
  startAmbient(svg);
}

export function initPatch() {
  const host = document.getElementById("patch-root");
  const words = document.querySelector(".patch-words");
  if (!host) return;

  renderPhase();
  new MutationObserver(renderPhase).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["lang"],
  });

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  fetch("patch.svg")
    .then((res) => {
      if (!res.ok) throw new Error("patch");
      return res.text();
    })
    .then((markup) => {
      host.style.visibility = "hidden";
      host.innerHTML = markup;
      const svg = host.querySelector("svg");
      if (!svg) return;
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      if (reduced) {
        if (words) words.classList.add("is-live");
        document.getElementById("patch-phase")?.setAttribute("aria-live", "polite");
        setPhase("whole");
        host.style.visibility = "visible";
        return;
      }
      prepare(svg);
      host.style.visibility = "visible";
      const io = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        io.disconnect();
        if (words) words.classList.add("is-live");
        play(svg).catch(() => {
          settle(svg);
          if (words) words.classList.add("is-live");
          setPhase("whole");
        });
      }, { threshold: 0.32 });
      io.observe(host);
    })
    .catch(() => {});
}
