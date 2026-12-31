// The table during a deal, and the result of the deal.
import { useEffect, useRef, useState } from 'react';
import { PASSES } from '../domain/american.ts';
import { kindOf, type Action } from '../domain/deal.ts';
import { meldTiles, POINTS, type Meld } from '../domain/scoring.ts';
import { SEATS, seatAfter } from '../domain/seats.ts';
import { JOKER, rank } from '../domain/tiles.ts';
import { CardLine } from './cards.tsx';
import { Countdown } from './Countdown.tsx';
import { tileName, useT } from './i18n.ts';
import { Avatar, nameOf, type Media } from './players.tsx';
import { Tile } from './Tile.tsx';
import type { Room } from './useRoom.ts';

export function Board({ room, media, isHost }: { room: Room; media: Media; isHost: boolean }) {
  const t = useT();
  const { players, seat, view, seconds } = room.snapshot!;
  const v = view!;
  const kind = kindOf(room.snapshot!.game);
  const [picked, setPicked] = useState<number[]>([]); // indexes in hand
  useEffect(() => setPicked([]), [v.hand.join(), v.american?.step]);
  const board = useRef<HTMLElement>(null);
  // Give keyboard and gamepad players a starting point, without taking focus from another control.
  const waitingOnMe = v.actions.map((a) => a.type).join();
  useEffect(() => {
    const now = document.activeElement;
    if (!waitingOnMe || (now && now !== document.body && !board.current!.contains(now))) return;
    // In order of preference: a comma list would give the first one on the page instead.
    const target = ['.pass', '.drawn', 'button.tile'].map((s) => board.current!.querySelector<HTMLElement>(s)).find(Boolean);
    target?.focus({ preventScroll: true });
    board.current!.querySelector('.mine')!.scrollIntoView({ block: 'nearest' }); // large sizes scroll
  }, [waitingOnMe]);

  const canDiscard = v.actions.some((a) => a.type === 'discard');
  const passing = v.actions.some((a) => a.type === 'pass3'); // the Charleston
  const calls = v.actions.filter((a) => a.type !== 'discard' && a.type !== 'pass3');
  // Charleston: pick three. Otherwise the first tap selects and the second discards, so a stray touch throws nothing away.
  const tap = (i: number) => {
    if (passing) {
      if (v.hand[i] === JOKER) return;
      setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i].slice(-3)));
    } else if (picked[0] === i) room.act({ type: 'discard', tile: v.hand[i] });
    else setPicked([i]);
  };

  const hand = v.hand.map((tile, i) => ({ tile, i }));
  if (v.drawn !== null) {
    // Show the fresh tile apart, at the right end.
    const at = hand.findIndex((x) => x.tile === v.drawn);
    if (at >= 0) hand.push(...hand.splice(at, 1));
  }

  const label = (a: Action) => {
    if (a.type === 'hu') return t.mahjong;
    if (a.type === 'pass') return t.pass;
    if (a.type === 'pung') return t.pung;
    if (a.type === 'chow') return `${t.chow} ${rank(a.tile) + 1}-${rank(a.tile) + 3}`;
    if (a.type === 'quint') return t.quint;
    if (a.type === 'stop') return t.stopPassing;
    if (a.type === 'swap') return `${t.takeJoker} ${tileName(t, a.tile)}`;
    if (a.type === 'kong') return `${t.kong} ${tileName(t, a.tile)}`;
    return '';
  };

  // The tiles a claim puts on the table, shown on its button.
  const claimed = (a: Action) => {
    if (a.type === 'chow') return [a.tile, a.tile + 1, a.tile + 2];
    if (a.type === 'pung') return Array<number>(3).fill(v.last!.tile);
    if (a.type === 'kong') return Array<number>(4).fill(a.tile);
    if (a.type === 'quint') return Array<number>(5).fill(v.last!.tile);
    if (a.type === 'swap') return [JOKER];
    return [];
  };
  const around = SEATS.map((offset) => ({ offset, i: seatAfter(seat, offset) })); // 0 = me, then anticlockwise
  const newest = (i: number, k: number) => (v.last?.seat === i && k === v.discards[i].length - 1 ? 'fresh' : '');

  return (
    <main className={`board ${v.hand.length > 14 ? 'long' : ''}`} ref={board}>
      {around.map(({ offset, i }) => {
        const p = players[i];
        const active = v.phase === 'discard' && v.turn === i;
        return (
          <section key={i} className={`seat pos${offset} ${active ? 'active' : ''}`} aria-current={active || undefined}>
            <div className="who">
              <Avatar player={p} seat={i} me={offset === 0} media={media} />
              <div>
                <b>
                  {active && <span aria-hidden>▶ </span>}
                  {nameOf(t, p, i)}
                </b>
                <span>
                  {t.winds[(i - v.dealer + SEATS.length) % SEATS.length]} · {t.points(v.scores[i])}
                </span>
              </div>
            </div>
            <div className="melds">
              <Melds melds={v.melds[i]} />
              {!!v.flowers?.[i].length && (
                <span className="meld aside" role="group" aria-label={t.kinds.flowers} data-count={v.flowers[i].length}>
                  {v.flowers[i].map((tile, k) => (
                    <Tile key={k} t={tile} />
                  ))}
                </span>
              )}
            </div>
          </section>
        );
      })}

      <div className="tablewrap">
        <div className="table">
          {/* The other hands stand face down along their side of the table. */}
          {around.slice(1).map(({ offset, i }) => (
            <div key={i} className={`wall side${offset}`} role="img" aria-label={`${nameOf(t, players[i], i)}: ${t.tiles(v.handSizes[i])}`}>
              {Array.from({ length: v.handSizes[i] }, (_, k) => (
                <i key={k} />
              ))}
            </div>
          ))}
          <div className="felt">
            {around.map(({ offset, i }) => (
              <div key={i} className={`pond side${offset}`} role="group" aria-label={t.discards(nameOf(t, players[i], i))}>
                {v.discards[i].map((tile, k) => (
                  <Tile key={k} t={tile} className={newest(i, k)} />
                ))}
              </div>
            ))}
            <div className="center">
              {v.last && <Tile t={v.last.tile} className="fresh" />}
              <b>{kind === 'hk' ? t.round(t.winds[v.round]) : t.kinds[kind]}</b>
              <span>{t.tilesLeft(v.wallLeft)}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="act">
        <div className="calls">
          {calls.map((a, k) => (
            <button key={k} className={a.type === 'hu' ? 'primary' : a.type} aria-label={label(a)} onClick={() => room.act(a)}>
              {label(a)}
              {claimed(a).length > 0 && (
                <span className="preview" aria-hidden>
                  {claimed(a).map((tile, n) => (
                    <Tile key={n} t={tile} />
                  ))}
                </span>
              )}
            </button>
          ))}
          {passing && (
            <button
              className="primary"
              disabled={picked.length !== 3}
              onClick={() => room.act({ type: 'pass3', tiles: picked.map((i) => v.hand[i]) })}
            >
              {t.passTiles[PASSES[v.american!.step] - 1]}
            </button>
          )}
          {v.phase === 'pass' && <span>{passing ? t.pickThree : t.waitingPass}</span>}
          {canDiscard && <span>{picked.length ? t.tapAgain : t.yourTurn}</span>}
        </div>
        <Countdown seconds={seconds} reset={room.snapshot} />
      </div>

      <div className="mine">
        <div className="hand">
          {hand.map(({ tile, i }, k) => (
            <Tile
              key={i}
              t={tile}
              onClick={canDiscard || (passing && tile !== JOKER) ? () => tap(i) : null}
              className={`${picked.includes(i) ? 'selected' : ''} ${v.drawn !== null && k === hand.length - 1 ? 'drawn' : ''}`}
            />
          ))}
        </div>
      </div>

      {v.result && <ResultCard room={room} isHost={isHost} />}
    </main>
  );
}

const Melds = ({ melds }: { melds: Meld[] }) =>
  melds.map((m, k) => (
    <span key={k} className="meld">
      {meldTiles(m).map((tile, n) => (
        // A concealed kong shows its two outer tiles face down.
        <Tile key={n} t={m.tile < 0 || (m.concealed && (n === 0 || n === 3)) ? -1 : tile} />
      ))}
    </span>
  ));

function ResultCard({ room, isHost }: { room: Room; isHost: boolean }) {
  const t = useT();
  const { players, view } = room.snapshot!;
  const r = view!.result!;
  const [peek, setPeek] = useState(false);
  const primary = useRef<HTMLButtonElement>(null);
  useEffect(() => primary.current?.focus(), [peek]);
  return (
    // Not modal: players still chat, talk and leave while the result is up.
    <dialog
      open
      className={`result ${peek ? 'peek' : ''}`}
      aria-label={t.result}
      onKeyDown={(e) => e.key === 'Escape' && setPeek(true)}
    >
      {r.winner === null ? (
        <h2>{t.draw}</h2>
      ) : (
        <>
          <h2>{t.wins(nameOf(t, players[r.winner], r.winner))}</h2>
          <p>{r.from === null ? t.selfDrawn : t.fromDiscard(nameOf(t, players[r.from], r.from))}</p>
          <div className="hand">
            {r.hand.map((tile, k) => (
              <Tile key={k} t={tile} />
            ))}
          </div>
          <div className="melds">
            <Melds melds={view!.melds[r.winner]} />
          </div>
          {r.line ? (
            <p>
              <CardLine text={r.line} /> {t.points(r.faan)}
              {r.jokerless && ` · ${t.jokerless}`}
            </p>
          ) : (
            <p>{r.yaku.map((id) => `${t.yaku[id]} +${POINTS[id]}`).join(' · ') || t.chicken}</p>
          )}
          <ul>
            {players.map((p, i) => (
              <li key={i}>
                {nameOf(t, p, i)}: {r.delta[i] > 0 && '+'}
                {r.delta[i]}
              </li>
            ))}
          </ul>
        </>
      )}
      {isHost ? (
        <button ref={primary} className="primary" onClick={room.start}>
          {t.nextHand}
        </button>
      ) : (
        <p>{t.hostDeals}</p>
      )}
      <button ref={isHost ? undefined : primary} onClick={() => setPeek((p) => !p)}>
        {peek ? t.showResult : t.viewTable}
      </button>
    </dialog>
  );
}
