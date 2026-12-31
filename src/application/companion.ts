// The AI table companion: decides when to speak and what to ask the model. It only ever sees
// what is public at the table (the chat and who won), never anyone's tiles.
import type { ChatMessage } from '../domain/table.ts';
import type { Snapshot } from './protocol.ts';

/** A text model. `destroy` frees it. */
export type Model = { ask: (prompt: string) => Promise<string>; destroy: () => void };

const HISTORY = 8;
const REPLY_LENGTH = 200;

export function companion(
  model: Model,
  speak: (seat: number | null, text: string) => void,
  nameOf: (seat: number) => string,
) {
  let seenId: number | null = null; // chat from before the AI joined is not answered
  let phase: 'waiting' | 'playing' | 'over' | null = null;
  let players: Snapshot['players'] = [];
  let log: ChatMessage[] = [];
  let busy = false;
  let next: string | null = null; // ponytail: only the newest request waits; a queue would answer stale lines

  const author = (m: ChatMessage) => m.name ?? (m.seat === null ? 'AI' : nameOf(m.seat));

  /** Speak as the bot somebody named, else the first bot, else without a seat. */
  function persona(said: string) {
    const bots = players.flatMap((p, i) => (p.human ? [] : [i]));
    return bots.find((i) => said.toLowerCase().includes(nameOf(i).toLowerCase())) ?? bots[0] ?? null;
  }

  async function respond(situation: string) {
    if (busy) return void (next = situation);
    busy = true;
    const seat = persona(situation);
    const history = log.slice(-HISTORY).map((m) => `${author(m)}: ${m.text}`);
    try {
      const reply = await model.ask(
        [
          `You are ${seat === null ? 'AI' : nameOf(seat)}.`,
          history.length ? `Recent chat:\n${history.join('\n')}` : '',
          situation,
          'Write only your chat message.',
        ].join('\n'),
      );
      speak(seat, reply.trim().split('\n')[0].replace(/^["“]|["”]$/g, '').slice(0, REPLY_LENGTH));
    } catch (e) {
      console.warn('AI reply', e);
    }
    busy = false;
    const waiting = next;
    next = null;
    if (waiting) await respond(waiting);
  }

  return {
    chat(messages: ChatMessage[]) {
      log = messages;
      const fresh = seenId === null ? [] : messages.filter((m) => m.id > seenId!);
      seenId = messages.at(-1)?.id ?? 0;
      const last = fresh.findLast((m) => !m.ai); // never answers itself
      if (last) return respond(`${author(last)} says: "${last.text}". Reply to them.`);
    },
    table(snapshot: Snapshot) {
      players = snapshot.players;
      const view = snapshot.view;
      const now = !view ? 'waiting' : view.result ? 'over' : 'playing';
      const before = phase;
      phase = now;
      if (before === null || before === now) return;
      if (before === 'waiting' && now === 'playing') return respond('The game starts now. Greet the players.');
      const winner = view?.result?.winner;
      if (now === 'over' && winner != null) {
        const name = players[winner].name ?? nameOf(winner);
        return respond(`${name} just won the hand. Say something about it.`);
      }
    },
  };
}
