import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

const key = 'langkah.opening.seen';
const motionQuery = '(prefers-reduced-motion: reduce)';

function initialOpening(quiet) {
  if (quiet || window.matchMedia(motionQuery).matches) return 'reduced';
  try { return sessionStorage.getItem(key) ? 'returning' : 'full'; }
  catch { return 'returning'; }
}

export function useOpening(quiet) {
  const [opening, setOpening] = useState(() => initialOpening(quiet));
  useLayoutEffect(() => {
    try { sessionStorage.setItem(key, '1'); } catch { /* The dashboard still works without session storage. */ }
  }, []);
  useLayoutEffect(() => {
    if (!opening) return;
    const root = getComputedStyle(document.documentElement);
    const duration = Number.parseFloat(root.getPropertyValue(`--opening-${opening}`));
    const timer = setTimeout(() => setOpening(null), duration || 0);
    const query = window.matchMedia(motionQuery);
    const update = event => { if (event.matches) setOpening('reduced'); };
    query.addEventListener('change', update);
    return () => {
      clearTimeout(timer);
      query.removeEventListener('change', update);
    };
  }, [opening]);
  return [opening, () => setOpening(null)];
}

export function Opening({ finish }) {
  const logo = useRef(null);
  useLayoutEffect(() => {
    function position() {
      const target = [...document.querySelectorAll('[data-opening-anchor]')].find(node => node.getClientRects().length);
      if (!target) return;
      const rect = target.getBoundingClientRect();
      logo.current.style.setProperty('--opening-x', `${rect.left + rect.width / 2 - innerWidth / 2}px`);
      logo.current.style.setProperty('--opening-y', `${rect.top + rect.height / 2 - innerHeight / 2}px`);
      logo.current.style.setProperty('--opening-scale', rect.width / 66);
    }
    position();
    window.addEventListener('resize', position);
    return () => window.removeEventListener('resize', position);
  }, []);
  return <>
    <div className="opening-veil" aria-hidden="true">
      <div className="opening-logo" ref={logo}><ArrowUpRight size={40} strokeWidth={2}/></div>
    </div>
    <button className="button opening-skip" onClick={finish}>Lewati intro</button>
  </>;
}
