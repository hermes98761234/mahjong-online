import { useEffect, useState } from 'react';

type CountdownProps = { seconds: number; reset: unknown; text?: (s: number) => string };

export function Countdown({ seconds, reset, text = (s) => `${s}s` }: CountdownProps) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    setLeft(seconds);
    const end = Date.now() + seconds * 1000;
    const id = setInterval(() => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000))), 500);
    return () => clearInterval(id);
  }, [seconds, reset]);
  return seconds ? <span className="timer">{text(left)}</span> : null;
}
