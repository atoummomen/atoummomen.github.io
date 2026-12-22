/*
  Plays a list of steps once when `root` scrolls into view. The component draws everything in
  frame(i, t): step i at progress t (0 to 1), and i === durations().length is the finished picture.
  Needs two buttons in root: [data-toggle] (Pause / Play) and [data-replay-btn].
  Reduced motion: no autoplay and no play buttons, only show() and finish().
*/
export function player(root: HTMLElement, durations: () => number[], frame: (i: number, t: number) => void) {
  const toggle = root.querySelector<HTMLButtonElement>('[data-toggle]')!;
  const replay = root.querySelector<HTMLButtonElement>('[data-replay-btn]')!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, i = 0, ms = 0, last = 0;

  const label = () => { toggle.textContent = raf ? 'Pause' : 'Play'; toggle.disabled = i >= durations().length; };
  const halt = () => { cancelAnimationFrame(raf); raf = 0; };
  const finish = () => { io.disconnect(); halt(); i = durations().length; frame(i, 1); label(); };
  const tick = (now: number) => {
    const d = durations();
    ms += last ? Math.min(now - last, 50) : 0; // a paused tab does not skip ahead
    last = now;
    while (i < d.length && ms >= d[i]) { ms -= d[i]; i++; }
    if (i >= d.length) return finish();
    frame(i, ms / d[i]);
    raf = requestAnimationFrame(tick);
  };
  const run = () => { io.disconnect(); halt(); last = 0; raf = requestAnimationFrame(tick); label(); };
  const play = () => { if (reduce) return finish(); i = 0; ms = 0; run(); };
  const show = (step: number) => { io.disconnect(); halt(); i = step; ms = durations()[step]; frame(step, 1); label(); };

  // Starts when the top of root passes the middle of the screen, however tall root is.
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) play(); }, { rootMargin: '0px 0px -45% 0px' });
  toggle.addEventListener('click', () => { if (raf) { halt(); label(); } else run(); });
  replay.addEventListener('click', play);
  if (reduce) { toggle.hidden = replay.hidden = true; finish(); }
  else { frame(0, 0); label(); io.observe(root); }
  return { play, show };
}
