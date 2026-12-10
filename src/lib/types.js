// The hair-count formula needs 3 and 4 hair apart. Applied on read, so no database step; saving the admin lists keeps it.
// Also the list the clinic asked for: 1-Hair..4-Hair, Partial, อื่นๆ, and no "Transaction" row (id 4, the trimmer quantities, which the report works out itself).
const DEFAULT_NAME = /^(one|two|three|four|[1-4])[\s–-]*hair$/i; // only the old default spellings are renamed, a name the admin chose is kept
export function withHairCounts(types = []) {
  let out = types;
  if (!types.some((t) => t.h)) {
    out = types.map((t) => (t.id === 0 ? { ...t, h: 1 } : t.id === 1 ? { ...t, h: 2 } : t.id === 2 ? { ...t, n: t.n === '3–4 Hair' ? '3 Hair' : t.n, h: 3 } : t));
    const four = out.find((t) => /^4[\s-]*hair/i.test(t.n));
    if (four) four.h = 4;
    else out.splice(out.findIndex((t) => t.id === 2) + 1, 0, { id: Math.max(4, ...out.map((t) => +t.id || 0)) + 1, n: '4 Hair', on: true, h: 4 });
  }
  out = out.filter((t) => t.id !== 4).map((t) => (t.h && DEFAULT_NAME.test(t.n) ? { ...t, n: `${t.h}-Hair` } : t));
  if (!out.some((t) => t.n === 'อื่นๆ')) out = [...out, { id: Math.max(5, ...out.map((t) => +t.id || 0)) + 1, n: 'อื่นๆ', on: true }];
  return out;
}
