// The table before the first deal.
import { kindOf } from '../domain/deal.ts';
import { Countdown } from './Countdown.tsx';
import { useT } from './i18n.ts';
import { Avatar, nameOf, type Media } from './players.tsx';
import type { Room } from './useRoom.ts';

type Props = { room: Room; media: Media; isHost: boolean; quick: boolean };

export function Waiting({ room, media, isHost, quick }: Props) {
  const t = useT();
  const { players, seat, seconds, game } = room.snapshot!;
  return (
    <main className="waiting">
      <h2>{t.waitingTitle}</h2>
      <p>{typeof game === 'object' ? `${t.kinds.american}: ${game.name}` : t.kinds[kindOf(game)]}</p>
      {quick && <p role="status">{seconds ? <Countdown seconds={seconds} reset={room.snapshot} text={t.startsIn} /> : t.searchingPlayers}</p>}
      <ul>
        {players.map((p, i) => (
          <li key={i}>
            <Avatar player={p} seat={i} me={i === seat} media={media} />
            <span>
              {p.peerId ? nameOf(t, p, i) : t.openSeat}
              {i === seat && ` (${t.you})`}
            </span>
          </li>
        ))}
      </ul>
      {isHost ? (
        <button className="primary" autoFocus onClick={room.start}>
          {t.startGame}
        </button>
      ) : (
        <p>{t.hostStarts}</p>
      )}
    </main>
  );
}
