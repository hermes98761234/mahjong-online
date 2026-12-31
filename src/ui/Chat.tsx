// Table chat in a panel that slides in from the right. The host of a Chrome browser can also add the AI companion here.
import { useEffect, useRef } from 'react';
import { Control } from './Control.tsx';
import { useT } from './i18n.ts';
import { nameOf } from './players.tsx';
import type { Ai } from './useAi.ts';
import type { Room } from './useRoom.ts';

type Props = { open: boolean; room: Room; ai: Ai; isHost: boolean; onClose: () => void };

export function Chat({ open, room, ai, isHost, onClose }: Props) {
  const t = useT();
  const log = useRef<HTMLUListElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { players, seat } = room.snapshot!;
  useEffect(() => {
    log.current!.scrollTop = log.current!.scrollHeight;
  }, [room.chat, open]);
  useEffect(() => void (open && input.current!.focus()), [open]);

  return (
    <aside className={`chat ${open ? 'open' : ''}`} aria-label={t.chat} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="row">
        <h2>{t.chatTitle}</h2>
        <Control icon="close" label={t.close} onClick={onClose} />
      </div>
      {isHost && ai.supported && (
        <>
          <label className="switch">
            {ai.progress === null ? t.aiToggle : t.aiLoading(ai.progress)}
            <input type="checkbox" role="switch" checked={ai.on} disabled={ai.progress !== null} onChange={ai.toggle} />
          </label>
          <small>{ai.failed ? t.aiFailed : t.aiNote}</small>
        </>
      )}
      {!room.chat.length && <p className="empty">{t.noChat}</p>}
      <ul ref={log} aria-live="polite">
        {room.chat.map((m) => (
          <li key={m.id} className={m.seat === seat && !m.ai ? 'me' : ''}>
            <b>
              {m.name ?? (m.seat === null ? 'AI' : nameOf(t, players[m.seat], m.seat))}
              {m.ai && <span className="badge">AI</span>}
            </b>
            {m.text}
          </li>
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const input = e.currentTarget.elements.namedItem('text') as HTMLInputElement;
          if (input.value.trim()) room.say(input.value);
          input.value = '';
        }}
      >
        <input ref={input} name="text" maxLength={300} autoComplete="off" aria-label={t.message} placeholder={t.message} />
        <Control icon="send" label={t.send} />
      </form>
    </aside>
  );
}
