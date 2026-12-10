/** Removes float noise from a computed total (0.30000000000000004 -> 0.3) without collapsing small values to 0. */
export const tidy = (n: number): number => Number(n.toPrecision(10));
