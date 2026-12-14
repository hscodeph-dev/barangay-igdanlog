'use client';

import { useEffect, useState } from 'react';
import { formatPhtDateTime } from '@/lib/pht-format';

// Live date and time in Philippine Time. Updates every second.
export function HeaderClock() {
  const [now, setNow] = useState('');
  useEffect(() => {
    const tick = () => setNow(formatPhtDateTime(new Date()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);
  return <time className="phdr-time" suppressHydrationWarning>{now}</time>;
}
