// Messages between host and guests, and the port the application needs from a transport.
import type { Action, CardRef, SeatView } from '../domain/deal.ts';
import type { ChatMessage, Player, Summary } from '../domain/table.ts';

export type SeatedPlayer = Player & { peerId: string | null };
/** `seconds` is the time left to move, or before an automatic start while no deal is running. */
export type Snapshot = { seat: number; players: SeatedPlayer[]; view: SeatView | null; seconds: number; card?: CardRef };

export type ToHost =
  | { type: 'hello'; name: string; token: string; password: string }
  | { type: 'info' } // ask about a table without sitting down
  | { type: 'action'; action: Action }
  | { type: 'media'; audio: boolean; video: boolean }
  | { type: 'chat'; text: string }
  | { type: 'rename'; name: string };
export type Denial = 'full' | 'password';
export type ToGuest =
  | ({ type: 'sync' } & Snapshot)
  | ({ type: 'info' } & Summary)
  | { type: 'chat'; messages: ChatMessage[] } // the whole log: it is short
  | { type: 'denied'; reason: Denial };

/** A message channel to the other side. */
export type Link = { peerId: string; send: (message: ToHost | ToGuest) => void };

/** What any player's interface can ask for. */
export type Session = {
  act: (action: Action) => void;
  setMedia: (audio: boolean, video: boolean) => void;
  say: (text: string) => void;
  rename: (name: string) => void;
};
/** Only the host can deal, and only the host's AI can speak for a bot. */
export type HostSession = Session & { start: () => void; sayAsAi: (seat: number | null, text: string) => void };
