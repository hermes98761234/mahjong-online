// One visit to a table: connection state, header controls, then the waiting room or the board.
import { useEffect, useRef, useState } from 'react';
import { useMedia } from '../infrastructure/media.ts';
import { kindOf, type Kind } from '../domain/deal.ts';
import type { RoomConfig } from '../infrastructure/peerRoom.ts';
import { findOpenTable } from '../infrastructure/tableList.ts';
import { Board } from './Board.tsx';
import { Control } from './Control.tsx';
import { useGameLog } from './GameLog.tsx';
import { useT } from './i18n.ts';
import { Help, SettingsBar, type Settings } from './settings.tsx';
import { SidePanel, type Tab } from './SidePanel.tsx';
import { useAi } from './useAi.ts';
import { useRoom } from './useRoom.ts';
import { Waiting } from './Waiting.tsx';

const MERGE_CHECK_MS = 12_000;

/** Two quick-match players can open two tables at once. The one with the higher code moves to the lower. */
function useMergeQuickTables(active: boolean, kind: Kind, code: string, moveTo: (code: string) => void) {
  useEffect(() => {
    if (!active) return;
    let live = true;
    const id = setInterval(async () => {
      const other = await findOpenTable(kind, code);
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('table');
  const [readId, setReadId] = useState(0);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeMenu = () => {
    setMenuOpen(false);
    menuButton.current?.focus();
  };
  const lastId = room.chat.at(-1)?.id ?? 0;
  if (menuOpen && tab === 'chat' && readId !== lastId) setReadId(lastId);
  const unread = room.chat.filter((m) => m.id > readId).length;
  const log = useGameLog(room.snapshot);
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
  useMergeQuickTables(isHost && quick && !!code && alone, kindOf(snapshot?.game), code, (other) =>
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
        <div className="toolbar">
          {!solo &&
            (['audio', 'video'] as const).map((kind) => {
              const on = media.wanted[kind];
              return (
                <Control
                  key={kind}
                  icon={kind === 'audio' ? 'mic' : 'camera'}
                  label={kind === 'audio' ? t.mic(on) : t.camera(on)}
                  off={!on}
                  aria-pressed={on}
                  onClick={() => media.toggle(kind)}
                />
              );
            })}
          <Control
            ref={menuButton}
            icon="panel"
            label={t.menu}
            aria-pressed={menuOpen}
            onClick={() => {
              if (!menuOpen && unread) setTab('chat'); // what is waiting comes first
              setMenuOpen((o) => !o);
            }}
          >
            {unread > 0 && <span className="badge">{unread}</span>}
          </Control>
          <Help />
          <Control icon="settings" label={t.settings} popoverTarget="menu" />
          <div id="menu" popover="auto">
            <NameForm name={snapshot.players[snapshot.seat].name ?? ''} onName={room.rename} />
            <SettingsBar {...settings} />
          </div>
          <Control
            icon="leave"
            label={t.leave}
            className="hangup"
            onClick={() => {
              if (!isHost || solo || confirm(t.confirmLeave)) onLeave();
            }}
          />
        </div>
      </header>
      {media.error && (
        <p className="warn">
          {t.deviceError[media.error.device]} ({media.error.name})
        </p>
      )}
      <SidePanel open={menuOpen} tab={tab} onTab={setTab} onClose={closeMenu} unread={unread} log={log} room={room} ai={ai} isHost={isHost} />
      {snapshot.view ? (
        <Board room={room} media={media} isHost={isHost} />
      ) : (
        <Waiting room={room} media={media} isHost={isHost} quick={quick} />
      )}
    </div>
  );
}

/** Saved on Enter, on the tick and on leaving the field. */
function NameForm({ name, onName }: { name: string; onName: (name: string) => void }) {
  const t = useT();
  const save = (input: HTMLInputElement) => {
    const next = input.value.trim();
    if (!next) return void (input.value = name);
    localStorage.setItem('mj-name', next);
    onName(next);
  };
  return (
    <form
      className="rename"
      onSubmit={(e) => {
        e.preventDefault();
        save(e.currentTarget.elements.namedItem('nick') as HTMLInputElement);
      }}
    >
      <label>
        {t.yourName}
        <input key={name} name="nick" defaultValue={name} maxLength={16} autoComplete="off" onBlur={(e) => save(e.currentTarget)} />
      </label>
      <Control icon="done" label={t.save} />
    </form>
  );
}

function CopyInvite({ code }: { code: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}${location.pathname}?room=${code}`;
  return (
    <Control
      icon={copied ? 'done' : 'link'}
      label={copied ? t.copied : t.copyInvite}
      onClick={() =>
        navigator.clipboard.writeText(link).then(
          () => setCopied(true),
          () => prompt(t.copyInvite, link),
        )
      }
    />
  );
}
