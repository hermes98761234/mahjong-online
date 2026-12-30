// Value objects: tile kinds and the wall.
// 0-8 characters, 9-17 dots, 18-26 bamboo, 27-30 winds (ESWN), 31-33 dragons.

export type Tile = number;

export const isSuit = (t: Tile) => t < 27;
export const rank = (t: Tile) => t % 9;
export const sortTiles = (h: Tile[]) => h.sort((a, b) => a - b);
export const countOf = (h: Tile[], t: Tile) => h.filter((x) => x === t).length;
/** The three tiles of a chow, named by its lowest. */
export const run = (low: Tile) => [low, low + 1, low + 2];

export function shuffledWall(random = Math.random): Tile[] {
  const wall = Array.from({ length: 136 }, (_, i) => i >> 2);
  for (let i = wall.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [wall[i], wall[j]] = [wall[j], wall[i]];
  }
  return wall;
}
