/**
 * Page behavior shared by every section: the nav turning to glass, the phone menu,
 * the active link, gentle reveals, the counters and the motion toggle.
 * Everything here is progressive: without it the page reads the same, just still.
 */

const root = document.documentElement;
const motion = () => root.classList.contains('motion-ok') && root.dataset.motion !== 'paused';

// Nav: glass once the page moves
const nav = document.querySelector<HTMLElement>('[data-nav]');
const onScroll = () => nav?.classList.toggle('is-stuck', scrollY > 24);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Phone menu
const toggle = document.querySelector<HTMLButtonElement>('[data-nav-toggle]');
const menu = document.querySelector<HTMLElement>('[data-nav-menu]');
function setMenu(open: boolean) {
  if (!toggle || !menu) return;
  toggle.setAttribute('aria-expanded', String(open));
  menu.hidden = !open;
  nav?.classList.toggle('is-open', open);
}
toggle?.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
menu?.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('a')) setMenu(false);
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && toggle?.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    toggle.focus();
  }
});
matchMedia('(min-width: 1024px)').addEventListener('change', () => setMenu(false));

// Active link: the section most in view
const links = [...document.querySelectorAll<HTMLAnchorElement>('.nav-links a')];
const sections = links
  .map((a) => document.querySelector<HTMLElement>(a.getAttribute('href') ?? ''))
  .filter((s): s is HTMLElement => !!s);
const spy = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const id = `#${entry.target.id}`;
      links.forEach((a) => (a.getAttribute('href') === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    }
  },
  { rootMargin: '-45% 0px -50% 0px' },
);
sections.forEach((s) => spy.observe(s));

// Reveals and counters: only when motion is welcome
if (motion()) {
  root.classList.add('reveal-ready');
  const counters = new Set<HTMLElement>();
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        el.classList.add('is-in');
        el.querySelectorAll<HTMLElement>('[data-count]').forEach((n) => counters.add(n) && count(n));
        io.unobserve(el);
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));

  function count(el: HTMLElement) {
    const target = Number(el.dataset.count ?? 0);
    if (!target) return;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 1200);
      el.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) requestAnimationFrame(step);
    };
    el.textContent = '0';
    requestAnimationFrame(step);
  }
}

// Motion toggle: pauses the globe, the chain's drift and the chart's pulses
const motionButton = document.querySelector<HTMLButtonElement>('[data-motion-toggle]');
if (motionButton && root.classList.contains('motion-ok')) {
  motionButton.hidden = false;
  motionButton.addEventListener('click', () => {
    const paused = root.dataset.motion === 'paused';
    if (paused) delete root.dataset.motion;
    else root.dataset.motion = 'paused';
    motionButton.textContent = paused ? 'Pause motion' : 'Play motion';
    motionButton.setAttribute('aria-pressed', String(!paused));
    document.dispatchEvent(new CustomEvent('starports:motion'));
  });
}
