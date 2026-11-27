(() => {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('js');

  const nav = document.querySelector('.nav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  const vids = document.querySelectorAll('video[muted]');
  const vio = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting && !still) v.play().catch(() => {}); else v.pause();
  }), { threshold: 0.35 });
  vids.forEach((v) => { v.removeAttribute('autoplay'); vio.observe(v); });

  const reel = document.querySelector('.hero-reel video');
  reel.addEventListener('loadedmetadata', () => { if (reel.muted && reel.currentTime < 2.7) reel.currentTime = 2.7; }, { once: true });
  const sound = document.querySelector('[data-sound]');
  sound.addEventListener('click', () => {
    const on = sound.getAttribute('aria-pressed') !== 'true';
    sound.setAttribute('aria-pressed', String(on));
    sound.textContent = on ? 'Zet het geluid uit' : 'Speel de reel met geluid';
    reel.muted = !on;
    if (on) { reel.currentTime = 0; reel.play().catch(() => {}); reel.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); }
  });

  document.querySelectorAll('.proj').forEach((p) => {
    const frame = p.querySelector('.frame');
    p.querySelectorAll('.th').forEach((t) => t.addEventListener('click', () => {
      p.querySelectorAll('.th').forEach((o) => { o.classList.toggle('on', o === t); o.setAttribute('aria-pressed', String(o === t)); });
      const label = t.querySelector('span').textContent;
      let el;
      if (t.dataset.kind === 'video') {
        el = Object.assign(document.createElement('video'), { src: t.dataset.src, poster: t.dataset.poster, muted: true, loop: true, playsInline: true, autoplay: !still });
        el.setAttribute('aria-label', label);
      } else {
        el = Object.assign(document.createElement('img'), { src: t.dataset.src, alt: label });
      }
      const old = frame.firstElementChild; if (old.tagName === 'VIDEO') { vio.unobserve(old); old.pause(); }
      frame.replaceChildren(el);
      if (el.tagName === 'VIDEO') vio.observe(el);
    }));
  });

  if (!still) {
    const targets = document.querySelectorAll('.sec-head, .index-list li, .proj-head, .proj-media, .proj-text, .card, .loops figure, .reels figure, .groups dl, .about-in > *');
    targets.forEach((t) => t.classList.add('rv'));
    const rio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    targets.forEach((t) => rio.observe(t));
  }
})();
