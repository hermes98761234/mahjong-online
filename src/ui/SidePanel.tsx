// The right menu: the table's facts, the game log and the chat, one tab each. It slides in over the table.
import { useEffect, useRef } from 'react';
import { SEATS } from '../domain/seats.ts';
import { CardView } from './cards.tsx';
import { Chat } from './Chat.tsx';
import { Control } from './Control.tsx';
import { GameLog, type LogLine } from './GameLog.tsx';
import { useT } from './i18n.ts';
import { TableFacts } from './TableFacts.tsx';
import type { Ai } from './useAi.ts';
import type { Room } from './useRoom.ts';

export const TABS = ['table', 'log', 'chat', 'card'] as const;
export type Tab = (typeof TABS)[number];

type Props = {
  open: boolean;
  tab: Tab;
  onTab: (tab: Tab) => void;
  onClose: () => void;
  unread: number;
  log: LogLine[];
  room: Room;
  ai: Ai;
  isHost: boolean;
};

export function SidePanel({ open, tab, onTab, onClose, unread, log, room, ai, isHost }: Props) {
  const t = useT();
  const game = room.snapshot!.game;
  const card = typeof game === 'object' ? game : undefined; // American tables only
  const active = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) (tab === 'chat' ? input : active).current!.focus();
  }, [open, tab]);

  return (
    <aside className={`side ${open ? 'open' : ''}`} aria-label={t.menu} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="row">
        <div role="tablist">
          {TABS.filter((id) => id !== 'card' || card).map((id) => (
            <button key={id} ref={id === tab ? active : undefined} role="tab" aria-selected={id === tab} onClick={() => onTab(id)}>
              {t.tabs[id]}
              {id === 'chat' && unread > 0 && <span className="badge">{unread}</span>}
            </button>
          ))}
        </div>
        <Control icon="close" label={t.close} onClick={onClose} />
      </div>
      <div role="tabpanel" aria-label={t.tabs[tab]}>
        {tab === 'table' && <TableFacts snapshot={room.snapshot!} seats={SEATS} />}
        {tab === 'log' && <GameLog lines={log} players={room.snapshot!.players} />}
        {tab === 'card' && card && <CardView card={card} />}
        {/* Always there, so a half-typed message survives a look at another tab. */}
        <Chat hidden={tab !== 'chat'} input={input} room={room} ai={ai} isHost={isHost} />
      </div>
    </aside>
  );
}
