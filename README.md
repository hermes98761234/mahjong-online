# 中 Mahjong Online

Four-player mahjong in the browser, with live voice and video. No game server, no accounts.

**Play: https://hermes98761234.github.io/mahjong-online/**

![A table with two players on camera and two bots](docs/table.png)

## Ways to play

| Mode | What happens |
|---|---|
| **Quick match** | Sits you with other people who are waiting. The game starts 15 s after the second player arrives. |
| **Play with bots** | You against three bots, with no time limit and no network connection. |
| **Open tables** | Pick a listed table. A lock means it needs a password. |
| **Create a table** | Choose whether it is listed, and set an optional password. |
| **Join with a code** | Or open the invite link a friend sends you. |

Microphone and camera are off until you turn them on. Tap a tile once to select it, again to discard it.

The interface comes in English, Українська, Español and 中文, with light, dark and automatic themes and a built-in
help page. The English text follows Simplified Technical English (ASD-STE100) principles.

## Rules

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
src/infrastructure/  PeerJS rooms and table list, camera and microphone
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
