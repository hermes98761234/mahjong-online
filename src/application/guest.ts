// Use cases of a joining browser: introduce itself, send moves, show what the host publishes.
import type { ChatMessage } from '../domain/table.ts';
import type { Denial, Link, Session, Snapshot, ToGuest } from './protocol.ts';

export function guestSession(
  { name: firstName, token, password }: { name: string; token: string; password: string },
  publish: (s: Snapshot) => void,
  denied: (reason: Denial) => void,
  publishChat: (messages: ChatMessage[]) => void = () => {},
) {
  let link: Link | null = null;
  let name = firstName;
  let media = { audio: false, video: false };

  const session: Session = {
    act: (action) => link?.send({ type: 'action', action }),
    say: (text) => link?.send({ type: 'chat', text }),
    rename: (next) => {
      name = next; // also what a later hello says
      link?.send({ type: 'rename', name });
    },
    setMedia: (audio, video) => {
      media = { audio, video };
      link?.send({ type: 'media', ...media });
    },
  };

  return {
    ...session,
    connected(to: Link) {
      link = to;
      link.send({ type: 'hello', name, token, password });
      link.send({ type: 'media', ...media });
    },
    received(data: unknown) {
      const msg = data as ToGuest;
      if (msg.type === 'sync') publish(msg);
      else if (msg.type === 'chat') publishChat(msg.messages);
      else if (msg.type === 'denied') denied(msg.reason);
    },
  };
}
