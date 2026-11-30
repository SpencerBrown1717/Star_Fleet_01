/** Progressive navigation, motion controls, and reveals for the home page. */
const root = document.documentElement;
const prefersMotion = matchMedia('(prefers-reduced-motion: no-preference)');
const motion = () => root.classList.contains('motion-ok') && root.dataset.motion !== 'paused';

const nav = document.querySelector<HTMLElement>('[data-nav]');
const menu = nav?.querySelector<HTMLDetailsElement>('[data-nav-disclosure]');
const toggle = menu?.querySelector<HTMLElement>('[data-nav-toggle]');

menu?.addEventListener('click', (event) => {
  if (event.target instanceof Element && event.target.closest('a')) menu.open = false;
});
addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu?.open) {
    menu.open = false;
    toggle?.focus();
  }
});
matchMedia('(min-width: 1024px)').addEventListener('change', (event) => {
  if (event.matches && menu) menu.open = false;
});

if (nav) {
  const header = nav;
  const links = [...header.querySelectorAll<HTMLAnchorElement>('a[href^="#"]:not([href="#top"])')];
  const sectionIds = new Set(links.map((link) => link.hash.slice(1)));
  const sections = [...sectionIds].map((id) => document.getElementById(id)).filter((section) => section !== null);
  let active: string | undefined;
  let navFrame = 0;

  function updateNav() {
    navFrame = 0;
    const readingLine = innerHeight * 0.32;
    const next = sections.find((section) => {
      const bounds = section.getBoundingClientRect();
      return bounds.top <= readingLine && bounds.bottom > readingLine;
    })?.id;

    header.classList.toggle('is-stuck', scrollY > 24);
    if (next === active) return;
    active = next;
    links.forEach((link) => {
      if (link.hash.slice(1) === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  function queueNav() {
    if (!navFrame) navFrame = requestAnimationFrame(updateNav);
  }

  addEventListener('scroll', queueNav, { passive: true });
  addEventListener('resize', queueNav);
  updateNav();
}

const motionButton = document.querySelector<HTMLButtonElement>('[data-motion-toggle]');

function updateMotion() {
  root.classList.toggle('motion-ok', prefersMotion.matches);
  if (motionButton) motionButton.hidden = !prefersMotion.matches;
  document.dispatchEvent(new Event('starports:motion'));
}

prefersMotion.addEventListener('change', updateMotion);
updateMotion();
motionButton?.addEventListener('click', () => {
  const paused = root.dataset.motion === 'paused';
  if (paused) delete root.dataset.motion;
  else root.dataset.motion = 'paused';
  motionButton.textContent = paused ? 'Pause motion' : 'Play motion';
  updateMotion();
});

if (motion() && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const reveal = entry.target as HTMLElement;
        reveal.classList.add('is-in');
        reveal.querySelectorAll<HTMLElement>('[data-count]').forEach(count);
        io.unobserve(reveal);
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  root.classList.add('reveal-ready');
  document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));

  function count(el: HTMLElement) {
    const target = Number(el.dataset.count ?? 0);
    if (!target || !motion()) return;
    const start = performance.now();
    const step = (now: number) => {
      const t = motion() ? Math.min(1, (now - start) / 1200) : 1;
      el.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) requestAnimationFrame(step);
    };
    el.textContent = '0';
    requestAnimationFrame(step);
  }
}
