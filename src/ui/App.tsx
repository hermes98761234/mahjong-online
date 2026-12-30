import { useEffect, useRef, useState } from 'react';
import type { SeatedPlayer } from '../application/protocol.ts';
import type { Action } from '../domain/deal.ts';
import type { Meld } from '../domain/scoring.ts';
import { useMedia } from '../infrastructure/media.ts';
import { findOpenTable, type RoomConfig } from '../infrastructure/peerRoom.ts';
import { tileName, useT, type Dict } from './i18n.ts';
import { Lobby } from './Lobby.tsx';
import { SettingsBar, SettingsProvider, type Settings } from './settings.tsx';
import { Tile } from './Tile.tsx';
import { useRoom, type Room } from './useRoom.ts';

const MERGE_CHECK_MS = 12_000;

export default function App() {
  return <SettingsProvider>{(settings) => <Screens settings={settings} />}</SettingsProvider>;
}

function Screens({ settings }: { settings: Settings }) {
  const [session, setSession] = useState<{ config: RoomConfig; id: number } | null>(null);
  const enter = (config: RoomConfig) => setSession((s) => ({ config, id: (s?.id ?? 0) + 1 }));
  const leave = () => {
    history.replaceState(null, '', location.pathname);
    setSession(null);
  };
  return session ? (
    <Table key={session.id} config={session.config} settings={settings} onEnter={enter} onLeave={leave} />
  ) : (
    <Lobby settings={settings} onEnter={enter} />
  );
}

function Video({ stream, muted, hidden }: { stream: MediaStream; muted?: boolean; hidden: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={hidden ? 'off' : ''} />;
}

type Media = ReturnType<typeof useMedia>;

/** Bot seats and abandoned seats are named here so that the text follows the chosen language. */
const nameOf = (t: Dict, p: SeatedPlayer, seat: number) =>
  p.name === null ? t.bots[seat] : p.human ? p.name : `${p.name} (${t.bot})`;

function Avatar({ player, seat, me, media }: { player: SeatedPlayer; seat: number; me: boolean; media: Media }) {
  const t = useT();
  const stream = me ? media.local : player.peerId ? media.remote[player.peerId] : undefined;
  return (
    <div className="avatar">
      {!player.video && <span aria-hidden>{nameOf(t, player, seat)[0]}</span>}
      {stream && <Video stream={stream} muted={me} hidden={!player.video} />}
      {player.audio && (
        <em title={t.mic(true)} aria-label={t.mic(true)}>
          🎙
        </em>
      )}
    </div>
  );
}

type TableProps = { config: RoomConfig; settings: Settings; onEnter: (c: RoomConfig) => void; onLeave: () => void };

function Table({ config, settings, onEnter, onLeave }: TableProps) {
  const t = useT();
  const room = useRoom(config);
  const { snapshot, code } = room;
  const solo = config.mode === 'solo';
  const isHost = config.mode !== 'join';
  const media = useMedia(room.peer, snapshot?.players.flatMap((p) => p.peerId ?? []) ?? []);
  // Report what is really capturing, so others never wait on a denied device.
  const audio = !!media.local?.getAudioTracks().length;
  const video = !!media.local?.getVideoTracks().length;
  useEffect(() => room.setMedia(audio, video), [audio, video, !!snapshot]);

  // Two quick-match players can open two tables at the same moment. The higher one moves to the lower.
  const lonely =
    config.mode === 'host' && config.quick && !!code && !snapshot?.view && snapshot?.players.filter((p) => p.human).length === 1;
  useEffect(() => {
    if (!lonely) return;
    let live = true;
    const id = setInterval(async () => {
      const other = await findOpenTable(code);
      if (live && other) onEnter({ mode: 'join', name: config.name, code: other.code, password: '', quick: true });
    }, MERGE_CHECK_MS);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [lonely, code]);

  if (room.error || !snapshot) {
    return (
      <main className="lobby">
        <p role="status">{room.error ? t.errors[room.error] : t.connecting}</p>
        {room.error === 'password' && config.mode === 'join' ? (
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              onEnter({ ...config, password: String(new FormData(e.currentTarget).get('password')) });
            }}
          >
            <label>
              {t.enterPassword}
              <input name="password" type="password" autoFocus required />
            </label>
            <button>{t.join}</button>
          </form>
        ) : (
          room.error && <button onClick={() => onEnter({ ...config })}>{t.tryAgain}</button>
        )}
        <button onClick={onLeave}>{t.back}</button>
      </main>
    );
  }

  return (
    <div className="game">
      <header>
        <strong>{t.table(code)}</strong>
        {!solo && <CopyInvite code={code} />}
        <span className="spacer" />
        {!solo && (
          <>
            <button aria-pressed={media.wanted.audio} onClick={() => media.toggle('audio')}>
              🎙 {t.mic(media.wanted.audio)}
            </button>
            <button aria-pressed={media.wanted.video} onClick={() => media.toggle('video')}>
              📷 {t.camera(media.wanted.video)}
            </button>
          </>
        )}
        <SettingsBar {...settings} />
        <button
          onClick={() => {
            if (!isHost || solo || confirm(t.confirmLeave)) onLeave();
          }}
        >
          {t.leave}
        </button>
      </header>
      {media.error && (
        <p className="warn">
          {t.deviceError[media.error.device]} ({media.error.name})
        </p>
      )}
      {snapshot.view ? (
        <Board room={room} media={media} isHost={isHost} />
      ) : (
        <Waiting room={room} media={media} isHost={isHost} quick={'quick' in config && !!config.quick} />
      )}
    </div>
  );
}

function CopyInvite({ code }: { code: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}${location.pathname}?room=${code}`;
  return (
    <button
      onClick={() =>
        navigator.clipboard.writeText(link).then(
          () => setCopied(true),
          () => prompt(t.copyInvite, link),
        )
      }
    >
      {copied ? `${t.copied} ✓` : t.copyInvite}
    </button>
  );
}

type PanelProps = { room: Room; media: Media; isHost: boolean };

function Waiting({ room, media, isHost, quick }: PanelProps & { quick: boolean }) {
  const t = useT();
  const { players, seat, seconds } = room.snapshot!;
  return (
    <main className="waiting">
      <h2>{t.waitingTitle}</h2>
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
        <button className="primary" onClick={room.start}>
          {t.startGame}
        </button>
      ) : (
        <p>{t.hostStarts}</p>
      )}
    </main>
  );
}

type CountdownProps = { seconds: number; reset: unknown; text?: (s: number) => string };

function Countdown({ seconds, reset, text = (s) => `${s}s` }: CountdownProps) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    setLeft(seconds);
    const end = Date.now() + seconds * 1000;
    const id = setInterval(() => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000))), 500);
    return () => clearInterval(id);
  }, [seconds, reset]);
  return seconds ? <span className="timer">{text(left)}</span> : null;
}

function Board({ room, media, isHost }: PanelProps) {
  const t = useT();
  const { players, seat, view, seconds } = room.snapshot!;
  const v = view!;
  const [selected, setSelected] = useState<number | null>(null); // index in hand
  useEffect(() => setSelected(null), [v.hand.join()]);

  const canDiscard = v.actions.some((a) => a.type === 'discard');
  const calls = v.actions.filter((a) => a.type !== 'discard');
  const discard = (tile: number) => room.act({ type: 'discard', tile });
  // First tap selects, second tap discards, so a stray touch never throws a tile away.
  const tap = (i: number) => (selected === i ? discard(v.hand[i]) : setSelected(i));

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
    if (a.type === 'chow') return `${t.chow} ${(a.tile % 9) + 1}-${(a.tile % 9) + 3}`;
    return `${t.kong} ${tileName(t, a.tile)}`;
  };

  return (
    <main className="board">
      {[0, 1, 2, 3].map((offset) => {
        const i = (seat + offset) % 4;
        const p = players[i];
        const active = v.phase === 'discard' && v.turn === i;
        return (
          <section key={i} className={`seat pos${offset} ${active ? 'active' : ''}`}>
            <div className="who">
              <Avatar player={p} seat={i} me={offset === 0} media={media} />
              <div>
                <b>{nameOf(t, p, i)}</b>
                <span>
                  {t.winds[(i - v.dealer + 4) % 4]} · {t.points(v.scores[i])}
                </span>
              </div>
            </div>
            <div className="melds">
              <Melds melds={v.melds[i]} />
            </div>
            {offset !== 0 && (
              <div className="backs" aria-label={t.tiles(v.handSizes[i])}>
                {Array.from({ length: v.handSizes[i] }, (_, k) => (
                  <Tile key={k} t={-1} />
                ))}
              </div>
            )}
            <div className="pond" aria-label={t.discards(nameOf(t, p, i))}>
              {v.discards[i].map((tile, k) => (
                <Tile key={k} t={tile} className={v.last?.seat === i && k === v.discards[i].length - 1 ? 'fresh' : ''} />
              ))}
            </div>
          </section>
        );
      })}

      <div className="center">
        <b>{t.round(t.winds[v.round])}</b>
        <span>{t.tilesLeft(v.wallLeft)}</span>
        <Countdown seconds={seconds} reset={room.snapshot} />
      </div>

      <div className="mine">
        <div className="calls">
          {calls.map((a, k) => (
            <button key={k} className={a.type === 'hu' ? 'primary' : ''} onClick={() => room.act(a)}>
              {label(a)}
            </button>
          ))}
          {canDiscard && <span>{selected === null ? t.yourTurn : t.tapAgain}</span>}
        </div>
        <div className="hand">
          {hand.map(({ tile, i }, k) => (
            <Tile
              key={i}
              t={tile}
              onClick={canDiscard ? () => tap(i) : undefined}
              className={`${selected === i ? 'selected' : ''} ${v.drawn !== null && k === hand.length - 1 ? 'drawn' : ''}`}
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
      {(m.type === 'chow' ? [0, 1, 2] : m.type === 'pung' ? [0, 0, 0] : [0, 0, 0, 0]).map((d, n) => (
        <Tile key={n} t={m.tile < 0 || (m.concealed && (n === 0 || n === 3)) ? -1 : m.tile + d} />
      ))}
    </span>
  ));

function ResultCard({ room, isHost }: { room: Room; isHost: boolean }) {
  const t = useT();
  const { players, view } = room.snapshot!;
  const r = view!.result!;
  const [peek, setPeek] = useState(false);
  return (
    <div className={`result ${peek ? 'peek' : ''}`} role="dialog" aria-label={t.result}>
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
          <p>{r.yaku.map(([id, faan]) => `${t.yaku[id]} +${faan}`).join(' · ') || t.chicken}</p>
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
        <button className="primary" onClick={room.start}>
          {t.nextHand}
        </button>
      ) : (
        <p>{t.hostDeals}</p>
      )}
      <button onClick={() => setPeek((p) => !p)}>{peek ? t.showResult : t.viewTable}</button>
    </div>
  );
}
