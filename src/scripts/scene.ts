/*
  3D hero, drawn like a technical illustration on paper: pastel fills, ink
  edges. Four objects, one per long-term interest, each readable at a glance:
    Networking    — a small datacenter: two spine switches, four leaf switches,
                    a rack under each leaf, every leaf wired to every spine
    AI            — a layered neural network, adjacent layers fully connected
    Cybersecurity — a padlock inside a faint protective shell
    Research      — an open book, lines of text on its pages, two pages turning
  A backbone of curves joins them and carries packets. Scroll progress through
  the hero flies the camera from one object to the next.

  Colors come from tokens.css (read at runtime), so tokens stay the single source.
*/
import * as THREE from 'three';

type V = [number, number, number];

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// Soft round sprite for points (PointsMaterial draws squares otherwise).
function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.55, 'rgba(255,255,255,1)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/*
  Kit: material factory for one object. Every material remembers its base
  opacity, so the whole object can be faded in and out of focus together.
*/
function kit(dot: THREE.Texture, wash: string, ink: string) {
  const mats: THREE.Material[] = [];
  const keep = <M extends THREE.Material>(m: M, base: number) => { m.userData.base = base; mats.push(m); return m; };
  const line = (o = 0.9, color = ink) => keep(new THREE.LineBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false }), o);
  const fill = (o = 0.75, color = wash) => keep(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), o);
  const pts = (size: number, o = 1, color = ink) => keep(new THREE.PointsMaterial({ color, size, map: dot, transparent: true, opacity: o, depthWrite: false, alphaTest: 0.05 }), o);

  // A solid: pastel fill plus ink outline, like a drafted part.
  const solid = (geo: THREE.BufferGeometry, at: V, fillOpacity = 0.75, threshold = 20) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, fill(fillOpacity)));
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, threshold), line()));
    g.position.set(...at);
    return g;
  };
  const segments = (pairs: V[][], m: THREE.Material) =>
    new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pairs.flat(2), 3)), m);
  const points = (ps: V[], m: THREE.Material) =>
    new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ps.flat(), 3)), m);
  return { mats, ink, line, fill, pts, solid, segments, points };
}
type Kit = ReturnType<typeof kit>;

// --- The four objects (local coordinates, about 10 units across, front = +z) ---

function datacenter(k: Kit) {
  const g = new THREE.Group();
  const spines = [-2.6, 2.6], leaves = [-4.8, -1.6, 1.6, 4.8];
  spines.forEach((x) => g.add(k.solid(new THREE.BoxGeometry(3.4, 0.55, 1.3), [x, 4.2, 0])));
  leaves.forEach((x) => {
    g.add(k.solid(new THREE.BoxGeometry(2.4, 0.45, 1.1), [x, 1.2, 0]));
    g.add(k.solid(new THREE.BoxGeometry(1.6, 3.4, 1.3), [x, -2.6, 0], 0.6));
  });
  // Server units on each rack's front face.
  const units: V[][] = leaves.flatMap((x) => [1, 2, 3, 4, 5].map((j): V[] => [[x - 0.7, -4.3 + j * 0.57, 0.66], [x + 0.7, -4.3 + j * 0.57, 0.66]]));
  g.add(k.segments(units, k.line(0.7)));
  // Fabric: every leaf to every spine, each leaf down to its rack.
  const links: V[][] = [
    ...leaves.flatMap((x) => spines.map((s): V[] => [[x, 1.43, 0], [s, 3.92, 0]])),
    ...leaves.map((x): V[] => [[x, 0.97, 0], [x, -0.9, 0]]),
  ];
  g.add(k.segments(links, k.line(0.75)));
  g.add(k.points(links.flat(), k.pts(0.32)));
  return g;
}

function neuralNet(k: Kit) {
  const g = new THREE.Group();
  const layers = [3, 4, 4, 2].map((n, li) => {
    const x = -4.8 + li * 3.2, step = 1.25, off = ((n - 1) * step) / 2;
    const nodes: V[] = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) nodes.push([x, i * step - off, j * step - off]);
    // Faint plane behind each layer, so the layers read as layers.
    const plane = k.solid(new THREE.PlaneGeometry(n * step + 0.4, n * step + 0.4), [x, 0, 0], 0.22);
    plane.rotation.y = Math.PI / 2;
    g.add(plane);
    return nodes;
  });
  const links: V[][] = layers.slice(1).flatMap((to, i) => layers[i].flatMap((a) => to.map((b): V[] => [a, b])));
  g.add(k.segments(links, k.line(0.22)));
  g.add(k.points(layers.flat(), k.pts(0.62)));
  g.rotation.y = -0.35; // a three-quarter view shows depth in every layer
  return g;
}

function padlock(k: Kit) {
  const g = new THREE.Group();
  // Protective shell, kept faint: context, not subject.
  const shell = new THREE.IcosahedronGeometry(5.4, 1);
  const sp = shell.getAttribute('position');
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(shell), k.line(0.18)));
  g.add(k.points(Array.from({ length: sp.count }, (_, i): V => [sp.getX(i), sp.getY(i), sp.getZ(i)]), k.pts(0.28, 0.5)));

  g.add(k.solid(new THREE.BoxGeometry(3.6, 2.9, 1.4), [0, -1.3, 0], 0.85));
  // Shackle: two legs and a half-circle, as one tube.
  const r = 1.15, path: THREE.Vector3[] = [new THREE.Vector3(-r, 0.15, 0), new THREE.Vector3(-r, 0.9, 0)];
  for (let i = 0; i <= 16; i++) { const a = Math.PI - (i / 16) * Math.PI; path.push(new THREE.Vector3(Math.cos(a) * r, 0.9 + Math.sin(a) * r, 0)); }
  path.push(new THREE.Vector3(r, 0.9, 0), new THREE.Vector3(r, 0.15, 0));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path, false, 'catmullrom', 0.1), 64, 0.2, 10), k.fill(0.95, k.ink)));
  // Keyhole on the front face.
  const hole = new THREE.Shape();
  hole.absarc(0, 0.15, 0.28, 0, Math.PI * 2, false);
  const slot = new THREE.Shape();
  slot.moveTo(-0.14, 0.05); slot.lineTo(0.14, 0.05); slot.lineTo(0.22, -0.65); slot.lineTo(-0.22, -0.65); slot.closePath();
  const key = new THREE.Mesh(new THREE.ShapeGeometry([hole, slot]), k.fill(0.95, k.ink));
  key.position.set(0, -1.2, 0.71);
  g.add(key);
  return g;
}

function openBook(k: Kit) {
  const g = new THREE.Group();
  const W = 3.4, D = 4.6;
  // Page surface: rises from the spine and flattens toward the edge.
  const lift = (u: number) => 0.75 * (1 - (1 - u) ** 2);
  const page = (side: 1 | -1) => {
    const geo = new THREE.PlaneGeometry(W, D, 16, 1);
    geo.rotateX(-Math.PI / 2);
    const p = geo.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const u = (p.getX(i) + W / 2) / W; // 0 at spine, 1 at edge
      p.setXYZ(i, side * u * W, lift(u), p.getZ(i));
    }
    geo.computeVertexNormals();
    return geo;
  };
  [1, -1].forEach((s) => g.add(k.solid(page(s as 1 | -1), [0, 0, 0], 0.9, 35)));
  // Lines of text, following the page curve.
  const text: V[][] = [];
  [1, -1].forEach((s) => {
    for (let r = 0; r < 9; r++) {
      const z = -1.8 + r * 0.42, end = r === 8 ? 0.55 : 0.9;
      for (let i = 0; i < 6; i++) {
        const u0 = 0.12 + (i / 6) * (end - 0.12), u1 = 0.12 + ((i + 1) / 6) * (end - 0.12);
        text.push([[s * u0 * W, lift(u0) + 0.01, z], [s * u1 * W, lift(u1) + 0.01, z]]);
      }
    }
  });
  g.add(k.segments(text, k.line(0.55)));
  // Two pages mid-turn, outlined.
  const turning: V[][] = [70, 105].flatMap((deg) => {
    const a = (deg * Math.PI) / 180, tip: [number, number] = [Math.cos(a) * W, Math.sin(a) * W];
    return [[[0, 0, -D / 2], [tip[0], tip[1], -D / 2]], [[tip[0], tip[1], -D / 2], [tip[0], tip[1], D / 2]], [[tip[0], tip[1], D / 2], [0, 0, D / 2]]] as V[][];
  });
  g.add(k.segments(turning, k.line(0.6)));
  // Cover underneath.
  g.add(k.solid(new THREE.BoxGeometry(W * 2 + 0.4, 0.18, D + 0.3), [0, -0.12, 0], 0.7));
  g.rotation.x = 0.35; // tilt the open pages toward the viewer
  g.scale.setScalar(1.2);
  return g;
}

// --- Mount ---

export function mountScene(section: HTMLElement, canvas: HTMLCanvasElement) {
  const small = innerWidth < 768;

  // Probe first: three.js logs console errors when it cannot get a context.
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return false; // no WebGL: the static layout stays
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return false;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(new THREE.Color(token('--color-paper')), 30, 95);
  const camera = new THREE.PerspectiveCamera(small ? 62 : 42, 1, 0.1, 400);
  const dot = dotTexture();

  // Objects sit on a ring, a quarter turn apart, in tour order.
  const defs = [
    { wash: '--wash-blue', ink: '--wash-blue-ink', build: datacenter, angle: 200, y: 0, dist: 19, lift: 3 },
    { wash: '--wash-peach', ink: '--wash-peach-ink', build: neuralNet, angle: 290, y: 1, dist: 17, lift: 2.5 },
    { wash: '--wash-sage', ink: '--wash-sage-ink', build: padlock, angle: 20, y: 0, dist: 16, lift: 2 },
    { wash: '--wash-sand', ink: '--wash-sand-ink', build: openBook, angle: 110, y: -1, dist: 22, lift: 9 },
  ];
  const objects = defs.map((d) => {
    const a = (d.angle * Math.PI) / 180;
    const center = new THREE.Vector3(Math.cos(a) * 18, d.y, Math.sin(a) * 18);
    const out = center.clone().setY(0).normalize();
    const k = kit(dot, token(d.wash), token(d.ink));
    const holder = new THREE.Group();
    holder.position.copy(center);
    holder.rotation.y = Math.atan2(out.x, out.z); // face the object's front (+z) outward, toward its camera stop
    holder.add(d.build(k));
    scene.add(holder);
    const eye = center.clone().add(out.clone().multiplyScalar(d.dist + (small ? 6 : 0))).add(new THREE.Vector3(0, d.lift, 0));
    return { holder, mats: k.mats, center, eye, baseYaw: holder.rotation.y };
  });

  // Backbone: ring plus two cross links, arched upward.
  const pairs = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
  const curves = pairs.map(([a, b]) => {
    const p = objects[a].center, q = objects[b].center;
    const mid = p.clone().add(q).multiplyScalar(0.5 * 0.55).add(new THREE.Vector3(0, 8, 0));
    return new THREE.QuadraticBezierCurve3(p, mid, q);
  });
  const backbone = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(curves.flatMap((c) => { const s = c.getPoints(60); return s.slice(1).flatMap((v, i) => [s[i], v]); })),
    new THREE.LineDashedMaterial({ color: token('--color-line'), dashSize: 0.5, gapSize: 0.5, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  backbone.computeLineDistances();
  scene.add(backbone);

  // Packets: four per backbone curve, evenly spaced, moving along it.
  const perCurve = 4;
  const packetPos = new Float32Array(curves.length * perCurve * 3);
  const packets = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(packetPos, 3));
  scene.add(new THREE.Points(packets, new THREE.PointsMaterial({ color: token('--color-accent'), size: 0.65, map: dot, transparent: true, depthWrite: false, alphaTest: 0.05 })));
  const placePackets = (sec: number) => {
    const v = new THREE.Vector3();
    curves.forEach((c, ci) => {
      for (let n = 0; n < perCurve; n++) {
        const t = (sec * 0.06 * (ci % 2 ? 1 : 1.3) + n / perCurve) % 1;
        c.getPointAt(ci % 2 ? 1 - t : t, v);
        packetPos.set([v.x, v.y, v.z], (ci * perCurve + n) * 3);
      }
    });
    packets.getAttribute('position').needsUpdate = true;
  };

  // Camera tour: progress -> position and look-at target, holding at each object.
  const overview = { eye: new THREE.Vector3(0, small ? 36 : 24, small ? 64 : 48), look: new THREE.Vector3(0, -1, 0) };
  const far = { eye: new THREE.Vector3(0, 48, 76), look: new THREE.Vector3(0, 0, 0) };
  const stops: { p: number; eye: THREE.Vector3; look: THREE.Vector3 }[] = [
    { p: 0, ...overview }, { p: 0.1, ...overview },
    ...objects.flatMap((o, i) => [
      { p: 0.22 + i * 0.2, eye: o.eye, look: o.center },
      { p: 0.3 + i * 0.2, eye: o.eye, look: o.center },
    ]),
    { p: 1, ...far },
  ];
  const ease = (x: number) => x * x * (3 - 2 * x);
  const tour = (p: number, eye: THREE.Vector3, look: THREE.Vector3) => {
    let i = 0;
    while (i < stops.length - 2 && p > stops[i + 1].p) i++;
    const a = stops[i], b = stops[i + 1];
    const x = ease(THREE.MathUtils.clamp((p - a.p) / (b.p - a.p), 0, 1));
    eye.lerpVectors(a.eye, b.eye, x);
    look.lerpVectors(a.look, b.look, x);
  };
  // Which caption shows: 0 = intro, 1..4 = objects, 5 = none (leaving).
  const chapterAt = (p: number) => (p < 0.15 ? 0 : p < 0.95 ? Math.min(4, Math.floor((p - 0.15) / 0.2) + 1) : 5);

  const progress = () => {
    const r = section.getBoundingClientRect();
    const span = r.height - innerHeight;
    return span > 0 ? THREE.MathUtils.clamp(-r.top / span, 0, 1) : 0;
  };

  /*
    Keep each object clear of its caption: the caption sits at the lower left,
    so the rendered image is shifted right on wide screens and up on phones.
  */
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (w >= 1024) camera.setViewOffset(w, h, -w * 0.17, 0, w, h);
    else camera.setViewOffset(w, h, 0, h * 0.16, w, h);
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  const eye = new THREE.Vector3(), look = new THREE.Vector3();
  const goalEye = new THREE.Vector3(), goalLook = new THREE.Vector3();
  const pointer = new THREE.Vector2();
  addEventListener('pointermove', (e) => pointer.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5), { passive: true });

  const focusLevel = objects.map(() => 0.85);
  const frame = (time: number) => {
    const p = progress();
    const chapter = chapterAt(p);
    section.style.setProperty('--p', p.toFixed(4));
    if (section.dataset.chapter !== String(chapter)) section.dataset.chapter = String(chapter);

    tour(p, goalEye, goalLook);
    goalEye.x += pointer.x * 2;
    goalEye.y -= pointer.y * 1.2;
    eye.lerp(goalEye, 0.08); // damping: the camera glides instead of jumping with each wheel tick
    look.lerp(goalLook, 0.08);
    camera.position.copy(eye);
    camera.lookAt(look);

    const sec = time / 1000;
    objects.forEach((o, i) => {
      const target = chapter === 0 || chapter === 5 ? 0.85 : chapter === i + 1 ? 1 : 0.2;
      focusLevel[i] += (target - focusLevel[i]) * 0.08;
      o.mats.forEach((m) => { m.opacity = m.userData.base * focusLevel[i]; });
      o.holder.rotation.y = o.baseYaw + Math.sin(sec * 0.35 + i) * 0.18; // gentle sway, never far from facing the camera
    });

    placePackets(sec);
    renderer.render(scene, camera);
  };

  tour(0, eye, look);
  let running = false, raf = 0;
  const loop = (t: number) => { frame(t); raf = requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !running) { running = true; raf = requestAnimationFrame(loop); }
    else if (!e.isIntersecting && running) { running = false; cancelAnimationFrame(raf); }
  }).observe(section);
  return true;
}
