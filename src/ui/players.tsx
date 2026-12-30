// How a player appears: name, camera picture and microphone mark.
import { useEffect, useRef } from 'react';
import type { SeatedPlayer } from '../application/protocol.ts';
import type { useMedia } from '../infrastructure/media.ts';
import { useT, type Dict } from './i18n.ts';

function Video({ stream, muted, hidden }: { stream: MediaStream; muted?: boolean; hidden: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={hidden ? 'off' : ''} />;
}

export type Media = ReturnType<typeof useMedia>;

/** Bot seats and abandoned seats are named here so that the text follows the chosen language. */
export const nameOf = (t: Dict, p: SeatedPlayer, seat: number) =>
  p.name === null ? t.bots[seat] : p.human ? p.name : `${p.name} (${t.bot})`;

export function Avatar({ player, seat, me, media }: { player: SeatedPlayer; seat: number; me: boolean; media: Media }) {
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
