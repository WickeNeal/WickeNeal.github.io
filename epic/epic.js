import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const { gsap, ScrollTrigger, SplitText, Lenis } = window;
gsap.registerPlugin(ScrollTrigger, SplitText);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 900px)').matches;
const root = document.documentElement;

let lenis = null;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
const goTo = (hash) => {
  const el = document.querySelector(hash);
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { duration: 1.6 }); else el.scrollIntoView();
};
document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const h = a.getAttribute('href');
  if (h.length > 1 && document.querySelector(h)) { e.preventDefault(); goTo(h); history.replaceState(null, '', h); }
}));

/* ---------- the wall ---------- */
const hasGL = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
if (reduce || !hasGL()) root.classList.add('no-gl'); else initWall();

function initWall() {
  const canvas = document.querySelector('.gl');
  const sticky = document.querySelector('.hero-sticky');
  const label = document.querySelector('.hero-label');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const BG = 0x060807;
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 10, 34);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(small ? 62 : 45, 1, 0.1, 100);

  const byName = Object.fromEntries(window.WALL.map((w) => [w[0], w]));
  const layout = [
    ['corvane', 'claude-os', 'leadflow', 'studio', 'bijzaak', 'pluk', 'knights'],
    ['loop-atelier-swiss', 'loop-halo-aurora', 'loop-moss-kinetic', 'portfolio-scroll-desktop', 'loop-relay-dark', 'loop-stack-fan', 'loop-tally-bento'],
  ];
  const R = 10, SW = 3.2, SH = 2.0, GAP = 0.28, Y0 = 1.4;
  const dTheta = (SW + GAP) / R;
  const loader = new THREE.TextureLoader();
  const screens = [];
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0c0d0c, metalness: 0.9, roughness: 0.3 });
  layout.forEach((row, r) => row.forEach((name, c) => {
    const w = byName[name];
    const theta = (c - 3) * dTheta;
    const y = Y0 + r * (SH + GAP);
    const group = new THREE.Group();
    group.position.set(R * Math.sin(theta), y, -R * Math.cos(theta));
    group.lookAt(0, y, 0);
    const still = loader.load('../tex/' + name + '.jpg');
    still.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: still, toneMapped: false, color: 0xc4c4c4 });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), mat);
    screen.userData = { href: '#' + w[1], label: w[2] };
    const frame = new THREE.Mesh(new THREE.BoxGeometry(SW + 0.12, SH + 0.12, 0.08), frameMat);
    frame.position.z = -0.05;
    group.add(frame, screen);
    scene.add(group);
    const useVideo = !small || r === 0;
    let video = null;
    if (useVideo) {
      video = Object.assign(document.createElement('video'), { src: '../tex/' + name + '.mp4', muted: true, loop: true, playsInline: true, preload: 'auto' });
      video.setAttribute('muted', '');
      video.addEventListener('playing', () => {
        const vt = new THREE.VideoTexture(video);
        vt.colorSpace = THREE.SRGBColorSpace;
        mat.map = vt; mat.needsUpdate = true;
      }, { once: true });
    }
    screens.push({ screen, group, video });
  }));

  let floorReflector = null;
  if (!small) {
    floorReflector = new Reflector(new THREE.PlaneGeometry(80, 80), { textureWidth: innerWidth * 0.5, textureHeight: innerHeight * 0.5, color: 0x8a8a8a });
    floorReflector.rotation.x = -Math.PI / 2;
    scene.add(floorReflector);
    const tint = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: BG, transparent: true, opacity: 0.8 }));
    tint.rotation.x = -Math.PI / 2; tint.position.y = 0.003;
    scene.add(tint);
  } else {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: 0x040504 }));
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
  }
  scene.add(new THREE.AmbientLight(0xffffff, 0.15));

  const N = small ? 250 : 700;
  const pts = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pts[i * 3] = (Math.random() - 0.5) * 30; pts[i * 3 + 1] = Math.random() * 8; pts[i * 3 + 2] = -Math.random() * 14 + 6; }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xc6f19d, size: 0.035, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  let composer = null, bloom = null;
  if (!small) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.5, 0.86);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  const zEnd = -R + (small ? 1.25 : 1.85);
  const posCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 2.2, small ? 12 : 9.5),
    new THREE.Vector3(-3.6, 2.2, 0.5),
    new THREE.Vector3(3.4, 2.5, -2.5),
    new THREE.Vector3(0.6, 1.6, -5.5),
    new THREE.Vector3(0, Y0, zEnd),
  ]);
  const lookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 3.6, -10),
    new THREE.Vector3(-6.5, 2.2, -7.5),
    new THREE.Vector3(6.5, 2.6, -7.5),
    new THREE.Vector3(0, 1.6, -10),
    new THREE.Vector3(0, Y0, -R),
  ]);
  const state = { t: 0, mx: 0, my: 0, tx: 0, ty: 0 };
  const look = new THREE.Vector3();

  const resize = () => {
    const w = sticky.clientWidth, h = sticky.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (composer) { composer.setSize(w, h); bloom.setSize(w, h); }
  };
  addEventListener('resize', resize); resize();

  ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom bottom', scrub: 1.2, onUpdate: (s) => { state.t = s.progress; } });
  gsap.to('.hero-copy', { opacity: 0, y: -80, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: '18% top', scrub: true } });
  gsap.to('.hero-hint', { opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: '10% top', scrub: true } });
  gsap.fromTo(canvas, { opacity: 1 }, { opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: '90% bottom', end: 'bottom bottom', scrub: true } });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let hovered = null;
  const pick = (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(screens.map((s) => s.screen))[0]?.object || null;
  };
  sticky.addEventListener('pointermove', (e) => {
    state.tx = (e.clientX / innerWidth - 0.5); state.ty = (e.clientY / innerHeight - 0.5);
    const hit = pick(e);
    if (hit !== hovered) {
      if (hovered) gsap.to(hovered.scale, { x: 1, y: 1, duration: 0.4 });
      hovered = hit;
      if (hit) gsap.to(hit.scale, { x: 1.04, y: 1.04, duration: 0.4 });
    }
    sticky.style.cursor = hit ? 'pointer' : '';
    label.style.opacity = hit ? 1 : 0;
    if (hit) { label.textContent = hit.userData.label + '  →'; label.style.left = e.clientX + 'px'; label.style.top = e.clientY + 'px'; }
  });
  sticky.addEventListener('click', (e) => { if (e.target.closest('a,button')) return; const hit = pick(e); if (hit) goTo(hit.userData.href); });

  let running = false;
  const clock = new THREE.Clock();
  const frame = () => {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    state.mx += (state.tx - state.mx) * 0.05; state.my += (state.ty - state.my) * 0.05;
    const t = state.t;
    posCurve.getPointAt(t, camera.position);
    lookCurve.getPointAt(t, look);
    const k = 1 - t;
    camera.position.x += state.mx * 0.8 * k; camera.position.y -= state.my * 0.4 * k;
    camera.lookAt(look);
    const p = dust.geometry.attributes.position;
    for (let i = 0; i < N; i++) { let y = p.getY(i) + dt * 0.12; if (y > 8) y = 0; p.setY(i, y); }
    p.needsUpdate = true;
    if (composer) composer.render(); else renderer.render(scene, camera);
    requestAnimationFrame(frame);
  };
  new IntersectionObserver(([en]) => {
    running = en.isIntersecting;
    screens.forEach((s) => { if (!s.video) return; if (running) s.video.play().catch(() => {}); else s.video.pause(); });
    if (running) { clock.getDelta(); requestAnimationFrame(frame); }
  }).observe(document.querySelector('.hero'));
}

/* ---------- chapters ---------- */
const mm = gsap.matchMedia();
mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', () => {
  document.querySelectorAll('.ch').forEach((ch) => {
    const media = ch.querySelector('.ch-media');
    const text = ch.querySelector('.ch-text');
    const split = new SplitText(ch.querySelector('.ch-title'), { type: 'words,chars', wordsClass: 'w', mask: 'chars' });
    const end = () => {
      const W = innerWidth, H = innerHeight, mw = W * 0.56, mh = Math.min(mw * 0.625, H * 0.74);
      return { left: W - mw - Math.max(20, W * 0.04), top: (H - mh) / 2, width: mw, height: mh, borderRadius: 14 };
    };
    const tl = gsap.timeline({ scrollTrigger: { trigger: ch, start: 'top top', end: '+=130%', pin: true, scrub: 0.8, invalidateOnRefresh: true } });
    tl.fromTo(media, { left: 0, top: 0, width: () => innerWidth, height: () => innerHeight, borderRadius: 0 },
      { left: () => end().left, top: () => end().top, width: () => end().width, height: () => end().height, borderRadius: 14, ease: 'power2.inOut', duration: 1 })
      .from(split.chars, { yPercent: 115, stagger: 0.025, duration: 0.45, ease: 'power3.out' }, 0.5)
      .from(text.querySelectorAll('.ch-tag,.ch-line,.ch-body,.ch-stack,.ch-thumbs'), { opacity: 0, y: 30, stagger: 0.06, duration: 0.35 }, 0.6)
      .to({}, { duration: 0.35 });
    return () => split.revert();
  });
  gsap.utils.toArray('.sec-title,.contact-title').forEach((el) => {
    const s = new SplitText(el, { type: 'lines,chars', mask: 'lines' });
    gsap.from(s.chars, { yPercent: 110, stagger: 0.012, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
  });
  gsap.utils.toArray('.card,.loop,.reels figure,.grp').forEach((el) => {
    gsap.from(el, { y: 70, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 95%', once: true } });
  });
});

/* ---------- viewers ---------- */
document.querySelectorAll('.ch').forEach((ch) => {
  const box = ch.querySelector('.ch-media');
  const name = ch.querySelector('.ch-title').textContent;
  ch.querySelectorAll('.th').forEach((t) => t.addEventListener('click', () => {
    ch.querySelectorAll('.th').forEach((o) => { o.classList.toggle('on', o === t); o.setAttribute('aria-pressed', String(o === t)); });
    let el;
    if (t.dataset.kind === 'video') {
      el = Object.assign(document.createElement('video'), { src: t.dataset.src, poster: t.dataset.poster, muted: true, loop: true, playsInline: true });
      el.setAttribute('aria-label', name);
      if (!reduce) el.play().catch(() => {});
    } else { el = document.createElement('img'); el.src = t.dataset.src; el.alt = name + ' screen'; }
    box.replaceChildren(el);
  }));
});
const vio = new IntersectionObserver((es) => es.forEach((e) => {
  const v = e.target.tagName === 'VIDEO' ? e.target : e.target.querySelector('video');
  if (!v) return;
  if (e.isIntersecting && !reduce) v.play().catch(() => {}); else v.pause();
}), { threshold: 0.25 });
document.querySelectorAll('.ch-media,.loop video,.reels figure:not(:first-child) video').forEach((el) => vio.observe(el));

/* ---------- marquee ---------- */
if (!reduce) {
  const rows = [...document.querySelectorAll('.mq-row')];
  rows.forEach((r) => { r.innerHTML += r.innerHTML; });
  const tw = rows.map((r, i) => gsap.fromTo(r, { xPercent: i ? -50 : 0 }, { xPercent: i ? 0 : -50, duration: 40, ease: 'none', repeat: -1 }));
  ScrollTrigger.create({ trigger: '.tools', start: 'top bottom', end: 'bottom top', onUpdate: (s) => {
    const v = 1 + Math.min(Math.abs(s.getVelocity()) / 250, 6);
    tw.forEach((t) => gsap.to(t, { timeScale: v * (s.direction < 0 ? -1 : 1), duration: 0.25, overwrite: true, onComplete: () => gsap.to(t, { timeScale: 1, duration: 1.2 }) }));
  } });
}

/* ---------- reel ---------- */
const reelBtn = document.querySelector('[data-reel]');
const dlg = document.querySelector('.reel-dlg');
fetch('../media/showreel.mp4', { method: 'HEAD' }).then((r) => { if (r.ok) reelBtn.hidden = false; }).catch(() => {});
reelBtn.addEventListener('click', () => { dlg.showModal(); const v = dlg.querySelector('video'); v.currentTime = 0; v.play().catch(() => {}); lenis?.stop(); });
dlg.addEventListener('close', () => { dlg.querySelector('video').pause(); lenis?.start(); });
dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());

const navEl = document.querySelector('.nav');
ScrollTrigger.create({ start: () => innerHeight * 3.2, onToggle: (s) => navEl.classList.toggle('solid', s.isActive) });
