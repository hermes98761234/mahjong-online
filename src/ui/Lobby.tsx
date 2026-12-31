import { useCallback, useEffect, useState } from 'react';
import { kindOf } from '../domain/deal.ts';
import { SEATS } from '../domain/seats.ts';
import type { RoomConfig } from '../infrastructure/peerRoom.ts';
import { findOpenTable, listTables, type ListedTable } from '../infrastructure/tableList.ts';
import { CardEditor, GameSelect, useGame } from './cards.tsx';
import { useT } from './i18n.ts';
import { Help, SettingsBar, type Settings } from './settings.tsx';

type Props = { settings: Settings; onEnter: (c: RoomConfig) => void; onSolitaire: () => void };

export function Lobby({ settings, onEnter, onSolitaire }: Props) {
  const t = useT();
  const [name, setName] = useState(localStorage.getItem('mj-name') ?? '');
  const [code, setCode] = useState('');
  const [listed, setListed] = useState(true);
  const [password, setPassword] = useState('');
  const [tables, setTables] = useState<ListedTable[] | null>(null); // null while searching
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const games = useGame();
  const { rules } = games;

  const me = () => {
    const clean = name.trim() || t.player;
    localStorage.setItem('mj-name', clean);
    return clean;
  };
  const join = (code: string, quick = false) => onEnter({ mode: 'join', name: me(), code, password: '', quick });

  const refresh = useCallback(() => {
    setSearching(true);
    listTables().then((found) => {
      setTables(found);
      setSearching(false);
    });
  }, []);
  useEffect(refresh, [refresh]);

  const quickMatch = async () => {
    setBusy(true);
    const open = await findOpenTable(kindOf(rules));
    if (open) join(open.code, true);
    else onEnter({ mode: 'host', name: me(), listed: true, password: '', quick: true, game: rules });
  };

  return (
    <main className="lobby">
      <div className="top">
        <SettingsBar {...settings} />
        <Help />
      </div>
      <h1>
        <span aria-hidden>中</span> Mahjong Online
      </h1>
      <p>{t.tagline}</p>
      <label>
        {t.yourName}
        <input value={name} maxLength={16} onChange={(e) => setName(e.target.value)} placeholder={t.player} />
      </label>

      <GameSelect {...games} />

      <button className="primary big" autoFocus disabled={busy} onClick={quickMatch}>
        {busy ? t.searching : t.quickMatch}
        <small>{t.quickMatchHint}</small>
      </button>
      <button className="big" onClick={() => onEnter({ mode: 'solo', name: me(), game: rules })}>
        {t.playBots}
        <small>{t.playBotsHint}</small>
      </button>
      <button className="big" onClick={onSolitaire}>
        {t.solitaire}
        <small>{t.solitaireHint}</small>
      </button>

      <section className="card">
        <div className="row">
          <h2>{t.openTables}</h2>
          <button onClick={refresh} disabled={searching}>
            {searching ? t.searching : t.refresh}
          </button>
        </div>
        {tables && !tables.length && !searching && <p>{t.noTables}</p>}
        <ul className="tables">
          {tables?.map((x) => (
            <li key={x.code}>
              <span>
                <b>
                  {x.locked && (
                    <span title={t.locked} aria-label={t.locked}>
                      🔒{' '}
                    </span>
                  )}
                  {x.host}
                </b>
                <small>
                  {t.kinds[x.kind]} · {t.seats(x.humans)} · {x.started ? t.inPlay : t.waiting}
                </small>
              </span>
              <button onClick={() => join(x.code)} disabled={x.humans >= SEATS.length}>
                {t.join}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <details className="card">
        <summary>{t.createTable}</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onEnter({ mode: 'host', name: me(), listed, password, quick: false, game: rules });
          }}
        >
          <label className="check">
            <input type="checkbox" checked={listed} onChange={(e) => setListed(e.target.checked)} />
            {t.listTable}
          </label>
          <label>
            {t.password}
            <input type="password" autoComplete="new-password" value={password} maxLength={32} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button>{t.create}</button>
        </form>
      </details>

      <details className="card">
        <summary>{t.joinByCode}</summary>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim()) join(code.trim());
          }}
        >
          <label>
            {t.tableCode}
            <input value={code} maxLength={6} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </label>
          <button disabled={!code.trim()}>{t.join}</button>
        </form>
      </details>
      <CardEditor {...games} />
    </main>
  );
}
