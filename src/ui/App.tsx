import { useState } from 'react';
import type { RoomConfig } from '../infrastructure/peerRoom.ts';
import { useFocusControls } from './focus.ts';
import { Lobby } from './Lobby.tsx';
import { SettingsProvider, type Settings } from './settings.tsx';
import { TableScreen } from './TableScreen.tsx';

export default function App() {
  return <SettingsProvider>{(settings) => <Screens settings={settings} />}</SettingsProvider>;
}

function Screens({ settings }: { settings: Settings }) {
  useFocusControls();
  const [session, setSession] = useState<{ config: RoomConfig; id: number } | null>(null);
  const enter = (config: RoomConfig) => setSession((s) => ({ config, id: (s?.id ?? 0) + 1 }));
  const leave = () => {
    history.replaceState(null, '', location.pathname);
    setSession(null);
  };
  return session ? (
    <TableScreen key={session.id} config={session.config} settings={settings} onEnter={enter} onLeave={leave} />
  ) : (
    <Lobby settings={settings} onEnter={enter} />
  );
}
