'use client';

import { useEffect, useRef } from 'react';

// Plane viewer: look at the cargo plane of the title screen and the crash intro from every side. Drag to orbit, scroll to zoom.
export default function PlaneView() {
  const ref = useRef(null);
  useEffect(() => {
    let stop = null, cancelled = false;
    import('../../game/plane_view.js').then((m) => { if (!cancelled && ref.current) stop = m.startPlaneView(ref.current); });
    return () => { cancelled = true; if (stop) stop(); };
  }, []);
  return <div ref={ref} style={{ position: 'fixed', inset: 0 }} />;
}
