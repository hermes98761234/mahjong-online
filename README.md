# 中 Mahjong Online

Four-player mahjong in the browser, with live voice, video and chat. No game server, no accounts.

**Play: https://hermes98761234.github.io/mahjong-online/**

![A game against three bots](docs/table.png)

## Ways to play

**Solitaire** (one player): take matching free tiles off the turtle-shaped pile, with hint, undo and shuffle. Every new deal can be finished.

| Mode | What happens |
|---|---|
| **Quick match** | Sits you with other people who are waiting. The game starts 15 s after the second player arrives. |
| **Play with bots** | You against three bots, with no time limit and no network connection. |
| **Open tables** | Pick a listed table. A lock means it needs a password. |
| **Create a table** | Choose whether it is listed, and set an optional password. |
| **Join with a code** | Or open the invite link a friend sends you: it sits you down at once. You can change your name in Settings, also during a game. |

Microphone and camera are off until you turn them on. Tap a tile once to select it, again to discard it.

The interface comes in English, Українська, Español and 中文, with light, dark and automatic themes and a built-in
help page. The English text follows Simplified Technical English (ASD-STE100) principles.

## Screens and controls

The table is in the middle, with each player's discards in front of their side. In landscape the player cards are
beside the table; in portrait they are above it. The size button (normal, large, extra large) makes text and tiles
bigger; at the larger sizes the page scrolls. You can play with a mouse, touch, keyboard or gamepad:

| Action | Keyboard | Gamepad |
|---|---|---|
| Move between controls | arrows, Tab | directional pad, left stick |
| Select | Enter, Space | A |
| Close or go back | Escape | B |

Turn, newest discard and device state are shown by shape or text as well as colour, and a test keeps text and
control outlines above the contrast minimums in both themes.

## Table menu, chat and AI

The menu button opens a panel from the right with three tabs: **Table** (round, prevailing wind, dealer and scores),
**Game log** (turns, discards, claims and wins since you sat down) and **Chat**.

Everyone at a table can chat. A host who uses Chrome with the built-in
[Prompt API](https://developer.chrome.com/docs/ai/prompt-api) (Gemini Nano) can switch on an **AI chat player**
in the Chat tab. It greets the table, replies to messages and comments on wins, speaking as one of the bots.
Its messages are marked **AI**.

- The model runs on the host's computer. Chrome downloads it once, and needs a capable desktop machine.
- It is off until the host switches it on. The switch is hidden in browsers without the API.
- It sees the chat and who won, never anyone's tiles.
- It can write English, Spanish, Japanese, German and French. With other interface languages it writes English.

## Rules

Choose the game on the start page: **Hong Kong**, **Filipino** or **American**.

### American

152 tiles with flowers and jokers, the Charleston, pungs to quints, joker swaps, and winning hands from a card. The game ships with its own original card. It does not include the card of any league or publisher.

If you own a card, type its hands under **Your American cards**. It stays in your browser, and the players at your table can see it. One hand on each line:

```
# Section name
~ FF 1111a 2222a 3333a =25
FF 11a 11b NN EE WW SS =50 C
```

`a`, `b`, `c` are three different suits, `D` is the dragon of a suit, `F` a flower, `N E W S` winds, `R G 0` dragons. `~` lets the numbers move up together, `C` means concealed, `=50` sets the points.

A discarder pays double, a self-drawn win is paid double by all, and a hand without jokers that could have had them scores double.

### Filipino

144 tiles and 16-tile hands. Winds, dragons and flowers are set aside and replaced. Five sets and a pair win, as do seven pairs and a pung. Scoring differs between tables in real life; here each opponent pays: win 1, own draw 1, no flowers 1, all chows 1, 1 to 9 in one suit 3, all pungs 3, seven pairs 3, one suit 6.

### Hong Kong

136 tiles (no flowers). A winning hand is four sets and a pair, seven pairs, or thirteen orphans.
Any player may claim a discard for a pung, kong or win; only the next player may claim it for a chow.
A win beats a pung or kong, which beats a chow. The dealer stays after winning or after a drawn hand.

A hand is worth `2^faan` points (capped at 10 faan). On a self-drawn win all three opponents pay that amount;
on a discard win the discarder alone pays double.

| Faan | For |
|---|---|
| 1 | self-draw, concealed hand, each dragon set, seat wind, round wind |
| 3 | all pungs, half flush |
| 4 | seven pairs |
| 7 | full flush |
| 10 | all honors |
| 13 | thirteen orphans |

## How it works

- **React + TypeScript + Vite**, deployed to GitHub Pages by GitHub Actions.
- **[PeerJS](https://peerjs.com/)** and its public broker connect browsers over **WebRTC**.
- **Host-authoritative:** the table creator's browser runs the rules. Guests send moves, the host validates them
  and sends each guest only what that seat may see.
- **Voice and video** go directly between players (a small mesh), with a TURN relay as fallback.

The code follows Domain-Driven Design; dependencies point inward. Terms are defined in [CONTEXT.md](CONTEXT.md).

```
src/domain/          Table and Deal aggregates, tiles, scoring, bot (no dependencies)
src/application/     host and guest use cases, protocol and transport port
src/infrastructure/  PeerJS rooms and table list, camera and microphone, Chrome's AI
src/ui/              React interface
```

## Limits

- The host must keep the tab open. If the host leaves, the table ends.
- A guest who drops is replaced by a bot and gets the seat back by rejoining from the same tab.
- The host has to be trusted: their browser holds all the tiles.
- A table password keeps strangers out. It is not strong protection against a determined attacker.
- The table list holds 16 tables, because there is no directory server.
- The public PeerJS broker is a free service with no uptime guarantee. Very strict networks may block connections.
- Robbing a kong, flowers and minimum-faan rules are not implemented.

## Development

```bash
npm ci
npm run dev
npm test
npm run build
```

## License

MIT
