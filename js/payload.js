import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const STAGES = 6;

function isBoard(name, center, size) {
  if (!center || !size || name.includes("screw")) return false;
  if (name.includes("esp") || name.includes("cam")) return true;
  return center.z > -6 && center.z < 2 && size.y > 1.2 && size.x > 1.2 && size.z < 2.2;
}

function bucket(name, size, center) {
  const n = name.toLowerCase().replace(/\./g, "");
  if (n.startsWith("pcr-tube") || n.includes("vitruvian") || n.startsWith("final")) return "hide";
  if (size && size.y > 4.5 && size.y < 7 && size.x > 2 && size.x < 4 && size.z > 1 && size.z < 3) return "tubes";
  if (n.includes("dinosaur")) return "dino";
  if (n === "body1") return "frame";
  if (n === "cube001") return "lid";
  if (isBoard(n, center, size)) return "board";
  return "shell";
}

function frameMaterial() {
  return new THREE.MeshStandardMaterial({
    color: 0x101010,
    roughness: 0.58,
    metalness: 0.18,
    envMapIntensity: 0.55,
    side: THREE.DoubleSide,
    transparent: false,
    depthWrite: true,
  });
}

function studioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.add(new THREE.AmbientLight(0xffffff, 0.55));
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 3),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  glow.position.set(1.5, 2.4, -3);
  env.add(glow);
  const tex = pmrem.fromScene(env, 0).texture;
  pmrem.dispose();
  return tex;
}

export function initPayload(canvas) {
  if (!canvas || canvas.dataset.booted) return;
  const section = document.getElementById("payload");
  const near = () => {
    const rect = (section || canvas).getBoundingClientRect();
    return rect.top < window.innerHeight + 480 && rect.bottom > -240;
  };
  if (!near()) {
    const kick = () => {
      if (!near()) return;
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      initPayload(canvas);
    };
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    return;
  }
  canvas.dataset.booted = "1";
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
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 0.65;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.02, 80);

  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(4, 6, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 1.1);
  fill.position.set(-5, 2, -3);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 1.8);
  rim.position.set(-2, 4, -6);
  scene.add(rim);
  const inside = new THREE.PointLight(0xffffff, 1.4, 4);
  scene.add(inside);

  const root = new THREE.Group();
  scene.add(root);
  const groups = { shell: [], frame: [], board: [], tubes: [], dino: [], lid: [] };
  const shell = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.012,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const veil = {
    color: 0xffffff,
    transparent: true,
    opacity: 0.012,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  };
  const frameMat = frameMaterial();
  const lidMat = new THREE.MeshBasicMaterial({ ...veil });
  const boardMat = new THREE.MeshBasicMaterial(veil);
  const dinoMat = new THREE.MeshBasicMaterial(veil);
  const patchMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });

  const loader = new GLTFLoader();
  let ready = false;
  const tubeTarget = new THREE.Vector3();

  loader.load(
    "assets/payload.glb",
    (gltf) => {
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const scale = 1.85 / Math.max(size.x, size.y, size.z);
      gltf.scene.position.sub(center);
      root.scale.setScalar(scale);
      root.add(gltf.scene);

      gltf.scene.traverse((obj) => {
        if (!obj.isMesh) return;
        const name = obj.name || obj.parent?.name || "";
        obj.geometry.computeBoundingBox();
        const localCenter = obj.geometry.boundingBox.getCenter(new THREE.Vector3());
        const bounds = obj.geometry.boundingBox.getSize(new THREE.Vector3());
        const group = bucket(name, bounds, localCenter);
        if (group === "hide" || obj.geometry.attributes.position.count <= 4) {
          obj.visible = false;
          return;
        }
        obj.geometry.translate(-localCenter.x, -localCenter.y, -localCenter.z);
        obj.position.copy(localCenter);
        obj.castShadow = false;
        obj.frustumCulled = true;
        if (group === "tubes") {
          obj.material = new THREE.MeshBasicMaterial(veil);
          obj.renderOrder = 3;
        } else if (group === "dino") {
          obj.material = dinoMat;
          obj.renderOrder = 3;
        } else if (group === "frame") {
          obj.material = frameMat;
          obj.renderOrder = 1;
        } else if (group === "lid") {
          obj.material = lidMat;
          obj.renderOrder = 2;
        } else if (group === "board") {
          obj.material = boardMat;
          obj.renderOrder = 3;
        } else {
          obj.material = shell;
          obj.renderOrder = 2;
        }
        obj.scale.set(1, 1, 1);
        groups[group].push(obj);
        obj.userData.base = obj.position.clone();
      });

      groups.tubes.sort((a, b) => a.position.x - b.position.x || a.position.z - b.position.z);
      groups.tubes.forEach((mesh, i) => {
        mesh.userData.wave = i;
      });
      const lid = groups.lid[0];
      if (lid) {
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), patchMat);
        plate.rotation.x = -Math.PI / 2;
        plate.position.y = 0.36;
        plate.renderOrder = 5;
        lid.add(plate);
        loadPatch(patchMat);
      }
      root.updateMatrixWorld(true);
      const acc = new THREE.Vector3();
      groups.tubes.forEach((mesh) => acc.add(mesh.getWorldPosition(new THREE.Vector3())));
      if (groups.tubes.length) tubeTarget.copy(acc).multiplyScalar(1 / groups.tubes.length);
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
    camera.aspect = w / Math.max(h, 1);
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

  function framed(shot) {
    const target = new THREE.Vector3(shot.t[0], shot.t[1], shot.t[2]);
    const dir = new THREE.Vector3(shot.p[0], shot.p[1], shot.p[2]).sub(target);
    if (dir.lengthSq() < 1e-6) dir.set(0, 0.2, 1);
    const v = THREE.MathUtils.degToRad(camera.fov);
    const h = 2 * Math.atan(Math.tan(v / 2) * Math.max(camera.aspect, 0.35));
    const minDist = Math.max(shot.span / Math.tan(v / 2), shot.span / Math.tan(h / 2));
    return target.add(dir.setLength(Math.max(dir.length(), minDist)));
  }

  function loadPatch(material) {
    fetch("patch.svg")
      .then((res) => res.text())
      .then((raw) => {
        const svg = raw.replaceAll("currentColor", "#ffffff");
        const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = 1024;
          canvas.height = 1024;
          const ctx = canvas.getContext("2d");
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const tex = new THREE.CanvasTexture(canvas);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          material.map = tex;
          material.needsUpdate = true;
          URL.revokeObjectURL(url);
        };
        img.src = url;
      })
      .catch(() => {});
  }

  function playTubes(amount) {
    const count = Math.max(groups.tubes.length - 1, 1);
    groups.tubes.forEach((mesh) => {
      const along = mesh.userData.wave / count;
      const wave = reduced ? 0.6 : Math.pow((Math.sin(spin * 1.15 - along * Math.PI * 2) + 1) / 2, 2.4);
      const hot = wave * amount;
      mesh.material.color.setHex(0xffffff);
      mesh.material.opacity = 0.02 + amount * (0.32 + hot * 0.26);
      mesh.position.copy(mesh.userData.base);
      mesh.scale.set(1, 1, 1);
    });
  }

  function playDino(amount) {
    const pulse = reduced ? 0 : (Math.sin(spin * 2.2) + 1) / 2;
    groups.dino.forEach((mesh) => {
      mesh.material.color.setHex(0xffffff);
      mesh.material.opacity = 0.012 + amount * (0.5 + pulse * 0.18);
      mesh.position.copy(mesh.userData.base);
      mesh.scale.set(1, 1, 1);
    });
  }

  function apply(t) {
    const i = Math.floor(t);
    const f = t - i;
    const w = (index) => THREE.MathUtils.clamp(1 - Math.abs(t - index), 0, 1);
    const patchAmt = Math.max(w(1), w(5));
    const boardAmt = w(2);
    const dinoAmt = w(3);
    const tubeAmt = Math.max(w(4), w(5));

    ["shell", "frame", "board", "dino", "lid"].forEach((key) => shift(groups[key] || [], 0, "y"));
    lidMat.opacity = 0.012;
    boardMat.opacity = 0.02 + boardAmt * 0.55;
    patchMat.opacity = 0.05 + patchAmt * 0.95;
    playTubes(tubeAmt);
    playDino(dinoAmt);

    const shots = [
      { p: [0, 1.15, 1], t: [0, 0.12, 0], span: 1.45 },
      { p: [0.02, 1.85, 0.28], t: [0, 0.82, 0], span: 0.95 },
      { p: [0.15, 0.15, 1.5], t: [0, -0.28, 0.4], span: 0.95 },
      { p: [0.25, -0.05, 1.25], t: [0, -0.55, 0.2], span: 0.85 },
      { p: [0.25, 1.15, 1.15], t: [0, 0.02, -0.05], span: 1.35 },
      { p: [0.3, 1.45, 1.15], t: [0, 0.15, 0], span: 1.5 },
    ];
    const a = shots[Math.min(i, shots.length - 1)];
    const b = shots[Math.min(i + 1, shots.length - 1)];
    const k = i >= shots.length - 1 ? 0 : f;
    const from = framed(a);
    const to = framed(b);
    camera.position.lerpVectors(from, to, k);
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
    const t = stageValue();
    const nearTubes = t > 3.15 && t < 5.15;
    if (!reduced) spin += nearTubes ? 0.012 : 0.004;
    root.rotation.y = 0.62 + (reduced ? 0 : spin * (nearTubes ? 0.12 : 0.28) + t * 0.06);
    inside.position.copy(tubeTarget);
    if (ready) apply(t);
    else {
      camera.position.set(2.4, 1.35, 2.7);
      camera.lookAt(0, 0.2, 0);
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  resize();
  requestAnimationFrame(frame);
  window.addEventListener("resize", resize);
}

export function initHero(canvas) {
  if (!canvas) return;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 0.5;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.02, 80);
  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(3, 5, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 1.4);
  rim.position.set(-3, 2, -4);
  scene.add(rim);
  const frameMat = frameMaterial();

  const root = new THREE.Group();
  scene.add(root);
  const veil = {
    color: 0xffffff,
    transparent: true,
    opacity: 0.04,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  };
  const shell = new THREE.MeshBasicMaterial(veil);
  const patchMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });

  let ready = false;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let spin = 0.7;
  let onScreen = true;

  new GLTFLoader().load(
    "assets/payload.glb",
    (gltf) => {
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      gltf.scene.position.sub(center);
      root.scale.setScalar(1.85 / Math.max(size.x, size.y, size.z));
      root.add(gltf.scene);

      let lid = null;
      gltf.scene.traverse((obj) => {
        if (!obj.isMesh) return;
        const name = obj.name || obj.parent?.name || "";
        obj.geometry.computeBoundingBox();
        const localCenter = obj.geometry.boundingBox.getCenter(new THREE.Vector3());
        const bounds = obj.geometry.boundingBox.getSize(new THREE.Vector3());
        const group = bucket(name, bounds, localCenter);
        if (group === "hide" || obj.geometry.attributes.position.count <= 4) {
          obj.visible = false;
          return;
        }
        obj.geometry.translate(-localCenter.x, -localCenter.y, -localCenter.z);
        obj.position.copy(localCenter);
        obj.frustumCulled = true;
        if (group === "tubes") {
          obj.material = new THREE.MeshBasicMaterial({ ...veil, opacity: 0.3 });
          obj.renderOrder = 3;
        } else if (group === "frame") {
          obj.material = frameMat;
          obj.renderOrder = 1;
        } else if (group === "lid") {
          obj.material = new THREE.MeshBasicMaterial(veil);
          obj.renderOrder = 2;
          lid = obj;
        } else {
          obj.material = shell;
          obj.renderOrder = 2;
        }
      });

      if (lid) {
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), patchMat);
        plate.rotation.x = -Math.PI / 2;
        plate.position.y = 0.36;
        plate.renderOrder = 5;
        lid.add(plate);
        fetch("patch.svg")
          .then((res) => res.text())
          .then((raw) => {
            const svg = raw.replaceAll("currentColor", "#ffffff");
            const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
            const img = new Image();
            img.onload = () => {
              const drawing = document.createElement("canvas");
              drawing.width = 1024;
              drawing.height = 1024;
              const ctx = drawing.getContext("2d");
              ctx.clearRect(0, 0, drawing.width, drawing.height);
              ctx.drawImage(img, 0, 0, drawing.width, drawing.height);
              const tex = new THREE.CanvasTexture(drawing);
              tex.colorSpace = THREE.SRGBColorSpace;
              tex.anisotropy = 4;
              patchMat.map = tex;
              patchMat.needsUpdate = true;
              URL.revokeObjectURL(url);
            };
            img.src = url;
          })
          .catch(() => {});
      }
      ready = true;
      canvas.closest(".hero-stage")?.classList.add("is-ready");
    }
  );

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  }

  function place() {
    const target = new THREE.Vector3(0, 0.12, 0);
    const dir = new THREE.Vector3(0.35, 0.55, 1.2);
    const v = THREE.MathUtils.degToRad(camera.fov);
    const h = 2 * Math.atan(Math.tan(v / 2) * Math.max(camera.aspect, 0.45));
    const span = 1.18;
    const dist = Math.max(span / Math.tan(v / 2), span / Math.tan(h / 2));
    camera.position.copy(target).add(dir.normalize().multiplyScalar(dist));
    camera.lookAt(target);
  }

  function frame() {
    requestAnimationFrame(frame);
    resize();
    if (!onScreen || canvas.clientHeight < 2) return;
    if (!reduced) spin += 0.004;
    root.rotation.y = spin;
    if (ready) place();
    renderer.render(scene, camera);
  }

  new IntersectionObserver(([entry]) => {
    if (entry.boundingClientRect.height < 2) return;
    onScreen = entry.isIntersecting;
  }).observe(canvas.closest(".hero") || canvas);

  resize();
  requestAnimationFrame(frame);
  window.addEventListener("resize", resize);
}
