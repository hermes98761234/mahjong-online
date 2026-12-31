// Table chat. The host of a Chrome browser can also add the AI companion here.
import { useEffect, useRef } from 'react';
import { useT } from './i18n.ts';
import { nameOf } from './players.tsx';
import type { Ai } from './useAi.ts';
import type { Room } from './useRoom.ts';

export function Chat({ room, ai, isHost, onClose }: { room: Room; ai: Ai; isHost: boolean; onClose: () => void }) {
  const t = useT();
  const log = useRef<HTMLUListElement>(null);
  const { players, seat } = room.snapshot!;
  useEffect(() => {
    log.current!.scrollTop = log.current!.scrollHeight;
  }, [room.chat]);

  return (
    <aside className="chat" aria-label={t.chat} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="row">
        <b>{t.chat}</b>
        <button onClick={onClose}>{t.close}</button>
      </div>
      {isHost && ai.supported && (
        <>
          <label className="check">
            <input type="checkbox" checked={ai.on} disabled={ai.progress !== null} onChange={ai.toggle} />
            {ai.progress === null ? t.aiToggle : t.aiLoading(ai.progress)}
          </label>
          <small>{ai.failed ? t.aiFailed : t.aiNote}</small>
        </>
      )}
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
        <input name="text" maxLength={300} autoComplete="off" autoFocus aria-label={t.message} placeholder={t.message} />
        <button>{t.send}</button>
      </form>
    </aside>
  );
}
