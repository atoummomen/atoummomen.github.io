/*
  3D hero: a network of four clusters, one per long-term interest.
    Networking    — spine-leaf fabric (every leaf to every spine, hosts under leaves)
    AI            — neural sphere (nodes on a sphere, each linked to its nearest neighbours)
    Cybersecurity — a protective shell (icosahedron) around a small core
    Research      — a double helix
  A backbone of curves joins the clusters; packets ride it continuously.
  Scroll progress through the hero drives the camera from cluster to cluster.

  Colors come from tokens.css (read at runtime), so tokens stay the single source.
*/
import * as THREE from 'three';

type V = [number, number, number];

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// Deterministic randomness so the scene looks the same on every visit.
function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Soft round sprite for points (PointsMaterial draws squares otherwise).
function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.35, 'rgba(255,255,255,0.9)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function nearestLinks(nodes: V[], k: number): number[][] {
  const out: number[][] = [];
  nodes.forEach((a, i) => {
    nodes
      .map((b, j) => ({ j, d: (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 }))
      .filter((x) => x.j > i)
      .sort((x, y) => x.d - y.d)
      .slice(0, k)
      .forEach((x) => out.push([i, x.j]));
  });
  return out;
}

// --- Cluster shapes (local coordinates, roughly radius 5) ---

function fabric(): [V[], number[][]] {
  const spines: V[] = [-4.5, -1.5, 1.5, 4.5].map((x) => [x, 4, 0]);
  const leaves: V[] = [-1.6, 1.6].flatMap((z) => [-4.5, -1.5, 1.5, 4.5].map((x): V => [x, 0, z]));
  const hosts: V[] = leaves.flatMap(([x, , z]) => [-0.7, 0, 0.7].map((d): V => [x + d, -3.2, z * 1.6]));
  const nodes = [...spines, ...leaves, ...hosts];
  const links: number[][] = [];
  leaves.forEach((_, l) => spines.forEach((_, s) => links.push([4 + l, s])));
  leaves.forEach((_, l) => [0, 1, 2].forEach((h) => links.push([4 + l, 12 + l * 3 + h])));
  return [nodes, links];
}

function neural(n: number): [V[], number[][]] {
  const nodes: V[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), t = golden * i;
    nodes.push([Math.cos(t) * r * 4.6, y * 4.6, Math.sin(t) * r * 4.6]);
  }
  const rand = rng(11);
  for (let i = 0; i < n / 5; i++) nodes.push([(rand() - 0.5) * 5, (rand() - 0.5) * 5, (rand() - 0.5) * 5]);
  return [nodes, nearestLinks(nodes, 3)];
}

function shell(): [V[], number[][]] {
  const geo = new THREE.IcosahedronGeometry(5, 1);
  const pos = geo.getAttribute('position');
  const nodes: V[] = [];
  const key = (v: V) => v.map((n) => n.toFixed(3)).join(',');
  const index = new Map<string, number>();
  const idx = (i: number) => {
    const v: V = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const k = key(v);
    if (!index.has(k)) { index.set(k, nodes.length); nodes.push(v); }
    return index.get(k)!;
  };
  const links: number[][] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const [a, b, c] = [idx(i), idx(i + 1), idx(i + 2)];
    links.push([a, b], [b, c], [c, a]);
  }
  // Protected core inside the shell.
  const rand = rng(23), base = nodes.length;
  for (let i = 0; i < 14; i++) nodes.push([(rand() - 0.5) * 3.2, (rand() - 0.5) * 3.2, (rand() - 0.5) * 3.2]);
  nearestLinks(nodes.slice(base), 2).forEach(([a, b]) => links.push([base + a, base + b]));
  geo.dispose();
  return [nodes, links];
}

function helix(n: number): [V[], number[][]] {
  const nodes: V[] = [];
  const links: number[][] = [];
  for (let s = 0; s < 2; s++) {
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 4 + s * Math.PI;
      nodes.push([Math.cos(t) * 2.6, (i / n) * 11 - 5.5, Math.sin(t) * 2.6]);
      if (i > 0) links.push([s * n + i - 1, s * n + i]);
    }
  }
  for (let i = 0; i < n; i += 2) links.push([i, n + i]); // rungs
  return [nodes, links];
}

// --- Mount ---

export function mountScene(section: HTMLElement, canvas: HTMLCanvasElement, tags: HTMLElement[]) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = innerWidth < 768;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return false; // no WebGL: the static layout stays
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));

  const stage = new THREE.Color(token('--color-stage'));
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(stage, 0.017);
  const camera = new THREE.PerspectiveCamera(small ? 64 : 46, 1, 0.1, 400);
  const dot = dotTexture();

  // Clusters sit on a ring, a quarter turn apart, in tour order.
  const defs = [
    { color: token('--wash-blue'), shape: fabric(), angle: 200, y: 0, dist: 18 },
    { color: token('--wash-peach'), shape: neural(small ? 70 : 120), angle: 290, y: 2, dist: 12.5 },
    { color: token('--wash-sage'), shape: shell(), angle: 20, y: 0, dist: 13 },
    { color: token('--wash-sand'), shape: helix(small ? 26 : 36), angle: 110, y: -1, dist: 13 },
  ];
  const clusters = defs.map((d, i) => {
    const a = (d.angle * Math.PI) / 180;
    const center = new THREE.Vector3(Math.cos(a) * 17, d.y, Math.sin(a) * 17);
    const [nodes, links] = d.shape;
    const group = new THREE.Group();
    group.position.copy(center);
    group.rotation.y = i * 0.7;

    const pts = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(nodes.flat(), 3));
    const pm = new THREE.PointsMaterial({ color: d.color, size: 0.55, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    group.add(new THREE.Points(pts, pm));

    const seg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(links.flatMap(([p, q]) => [...nodes[p], ...nodes[q]]), 3));
    const lm = new THREE.LineBasicMaterial({ color: d.color, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
    group.add(new THREE.LineSegments(seg, lm));

    scene.add(group);
    // Camera stop: outside the ring looking in, so the rest of the network sits behind the cluster.
    const out = center.clone().setY(0).normalize();
    const eye = center.clone().add(out.multiplyScalar(d.dist + (small ? 3 : 0))).add(new THREE.Vector3(0, 2.6, 0));
    return { group, pm, lm, center, eye };
  });

  // Backbone: ring plus two cross links, arched upward.
  const accent = new THREE.Color(token('--color-accent-on-stage'));
  const pairs = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
  const curves = pairs.map(([a, b]) => {
    const p = clusters[a].center, q = clusters[b].center;
    const mid = p.clone().add(q).multiplyScalar(0.5).multiplyScalar(0.55).add(new THREE.Vector3(0, 7, 0));
    return new THREE.QuadraticBezierCurve3(p, mid, q);
  });
  const backbone = new THREE.BufferGeometry().setFromPoints(curves.flatMap((c) => {
    const s = c.getPoints(60);
    return s.slice(1).flatMap((v, i) => [s[i], v]);
  }));
  scene.add(new THREE.LineSegments(backbone, new THREE.LineBasicMaterial({ color: token('--color-on-stage-muted'), transparent: true, opacity: 0.22, depthWrite: false })));

  // Packets: four per backbone curve, evenly spaced, moving along it.
  const perCurve = 4;
  const packetPos = new Float32Array(curves.length * perCurve * 3);
  const packets = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(packetPos, 3));
  scene.add(new THREE.Points(packets, new THREE.PointsMaterial({ color: accent, size: 0.9, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  const placePackets = (time: number) => {
    const v = new THREE.Vector3();
    curves.forEach((c, ci) => {
      for (let k = 0; k < perCurve; k++) {
        const t = (time * 0.07 * (ci % 2 ? 1 : 1.3) + k / perCurve) % 1;
        c.getPointAt(ci % 2 ? 1 - t : t, v);
        packetPos.set([v.x, v.y, v.z], (ci * perCurve + k) * 3);
      }
    });
    packets.getAttribute('position').needsUpdate = true;
  };

  // Dust: depth cue far behind and around the network.
  const rand = rng(5);
  const dust = new Float32Array((small ? 400 : 900) * 3).map((_, i) => (rand() - 0.5) * (i % 3 === 1 ? 70 : 150));
  scene.add(new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dust, 3)),
    new THREE.PointsMaterial({ color: token('--color-on-stage-muted'), size: 0.18, map: dot, transparent: true, opacity: 0.55, depthWrite: false }),
  ));

  // Camera tour: progress -> position and look-at target, holding at each cluster.
  const overview = { eye: new THREE.Vector3(0, small ? 34 : 24, small ? 62 : 50), look: new THREE.Vector3(0, -1, 0) };
  const far = { eye: new THREE.Vector3(0, 44, 72), look: new THREE.Vector3(0, 0, 0) };
  const stops: { p: number; eye: THREE.Vector3; look: THREE.Vector3 }[] = [
    { p: 0, ...overview }, { p: 0.1, ...overview },
    ...clusters.flatMap((c, i) => [
      { p: 0.22 + i * 0.2, eye: c.eye, look: c.center },
      { p: 0.3 + i * 0.2, eye: c.eye, look: c.center },
    ]),
    { p: 1, ...far },
  ];
  const ease = (k: number) => k * k * (3 - 2 * k);
  const tour = (p: number, eye: THREE.Vector3, look: THREE.Vector3) => {
    let i = 0;
    while (i < stops.length - 2 && p > stops[i + 1].p) i++;
    const a = stops[i], b = stops[i + 1];
    const k = ease(THREE.MathUtils.clamp((p - a.p) / (b.p - a.p), 0, 1));
    eye.lerpVectors(a.eye, b.eye, k);
    look.lerpVectors(a.look, b.look, k);
  };
  // Which chapter caption shows: 0 = intro, 1..4 = clusters, 5 = none (leaving).
  const chapterAt = (p: number) => (p < 0.15 ? 0 : p < 0.95 ? Math.min(4, Math.floor((p - 0.15) / 0.2) + 1) : 5);

  const progress = () => {
    const r = section.getBoundingClientRect();
    const span = r.height - innerHeight;
    return span > 0 ? THREE.MathUtils.clamp(-r.top / span, 0, 1) : 0;
  };

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  const eye = new THREE.Vector3(), look = new THREE.Vector3();
  const goalEye = new THREE.Vector3(), goalLook = new THREE.Vector3();
  const pointer = new THREE.Vector2();
  addEventListener('pointermove', (e) => pointer.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5), { passive: true });

  const projected = new THREE.Vector3();
  const frame = (time: number, live: boolean) => {
    const p = live ? progress() : 0;
    const chapter = live ? chapterAt(p) : 0;
    section.style.setProperty('--p', p.toFixed(4));
    if (section.dataset.chapter !== String(chapter)) section.dataset.chapter = String(chapter);

    tour(p, goalEye, goalLook);
    if (live) {
      goalEye.x += pointer.x * 2.2;
      goalEye.y -= pointer.y * 1.4;
      eye.lerp(goalEye, 0.08);   // damping: the camera glides instead of jumping with each wheel tick
      look.lerp(goalLook, 0.08);
    } else {
      eye.copy(goalEye); look.copy(goalLook);
    }
    camera.position.copy(eye);
    camera.lookAt(look);

    clusters.forEach((c, i) => {
      const focus = chapter === 0 || chapter === 5 ? 0.75 : chapter === i + 1 ? 1 : 0.25;
      c.pm.opacity += (focus - c.pm.opacity) * 0.08;
      c.lm.opacity += (focus * 0.45 - c.lm.opacity) * 0.08;
      if (live) c.group.rotation.y += 0.0012;

      // Floating tag: follow the cluster's projected screen position.
      projected.copy(c.center).add(new THREE.Vector3(0, 6.5, 0)).project(camera);
      const tag = tags[i];
      if (tag) {
        const visible = projected.z < 1 && Math.abs(projected.x) < 1.1 && Math.abs(projected.y) < 1.1;
        tag.style.transform = `translate(${((projected.x + 1) / 2) * canvas.clientWidth}px, ${((1 - projected.y) / 2) * canvas.clientHeight}px)`;
        tag.style.opacity = visible ? String(Math.min(1, c.pm.opacity * 1.3)) : '0';
      }
    });

    placePackets(live ? time / 1000 : 0.3);
    renderer.render(scene, camera);
  };

  if (reduce) {
    // Reduced motion: one still frame of the whole network, redrawn only on resize.
    frame(0, false);
    new ResizeObserver(() => frame(0, false)).observe(canvas);
    return true;
  }

  tour(0, eye, look);
  let running = false, raf = 0;
  const loop = (t: number) => { frame(t, true); raf = requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !running) { running = true; raf = requestAnimationFrame(loop); }
    else if (!e.isIntersecting && running) { running = false; cancelAnimationFrame(raf); }
  }).observe(section);
  return true;
}
