// Use cases of a joining browser: introduce itself, send moves, show what the host publishes.
import type { Denial, Link, Session, Snapshot, ToGuest } from './protocol.ts';

export function guestSession(
  { name, token, password }: { name: string; token: string; password: string },
  publish: (s: Snapshot) => void,
  denied: (reason: Denial) => void,
) {
  let link: Link | null = null;
  let media = { audio: false, video: false };

  const session: Session = {
    act: (action) => link?.send({ type: 'action', action }),
    setMedia: (audio, video) => {
      media = { audio, video };
      link?.send({ type: 'media', ...media });
    },
    start() {},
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
      else if (msg.type === 'denied') denied(msg.reason);
    },
  };
}
