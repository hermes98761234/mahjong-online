// Tiles drawn with HTML/CSS, so they look the same without a mahjong font.
import { FLOWER, JOKER } from '../domain/tiles.ts';
import { tileName, useT } from './i18n.ts';

const NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const HONORS = ['東', '南', '西', '北', '中', '發', ''];
// Pip positions on a 3x3 grid for ranks 1-9.
const PIPS = ['5', '28', '357', '1379', '13579', '134679', '1345679', '12346789', '123456789'];

function Face({ t }: { t: number }) {
  if (t === FLOWER) return <span className="honor flower">花</span>;
  if (t === JOKER) return <span className="joker">★</span>;
  if (t >= 27) return <span className={`honor h${t - 27}`}>{HONORS[t - 27]}</span>;
  const r = t % 9;
  if (t < 9)
    return (
      <span className="chars">
        <b>{NUMERALS[r]}</b>
        <b>萬</b>
      </span>
    );
  return (
    <span className={t < 18 ? 'pips dots' : 'pips bamboo'}>
      {[...PIPS[r]].map((p) => (
        <i key={p} style={{ gridArea: `${Math.ceil(+p / 3)} / ${((+p - 1) % 3) + 1}` }} />
      ))}
    </span>
  );
}

/** `onClick: null` is a control that cannot act now. It stays a button, so it keeps the focus. */
type Props = { t: number; onClick?: (() => void) | null; className?: string };

export function Tile({ t, onClick, className = '' }: Props) {
  const name = tileName(useT(), t);
  const cls = `tile ${t < 0 ? 'back' : ''} ${className}`;
  const body = t >= 0 && (
    <>
      <Face t={t} />
      <small>{t < 27 ? (t % 9) + 1 : 'ESWNRGWFJ'[t - 27]}</small>
    </>
  );
  return onClick !== undefined ? (
    <button type="button" className={cls} onClick={onClick ?? undefined} aria-disabled={!onClick} aria-label={name}>
      {body}
    </button>
  ) : (
    <span className={cls} role="img" aria-label={name}>
      {body}
    </span>
  );
}
