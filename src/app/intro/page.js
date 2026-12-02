'use client';

import { useEffect, useRef } from 'react';

// Intro scene viewer (for checking the opening scenes without loading the game):  /intro?s=cabin&l=1   s = airport | cabin | cockpit | dive | cast
export default function IntroView() {
  const ref = useRef(null);
  useEffect(() => {
    let st = null, dead = false;
    import('../../game/intro3d.js').then(async (m) => {
      if (dead || !ref.current) return; const q = new URLSearchParams(location.search);
      await m.loadPeople(); st = m.makeIntro3D(); st.show(q.get('s') || 'airport', Number(q.get('l') || 0), ref.current); if (q.get('t') != null) st._freeze(Number(q.get('t'))); if (q.get('cam')) st._cam(q.get('cam').split(',').map(Number)); window.__intro = st;
    });
    return () => { dead = true; if (st) st.dispose(); };
  }, []);
  return <div ref={ref} style={{ position: 'fixed', inset: 0, background: '#000' }} />;
}
