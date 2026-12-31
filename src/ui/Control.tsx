// A round icon button in the style of a video call toolbar. The label is its name and its tooltip.
import type { ComponentProps } from 'react';

const PATHS = {
  chat: 'M4 4h16v13H7l-3 3zM8 9h8M8 13h5',
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.500 6.500 0 0 0 13 0M12 17.500V21',
  camera: 'M3 7h12v10H3zM15 10.500l6-3.500v10l-6-3.500',
  settings: 'M4 7h9M17 7h3M15 4.500v5M4 17h3M11 17h9M9 14.500v5',
  leave: 'M3 15v-3c5-5 13-5 18 0v3l-5-1v-3c-3-1-5-1-8 0v3z',
  link: 'M10 14l4-4M9 7l2-2a4.200 4.200 0 0 1 6 6l-2 2M15 17l-2 2a4.200 4.200 0 0 1-6-6l2-2',
  done: 'M5 12.500l4.500 4.500L19 7.500',
  close: 'M6 6l12 12M18 6L6 18',
  send: 'M4 5l17 7-17 7 3-7zM7 12h7',
};

type Props = ComponentProps<'button'> & { icon: keyof typeof PATHS; label: string; off?: boolean };

export function Control({ icon, label, off, className = '', children, ...button }: Props) {
  return (
    <button {...button} className={`ctl ${off ? 'off' : ''} ${className}`} aria-label={label} data-tip={label}>
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d={PATHS[icon]} />
        {off && <path d="M4 4l16 16" />}
      </svg>
      {children}
    </button>
  );
}
