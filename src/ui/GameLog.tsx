// The "Game log" tab, newest line at the bottom.
import { useEffect, useRef, useState } from 'react';
import { eventsBetween, type LogEvent } from '../application/gameLog.ts';
import type { SeatedPlayer, Snapshot } from '../application/protocol.ts';
import type { SeatView } from '../domain/deal.ts';
import { useT } from './i18n.ts';
import { nameOf } from './players.tsx';
import { Tile } from './Tile.tsx';

export type LogLine = LogEvent & { id: number; at: Date };
const KEEP = 100;

/** Collects the lines for as long as the table is open, whether or not the tab is shown. */
export function useGameLog(snapshot: Snapshot | null) {
  const [lines, setLines] = useState<LogLine[]>([]);
  const before = useRef<SeatView | null>(null);
  const next = useRef(0);
  useEffect(() => {
    const view = snapshot?.view;
    if (!view || view === before.current) return;
    const added = eventsBetween(before.current, view).map((e) => ({ ...e, id: next.current++, at: new Date() }));
    before.current = view;
    if (added.length) setLines((old) => [...old, ...added].slice(-KEEP));
  }, [snapshot]);
  return lines;
}

export function GameLog({ lines, players }: { lines: LogLine[]; players: SeatedPlayer[] }) {
  const t = useT();
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    list.current!.scrollTop = list.current!.scrollHeight;
  }, [lines]);

  const text = (e: LogLine) => {
    if (!('seat' in e)) return e.type === 'deal' ? t.events.deal : t.draw;
    const name = nameOf(t, players[e.seat], e.seat);
    return e.type === 'win' ? t.wins(name) : t.events[e.type](name);
  };

  return (
    <ol className="gamelog" ref={list}>
      {lines.map((e) => (
        <li key={e.id} className={e.type}>
          <time>{e.at.toLocaleTimeString(document.documentElement.lang, { hour: '2-digit', minute: '2-digit' })}</time> {text(e)}{' '}
          {'tiles' in e && (
            <span className="meld">
              {e.tiles.map((tile, k) => (
                <Tile key={k} t={tile} />
              ))}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}
