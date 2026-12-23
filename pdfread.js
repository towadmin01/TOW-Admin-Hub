/* TOW Admin Hub · reads the "Upcoming Schedule & Ministry Updates" PDF (works in the browser and in node). */
(function (G) {
  const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  const MRE = "(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?";
  const DATE_RE = new RegExp("^" + MRE + "(?:\\s+(\\d{1,2}))?(?:\\s*(?:-|–|&|to)\\s*(?:" + MRE + "\\s*)?(\\d{1,2}))?(?![a-z])(.*)$", "i");
  async function pdfLines(pdfjs, data) {
    const doc = await pdfjs.getDocument({ data, isEvalSupported: false }).promise, out = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const tc = await (await doc.getPage(p)).getTextContent();
      const items = tc.items.filter(i => i.str && i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], w: i.width, s: i.str }));
      const rows = [];
      items.forEach(it => { let r = rows.find(r => Math.abs(r.y - it.y) < 2.5); if (!r) rows.push(r = { y: it.y, items: [] }); r.items.push(it) });
      rows.sort((a, b) => b.y - a.y);
      rows.forEach(r => {
        r.items.sort((a, b) => a.x - b.x); const segs = [];
        r.items.forEach(it => { const l = segs[segs.length - 1]; if (l && it.x - (l.x + l.w) < 3) { l.s += (it.x - (l.x + l.w) > 0.8 ? " " : "") + it.s; l.w = it.x + it.w - l.x } else segs.push({ x: it.x, w: it.w, s: it.s }) });
        segs.forEach(s => s.s = s.s.replace(/\s+/g, " ").trim());
        const ss = segs.filter(s => s.s); if (ss.length) out.push({ page: p, y: r.y, segs: ss });
      });
    }
    return out;
  }
  const mon = s => MON[String(s).slice(0, 3).toLowerCase()];
  function parseTime(s) {
    const m = String(s).match(/(\d{1,2})(?:[:.](\d{2}))?\s*(AM|PM)(?:\s*(?:-|–|to)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(AM|PM))?/i); if (!m) return null;
    const h = (H, ap) => (+H % 12) + (/pm/i.test(ap) ? 12 : 0);
    const t = { h: h(m[1], m[3]), m: +(m[2] || 0) }; if (m[4]) t.end = { h: h(m[4], m[6]), m: +(m[5] || 0) }; return t;
  }
  const pad = n => String(n).padStart(2, "0"), ymd = (y, mo, d) => y + "-" + pad(mo + 1) + "-" + pad(d);
  /** lines → { asOf, items[] } */
  function parseProgramme(lines) {
    const res = { asOf: "", items: [] }; let asOfY = new Date().getFullYear(), asOfM = new Date().getMonth();
    const head = lines.find(l => /^As of /i.test(l.segs[0].s));
    if (head) { const m = head.segs.map(s => s.s).join(" ").match(new RegExp("As of\\s+" + MRE + "\\s+(\\d{1,2}).*?(\\d{4})", "i")); if (m) { asOfY = +m[3]; asOfM = mon(m[1]); res.asOf = ymd(asOfY, asOfM, +m[2]) } }
    let section = "", sub = "", year = null, justYear = false; const tables = []; let tb = null;
    lines.forEach(l => {
      const t = l.segs.map(s => s.s).join(" ");
      if (/^Page \d+$/i.test(t) || /^(UPCOMING SCHEDULE|As of |\[Please)/i.test(t)) return;
      let m;
      if ((m = t.match(/^(\d)\.\s+(.+)$/)) && l.segs.length === 1) { section = m[2].trim(); sub = ""; year = null; tb = null; return }
      if ((m = t.match(/^New Year (\d{4})/i))) { year = +m[1]; justYear = true; tb = null; return }
      if ((m = t.match(/^([A-Z])\.\s+(.+)$/)) && l.segs.length === 1) { sub = m[2].trim(); if (!justYear) year = null; tb = null; return }
      if (/^Date$/i.test(l.segs[0].s) && l.segs.length >= 2) { justYear = false; tb = { section, sub, year, cols: l.segs.map(s => s.s), lines: [] }; tables.push(tb); return }
      if (!tb) { if (l.segs.length === 1 && !DATE_RE.test(t)) sub = sub || t; return }
      tb.lines.push(l);
    });
    tables.forEach(tb => {
      const isDate = l => DATE_RE.test(l.segs[0].s) && l.segs[0].x < 110;
      const dr = tb.lines.filter(isDate); if (!dr.length) return;
      const xs = i => dr.map(l => l.segs[i]).filter(Boolean).map(s => s.x);
      const c1 = Math.min(...xs(1).concat(999));
      const contX = tb.lines.filter(l => !isDate(l)).flatMap(l => l.segs.map(s => s.x));
      const c2 = tb.cols.length > 2 ? Math.min(...xs(2).concat(xs(1).filter(x => x > c1 + 60), contX.filter(x => x > c1 + 120)).concat(999)) : 9999;
      const colOf = s => s.x >= c2 - 6 ? 2 : s.x >= c1 - 6 ? 1 : 0;
      const rows = dr.map(l => ({ l, page: l.page, y: l.y, cells: [[], [], []], top: l.y, bot: l.y }));
      rows.forEach(r => { r.notes = []; r.l.segs.forEach((s, i) => r.cells[i === 0 ? 0 : colOf(s)].push({ y: r.y, x: s.x, s: s.s })) });
      // continuation lines: decide which row each belongs to (cells are vertically centred in the table)
      const cont = tb.lines.filter(l => !isDate(l));
      const mid = (a, b) => (a + b) / 2;
      const owner = new Map();
      for (let i = 0; i <= rows.length; i++) {
        const A = rows[i - 1], B = rows[i];
        const gap = cont.filter(l => (!A || l.page > A.page || (l.page === A.page && l.y < A.y)) && (!B || l.page < B.page || (l.page === B.page && l.y > B.y)));
        if (!gap.length) continue;
        if (!A) { gap.forEach(l => owner.set(l, B)); continue }
        if (!B || gap.some(l => l.page !== B.page)) { gap.forEach(l => owner.set(l, A)); continue }
        if (gap.some(l => l.page !== A.page)) { gap.forEach(l => owner.set(l, B)); continue }
        const C = rows[i + 1]; const below = C && C.page === B.page ? cont.filter(l => l.page === B.page && l.y < B.y && l.y > C.y && (B.y - l.y) < (l.y - C.y)) : [];
        let best = 0, bc = 1e9;
        for (let k = 0; k <= gap.length; k++) {
          const a = gap.slice(0, k), b = gap.slice(k);
          const aTop = Math.max(A.top, ...a.map(l => l.y)), aBot = Math.min(A.y, ...a.map(l => l.y));
          const bTop = Math.max(B.y, ...b.map(l => l.y)), bBot = Math.min(B.y, ...below.map(l => l.y));
          const cost = Math.abs(mid(aTop, aBot) - A.y) + Math.abs(mid(bTop, bBot) - B.y) + (k < gap.length ? 0 : 0);
          if (cost < bc - 5 || (Math.abs(cost - bc) <= 5 && k > best && cost <= bc + 5 && false)) { bc = cost; best = k }
          else if (Math.abs(cost - bc) <= 5 && k === gap.length && best === 0 && gap.every(l => colOf(l.segs[0]) === 0 || true) && false) { }
        }
        // tie-break: prefer keeping lines with the row above
        let kk = best; for (let k = gap.length; k > best; k--) { const a = gap.slice(0, k), b = gap.slice(k); const aTop = Math.max(A.top, ...a.map(l => l.y)), aBot = Math.min(A.y, ...a.map(l => l.y)); const bTop = Math.max(B.y, ...b.map(l => l.y)), bBot = Math.min(B.y, ...below.map(l => l.y)); const cost = Math.abs(mid(aTop, aBot) - A.y) + Math.abs(mid(bTop, bBot) - B.y); if (cost <= bc + 1) { kk = k; break } }
        gap.forEach((l, j) => owner.set(l, j < kk ? A : B));
        gap.slice(kk).forEach(l => B.top = Math.max(B.top, l.y));
      }
      rows.forEach(r => {
        const mine = cont.filter(l => owner.get(l) === r);
        if (mine.some(l => colOf(l.segs[0]) === 0)) { // sub-rows (e.g. "Before Christmas service starts") become notes
          const cl = []; mine.forEach(l => { const last = cl[cl.length - 1]; if (last && last.y - l.y < 14) { last.ls.push(l); last.y = l.y } else cl.push({ y: l.y, ls: [l] }) });
          cl.forEach(c => { const col = k => c.ls.flatMap(l => l.segs.filter(s => colOf(s) === k)).map(s => s.s).join(" "); r.notes.push([col(0), [col(1), col(2)].filter(Boolean).join(" · ")].filter(Boolean).join(": ")) });
        } else mine.forEach(l => l.segs.forEach(s => r.cells[colOf(s) || 2].push({ y: l.y, x: s.x, s: s.s })));
      });
      const joinC = a => a.sort((p, q) => q.y - p.y || p.x - q.x).map(o => o.s).join(" ").replace(/\s+/g, " ").trim();
      rows.forEach(r => {
        const dtxt = joinC(r.cells[0]), m = dtxt.match(DATE_RE);
        let y = tb.year || asOfY; const m1 = mon(m[1]), m2 = m[3] ? mon(m[3]) : m1;
        if (!tb.year && m1 < asOfM - 6) y++;
        const d1 = m[2] ? +m[2] : null, d2 = m[4] ? +m[4] : d1;
        const rest = (m[5] || "").replace(/^[\s,]+/, "");
        const ev = joinC(r.cells[1]), rem = [joinC(r.cells[2])].concat(r.notes).filter(Boolean).join(" · ");
        const it = { section: tb.section, sub: tb.sub, dateText: dtxt, event: ev, remarks: rem, start: d1 ? ymd(y, m1, d1) : ymd(y, m1, 1), end: d2 ? ymd(y + (m2 < m1 ? 1 : 0), m2, d2) : "", allMonth: !d1, flags: [] };
        if (it.end === it.start) it.end = "";
        const tm = parseTime(rest) || (/^\(/.test(rest) ? parseTime(rest) : null); if (tm) it.time = pad(tm.h) + ":" + pad(tm.m), it.endTime = tm.end ? pad(tm.end.h) + ":" + pad(tm.end.m) : "";
        if (/&/.test(dtxt.split("(")[0]) && d2) it.days = [d1, d2];
        if (!d1) it.flags.push("No exact date (only \"" + dtxt.trim() + "\")");
        const other = [...rem.matchAll(new RegExp("\\(" + MRE + "\\s+\\d", "ig"))].map(x => mon(x[1])).filter(x => x !== m1 && x !== m2);
        if (other.length) it.flags.push("Notes mention a different month from the date. Please check.");
        if (/\bor\b|to be confirmed|\btbc\b/i.test(ev + " " + rem)) it.flags.push("To be confirmed");
        if (/guest speaker/i.test(tb.section)) { const sp = ev.match(/(?:Rev\.?|Ps\.?|Pastor|Bishop|Dr\.?|Elder|Bro\.?|Sis\.?)\s+[^,()]+?(?:\s*\([^)]*\))?(?=\s+or\b|\s*$|,|\)|\s+AG\b|\s+To be)/); it.speaker = (sp ? sp[0] : ev).trim() }
        it.kind = /guest speaker/i.test(tb.section) ? "guest" : /pastor chris/i.test(tb.section) ? "chris" : /ag national|ministerial/i.test(tb.section) ? "ag" : "church";
        res.items.push(it);
      });
    });
    return res;
  }
  G.pdfLines = pdfLines; G.parseProgramme = parseProgramme;
})(typeof window !== "undefined" ? window : globalThis);
