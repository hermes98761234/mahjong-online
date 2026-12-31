// A round icon button in the style of a video call toolbar. The label is its name and its tooltip.
import type { ComponentProps } from 'react';

const PATHS = {
  chat: 'M4 4h16v13H7l-3 3zM8 9h8M8 13h5',
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.500 6.500 0 0 0 13 0M12 17.500V21',
  camera: 'M3 7h12v10H3zM15 10.500l6-3.500v10l-6-3.500',
  settings: 'M4 7h9M17 7h3M15 4.500v5M4 17h3M11 17h9M9 14.500v5',
  leave: 'M10 4H5v16h5M9 12h11M16 8l4 4-4 4',
  link: 'M10 14l4-4M9 7l2-2a4.200 4.200 0 0 1 6 6l-2 2M15 17l-2 2a4.200 4.200 0 0 1-6-6l2-2',
  done: 'M5 12.500l4.500 4.500L19 7.500',
  help: 'M12 3a9 9 0 1 0 .01 0zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.700.300-1 .900-1 1.700M12 17v.010',
  auto: 'M12 3a9 9 0 1 0 .01 0zM12 3v18M12 8h8M12 12h9M12 16h8',
  light: 'M12 8a4 4 0 1 0 .01 0zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19',
  dark: 'M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z',
  size: 'M3 19l6-14 6 14M5.500 14h7M15 19l3.500-8 3.500 8M16.500 16h4',
  panel: 'M4 5h16v14H4zM14.500 5v14M17 9h.500M17 12h.500',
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
