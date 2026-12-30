// Peer ids of tables.
export const PREFIX = 'mahjong-tbl-';
// There is no directory server. A listed table takes one of these fixed ids, and the list
// is made by asking each one. ponytail: 16 listed tables; use a real directory to go past that.
export const SLOTS = Array.from({ length: 16 }, (_, i) => `PUB${String(i).padStart(2, '0')}`);

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () =>
  [...crypto.getRandomValues(new Uint8Array(6))].map((b) => ALPHABET[b % ALPHABET.length]).join('');
