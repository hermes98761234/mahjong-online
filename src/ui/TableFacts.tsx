// The "Table" tab: the round and the score sheet.
import type { Snapshot } from '../application/protocol.ts';
import { kindOf } from '../domain/deal.ts';
import { useT } from './i18n.ts';
import { nameOf } from './players.tsx';
import { Tile } from './Tile.tsx';

export function TableFacts({ snapshot, seats }: { snapshot: Snapshot; seats: readonly number[] }) {
  const t = useT();
  const { players, seat, view, game } = snapshot;
  const kind = kindOf(game);
  const score = (i: number) => view?.scores[i] ?? 0;
  const ranked = [...seats].sort((a, b) => score(b) - score(a));
  return (
    <div className="facts">
      {view && (
        <>
          <h3>{kind === 'hk' ? t.round(t.winds[view.round]) : t.kinds[kind]}</h3>
          <dl>
            {typeof game === 'object' && (
              <>
                <dt>{t.cardName}</dt>
                <dd>{game.name}</dd>
              </>
            )}
            {kind === 'hk' && (
              <>
                <dt>{t.prevailing}</dt>
                <dd>
                  <Tile t={27 + view.round} /> {t.winds[view.round]}
                </dd>
              </>
            )}
            <dt>{t.dealer}</dt>
            <dd>{nameOf(t, players[view.dealer], view.dealer)}</dd>
            <dt>{t.wall}</dt>
            <dd>{view.wallLeft}</dd>
            {kind === 'hk' && (
              <>
                <dt>{t.minimum}</dt>
                <dd>{t.noMinimum}</dd>
              </>
            )}
          </dl>
        </>
      )}
      <h4>{t.scores}</h4>
      <ol>
        {ranked.map((i) => (
          <li key={i} className={i === seat ? 'me' : ''}>
            {/* Equal scores share a place. */}
            <span>{1 + seats.filter((j) => score(j) > score(i)).length}.</span>
            <b>
              {nameOf(t, players[i], i)}
              {i === seat && <span className="badge">{t.youBadge}</span>}
            </b>
            <span>{score(i)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
