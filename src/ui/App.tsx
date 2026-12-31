import { useState } from 'react';
import type { RoomConfig } from '../infrastructure/peerRoom.ts';
import { useFocusControls } from './focus.ts';
import { useT } from './i18n.ts';
import { Lobby } from './Lobby.tsx';
import { SettingsProvider, type Settings } from './settings.tsx';
import { Solitaire } from './Solitaire.tsx';
import { TableScreen } from './TableScreen.tsx';

export default function App() {
  return <SettingsProvider>{(settings) => <Screens settings={settings} />}</SettingsProvider>;
}

function Screens({ settings }: { settings: Settings }) {
  useFocusControls();
  const t = useT();
  // An invite link (?room=CODE) sits down at once. A locked table then asks for its password.
  const [session, setSession] = useState<{ config: RoomConfig; id: number } | null>(() => {
    const code = new URLSearchParams(location.search).get('room')?.trim().toUpperCase().slice(0, 6);
    const name = localStorage.getItem('mj-name') || t.player;
    return code ? { config: { mode: 'join', name, code, password: '' }, id: 0 } : null;
  });
  const [alone, setAlone] = useState(false);
  const enter = (config: RoomConfig) => setSession((s) => ({ config, id: (s?.id ?? 0) + 1 }));
  const leave = () => {
    history.replaceState(null, '', location.pathname);
    setSession(null);
  };
  if (alone) return <Solitaire settings={settings} onLeave={() => setAlone(false)} />;
  return session ? (
    <TableScreen key={session.id} config={session.config} settings={settings} onEnter={enter} onLeave={leave} />
  ) : (
    <Lobby settings={settings} onEnter={enter} onSolitaire={() => setAlone(true)} />
  );
}
