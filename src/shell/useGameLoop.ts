import { useEffect, useRef } from 'react';
import { elapsedSince } from './runtime';

export function useGameLoop(active: boolean, onFrame: (dtMs: number) => void): void {
  const frame = useRef(onFrame);

  useEffect(() => {
    frame.current = onFrame;
  }, [onFrame]);

  useEffect(() => {
    if (!active) return undefined;
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      const { dt, next } = elapsedSince(last, now, false);
      last = next;
      if (dt > 0 && dt < 100) {
        frame.current(dt);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [active]);
}
