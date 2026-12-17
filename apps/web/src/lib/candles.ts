'use client';

/**
 * Three real-looking candles (body + wick) in a staircase, drawn over `wrap` for one short play.
 * up = correct / rising (green), down = wrong / falling (red). The button inside `wrap` fades while they play.
 * Returns a cancel function that removes the candles and restores the button. Does nothing when the user
 * asks for reduced motion. Never blocks anything: callers keep going while it plays.
 */
export function playCandles(wrap: HTMLElement, dir: 'up' | 'down', color: string): () => void {
  if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const button = wrap.querySelector('button');
  const layer = document.createElement('div');
  Object.assign(layer.style, { position: 'absolute', left: '0', right: '0', top: '0', bottom: '0', pointerEvents: 'none' });
  wrap.style.position = 'relative';
  wrap.appendChild(layer);
  const fade = button?.animate([{ opacity: 1 }, { opacity: 0.2 }], { duration: 180, fill: 'forwards' });

  const up = dir === 'up';
  const step = up ? -18 : 18; // each candle one step further along the trend (y grows downward)
  const travel = up ? -46 : 46;
  // [x offset, y offset, body height, wick up, wick down] — left, middle, right
  const parts: [number, number, number, number, number][] = [
    [-20, -step, 30, 10, 6],
    [0, 0, 22, 10, 8],
    [20, step, 36, 6, 12],
  ];
  const els = parts.map(([x, y, h, wu, wd], i) => {
    const c = document.createElement('div');
    Object.assign(c.style, { position: 'absolute', width: '0', height: '0', left: `calc(50% + ${x}px)`, top: `calc(50% + ${y}px)` });
    const wick = document.createElement('div');
    Object.assign(wick.style, { position: 'absolute', left: '5px', width: '2px', top: `${-(h / 2) - wu}px`, height: `${h + wu + wd}px`, background: color, borderRadius: '1px' });
    const body = document.createElement('div');
    Object.assign(body.style, { position: 'absolute', left: '0', width: '12px', top: `${-(h / 2)}px`, height: `${h}px`, background: color, borderRadius: '2px' });
    c.append(wick, body);
    layer.appendChild(c);
    return c.animate(
      [{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${travel}px)`, opacity: 1, offset: 0.85 }, { transform: `translateY(${travel}px)`, opacity: 0 }],
      { duration: 900, delay: i * 60, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' },
    );
  });

  let done = false;
  const cancel = () => {
    if (done) return;
    done = true;
    els.forEach((a) => a.cancel());
    fade?.cancel();
    layer.remove();
  };
  const timer = window.setTimeout(cancel, 1100);
  return () => {
    window.clearTimeout(timer);
    cancel();
  };
}
