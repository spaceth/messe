import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const STAGES = 6;

function bucket(name) {
  const n = name.toLowerCase();
  if (n.startsWith("pcr-tube")) return "tubes";
  if (n.includes("dinosaur")) return "dino";
  if (n.includes("esp3") || n.includes("camhousing")) return "camera";
  if (n.includes("vitruvian")) return "plate";
  if (n.startsWith("cube")) return "wall";
  return "shell";
}

function plaqueTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext("2d");
  g.fillStyle = "#111111";
  g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = "#f5f5f5";
  g.lineWidth = 3;
  g.lineCap = "round";
  g.lineJoin = "round";
  const cx = 512;
  const cy = 470;
  g.beginPath();
  g.arc(cx, 250, 54, 0, Math.PI * 2);
  g.moveTo(cx, 304);
  g.lineTo(cx, 620);
  g.moveTo(cx, 400);
  g.lineTo(cx - 150, 470);
  g.lineTo(cx - 40, 430);
  g.moveTo(cx, 400);
  g.lineTo(cx + 210, 360);
  g.moveTo(cx, 620);
  g.lineTo(cx - 90, 860);
  g.moveTo(cx, 620);
  g.lineTo(cx + 110, 860);
  g.stroke();
  g.font = "500 28px sans-serif";
  g.fillStyle = "#f5f5f5";
  g.textAlign = "center";
  g.fillText("ANALYTICAL", 512, 120);
  g.fillText("HUMBLE", 250, 980);
  g.fillText("EXPLORATIVE", 760, 980);
  g.beginPath();
  g.arc(760, 220, 18, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(820, 250, 8, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function initPayload(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 80);

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(4, 6, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.55);
  fill.position.set(-5, 2, -3);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 1.6);
  rim.position.set(-2, 4, -6);
  scene.add(rim);

  const root = new THREE.Group();
  scene.add(root);
  const groups = { shell: [], hull: [], wall: [], tubes: [], dino: [], camera: [], plate: [] };
  const materials = {
    shell: new THREE.MeshStandardMaterial({ color: 0xc4c4c4, metalness: 0.42, roughness: 0.4 }),
    hull: new THREE.MeshStandardMaterial({
      color: 0xcccccc,
      metalness: 0.35,
      roughness: 0.42,
      transparent: true,
      opacity: 1,
    }),
    wall: new THREE.MeshStandardMaterial({ color: 0xd6d6d6, metalness: 0.28, roughness: 0.42, side: THREE.FrontSide }),
    tubes: new THREE.MeshStandardMaterial({
      color: 0xf2f2f2,
      metalness: 0.05,
      roughness: 0.18,
      transparent: true,
      opacity: 0.78,
    }),
    dino: new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 0.02, roughness: 0.62 }),
    camera: new THREE.MeshStandardMaterial({ color: 0x1c1e22, metalness: 0.45, roughness: 0.4 }),
    plate: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.15,
      roughness: 0.55,
      map: plaqueTexture(),
    }),
  };

  const loader = new GLTFLoader();
  let ready = false;

  loader.load(
    "assets/payload.glb",
    (gltf) => {
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const scale = 1.7 / Math.max(size.x, size.y, size.z);
      gltf.scene.position.sub(center);
      root.scale.setScalar(scale);
      root.add(gltf.scene);

      gltf.scene.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.geometry.computeBoundingBox();
        const size = obj.geometry.boundingBox.getSize(new THREE.Vector3());
        const dims = [size.x, size.y, size.z].sort((a, b) => a - b);
        let group = bucket(obj.name || obj.parent?.name || "");
        if (dims[0] > 15) group = "hull";
        else if (group === "shell" && dims[2] > 11) group = "wall";
        obj.material = materials[group];
        obj.castShadow = false;
        obj.frustumCulled = true;
        const localCenter = obj.geometry.boundingBox.getCenter(new THREE.Vector3());
        obj.geometry.translate(-localCenter.x, -localCenter.y, -localCenter.z);
        obj.position.copy(localCenter);
        if (group === "plate" && obj.geometry.attributes.position.count === 4) {
          obj.geometry.setAttribute(
            "uv",
            new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)
          );
        }
        if (group === "camera") obj.scale.multiplyScalar(1.7);
        if (group === "dino") obj.scale.multiplyScalar(2.4);
        groups[group].push(obj);
        obj.userData.base = obj.position.clone();
      });
      ready = true;
      canvas.closest(".payload-sticky")?.classList.add("is-ready");
    },
    undefined,
    () => {
      canvas.closest(".payload-sticky")?.classList.add("is-missing");
    }
  );

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const look = new THREE.Vector3();
  let spin = 0;

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function stageValue() {
    const section = document.getElementById("payload");
    if (!section) return 0;
    const total = section.offsetHeight - window.innerHeight;
    if (total <= 0) return 0;
    const scrolled = -section.getBoundingClientRect().top;
    return THREE.MathUtils.clamp(scrolled / total, 0, 1) * (STAGES - 1);
  }

  function shift(list, amount, axis) {
    list.forEach((mesh) => {
      const base = mesh.userData.base;
      if (!base) return;
      mesh.position.copy(base);
      if (axis === "y") mesh.position.y += amount;
      if (axis === "out") {
        const dir = base.clone();
        if (dir.lengthSq() < 1e-4) dir.set(0, 1, 0);
        dir.normalize();
        mesh.position.addScaledVector(dir, amount);
      }
    });
  }

  function apply(t) {
    const i = Math.floor(t);
    const f = t - i;
    const fade = (from, to) => THREE.MathUtils.lerp(from, to, f);

    materials.shell.opacity = 1;
    materials.shell.transparent = false;
    materials.wall.opacity = 1;
    materials.wall.transparent = false;
    materials.tubes.emissive.setHex(0x000000);
    materials.tubes.opacity = 0.78;
    materials.dino.emissive.setHex(0x000000);

    groups.dino.forEach((m) => {
      if (m.userData.base) m.position.copy(m.userData.base);
    });
    ["shell", "hull", "wall", "tubes", "camera", "plate"].forEach((key) => shift(groups[key], 0, "y"));

    const fadeWalls = (opacity) => {
      materials.wall.transparent = opacity < 0.98;
      materials.wall.opacity = opacity;
      materials.wall.depthWrite = opacity > 0.45;
      groups.wall.forEach((mesh) => {
        mesh.visible = opacity > 0.04;
      });
    };
    const fadeHull = (opacity) => {
      materials.hull.opacity = opacity;
      materials.hull.depthWrite = opacity > 0.55;
      materials.hull.side = opacity > 0.55 ? THREE.FrontSide : THREE.DoubleSide;
    };

    if (i === 0) {
      shift(groups.plate, fade(0, 2), "y");
      fadeWalls(1);
      fadeHull(1);
    } else if (i === 1) {
      shift(groups.plate, fade(2, 14), "y");
      fadeWalls(fade(1, 0.35));
      fadeHull(1);
    } else if (i === 2) {
      shift(groups.plate, 14, "y");
      fadeWalls(fade(0.35, 0));
      fadeHull(fade(0.85, 0.22));
    } else if (i === 3) {
      shift(groups.plate, 16, "y");
      fadeWalls(0);
      fadeHull(0.08);
      materials.tubes.opacity = 0.34;
      const lift = fade(8, 18);
      groups.dino.forEach((m) => {
        m.position.y = m.userData.base.y + lift + Math.sin(spin * 2) * 0.45;
      });
      materials.dino.emissive.setHex(0x4a4a4a);
    } else if (i === 4) {
      shift(groups.plate, 18, "y");
      fadeWalls(0);
      fadeHull(0.07);
      groups.dino.forEach((m) => {
        m.position.y = m.userData.base.y + fade(12, 16);
      });
      materials.tubes.emissive.setHex(0x3a3a3a);
      materials.tubes.opacity = 0.95;
    } else {
      shift(groups.plate, fade(18, 22), "y");
      shift(groups.shell, fade(0, 6), "out");
      fadeWalls(0);
      fadeHull(fade(0.07, 0.16));
      groups.dino.forEach((m) => {
        m.position.y = m.userData.base.y + 16;
      });
      materials.tubes.emissive.setHex(0x2a2a2a);
    }

    const shots = [
      { p: [2.55, 1.2, 2.7], t: [0, 0.02, 0] },
      { p: [1.65, 2.45, 2.25], t: [0, 0.28, 0] },
      { p: [2.85, 0.95, 2.15], t: [0.05, -0.05, 0.12] },
      { p: [2.35, 0.8, 2.55], t: [0, -0.12, 0.08] },
      { p: [1.55, 2.15, 2.35], t: [0, 0.08, -0.12] },
      { p: [3.05, 1.55, 2.45], t: [0, 0.1, 0] },
    ];
    const a = shots[Math.min(i, shots.length - 1)];
    const b = shots[Math.min(i + 1, shots.length - 1)];
    const k = i >= shots.length - 1 ? 0 : f;
    camera.position.set(
      THREE.MathUtils.lerp(a.p[0], b.p[0], k),
      THREE.MathUtils.lerp(a.p[1], b.p[1], k),
      THREE.MathUtils.lerp(a.p[2], b.p[2], k)
    );
    look.set(
      THREE.MathUtils.lerp(a.t[0], b.t[0], k),
      THREE.MathUtils.lerp(a.t[1], b.t[1], k),
      THREE.MathUtils.lerp(a.t[2], b.t[2], k)
    );
    camera.lookAt(look);

    const step = Math.round(t);
    document.querySelectorAll("[data-step]").forEach((el) => {
      el.classList.toggle("is-on", Number(el.dataset.step) === step);
    });
  }

  function frame() {
    resize();
    if (!reduced) spin += 0.004;
    const t = stageValue();
    root.rotation.y = reduced ? 0.4 : spin * 0.35 + t * 0.15;
    if (ready) apply(t);
    else camera.position.set(2.4, 1.2, 2.6);
    camera.lookAt(look);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  resize();
  requestAnimationFrame(frame);
  window.addEventListener("resize", resize);
}
