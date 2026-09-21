// Money helpers. Everything is integer paise internally — never floats.

export function formatINR(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

/** Basis-point percentage of a paise amount, rounded half-up. */
export function bpsOf(amountPaise: number, bps: number): number {
  return Math.round((amountPaise * bps) / 10000);
}

/** Plain percentage of a paise amount, rounded half-up. */
export function percentOf(amountPaise: number, percent: number): number {
  return Math.round((amountPaise * percent) / 100);
}

export function sumPaise(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}
