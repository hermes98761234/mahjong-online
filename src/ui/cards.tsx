// American cards: the ones saved in this browser, the game selector, and how a card looks.
import { useState } from 'react';
import { readCard } from '../domain/card.ts';
import type { CardRef, Game } from '../domain/deal.ts';
import { HOUSE_CARD } from '../domain/houseCard.ts';
import { useT } from './i18n.ts';

const LIMIT = 8000; // the card travels with every update to the guests

const saved = (): CardRef[] => {
  try {
    return JSON.parse(localStorage.getItem('mj-cards') ?? '[]');
  } catch {
    return [];
  }
};

/** The choice of rules. */
export function useGame() {
  const t = useT();
  const [cards, setCards] = useState(saved);
  const [game, setGame] = useState(localStorage.getItem('mj-game') ?? 'hk');
  const choose = (next: string) => {
    localStorage.setItem('mj-game', next);
    setGame(next);
  };
  const store = (next: CardRef[]) => {
    localStorage.setItem('mj-cards', JSON.stringify(next));
    setCards(next);
  };
  const house = { name: t.houseCard, text: HOUSE_CARD };
  const rules: Game =
    game === 'hk' ? undefined : game === 'filipino' ? 'filipino' : (cards.find((c) => `card:${c.name}` === game) ?? house);
  const save = (c: CardRef) => {
    store([...cards.filter((x) => x.name !== c.name), c]);
    choose(`card:${c.name}`);
  };
  const remove = (name: string) => store(cards.filter((c) => c.name !== name));
  return { game, rules, cards, choose, save, remove };
}

export function GameSelect({ game, cards, choose }: ReturnType<typeof useGame>) {
  const t = useT();
  return (
    <label>
      {t.game}
      <select value={game} onChange={(e) => choose(e.target.value)}>
        <option value="hk">{t.kinds.hk}</option>
        <option value="filipino">{t.kinds.filipino}</option>
        <optgroup label={t.kinds.american}>
          <option value="house">
            {t.kinds.american}: {t.houseCard}
          </option>
          {cards.map((c) => (
            <option key={c.name} value={`card:${c.name}`}>
              {t.kinds.american}: {c.name}
            </option>
          ))}
        </optgroup>
      </select>
    </label>
  );
}

/** One hand as written on the card. The suit letters become colours. */
export const CardLine = ({ text }: { text: string }) => (
  <span className="cardline">
    {text
      .split(/\s+/)
      .filter((w) => !/^(~|C|=\d+)$/.test(w))
      .map((w, k) => (
        <b key={k} className={`suit-${/[abc]$/.exec(w)?.[0] ?? 'none'}`}>
          {w.replace(/[abc]$/, '')}
        </b>
      ))}
  </span>
);

export function CardView({ card }: { card: CardRef }) {
  const t = useT();
  const { hands } = readCard(card.text);
  return (
    <div className="cardview">
      <h3>{card.name}</h3>
      <ul className="legend">
        {t.cardLegend.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {[...new Set(hands.map((h) => h.section))].map((section) => (
        <section key={section}>
          <h4>{section}</h4>
          <ul>
            {hands
              .filter((h) => h.section === section)
              .map((h, k) => (
                <li key={k}>
                  <CardLine text={h.text} />
                  <small>
                    {/^~/.test(h.text) && `${t.anyRun} · `}
                    {h.concealed && `${t.concealedHand} · `}
                    {t.points(h.points)}
                  </small>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Type in the hands of a card you own. It stays in this browser and goes only to your table. */
export function CardEditor({ cards, save, remove }: ReturnType<typeof useGame>) {
  const t = useT();
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const { hands, errors } = readCard(text);
  const ready = !!name.trim() && hands.length > 0 && !errors.length;
  return (
    <details className="card">
      <summary>{t.myCards}</summary>
      {cards.map((c) => (
        <div key={c.name} className="row">
          <span>{c.name}</span>
          <span>
            <button type="button" onClick={() => (setName(c.name), setText(c.text))}>
              {t.edit}
            </button>
            <button type="button" onClick={() => confirm(t.confirmDelete(c.name)) && remove(c.name)}>
              {t.remove}
            </button>
          </span>
        </div>
      ))}
      <ul className="legend">
        {t.cardHelp.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) save({ name: name.trim(), text });
        }}
      >
        <label>
          {t.cardName}
          <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          {t.cardText}
          <textarea value={text} rows={8} maxLength={LIMIT} spellCheck={false} onChange={(e) => setText(e.target.value)} />
        </label>
        <p role="status">{t.cardCount(hands.length)}</p>
        {errors.slice(0, 5).map((e) => (
          <p key={e.line} className="warn">
            {t.cardError[e.reason](e.line)}
          </p>
        ))}
        <button disabled={!ready}>{t.save}</button>
      </form>
    </details>
  );
}
