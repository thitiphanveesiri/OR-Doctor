// Pure rules used by app.js, kept apart so they can be tested without a browser (src/lib/logic.test.mjs).
Object.assign(globalThis, (() => {
  const mins = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
  const span = (a, b) => (mins(b) - mins(a) + 1440) % 1440;
  // shortcut: an end earlier than the start counts as "next day" only up to 12 h, so ordinary typos are still rejected
  const okSpan = (a, b) => b > a || (b < a && span(a, b) <= 720);

  // r = one staff row {s,e}, o = the procedure {start,end}. s/e = outside the procedure window, o = end not after start
  const crewBad = (r, o) => {
    if (o.start && o.end) {
      const len = span(o.start, o.end), at = (t) => span(o.start, t);
      const s = !!r.s && at(r.s) > len, e = !!r.e && at(r.e) > len;
      return { s, e, o: !!(r.s && r.e) && (s || e ? !okSpan(r.s, r.e) : at(r.e) <= at(r.s)) };
    }
    return { s: !!(o.start && r.s) && span(o.start, r.s) > 720, e: !!(o.end && r.e) && span(r.e, o.end) > 720, o: !!(r.s && r.e) && !okSpan(r.s, r.e) };
  };

  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const eq = (a, b) => a === b || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => eq(v, b[i]))) ||
    (isObj(a) && isObj(b) && [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => eq(a[k], b[k])));

  // Three-way merge: b = what both started from, m = this screen, t = the server. Same field changed twice: server wins and is reported.
  function merge3(b, m, t, path, clash) {
    if (eq(m, b) || eq(m, t)) return t;
    if (eq(t, b)) return m;
    const lose = () => { clash.push({ path, mine: m, kept: t }); return t; };
    if (isObj(m) && isObj(t)) {
      const out = {};
      for (const k of Object.keys({ ...t, ...m })) { // server key order first
        const v = merge3(b?.[k], m[k], t[k], path ? `${path}.${k}` : k, clash);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    if (Array.isArray(m) && Array.isArray(t)) {
      const base = b || [];
      // people and files are matched by who/which they are: by position, one person's numbers could land on another
      const key = /^or\.p\.\d+$/.test(path) ? 'n' : /^dr\.(img|vid)$/.test(path) ? 'id' : '';
      if (key) {
        const find = (list, id) => list.find((x) => x?.[key] === id), out = [];
        for (const id of new Set([...t, ...m, ...base].map((x) => x?.[key]))) {
          const was = find(base, id), a = find(m, id), z = find(t, id);
          const blank = key === 'n' && a && z ? { n: id, qty: '', s: '', e: '' } : undefined; // both added the same person
          const v = merge3(was ?? blank, a, z, `${path}.${out.length}`, clash);
          if (v !== undefined) out.push(v);
        }
        return out;
      }
      if (/^or\.[gq]\./.test(path)) // graft cells: one column per trimmer, merged cell by cell
        return Array.from({ length: Math.max(m.length, t.length) }, (_, i) => merge3(base[i] ?? '', m[i] ?? '', t[i] ?? '', `${path}.${i}`, clash));
      if (m.length >= base.length && t.length >= base.length) { // nothing removed: merge old rows, keep both sides' new rows
        const head = base.map((x, i) => merge3(x, m[i], t[i], `${path}.${i}`, clash));
        const theirs = t.slice(base.length);
        return head.concat(theirs, m.slice(base.length).filter((x) => !theirs.some((y) => eq(x, y))));
      }
    }
    return lose();
  }

  const DATA = ['hn', 'names', 'dob', 'date', 'lead', 'team', 'dr', 'or', 'req', 'adj'];

  function mergeCase(base, mine, server, isOwner) {
    const copy = (x) => JSON.parse(JSON.stringify(x));
    const b = copy(base), m = copy(mine), t = copy(server), clash = [];
    for (const k of ['void', 'final'])
      if (t[k] && !b[k]) return { doc: t, clash: eq(m, b) ? [] : [{ path: k, mine: '', kept: t[k] }] };
    const doc = merge3(b, m, t, '', clash);
    // append-only histories: server's entries first, then this screen's new ones
    for (const k of ['log', 'edits']) if (t[k] || m[k]) doc[k] = (t[k] || []).concat((m[k] || []).slice((b[k] || []).length));
    for (let i = clash.length - 1; i >= 0; i--) if (/^(log|edits)(\.|$)/.test(clash[i].path)) clash.splice(i, 1);
    // graft columns follow the trimmer list: if the list changed on one side while the other typed numbers, never mix them
    const names = (c) => (c.or?.p?.[2] || []).map((r) => r.n);
    const block = (c) => [c.or?.p?.[2], c.or?.g, c.or?.q];
    if (!eq(names(m), names(t)) && !eq(block(m), block(b)) && !eq(block(t), block(b))) {
      doc.or.p[2] = t.or.p[2]; doc.or.g = t.or.g; doc.or.q = t.or.q;
      clash.push({ path: 'or.grafts', mine: block(m), kept: block(t) });
    }
    // two adjustments made without seeing each other could subtract the same grafts twice, so only the saved one stays
    const added = (x) => (x.adj?.length || 0) > (b.adj?.length || 0);
    if (added(m) && (added(t) || !eq(names(t), names(b)))) {
      if (t.adj) doc.adj = t.adj; else delete doc.adj;
      clash.push({ path: 'adj', mine: '', kept: '' });
    }
    // except for the owner doctor, the server ignores OR edits once the OR record has been submitted
    if (!isOwner && t.or?.sent && !b.or?.sent && !eq(m.or, b.or)) { doc.or = t.or; clash.push({ path: 'or', mine: '', kept: '' }); }
    // a signature or a close is a statement about what that person saw
    const changed = (x) => DATA.some((k) => !eq(x[k], b[k]));
    const dropSign = () => { if (doc.sign) { delete doc.sign; clash.push({ path: 'sign', mine: '', kept: '' }); } };
    if (m.sign && !b.sign && changed(t)) dropSign();
    if (t.sign && !b.sign && changed(m)) dropSign();
    if (m.final && !b.final && changed(t)) { doc.final = t.final; clash.push({ path: 'final', mine: '', kept: '' }); }
    return { doc, clash };
  }

  // g = graft table {typeId: [per trimmer]}. Row 4 is "Transaction" (trimmer quantities), not a graft type. t.h = hairs per graft
  function graftTotals(g, trimmers, types) {
    let grafts = 0, hairs = 0;
    for (const [id, cells] of Object.entries(g || {})) {
      if (+id === 4) continue;
      const n = cells.slice(0, trimmers).reduce((a, v) => a + (+v || 0), 0);
      grafts += n;
      hairs += n * (types.find((t) => String(t.id) === id)?.h || 0);
    }
    return { grafts, hairs };
  }

  // table 6 plus every adjustment {g: {typeId: [change per trimmer]}}
  function adjusted(g, adj) {
    const out = {};
    for (const src of [g || {}, ...(adj || []).map((a) => a.g)])
      for (const [id, cells] of Object.entries(src))
        cells.forEach((v, i) => { if (+v) (out[id] ??= [])[i] = (out[id][i] || 0) + +v; });
    return out;
  }

  // every way to cut an h-hair graft into smaller ones: 3 -> [2,1], [1,1,1]
  const splits = (h, max = h - 1) => (h ? Array.from({ length: Math.min(max, h) }, (_, i) => Math.min(max, h) - i).flatMap((p) => splits(h - p, p).map((rest) => [p, ...rest])) : [[]]);
  // change per graft type when n grafts of type `from` are cut into `parts`; the hair count stays the same
  const splitDelta = (types, from, n, parts) => parts.reduce((d, p) => {
    const id = types.find((t) => t.h === p).id;
    d[id] = (d[id] || 0) + n;
    return d;
  }, { [from]: -n });

  const punchOk = (v) => /^\d{1,2}(\.\d{1,2})?$/.test(v) && +v > 0;

  // "dd-mm-yyyy" -> "yyyy-mm-dd", or null. Year is limited so a slip (222200) or a Buddhist year (2569) is refused
  const parseD = (text, thisYear = new Date().getFullYear()) => {
    const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(text);
    if (!m || +m[3] < 1900 || +m[3] > thisYear + 1) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1]);
    return d.getMonth() === +m[2] - 1 && d.getDate() === +m[1] ? `${m[3]}-${m[2]}-${m[1]}` : null;
  };

  // a typed Buddhist year (2546) becomes the Christian year (2003) that is stored; no real date overlaps the two ranges
  const beToCe = (text, thisYear = new Date().getFullYear()) => text.replace(/^(\d{2}-\d{2}-)(\d{4})$/, (all, dm, y) => (+y >= 1900 + 543 && +y <= thisYear + 1 + 543 ? dm + (y - 543) : all));

  // procedure date: today or up to 2 days back, never ahead (Bangkok time)
  const dateOk = (d, now = new Date(Date.now() + 7 * 36e5)) => { const t = now.toISOString().slice(0, 10); return d >= new Date(Date.parse(t) - 2 * 864e5).toISOString().slice(0, 10) && d <= t; };

  return { dateOk, beToCe, parseD, okSpan, crewBad, mergeCase, graftTotals, adjusted, punchOk, splits, splitDelta, sameData: eq };
})());
