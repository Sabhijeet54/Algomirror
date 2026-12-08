/** Header, menu, motion and forms for every page. */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initForms } from './form';

gsap.registerPlugin(ScrollTrigger);

const root = document.documentElement;
const motion = root.classList.contains('motion');

// ------------------------------------------------------------ header + mobile menu
const top = document.querySelector<HTMLElement>('[data-top]');
const menuBtn = document.querySelector<HTMLButtonElement>('[data-menu]');
const mnav = document.getElementById('mnav');
menuBtn?.addEventListener('click', () => {
  const open = menuBtn.getAttribute('aria-expanded') !== 'true';
  menuBtn.setAttribute('aria-expanded', String(open));
  if (mnav) mnav.hidden = !open;
});
mnav?.querySelectorAll('a').forEach((a) =>
  a.addEventListener('click', () => {
    menuBtn?.setAttribute('aria-expanded', 'false');
    mnav.hidden = true;
  }),
);
const progress = document.querySelector<HTMLElement>('[data-progress]');
const onScroll = () => {
  top?.classList.toggle('is-stuck', scrollY > 40);
  if (progress) {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
  }
};
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// ------------------------------------------------------------ FAQ: smooth open / close, one at a time
document.querySelectorAll<HTMLDetailsElement>('.faq details').forEach((d) => {
  const summary = d.querySelector('summary')!;
  const body = d.querySelector<HTMLElement>('.faq__a')!;
  summary.addEventListener('click', (e) => {
    if (!motion) return;
    e.preventDefault();
    if (d.open) {
      gsap.to(body, { height: 0, duration: 0.35, ease: 'power2.inOut', onComplete: () => { d.open = false; gsap.set(body, { clearProps: 'height' }); } });
    } else {
      d.parentElement?.querySelectorAll<HTMLDetailsElement>('details[open]').forEach((o) => {
        const b = o.querySelector<HTMLElement>('.faq__a')!;
        gsap.to(b, { height: 0, duration: 0.3, ease: 'power2.inOut', onComplete: () => { o.open = false; gsap.set(b, { clearProps: 'height' }); } });
      });
      d.open = true;
      gsap.from(body, { height: 0, duration: 0.45, ease: 'power3.out', clearProps: 'height' });
    }
  });
});

initForms();

if (motion) runMotion();

function runMotion() {
  const ease = 'power3.out';

  // ---------------------------------------------------------- hero
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  if (hero) {
    const tl = gsap.timeline({ defaults: { ease } });
    tl.from('[data-hero] .hero__tag', { y: 20, opacity: 0, duration: 0.6 })
      .from('[data-hero] .hero__title .w > span', { yPercent: 110, duration: 0.9, stagger: 0.07 }, '-=0.3')
      .from('[data-hero] .hero__sub', { y: 24, opacity: 0, duration: 0.7 }, '-=0.5')
      .from('[data-hero] .hero__cta > *', { y: 20, opacity: 0, duration: 0.6, stagger: 0.08 }, '-=0.45')
      .from('[data-hero] .hero__trust li', { y: 14, opacity: 0, duration: 0.5, stagger: 0.06 }, '-=0.35')
      .from('[data-hero] .glass', { y: 50, opacity: 0, rotate: 1.5, duration: 1 }, 0.35);

    chartMotion(tl);
    rotateWords();
  }

  // ---------------------------------------------------------- page heads
  gsap.from('.phead > .wrap > *', { y: 26, opacity: 0, duration: 0.8, stagger: 0.08, ease });

  // ---------------------------------------------------------- scroll reveals
  gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
    const kids = el.hasAttribute('data-stagger') ? Array.from(el.children) : null;
    gsap.set(el, { opacity: 1 });
    gsap.from(kids ?? el, {
      y: 40,
      opacity: 0,
      duration: 0.9,
      ease,
      stagger: kids ? 0.09 : 0,
      scrollTrigger: { trigger: el, start: 'top 85%', once: true },
    });
  });

  // comparison rows slide in from both sides
  gsap.utils.toArray<HTMLElement>('.cmp__row:not(.cmp__head)').forEach((row) => {
    gsap.from(row.children, {
      x: (i: number) => (i === 1 ? -30 : i === 2 ? 30 : 0),
      opacity: 0,
      duration: 0.7,
      ease,
      stagger: 0.05,
      scrollTrigger: { trigger: row, start: 'top 90%', once: true },
    });
  });

  // ticks pop one by one
  gsap.utils.toArray<HTMLElement>('.vs__box').forEach((box) => {
    gsap.from(box.querySelectorAll('li'), {
      x: -16,
      opacity: 0,
      duration: 0.5,
      stagger: 0.08,
      ease,
      scrollTrigger: { trigger: box, start: 'top 80%', once: true },
    });
    gsap.from(box.querySelectorAll('li .icon'), {
      scale: 0,
      rotate: -90,
      duration: 0.5,
      stagger: 0.08,
      ease: 'back.out(2.5)',
      scrollTrigger: { trigger: box, start: 'top 80%', once: true },
    });
  });

  // steps: the line draws as you scroll, numbers pop as it reaches them
  const stepsLine = document.querySelector('.steps__line i');
  if (stepsLine) {
    gsap.to(stepsLine, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.steps', start: 'top 75%', end: 'top 30%', scrub: 0.6 } });
  }
  gsap.from('.step__n', { scale: 0.4, opacity: 0, duration: 0.6, stagger: 0.15, ease: 'back.out(2)', scrollTrigger: { trigger: '.steps', start: 'top 75%', once: true } });

  // pricing: cards rise, the popular one last and highest; tilt follows the pointer
  const plans = gsap.utils.toArray<HTMLElement>('.plan');
  if (plans.length) {
    // entrance: clearProps hands the transform back to CSS when done, so the cards always end in place
    gsap.from(plans, { y: 70, opacity: 0, duration: 1, stagger: 0.12, ease, clearProps: 'transform,opacity', scrollTrigger: { trigger: '.plans', start: 'top 80%', once: true } });
    gsap.from('.plan__badge', { y: -20, opacity: 0, duration: 0.6, delay: 0.6, ease: 'back.out(2)', clearProps: 'transform,opacity', scrollTrigger: { trigger: '.plans', start: 'top 80%', once: true } });
    // tilt follows the pointer through CSS variables (never touches the transform GSAP animates)
    if (matchMedia('(hover: hover)').matches) {
      plans.forEach((p) => {
        p.addEventListener('pointermove', (e) => {
          const r = p.getBoundingClientRect();
          p.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 8}deg`);
          p.style.setProperty('--rx', `${-((e.clientY - r.top) / r.height - 0.5) * 8}deg`);
        });
        p.addEventListener('pointerleave', () => { p.style.setProperty('--rx', '0deg'); p.style.setProperty('--ry', '0deg'); });
      });
    }
  }

  // feature icons: small float when the card enters
  gsap.utils.toArray<HTMLElement>('.card__ic').forEach((ic, i) => {
    gsap.to(ic, { y: -4, duration: 1.8 + (i % 3) * 0.3, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: i * 0.2 });
  });

  // closing band: lines drift
  gsap.utils.toArray<SVGPathElement>('.cta__lines path').forEach((p, i) => {
    const len = p.getTotalLength();
    gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
    gsap.to(p, { strokeDashoffset: 0, duration: 2.2, delay: i * 0.25, ease: 'power2.inOut', scrollTrigger: { trigger: '.cta', start: 'top 85%', once: true } });
  });

  // magnetic primary buttons
  if (matchMedia('(hover: hover)').matches) {
    document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((b) => {
      const x = gsap.quickTo(b, 'x', { duration: 0.4, ease: 'power3' });
      const y = gsap.quickTo(b, 'y', { duration: 0.4, ease: 'power3' });
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        x((e.clientX - r.left - r.width / 2) * 0.25);
        y((e.clientY - r.top - r.height / 2) * 0.35);
      });
      b.addEventListener('pointerleave', () => { x(0); y(0); });
    });
  }
}

/** Hero chart: candles grow, the line draws, a point runs along it, chips pop on the line, then it keeps breathing. */
function chartMotion(tl: gsap.core.Timeline) {
  const box = document.querySelector<HTMLElement>('[data-hero-chart]');
  if (!box) return;
  const line = box.querySelector<SVGPathElement>('.hc-line')!;
  const glow = box.querySelector<SVGPathElement>('.hc-glowline')!;
  const dot = box.querySelector<HTMLElement>('.hc-dot')!;
  const chips = box.querySelectorAll<HTMLElement>('[data-chip]');
  const pts: [number, number][] = JSON.parse(box.querySelector('[data-points]')!.textContent || '[]');

  const len = line.getTotalLength();
  gsap.set([line, glow], { strokeDasharray: len, strokeDashoffset: len });
  gsap.set(chips, { xPercent: -50, yPercent: -100, y: -18, x: 0, scale: 0.7, opacity: 0 });

  const at = (p: number) => {
    const f = p * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(f));
    const t = f - i;
    const [x1, y1] = pts[i]!;
    const [x2, y2] = pts[i + 1]!;
    return { x: (x1 + (x2 - x1) * t) * box.clientWidth, y: (y1 + (y2 - y1) * t) * box.clientHeight };
  };
  const state = { p: 0 };
  const place = () => {
    const { x, y } = at(state.p);
    gsap.set(dot, { x, y });
  };

  tl.from(box.querySelectorAll('.hc-candle'), { scaleY: 0, transformOrigin: '50% 100%', opacity: 0, duration: 0.5, stagger: 0.012, ease: 'power2.out' }, 0.2)
    .from(box.querySelector('.hc-area'), { opacity: 0, duration: 1.2 }, 0.6)
    .to([line, glow], { strokeDashoffset: 0, duration: 2.4, ease: 'power2.inOut' }, 0.5)
    .set(dot, { opacity: 1 }, 0.5)
    .to(state, { p: 1, duration: 2.4, ease: 'power2.inOut', onUpdate: place }, 0.5);

  // chips pop in as the line passes them
  const fractions = [0.07, 0.27, 0.47];
  chips.forEach((c, i) => {
    tl.to(c, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2.2)' }, 0.5 + 2.4 * fractions[i]! + 0.15);
  });

  // after the first pass: the point keeps running in a loop, chips light up again in turn
  tl.add(() => {
    const loop = gsap.timeline({ repeat: -1, repeatDelay: 0.6 });
    loop.set(state, { p: 0 }).to(state, { p: 1, duration: 6, ease: 'none', onUpdate: place });
    chips.forEach((c, i) => {
      loop.fromTo(c, { scale: 1 }, { scale: 1.08, duration: 0.25, yoyo: true, repeat: 1, ease: 'power2.out' }, 6 * fractions[i]!);
    });
    gsap.to(glow, { opacity: 0.5, duration: 1.6, repeat: -1, yoyo: true, ease: 'sine.inOut' });
  });
  addEventListener('resize', place);
}

/** Headline: the last word changes every few seconds. */
function rotateWords() {
  const rot = document.querySelector<HTMLElement>('[data-rotate]');
  if (!rot) return;
  const words = Array.from(rot.children) as HTMLElement[];
  if (words.length < 2) return;
  gsap.set(words.slice(1), { yPercent: 100, autoAlpha: 0 });
  let i = 0;
  gsap.delayedCall(3.2, function next() {
    const cur = words[i]!;
    i = (i + 1) % words.length;
    const nxt = words[i]!;
    gsap.to(cur, { yPercent: -100, autoAlpha: 0, duration: 0.6, ease: 'power3.in' });
    gsap.fromTo(nxt, { yPercent: 100, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.7, ease: 'power3.out', delay: 0.25 });
    gsap.delayedCall(3, next);
  });
}
