/** Monthly "spender tier" (INR), in the spirit of the reference site's subscription tiers. */
export const TIERS = [
  { emoji: "🕊️", name: "Monk Mode", min: 0, max: 5000, quip: "Did you even leave the house?" },
  { emoji: "🧘", name: "Frugal Yogi", min: 5000, max: 15000, quip: "Inner peace, outer savings." },
  { emoji: "🙂", name: "Sensible Spender", min: 15000, max: 30000, quip: "Your CA would be proud." },
  { emoji: "🍕", name: "Swiggy Regular", min: 30000, max: 50000, quip: "The delivery guy knows your gate code." },
  { emoji: "📦", name: "Cart Goblin", min: 50000, max: 80000, quip: "'Add to cart' is a lifestyle." },
  { emoji: "👺", name: "EMI Gremlin", min: 80000, max: 120000, quip: "Feeds on the 5th of every month." },
  { emoji: "👑", name: "Wallet Royalty", min: 120000, max: 200000, quip: "Treat yourself (again)." },
  { emoji: "💎", name: "Rupee Emperor", min: 200000, max: Infinity, quip: "The economy thanks you." },
] as const;

export function tierFor(inr: number) {
  return TIERS.find((t) => inr >= t.min && inr < t.max) ?? TIERS[0];
}
