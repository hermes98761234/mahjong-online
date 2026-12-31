import { useEffect, useRef, useState } from 'react';
import type Peer from 'peerjs';
import type { ChatMessage } from '../domain/table.ts';
import type { HostSession, Session, Snapshot } from '../application/protocol.ts';
import { openRoom, type RoomConfig, type RoomError } from '../infrastructure/peerRoom.ts';

export type Room = HostSession & { peer: Peer | null; code: string; snapshot: Snapshot | null; error: RoomError | null; chat: ChatMessage[] };

/** `config` must not change for the life of the component. */
export function useRoom(config: RoomConfig): Room {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState<RoomError | null>(null);
  const [peer, setPeer] = useState<Peer | null>(null);
  const [code, setCode] = useState('');
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const session = useRef<Session | HostSession | null>(null);

  useEffect(
    () =>
      openRoom(config, {
        onSession: (s) => (session.current = s),
        onPeer: setPeer,
        onCode: setCode,
        onSnapshot: setSnapshot,
        onChat: setChat,
        onError: setError,
      }),
    [config],
  );

  return {
    peer,
    code,
    snapshot,
    error,
    chat,
    say: (text) => session.current?.say(text),
    rename: (name) => session.current?.rename(name),
    // A guest has no sayAsAi() or start(), and the interface offers them to the host only.
    sayAsAi: (seat, text) => session.current && 'sayAsAi' in session.current && session.current.sayAsAi(seat, text),
    act: (action) => session.current?.act(action),
    setMedia: (audio, video) => session.current?.setMedia(audio, video),
    start: () => session.current && 'start' in session.current && session.current.start(),
  };
}
