export const SEATS = [0, 1, 2, 3];

/** The seat `steps` places after `seat` in turn order. */
export const seatAfter = (seat: number, steps = 1) => (seat + steps) % SEATS.length;
