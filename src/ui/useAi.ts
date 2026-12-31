// Switches the AI companion on and off and feeds it what happens at the table.
import { useEffect, useRef, useState } from 'react';
import { companion } from '../application/companion.ts';
import { aiSupported, createModel } from '../infrastructure/chromeAi.ts';
import { useT } from './i18n.ts';
import type { Room } from './useRoom.ts';

export type Ai = { supported: boolean; on: boolean; progress: number | null; failed: boolean; toggle: () => void };

export function useAi(room: Room, lang: string): Ai {
  const t = useT();
  const [bot, setBot] = useState<ReturnType<typeof companion> | null>(null);
  const [progress, setProgress] = useState<number | null>(null); // null when not loading
  const [failed, setFailed] = useState(false);
  const model = useRef<{ destroy: () => void } | null>(null);
  const alive = useRef(true);
  // The companion lives longer than one render, so it reaches the latest room and language through refs.
  const latest = useRef({ room, t });
  latest.current = { room, t };

  const off = () => {
    model.current?.destroy();
    model.current = null;
    setBot(null);
  };
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      model.current?.destroy();
    };
  }, []);

  useEffect(() => void bot?.chat(room.chat), [bot, room.chat]);
  useEffect(() => void (room.snapshot && bot?.table(room.snapshot)), [bot, room.snapshot]);

  const toggle = async () => {
    if (bot) return off();
    setFailed(false);
    setProgress(0);
    try {
      const loaded = await createModel(lang, setProgress);
      if (!alive.current) return loaded.destroy();
      model.current = loaded;
      setBot(
        companion(
          loaded,
          (seat, text) => latest.current.room.sayAsAi(seat, text),
          (seat) => latest.current.t.bots[seat],
        ),
      );
    } catch (e) {
      console.warn('AI', e);
      setFailed(true);
    }
    setProgress(null);
  };

  return { supported: aiSupported(), on: !!bot, progress, failed, toggle };
}
