// Solitaire: one player, no network.
import { useState } from 'react';
import { hint, isFree, newGame, reshuffle, type Piece } from '../domain/solitaire.ts';
import { Control } from './Control.tsx';
import { useT } from './i18n.ts';
import { Help, SettingsBar, type Settings } from './settings.tsx';
import { Tile } from './Tile.tsx';

const WIDE = 30; // half tiles across the turtle
const HIGH = 16;
const key = (p: Piece) => `${p.x},${p.y},${p.z}`;

export function Solitaire({ settings, onLeave }: { settings: Settings; onLeave: () => void }) {
  const t = useT();
  const [pieces, setPieces] = useState(newGame);
  const [past, setPast] = useState<Piece[][]>([]);
  const [picked, setPicked] = useState<string[]>([]);

  const change = (next: Piece[]) => {
    setPast((p) => [...p, pieces]);
    setPieces(next);
    setPicked([]);
  };
  const tap = (p: Piece) => {
    const first = pieces.find((x) => key(x) === picked[0]);
    if (first && first !== p && first.tile === p.tile) change(pieces.filter((x) => x !== p && x !== first));
    else setPicked(picked[0] === key(p) ? [] : [key(p)]);
  };
  const stuck = pieces.length > 0 && !hint(pieces);

  return (
    <div className="solitaire">
      <header>
        <strong>{t.solitaire}</strong>
        <span role="status">{pieces.length ? (stuck ? t.stuck : t.tiles(pieces.length)) : t.cleared}</span>
        <span className="spacer" />
        <button onClick={() => setPicked(hint(pieces)?.map(key) ?? [])} disabled={stuck || !pieces.length}>
          {t.hint}
        </button>
        <button
          disabled={!past.length}
          onClick={() => {
            setPieces(past.at(-1)!);
            setPast(past.slice(0, -1));
            setPicked([]);
          }}
        >
          {t.undo}
        </button>
        <button onClick={() => change(reshuffle(pieces))} disabled={!pieces.length}>
          {t.shuffle}
        </button>
        <button className={pieces.length ? '' : 'primary'} onClick={() => (setPast([]), setPieces(newGame()), setPicked([]))}>
          {t.newGame}
        </button>
        <div className="toolbar">
          <Help />
          <Control icon="settings" label={t.settings} popoverTarget="menu" />
          <div id="menu" popover="auto">
            <SettingsBar {...settings} />
          </div>
          <Control icon="leave" label={t.leave} className="hangup" onClick={onLeave} />
        </div>
      </header>
      <div className="pile">
        <div className="layout">
          {pieces.map((p) => {
            const free = isFree(pieces, p);
            return (
              <span
                key={key(p)}
                className={`spot ${free ? '' : 'blocked'}`}
                style={{
                  left: `calc(${((p.x - 1) / WIDE) * 100}% + ${p.z} * var(--lift))`,
                  top: `calc(${(p.y / HIGH) * 100}% - ${p.z} * var(--lift))`,
                  zIndex: p.z * 100 + p.y,
                }}
              >
                <Tile t={p.tile} onClick={free ? () => tap(p) : null} className={picked.includes(key(p)) ? 'selected' : ''} />
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
