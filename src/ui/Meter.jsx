import { useEffect, useRef } from 'react';
import { engine } from '../audio/engine.js';

// Output peak meter. Read on animation frames and written straight to the DOM:
// the analyser is polled 60 times a second, React renders this once.

export default function Meter() {
  const bar = useRef(null);
  useEffect(() => {
    const buf = new Float32Array(512);
    let raf = 0;
    const frame = () => {
      const an = engine.analyser;
      if (an && bar.current) {
        an.getFloatTimeDomainData(buf);
        let peak = 0;
        for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]));
        bar.current.style.width = `${Math.min(100, peak * 100)}%`;
        bar.current.classList.toggle('hot', peak > 0.97);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="meter" aria-hidden="true">
      <i ref={bar} />
    </div>
  );
}
