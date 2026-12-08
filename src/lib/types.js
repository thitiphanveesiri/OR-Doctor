// The hair-count formula needs 3 and 4 hair apart. Applied on read, so no database step; saving the admin lists keeps it.
export function withHairCounts(types = []) {
  if (types.some((t) => t.h)) return types;
  const out = types.map((t) => (t.id === 0 ? { ...t, h: 1 } : t.id === 1 ? { ...t, h: 2 } : t.id === 2 ? { ...t, n: t.n === '3–4 Hair' ? '3 Hair' : t.n, h: 3 } : t));
  const four = out.find((t) => /^4[\s-]*hair/i.test(t.n));
  if (four) four.h = 4;
  else out.splice(out.findIndex((t) => t.id === 2) + 1, 0, { id: Math.max(4, ...out.map((t) => +t.id || 0)) + 1, n: '4 Hair', on: true, h: 4 });
  return out;
}
