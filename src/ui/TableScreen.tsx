// One visit to a table: connection state, header controls, then the waiting room or the board.
import { useEffect, useRef, useState } from 'react';
import { useMedia } from '../infrastructure/media.ts';
import type { RoomConfig } from '../infrastructure/peerRoom.ts';
import { findOpenTable } from '../infrastructure/tableList.ts';
import { Board } from './Board.tsx';
import { Chat } from './Chat.tsx';
import { useT } from './i18n.ts';
import { SettingsBar, type Settings } from './settings.tsx';
import { useAi } from './useAi.ts';
import { useRoom } from './useRoom.ts';
import { Waiting } from './Waiting.tsx';

const MERGE_CHECK_MS = 12_000;

/** Two quick-match players can open two tables at once. The one with the higher code moves to the lower. */
function useMergeQuickTables(active: boolean, code: string, moveTo: (code: string) => void) {
  useEffect(() => {
    if (!active) return;
    let live = true;
    const id = setInterval(async () => {
      const other = await findOpenTable(code);
      if (live && other) moveTo(other.code);
    }, MERGE_CHECK_MS);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [active, code]);
}

type Props = { config: RoomConfig; settings: Settings; onEnter: (c: RoomConfig) => void; onLeave: () => void };

export function TableScreen({ config, settings, onEnter, onLeave }: Props) {
  const t = useT();
  const room = useRoom(config);
  const ai = useAi(room, settings.lang);
  const [chatOpen, setChatOpen] = useState(false);
  const [readId, setReadId] = useState(0);
  const chatButton = useRef<HTMLButtonElement>(null);
  const closeChat = () => {
    setChatOpen(false);
    chatButton.current?.focus();
  };
  const lastId = room.chat.at(-1)?.id ?? 0;
  if (chatOpen && readId !== lastId) setReadId(lastId);
  const unread = room.chat.filter((m) => m.id > readId).length;
  const { snapshot, code } = room;
  const solo = config.mode === 'solo';
  const isHost = config.mode !== 'join';
  const quick = config.mode !== 'solo' && !!config.quick;
  const media = useMedia(room.peer, snapshot?.players.flatMap((p) => p.peerId ?? []) ?? []);
  // Report what is really capturing, so others never wait on a denied device.
  const audio = !!media.local?.getAudioTracks().length;
  const video = !!media.local?.getVideoTracks().length;
  useEffect(() => room.setMedia(audio, video), [audio, video, !!snapshot]);

  const alone = !snapshot?.view && snapshot?.players.filter((p) => p.human).length === 1;
  useMergeQuickTables(isHost && quick && !!code && alone, code, (other) =>
    onEnter({ mode: 'join', name: config.name, code: other, password: '', quick: true }),
  );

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
          room.error && <button autoFocus onClick={() => onEnter({ ...config })}>{t.tryAgain}</button>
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
        <button ref={chatButton} aria-pressed={chatOpen} aria-label={t.chat} onClick={() => setChatOpen((o) => !o)}>
          💬 <span className="label">{t.chat}</span>
          {unread > 0 && <span className="badge">{unread}</span>}
        </button>
        {!solo && (
          <>
            {(['audio', 'video'] as const).map((kind) => {
              const on = media.wanted[kind];
              const text = kind === 'audio' ? t.mic(on) : t.camera(on);
              return (
                <button key={kind} aria-pressed={on} aria-label={text} onClick={() => media.toggle(kind)}>
                  {kind === 'audio' ? '🎙' : '📷'} <span aria-hidden>{on ? '✓' : '✕'}</span> <span className="label">{text}</span>
                </button>
              );
            })}
          </>
        )}
        <button popoverTarget="menu" aria-label={t.settings}>
          ⚙ <span className="label">{t.settings}</span>
        </button>
        <div id="menu" popover="auto">
          <SettingsBar {...settings} />
        </div>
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
      {chatOpen && <Chat room={room} ai={ai} isHost={isHost} onClose={closeChat} />}
      {snapshot.view ? (
        <Board room={room} media={media} isHost={isHost} />
      ) : (
        <Waiting room={room} media={media} isHost={isHost} quick={quick} />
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
      aria-label={t.copyInvite}
      onClick={() =>
        navigator.clipboard.writeText(link).then(
          () => setCopied(true),
          () => prompt(t.copyInvite, link),
        )
      }
    >
      {copied ? '✓' : '🔗'} <span className="label">{copied ? t.copied : t.copyInvite}</span>
    </button>
  );
}
