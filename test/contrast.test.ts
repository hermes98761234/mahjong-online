import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/ui/style.css', 'utf8');
// Each token is light-dark(#light, #dark).
const token = (name: string) => css.match(new RegExp(`--${name}: light-dark\\((#\\w{6}), (#\\w{6})\\)`))!.slice(1);
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('text is 4.5:1 and control outlines are 3:1 on every background, in both themes', () => {
  const needs: [string, number][] = [['text', 4.5], ['alert', 4.5], ['gold', 4.5], ['edge', 3]];
  for (const [fg, min] of needs) {
    for (const bg of ['solid', 'felt', 'bg1', 'bg2']) {
      [0, 1].forEach((theme) => {
        const got = ratio(token(fg)[theme], token(bg)[theme]);
        assert.ok(got >= min, `${fg} on ${bg} (${theme ? 'dark' : 'light'}) is ${got.toFixed(2)}, needs ${min}`);
      });
    }
  }
});
