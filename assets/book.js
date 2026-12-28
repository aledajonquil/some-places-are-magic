/* Page turning and zoom for "Some Places are Magic".
   Without JavaScript every page is simply shown one after another. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const stage = $('.stage');
  const pages = [...document.querySelectorAll('.page')];
  const words = [...document.querySelectorAll('.words')];
  const prev = $('#prev'), next = $('#next'), first = $('#first'), zoomBtn = $('#zoom'), folio = $('#folio');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const last = pages.length - 1;
  let at = 0, goal = 0, turning = null, ticket = 0;

  document.documentElement.classList.add('js');

  const fromHash = () => Math.max(0, pages.findIndex(p => '#' + p.id === location.hash));
  const warm = i => { const im = pages[i] && $('img', pages[i]); if (im) im.loading = 'eager'; return im; };

  function show(i) {
    at = i;
    pages.forEach((p, n) => { p.hidden = n !== i; });
    words.forEach(w => { w.hidden = w.dataset.page !== pages[i].id; });
    folio.textContent = pages[i].dataset.label;
    prev.setAttribute('aria-disabled', i === 0);
    first.setAttribute('aria-disabled', i === 0);
    next.setAttribute('aria-disabled', i === last);
    zoomBtn.setAttribute('aria-disabled', !$('img', pages[i]));
    warm(i + 1); warm(i - 1);
  }

  // Half of a page (left or right), used as one side of the turning leaf.
  function half(page, side) {
    const box = document.createElement('div');
    box.className = 'half ' + side;
    const copy = page.cloneNode(true);
    copy.hidden = false;
    copy.removeAttribute('id');
    copy.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
    box.append(copy);
    return box;
  }

  async function go(i) {
    i = Math.min(last, Math.max(0, i));
    if (i === goal) return;
    goal = i; // may run ahead of `at` while a photo is loading
    const mine = ++ticket;
    if (turning) turning();
    const img = warm(i);
    const atMost = (ms, p) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
    if (img && !img.complete) await atMost(4000, new Promise(r => { img.onload = img.onerror = r; }));
    if (img) await atMost(300, img.decode().catch(() => {}));
    if (mine !== ticket) return;

    if (i === at) return;
    const from = pages[at], to = pages[i], ahead = i > at;
    show(i);
    history.replaceState(null, '', i ? '#' + to.id : location.pathname + location.search);
    if (calm.matches || !stage.animate) return;

    const [still, moving] = ahead ? ['left', 'right'] : ['right', 'left'];
    const layer = document.createElement('div');
    layer.className = 'turn';
    layer.setAttribute('aria-hidden', 'true');
    layer.inert = true;
    const rest = half(from, still);
    const leaf = document.createElement('div');
    leaf.className = 'leaf ' + moving;
    const front = half(from, moving), back = half(to, still);
    front.classList.add('front'); back.classList.add('back');
    leaf.append(front, back);
    layer.append(rest, leaf);
    stage.append(layer);

    const end = ahead ? -180 : 180;
    const timing = { duration: 950, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' };
    leaf.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${end}deg)` }], timing);
    // A timer rather than onfinish, which never fires in a background tab.
    const done = () => { layer.remove(); if (turning === done) turning = null; };
    turning = done;
    setTimeout(done, timing.duration);
  }

  prev.onclick = () => go(goal - 1);
  next.onclick = () => go(goal + 1);
  first.onclick = () => go(0);
  addEventListener('hashchange', () => go(fromHash()));

  /* ---------- Zoom ---------- */
  const glass = $('#glass'), view = $('.glass-view'), big = $('#glass-img');
  const fingers = new Map();
  let fit = { w: 1, h: 1 }, s = 1, x = 0, y = 0, max = 4, pinch = null, travelled = 0;

  const draw = () => {
    const mx = Math.max(0, (fit.w * s - view.clientWidth) / 2), my = Math.max(0, (fit.h * s - view.clientHeight) / 2);
    x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y));
    big.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) scale(${s})`;
    $('#glass-out').setAttribute('aria-disabled', s <= 1);
    $('#glass-in').setAttribute('aria-disabled', s >= max);
  };
  // Zoom to a scale while keeping the point under (px, py) where it is.
  const zoomTo = (to, px = innerWidth / 2, py = innerHeight / 2) => {
    to = Math.min(max, Math.max(1, to));
    const r = view.getBoundingClientRect(), cx = px - r.left - r.width / 2, cy = py - r.top - r.height / 2;
    x = cx - (cx - x) * to / s; y = cy - (cy - y) * to / s; s = to;
    draw();
  };
  const measure = () => {
    const ratio = 4 / 3, w = Math.min(view.clientWidth, view.clientHeight * ratio);
    fit = { w, h: w / ratio };
    max = Math.min(10, Math.max(3, (big.dataset.full || 4000) / w));
    big.style.width = w + 'px'; big.style.height = fit.h + 'px';
  };

  function openGlass(fx = .5, fy = .5) {
    const img = $('img', pages[at]);
    if (!img) return;
    big.alt = img.alt;
    big.dataset.full = img.dataset.fullWidth;
    big.src = img.currentSrc || img.src;
    const full = new Image();
    full.src = img.dataset.full;
    full.decode().then(() => { if (glass.open && big.alt === img.alt) big.src = full.src; }).catch(() => {});
    glass.showModal();
    measure();
    s = Math.min(max, 2);
    x = (.5 - fx) * fit.w * s; y = (.5 - fy) * fit.h * s;
    draw();
  }
  zoomBtn.onclick = () => openGlass();
  $('#glass-in').onclick = () => zoomTo(s * 1.5);
  $('#glass-out').onclick = () => zoomTo(s / 1.5);
  $('#glass-close').onclick = () => glass.close();
  glass.addEventListener('close', () => { fingers.clear(); pinch = null; });
  addEventListener('resize', () => { if (glass.open) { measure(); zoomTo(s); } });

  view.addEventListener('wheel', e => { e.preventDefault(); zoomTo(s * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .002)), e.clientX, e.clientY); }, { passive: false });
  view.addEventListener('dblclick', e => zoomTo(s > 1.05 ? 1 : 3, e.clientX, e.clientY));
  view.addEventListener('pointerdown', e => { view.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e); pinch = null; });
  view.addEventListener('pointermove', e => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    fingers.set(e.pointerId, e);
    if (fingers.size === 1) { x += e.clientX - was.clientX; y += e.clientY - was.clientY; draw(); return; }
    const [a, b] = [...fingers.values()];
    const now = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
    if (pinch) { x += now.x - pinch.x; y += now.y - pinch.y; zoomTo(s * now.d / pinch.d, now.x, now.y); }
    pinch = now;
  });
  const lift = e => { fingers.delete(e.pointerId); pinch = null; };
  view.addEventListener('pointerup', lift);
  view.addEventListener('pointercancel', lift);

  /* ---------- Keyboard, swipe, and clicking a page to zoom ---------- */
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (glass.open) {
      const pan = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] }[e.key];
      if (pan) { x += pan[0]; y += pan[1]; draw(); }
      else if (e.key === '+' || e.key === '=') zoomTo(s * 1.5);
      else if (e.key === '-') zoomTo(s / 1.5);
      else return;
      e.preventDefault();
    } else if (e.key === 'ArrowRight') go(goal + 1);
    else if (e.key === 'ArrowLeft') go(goal - 1);
    else if (e.key === 'Home') { e.preventDefault(); go(0); }
  });

  let touch = null;
  stage.addEventListener('touchstart', e => { touch = e.touches.length === 1 ? e.touches[0] : null; travelled = 0; }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (!touch || (window.visualViewport && visualViewport.scale > 1.05)) return;
    const dx = e.changedTouches[0].clientX - touch.clientX, dy = e.changedTouches[0].clientY - touch.clientY;
    travelled = Math.abs(dx);
    if (travelled > 45 && travelled > Math.abs(dy) * 1.5) go(goal + (dx < 0 ? 1 : -1));
  }, { passive: true });
  stage.addEventListener('click', e => {
    if (e.target.tagName !== 'IMG' || travelled > 10) return;
    const r = e.target.getBoundingClientRect();
    openGlass((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  });

  goal = fromHash();
  show(goal);
})();
