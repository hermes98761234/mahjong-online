// Arrow keys and gamepad move the focus in the direction pressed, so no screen needs a mouse.
import { useEffect } from 'react';

type Dir = 'up' | 'down' | 'left' | 'right';
const FOCUSABLE = 'button, input, select, summary';

/** An open modal or popover keeps the focus inside it. */
const scope = () => document.querySelector('dialog:modal, [popover]:popover-open') ?? document.body;

/** Step to the nearest control in that direction. Returns false if there is none. */
function moveFocus(dir: Dir): boolean {
  const all = [...scope().querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (e) => e.getClientRects().length > 0 && !(e as HTMLButtonElement).disabled,
  );
  const now = document.activeElement as HTMLElement;
  if (!all.includes(now)) {
    all[0]?.focus();
    return !!all[0];
  }
  const centre = (e: Element) => {
    const r = e.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  const [x, y] = centre(now);
  const horizontal = dir === 'left' || dir === 'right';
  const sign = dir === 'left' || dir === 'up' ? -1 : 1;
  let best: HTMLElement | undefined;
  let bestCost = Infinity;
  for (const e of all) {
    const [ex, ey] = centre(e);
    const along = (horizontal ? ex - x : ey - y) * sign;
    const across = Math.abs(horizontal ? ey - y : ex - x);
    if (e !== now && along > 1 && along + across * 3 < bestCost) [best, bestCost] = [e, along + across * 3];
  }
  best?.focus();
  return !!best;
}

/** Left and right change a focused list, because a gamepad cannot open it. */
function press(dir: Dir) {
  const now = document.activeElement;
  if (now instanceof HTMLSelectElement && (dir === 'left' || dir === 'right')) {
    const next = now.selectedIndex + (dir === 'left' ? -1 : 1);
    if (next < 0 || next >= now.options.length) return;
    now.selectedIndex = next;
    now.dispatchEvent(new Event('change', { bubbles: true }));
  } else moveFocus(dir);
}

/** B on a gamepad: the same as Escape. */
function back() {
  const top = scope();
  if (top instanceof HTMLDialogElement) top.close();
  else if (top !== document.body) (top as HTMLElement).hidePopover();
  else document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
}

// Standard gamepad mapping.
const BUTTONS: [number, Dir | 'ok' | 'back'][] = [[0, 'ok'], [1, 'back'], [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']];
const REPEAT_MS = 180;

export function useFocusControls() {
  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      const dir = /^Arrow(Up|Down|Left|Right)$/.exec(e.key)?.[1].toLowerCase() as Dir | undefined;
      // Text fields and lists use the arrows themselves.
      if (!dir || (e.target as Element).matches('input:not([type=checkbox]), select, textarea')) return;
      if (moveFocus(dir)) e.preventDefault();
    };

    const held = new Map<string, number>(); // action -> when it may fire again
    let frame = 0;
    const poll = () => {
      for (const pad of navigator.getGamepads()) {
        if (!pad) continue;
        const [sx = 0, sy = 0] = pad.axes;
        const stick = { left: sx < -0.6, right: sx > 0.6, up: sy < -0.6, down: sy > 0.6, ok: false, back: false };
        for (const [button, action] of BUTTONS) {
          if (!pad.buttons[button]?.pressed && !stick[action]) {
            held.delete(action);
            continue;
          }
          const repeats = action !== 'ok' && action !== 'back';
          if (performance.now() < (held.get(action) ?? 0)) continue;
          held.set(action, repeats ? performance.now() + REPEAT_MS : Infinity);
          if (action === 'ok') (document.activeElement as HTMLElement | null)?.click();
          else if (action === 'back') back();
          else press(action);
        }
      }
      frame = requestAnimationFrame(poll);
    };
    // Poll only while a gamepad is there.
    const connected = () => {
      cancelAnimationFrame(frame);
      poll();
    };

    addEventListener('keydown', keydown);
    addEventListener('gamepadconnected', connected);
    return () => {
      removeEventListener('keydown', keydown);
      removeEventListener('gamepadconnected', connected);
      cancelAnimationFrame(frame);
    };
  }, []);
}
