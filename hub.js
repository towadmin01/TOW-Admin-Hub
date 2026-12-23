/* TOW Admin Hub · Home, Calendar, Preaching, Programmes and Routine tasks (loaded by index.html) */
const H = { pre: [], prog: [], files: [], tasks: [], people: [], log: [], settings: {}, calendars: {} };
const HUB_TABS = ["home", "cal", "preach", "prog", "tasks"];
const APT_TABS = ["inbox", "gstays", "pstays"];
const TYPES = { pre: ["📖 Preaching", "t-pre"], gs: ["🎤 Guest speakers", "t-gs"], apt: ["🏠 Apartments", "t-apt"], prog: ["📅 Programmes", "t-prog"], min: ["⛪ AG & ministerial", "t-min"], task: ["🔁 Routine tasks", "t-task"] };
const DAY = 864e5;
const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d };
const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x };
const addM = (d, n) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x };
const dOnly = s => { const d = toD(s); if (d) d.setHours(0, 0, 0, 0); return d };
const fmtD = (d, o = { weekday: "short", day: "numeric", month: "short" }) => d ? d.toLocaleDateString("en-GB", o) : "";
const rangeTxt = (a, b) => { if (!a) return ""; if (!b || +b === +a) return fmtD(a); if (a.getMonth() === b.getMonth()) return a.getDate() + "–" + fmtD(b, { day: "numeric", month: "short" }); return fmtD(a, { day: "numeric", month: "short" }) + " – " + fmtD(b, { day: "numeric", month: "short" }) };
const hnorm = s => String(s || "").toLowerCase().replace(/\bpastor\b/g, "ps").replace(/\([^)]*\)/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const tag = t => `<span class="tag ${TYPES[t][1]}">${TYPES[t][0].replace(/^\S+\s/, "")}</span>`;
const person = name => { const n = hnorm(name); return n ? H.people.find(p => hnorm(p.Name) === n) || H.people.find(p => { const a = hnorm(p.Name); return a && (a.includes(n) || n.includes(a)) }) : null };
const stageDates = d => ({ "2M": addM(d, -2), "1M": addM(d, -1), "2W": addD(d, -14) });
const isAdminMail = e => e && /towadm02@gmail\.com/i.test(e);

async function hubLoad() { try { const j = await call("hubList"); hubSet(j) } catch (e) { console.warn("Hub not loaded:", e.message) } }
function hubSet(j) { H.pre = j.preaching || []; H.prog = j.programmes || []; H.files = j.files || []; H.tasks = j.tasks || []; H.people = j.people || []; H.log = j.log || []; H.settings = j.settings || {}; H.calendars = j.calendars || {} }
async function hcall(action, body) { const j = await call(action, body); hubSet(j); render(); return j }

/* ---------- every dated item, for Home + Calendar ---------- */
function allEvents(from, to) {
  const out = [], inR = (a, b) => (b || a) >= from && a <= to;
  H.pre.filter(r => r.Status !== "Cancelled").forEach(r => { const a = dOnly(r.Date), b = dOnly(r["End Date"]); if (!a || !inR(a, b)) return;
    out.push({ type: r.Type === "Guest" ? "gs" : "pre", a, b, title: (r.Language ? (r.Language === "English" ? "Eng" : r.Language === "Chinese" ? "Chi" : r.Language) + " · " : "") + r.Speaker, sub: [r.Service, r.Time ? fmtTime(r.Time) : "", r.Status === "To confirm" ? "to be confirmed" : "", r.Type === "Guest" ? (r["Host PIC"] ? "PIC: " + r["Host PIC"] : "PIC not set") : ""].filter(Boolean).join(" · "), warn: r.Type === "Guest" && !r["Host PIC"], open: () => openPre(r) }) });
  HS.forEach(h => { if (h.Status === "Closed" && !h["Event Date"]) return; const a = dOnly(h.Arrival || h["Event Date"]), b = dOnly(h.Departure); if (!a || !inR(a, b)) return; if (H.pre.some(p => p["Hosting ID"] === h["Hosting ID"])) return;
    out.push({ type: "gs", a, b, title: h["Guest Name"], sub: [h["Event Date(s)"], h["Attending Personnel"] ? "PIC: " + h["Attending Personnel"] : "PIC not set"].filter(Boolean).join(" · "), warn: !h["Attending Personnel"], open: () => openHost(h) }) });
  S.filter(r => !["Cancelled", "Requested"].includes(r.Status)).forEach(r => { const a = dOnly(r.Arrival), b = dOnly(r.Departure); if (!a || !inR(a, b)) return;
    out.push({ type: "apt", a, b, title: "Apt " + (r["Unit No."] || "?") + " · " + r["Name of User"], sub: [r.Category === GS_CAT ? "Guest speaker" : r.Category, r.Status].filter(Boolean).join(" · "), open: () => openStay(r) }) });
  H.prog.filter(r => r.Status !== "Removed").forEach(r => { const a = dOnly(r.Date), b = dOnly(r["End Date"]); if (!a || !inR(a, b)) return;
    out.push({ type: ["ag", "chris"].includes(r.Kind) ? "min" : "prog", a, b, title: (r.Kind === "chris" ? "Ps. Chris preaching · " : "") + r.Event, sub: [r.Time ? fmtTime(r.Time) + (r["End Time"] ? "–" + fmtTime(r["End Time"]) : "") : "", r.Remarks].filter(Boolean).join(" · "), warn: !!r.Flags, open: () => openProg(r) }) });
  H.tasks.filter(t => t.Active === "Yes").forEach(t => { let d = dOnly(t["Next Due"]); let n = 0; while (d && d <= to && n++ < 60) { if (d >= from) out.push({ type: "task", a: new Date(d), title: t.Task, sub: [t.PIC, t.Repeat].filter(Boolean).join(" · "), open: () => openTask(t) }); d = nextRep(d, t.Repeat) } });
  return out.sort((x, y) => x.a - y.a || x.type.localeCompare(y.type));
}
const fmtTime = s => { const m = String(s).match(/(\d{1,2}):(\d{2})/); if (!m) return s; const h = +m[1]; return (h % 12 || 12) + (m[2] !== "00" ? ":" + m[2] : "") + (h < 12 ? "am" : "pm") };
function nextRep(d, rep) { const m = String(rep || "").match(/(\d+)\s*(day|week|month|year)/i); if (!m) return null; const n = +m[1]; return /day/i.test(m[2]) ? addD(d, n) : /week/i.test(m[2]) ? addD(d, 7 * n) : /month/i.test(m[2]) ? addM(d, n) : addM(d, 12 * n) }

/* ---------- what needs MJ ---------- */
function needsYou() {
  const t = today0(), out = [], ch = H.settings.channel || "email";
  inboxItems().forEach(x => out.push(x.t === "stay" ? { ic: "🏠", t: "New apartment request · " + x.r["Name of User"], s: rangeTxt(dOnly(x.r.Arrival), dOnly(x.r.Departure)) + (x.r["Approved By"] ? " · approved by " + x.r["Approved By"] : ""), btn: "Assign unit", go: () => openStay(x.r) } : { ic: "📋", t: "Hosting checklist submitted · " + x.r["Guest Name"], s: x.r["Attending Personnel"] ? "by " + x.r["Attending Personnel"] : "", btn: "Review", go: () => openHost(x.r) }));
  H.pre.filter(r => r.Status !== "Cancelled").forEach(r => {
    const d = dOnly(r.Date); if (!d || d < t) return; const sd = stageDates(d), when = rangeTxt(d, dOnly(r["End Date"]));
    if (r.Type === "Guest") {
      if (r.Status === "To confirm" && d - t < 75 * DAY) out.push({ ic: "❓", t: "Speaker to be confirmed · " + when, s: r.Speaker + (r.Notes ? " · " + r.Notes : ""), btn: "Update", go: () => openPre(r) });
      else if (!r["Host PIC"] && d - t < 60 * DAY) out.push({ ic: "⚠️", t: "Host PIC not assigned · " + r.Speaker, s: when + (r.Service ? " · " + r.Service : "") + " · the 2-week hosting link is on hold until a PIC is set", btn: "Assign PIC", go: () => openPre(r), warn: 1 });
      if (r.Status === "Confirmed" && !r["Sent 2M"] && sd["2M"] <= t && d - t > 21 * DAY) out.push({ ic: "✉️", t: "2-month welcome note ready · " + r.Speaker, s: when + " · drafted for you to check and forward", btn: "💬 Review & send", go: () => openMsg(r, "2M") });
      return;
    }
    if (r.Status !== "Confirmed") return;
    const due = ["2W", "1M", "2M"].find(s => sd[s] <= t && !r["Sent " + s]);
    if (due && (ch === "whatsapp" || !r.Email)) out.push({ ic: "📖", t: ({ "2M": "2-month", "1M": "1-month", "2W": "2-week" })[due] + " preaching reminder · " + r.Speaker, s: when + " · " + (r.Email ? "ready to send on WhatsApp" : "no email on file, send on WhatsApp"), btn: "💬 Send", go: () => openMsg(r, due) });
  });
  H.tasks.filter(x => x.Active === "Yes").forEach(x => { const d = dOnly(x["Next Due"]); if (!d || d > t) return; if (x["PIC Email"] && ch === "email" && !isAdminMail(x["PIC Email"])) return;
    out.push({ ic: "🔁", t: x.Task + (d < t ? " · overdue" : " · due today"), s: (x.PIC ? x.PIC + " · " : "") + (x.Repeat || ""), btn: "✓ Done", go: () => taskDone(x), wa: x["PIC WhatsApp"] && !isAdminMail(x["PIC Email"]) ? waLink(x["PIC WhatsApp"], `Hi ${x.PIC} 👋\nA friendly reminder: *${x.Task}*\n${x.Details || ""}\n\nThank you! 🙏\n— TOW Church Admin`) : "" }) });
  H.prog.filter(r => r.Status === "Active" && r.Flags && dOnly(r.Date) >= t).forEach(r => out.push({ ic: "🔎", t: "Please check · " + r.Event, s: fmtD(dOnly(r.Date)) + " · " + r.Flags, btn: "Check", go: () => openProg(r) }));
  const last = H.files.length ? dOnly(H.files[H.files.length - 1]["As Of"]) : null;
  if (!last || t - last > 35 * DAY) out.push({ ic: "📋", t: last ? "Programme list last updated " + fmtD(last, { day: "numeric", month: "short" }) : "No programme list uploaded yet", s: "Got a newer version? Upload the PDF to update the calendar", btn: "⬆ Upload", go: () => { TAB = "prog"; render(); setTimeout(() => $("progFile") && $("progFile").click(), 50) } });
  return out;
}
function goingOut() {
  const t = today0(), end = addD(t, 7), out = [], ch = H.settings.channel || "email";
  H.pre.filter(r => r.Status === "Confirmed" && r.Type !== "Guest" && r.Email && ch === "email").forEach(r => { const d = dOnly(r.Date); if (!d || d < t) return; const sd = stageDates(d); ["2M", "1M", "2W"].forEach(s => { if (!r["Sent " + s] && sd[s] >= t && sd[s] <= end) out.push({ d: sd[s], t: ({ "2M": "2-month", "1M": "1-month", "2W": "2-week" })[s] + " reminder · " + r.Speaker, s: "Preaching " + fmtD(d) + " · email", type: "pre" }) }) });
  HS.forEach(h => { const ref = dOnly(h.Arrival || h["Event Date"]); if (!ref || ref < t) return; [[14, "Hosting link to PIC", "Reminder 14d Sent"], [3, "Prepare apartment / check details", "Reminder 3d Sent"]].forEach(([n, l, k]) => { const d = addD(ref, -n); if (!h[k] && d >= t && d <= end) out.push({ d, t: l + " · " + h["Guest Name"], s: (h["Attending Personnel"] || "no PIC yet") + " · " + fmtD(d), type: n === 3 ? "apt" : "gs" }) }) });
  H.tasks.filter(x => x.Active === "Yes").forEach(x => { const d = dOnly(x["Next Due"]); if (d && d >= t && d <= end) out.push({ d, t: x.Task, s: (x.PIC || "") + " · " + fmtD(d), type: "task" }) });
  return out.sort((a, b) => a.d - b.d);
}

/* ---------- render switch ---------- */
function renderHub() {
  const w = $("hubWrap");
  if (TAB === "home") w.innerHTML = homeHtml(), bindHome();
  else if (TAB === "cal") renderCal();
  else if (TAB === "preach") renderPreach();
  else if (TAB === "prog") renderProg();
  else if (TAB === "tasks") renderTasks();
}

/* ---------- Home ---------- */
function homeHtml() {
  const t = today0(), wk = addD(t, 7), ev = allEvents(t, addD(t, 30)), nd = needsYou(), go = goingOut();
  const thisWeek = ev.filter(e => e.a < wk && ["pre", "gs", "prog"].includes(e.type)).length;
  const guests = ev.filter(e => e.type === "gs"), units = new Set(); live().filter(r => r.Status !== "Requested" && dOnly(r.Arrival) < wk && dOnly(r.Departure) >= t).forEach(r => unitsOf(r["Unit No."]).forEach(u => units.add(u)));
  const groups = [["This week", t, wk], ["Next week", wk, addD(wk, 7)], ["Later", addD(wk, 7), addD(t, 31)]];
  window._homeNeeds = nd; window._homeEv = ev;
  return `<div class="kpis">
    <div class="kpi"><b>${thisWeek}</b><span>Services &amp; events this week</span></div>
    <div class="kpi"><b>${guests.length}</b><span>${guests[0] ? "Guest speaker" + (guests.length > 1 ? "s" : "") + " next 30 days · next " + fmtD(guests[0].a, { day: "numeric", month: "short" }) : "Guest speakers next 30 days"}</span></div>
    <div class="kpi"><b>${units.size} / 4</b><span>Apartment units booked this week</span></div>
    <div class="kpi"><b>${go.length}</b><span>Reminders going out this week</span></div></div>
  <div class="hgrid"><div>
    <section class="card"><h2>⚡ Needs you ${nd.length ? `<span class="cnt">${nd.length}</span>` : ""}</h2>
      ${nd.length ? nd.map((n, i) => `<div class="need"><div class="ic">${n.ic}</div><div class="t"><b>${esc(n.t)}</b><small>${esc(n.s)}</small></div><div class="nb">${n.wa ? `<a class="btn sm" target="_blank" rel="noopener" href="${esc(n.wa)}">💬</a>` : ""}<button class="btn sm" data-need="${i}">${n.btn}</button></div></div>`).join("") : '<p class="muted small">All clear 🎉 Nothing waiting on you.</p>'}
    </section>
    <section class="card"><h2>🗓 Next 30 days</h2>
      ${groups.map(([l, a, b]) => { const g = ev.filter(e => e.a >= a && e.a < b); return g.length ? `<div class="wk">${l}</div>` + g.map(e => `<div class="ev" data-ev="${ev.indexOf(e)}"><div class="d"><b>${e.a.getDate()}</b><span>${fmtD(e.a, { weekday: "short" })}</span></div><div class="t">${esc(e.title)}${e.b && +e.b !== +e.a ? ` <span class="muted small">→ ${fmtD(e.b, { day: "numeric", month: "short" })}</span>` : ""}<small${e.warn ? ' class="warnt"' : ""}>${esc(e.sub || "")}</small></div>${tag(e.type)}</div>`).join("") : "" }).join("") || '<p class="muted small">Nothing in the next 30 days.</p>'}
    </section></div>
  <div>
    <section class="card"><h2>🏠 Units today</h2>${[1, 2, 3, 4].map(u => { const now = new Date(), mine = live().filter(r => r.Status !== "Requested" && unitsOf(r["Unit No."]).includes(String(u))); const occ = mine.find(r => toD(r.Arrival) <= now && toD(r.Departure) >= now), nx = mine.filter(r => toD(r.Arrival) > now).sort((a, b) => toD(a.Arrival) - toD(b.Arrival))[0];
      return `<div class="unitr"><span><span class="dot ${occ ? "busy" : "free"}"></span>Apartment ${u}</span><span class="muted small">${occ ? "Occupied · until " + fmtD(dOnly(occ.Departure), { day: "numeric", month: "short" }) : "Free" + (nx ? " · next " + fmtD(dOnly(nx.Arrival), { day: "numeric", month: "short" }) : "")}</span></div>` }).join("")}</section>
    <section class="card"><h2>🔔 Going out this week</h2>${go.length ? go.map(g => `<div class="ev ev2"><div class="t">${esc(g.t)}<small>${esc(g.s)}</small></div>${tag(g.type)}</div>`).join("") : '<p class="muted small">No automatic reminders this week.</p>'}</section>
    <section class="card hlinks"><h2>🔗 Quick links <button class="btn sm" id="editLinks" style="margin-left:auto">Edit</button></h2>${hubLinks().map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener"><span>${esc(l.name)}</span><span>↗</span></a>`).join("") || '<p class="muted small">Add links to your other systems (Facilities, Christian Education…).</p>'}</section>
  </div></div>`;
}
function hubLinks() { let l = []; try { l = JSON.parse(store.get("hub-links") || "null") } catch (e) { } if (!l) l = [{ name: "📅 Google Calendar", url: "https://calendar.google.com/calendar/r" }, { name: "🛠 Facilities (add link)", url: "#" }, { name: "📚 Christian Education (add link)", url: "#" }]; return l }
function bindHome() {
  document.querySelectorAll("#hubWrap [data-need]").forEach(b => b.onclick = () => window._homeNeeds[+b.dataset.need].go());
  document.querySelectorAll("#hubWrap [data-ev]").forEach(b => b.onclick = () => window._homeEv[+b.dataset.ev].open());
  $("editLinks").onclick = () => {
    const l = hubLinks();
    openDrawer("Quick links", `<p class="small muted">One per line: <b>Name | link</b>. Saved on this device.</p><textarea id="linksTxt" rows="8" style="width:100%">${esc(l.map(x => x.name + " | " + x.url).join("\n"))}</textarea>`, `<button class="btn sm pri" id="saveLinks">Save</button>`);
    $("saveLinks").onclick = () => { store.set("hub-links", JSON.stringify($("linksTxt").value.split("\n").map(s => s.split("|")).filter(p => p.length > 1).map(p => ({ name: p[0].trim(), url: p.slice(1).join("|").trim() })))); closeDrawer(); render() };
  };
}

/* ---------- Calendar ---------- */
let CAL_VIEW = store.get("hub-cal-view") || "month", CAL_REF = today0();
function renderCal() {
  const off = new Set(JSON.parse(store.get("hub-cal-off") || "[]"));
  let from, to, title;
  if (CAL_VIEW === "month") { from = new Date(CAL_REF.getFullYear(), CAL_REF.getMonth(), 1); to = new Date(CAL_REF.getFullYear(), CAL_REF.getMonth() + 1, 0); title = fmtD(from, { month: "long", year: "numeric" }) }
  else if (CAL_VIEW === "week") { from = addD(CAL_REF, -CAL_REF.getDay()); to = addD(from, 6); title = rangeTxt(from, to) + " " + to.getFullYear() }
  else { from = new Date(CAL_REF.getFullYear(), CAL_REF.getMonth(), 1); to = addD(from, 89); title = fmtD(from, { month: "short", year: "numeric" }) + " – " + fmtD(to, { month: "short", year: "numeric" }) }
  const gStart = CAL_VIEW === "month" ? addD(from, -from.getDay()) : from, gEnd = CAL_VIEW === "month" ? addD(to, 6 - to.getDay()) : to;
  const evs = allEvents(gStart, gEnd).filter(e => !off.has(e.type)); window._calEv = evs;
  const t0 = +today0(), on = (e, d) => e.a <= d && (e.b || e.a) >= d;
  let body = "";
  if (CAL_VIEW === "list") {
    let last = ""; body = `<div class="clist">` + evs.map((e, i) => { const m = fmtD(e.a, { month: "long", year: "numeric" }); const h = m !== last ? `<div class="wk">${m}</div>` : ""; last = m; return h + `<div class="ev" data-cev="${i}"><div class="d"><b>${e.a.getDate()}</b><span>${fmtD(e.a, { weekday: "short" })}</span></div><div class="t">${esc(e.title)}${e.b && +e.b !== +e.a ? ` <span class="muted small">→ ${fmtD(e.b, { day: "numeric", month: "short" })}</span>` : ""}<small>${esc(e.sub || "")}</small></div>${tag(e.type)}</div>` }).join("") + (evs.length ? "" : '<p class="muted small">Nothing in this period.</p>') + `</div>`;
  } else {
    let cells = ""; for (let d = new Date(gStart); d <= gEnd; d = addD(d, 1)) { const inM = CAL_VIEW !== "month" || d.getMonth() === from.getMonth(); const list = evs.map((e, i) => [e, i]).filter(([e]) => on(e, d));
      cells += `<div class="cd ${inM ? "" : "out"} ${+d === t0 ? "today" : ""} ${CAL_VIEW === "week" ? "wkv" : ""}"><div class="dn">${d.getDate()}</div>${list.slice(0, CAL_VIEW === "week" ? 20 : 4).map(([e, i]) => `<div class="ce ${TYPES[e.type][1]}${e.warn ? " w" : ""}" data-cev="${i}" title="${esc(e.title + (e.sub ? " · " + e.sub : ""))}">${esc(e.title)}</div>`).join("")}${list.length > 4 && CAL_VIEW === "month" ? `<div class="more" data-day="${iso(d)}">+${list.length - 4} more</div>` : ""}</div>` }
    body = `<div class="cg">${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(x => `<div class="wh">${x}</div>`).join("")}${cells}</div>`;
  }
  $("hubWrap").innerHTML = `<section class="card"><div class="calbar"><div class="cb1"><button class="btn sm" id="cPrev">‹</button><h2 style="margin:0">${esc(title)}</h2><button class="btn sm" id="cNext">›</button><button class="btn sm" id="cToday">Today</button></div>
    <div class="cb1">${["month", "week", "list"].map(v => `<button class="btn sm ${CAL_VIEW === v ? "pri" : ""}" data-view="${v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}<a class="btn sm" target="_blank" rel="noopener" href="https://calendar.google.com/calendar/r/${CAL_VIEW === "week" ? "week" : "month"}/${CAL_REF.getFullYear()}/${CAL_REF.getMonth() + 1}/${CAL_REF.getDate()}">📅 Google Calendar</a></div></div>
    <div class="chips"><span class="chip all" data-chip="all">All</span>${Object.entries(TYPES).map(([k, [l, c]]) => `<span class="chip ${c} ${off.has(k) ? "offc" : ""}" data-chip="${k}">${off.has(k) ? "" : "✓ "}${l}</span>`).join("")}</div>
    ${body}<p class="small muted" style="margin:10px 0 0">Tap a label to show or hide it. Tap an event for details. Everything here is also in your Google Calendars${H.settings.lastSync ? " · last full sync " + fmtShort(H.settings.lastSync.slice(0, 16)) : ""}.</p></section>`;
  $("cPrev").onclick = () => { CAL_REF = CAL_VIEW === "week" ? addD(CAL_REF, -7) : addM(new Date(CAL_REF.getFullYear(), CAL_REF.getMonth(), 1), CAL_VIEW === "list" ? -3 : -1); renderCal() };
  $("cNext").onclick = () => { CAL_REF = CAL_VIEW === "week" ? addD(CAL_REF, 7) : addM(new Date(CAL_REF.getFullYear(), CAL_REF.getMonth(), 1), CAL_VIEW === "list" ? 3 : 1); renderCal() };
  $("cToday").onclick = () => { CAL_REF = today0(); renderCal() };
  document.querySelectorAll("[data-view]").forEach(b => b.onclick = () => { CAL_VIEW = b.dataset.view; store.set("hub-cal-view", CAL_VIEW); renderCal() });
  document.querySelectorAll("[data-chip]").forEach(b => b.onclick = () => { const k = b.dataset.chip; if (k === "all") off.size ? off.clear() : Object.keys(TYPES).forEach(x => off.add(x)); else off.has(k) ? off.delete(k) : off.add(k); store.set("hub-cal-off", JSON.stringify([...off])); renderCal() });
  document.querySelectorAll("[data-cev]").forEach(b => b.onclick = () => evDetail(window._calEv[+b.dataset.cev]));
  document.querySelectorAll("[data-day]").forEach(b => b.onclick = () => { CAL_REF = toD(b.dataset.day); CAL_VIEW = "week"; renderCal() });
}
function evDetail(e) {
  const g = `https://calendar.google.com/calendar/r/day/${e.a.getFullYear()}/${e.a.getMonth() + 1}/${e.a.getDate()}`;
  openDrawer(e.title, `<p>${tag(e.type)}</p><p><b>${esc(rangeTxt(e.a, e.b))} ${e.a.getFullYear()}</b></p><p class="small">${esc(e.sub || "")}</p>`, `<a class="btn sm" target="_blank" rel="noopener" href="${g}">📅 Open in Google Calendar</a><button class="btn sm pri" id="evOpen">Open details</button>`);
  $("evOpen").onclick = () => { closeDrawer(); e.open() };
}

/* ---------- Preaching ---------- */
const STAGE = { "2M": "2 mo", "1M": "1 mo", "2W": "2 wk" };
function stageChips(r) {
  const t = today0(), d = dOnly(r.Date); if (!d) return "";
  if (r.Status === "Cancelled") return '<span class="muted small">Cancelled</span>';
  if (r.Type === "Guest") {
    const h = HS.find(x => x["Hosting ID"] === r["Hosting ID"]);
    const c = (l, s) => `<i class="${s}">${l}</i>`;
    const g2 = r["Sent 2M"] ? c("2 mo note ✓", "ok") : stageDates(d)["2M"] <= t ? c("2 mo note · to you", "nx") : c("2 mo note", "");
    const hl = h && h["Reminder 14d Sent"] ? c("hosting link ✓", "ok") : !r["Host PIC"] ? c("hosting link · no PIC", addD(d, -35) <= t ? "hold" : "") : c("hosting link", addD(d, -14) <= t ? "nx" : "");
    const pr = h && h["Reminder 3d Sent"] ? c("3-day prep ✓", "ok") : c("3-day prep", "");
    return `<span class="stg">${r.Status === "To confirm" ? c("to confirm", "hold") : g2 + hl + pr}</span>`;
  }
  const sd = stageDates(d);
  return `<span class="stg">${["2M", "1M", "2W"].map(s => { const v = r["Sent " + s]; const cls = v === "Skipped" ? "skip" : v ? "ok" : sd[s] <= t ? "nx" : ""; return `<i class="${cls}">${STAGE[s]}${v && v !== "Skipped" ? " ✓" : v === "Skipped" ? " –" : ""}</i>` }).join("")}</span>`;
}
function renderPreach() {
  const t = today0(), showPast = store.get("hub-pre-past") === "1";
  const rows = H.pre.filter(r => showPast || (dOnly(r["End Date"] || r.Date) || t) >= t).sort((a, b) => dOnly(a.Date) - dOnly(b.Date));
  let last = "";
  $("hubWrap").innerHTML = `<section class="card"><div class="calbar"><h2 style="margin:0">📖 Preaching schedule</h2><div class="cb1"><button class="btn sm" id="preImp">⬆ Paste schedule</button><button class="btn sm pri" id="preAdd">＋ Add date</button></div></div>
    <p class="small muted" style="margin:6px 0 10px">One row per service. Reminders, the guest hosting link, apartment prep and calendar events all come from these rows. Pastor reminders: <b>${H.settings.channel === "whatsapp" ? "WhatsApp (you send)" : "email (automatic)"}</b> · change in ⚙ Admin. <span class="stg"><i class="ok">sent ✓</i><i class="nx">due</i><i class="hold">on hold</i><i>later</i></span></p>
    <div style="overflow-x:auto"><table class="htab"><thead><tr><th>Date</th><th>Service</th><th>Speaker</th><th>Host PIC · stay</th><th>Reminders</th></tr></thead><tbody>
    ${rows.map(r => { const d = dOnly(r.Date), m = fmtD(d, { month: "long", year: "numeric" }), h = m !== last ? `<tr class="mrow"><td colspan="5">${m}</td></tr>` : ""; last = m;
      return h + `<tr class="clk${r.Status === "Cancelled" ? " cx" : ""}" data-pre="${esc(r["Preach ID"])}"><td><b>${esc(rangeTxt(d, dOnly(r["End Date"])))}</b>${r.Time ? `<div class="small muted">${fmtTime(r.Time)}</div>` : ""}</td><td>${esc(r.Service || "")}${r.Language ? `<div class="small muted">${esc(r.Language)}</div>` : ""}</td><td>${esc(r.Speaker)} ${tag(r.Type === "Guest" ? "gs" : "pre")}${r.Status === "To confirm" ? ' <span class="tag t-warn">TBC</span>' : ""}${r.Type !== "Guest" && !r.Email ? '<div class="small warnt">no email on file</div>' : ""}</td><td class="small">${r.Type === "Guest" ? (r["Host PIC"] ? esc(r["Host PIC"]) : '<span class="warnt">PIC not set</span>') + (r["Needs Apartment"] ? `<div class="muted">Apartment: ${esc(r["Needs Apartment"])}</div>` : "") : '<span class="muted">–</span>'}</td><td>${stageChips(r)}</td></tr>` }).join("") || '<tr><td colspan="5" class="muted small">No preaching dates yet. Tap ＋ Add date or ⬆ Paste schedule.</td></tr>'}
    </tbody></table></div><p style="margin:10px 0 0"><button class="btn sm" id="prePast">${showPast ? "Hide past dates" : "Show past dates"}</button></p></section>`;
  document.querySelectorAll("[data-pre]").forEach(b => b.onclick = () => openPre(H.pre.find(r => r["Preach ID"] === b.dataset.pre)));
  $("preAdd").onclick = () => openPre(null); $("preImp").onclick = pasteSchedule;
  $("prePast").onclick = () => { store.set("hub-pre-past", showPast ? "0" : "1"); renderPreach() };
}
const opt = (list, v) => list.map(x => `<option ${String(x) === String(v || "") ? "selected" : ""}>${esc(x)}</option>`).join("");
function openPre(r) {
  r = r || { Type: "In-house", Status: "Confirmed" };
  const pastors = H.people.filter(p => /pastor/i.test(p.Role || "")).map(p => p.Name);
  openDrawer(r["Preach ID"] ? r.Speaker : "Add preaching date", `
    <div class="row"><div class="f"><label>Date</label><input type="date" id="pD" value="${esc(String(r.Date || "").slice(0, 10))}"></div><div class="f"><label>Until (optional)</label><input type="date" id="pE" value="${esc(String(r["End Date"] || "").slice(0, 10))}"></div></div>
    <div class="row"><div class="f"><label>Time (optional)</label><input type="time" id="pT" value="${esc(r.Time || "")}"></div><div class="f"><label>Language</label><select id="pL"><option value=""></option>${opt(["English", "Chinese", "Combined"], r.Language)}</select></div></div>
    <div class="f"><label>Service</label><input id="pSv" list="svcList" value="${esc(r.Service || "")}" placeholder="e.g. Celebration Service, Communion Service"></div>
    <div class="row"><div class="f"><label>Speaker</label><input id="pSp" list="pastorList" value="${esc(r.Speaker || "")}"></div><div class="f"><label>Type</label><select id="pTy">${opt(["In-house", "Guest"], r.Type)}</select></div></div>
    <div class="row"><div class="f"><label>Status</label><select id="pSt">${opt(["Confirmed", "To confirm", "Cancelled"], r.Status)}</select></div><div class="f gonly"><label>From (church / ministry)</label><input id="pFr" value="${esc(r.From || "")}"></div></div>
    <div class="row hfonly"><div class="f"><label>Email (for reminders)</label><input id="pEm" type="email" value="${esc(r.Email || "")}" placeholder="filled from People if blank"></div><div class="f"><label>WhatsApp</label><input id="pWa" value="${esc(r.WhatsApp || "")}"></div></div>
    <div class="gonly"><div class="row"><div class="f"><label>Host PIC</label><input id="pPic" list="people" value="${esc(r["Host PIC"] || "")}"></div><div class="f"><label>PIC WhatsApp</label><input id="pPw" value="${esc(r["Host PIC WhatsApp"] || "")}"></div></div>
      <div class="row"><div class="f"><label>PIC email</label><input id="pPe" type="email" value="${esc(r["Host PIC Email"] || "")}"></div><div class="f"><label>Staying in our apartment?</label><select id="pAp"><option value=""></option>${opt(["Yes", "No", "To confirm"], r["Needs Apartment"])}</select></div></div>
      <div class="guest-wa small muted">${r.WhatsApp ? "" : ""}</div></div>
    <div class="f"><label>Notes</label><textarea id="pN" rows="2">${esc(r.Notes || "")}</textarea></div>
    ${r["Preach ID"] ? `<div class="note small">Reminders: ${stageChips(r)}<br>${r.Source ? "Source: " + esc(r.Source) : ""}${r["Hosting ID"] ? ` · Hosting record <a href="#${esc(r["Hosting ID"])}">${esc(r["Hosting ID"])}</a>` : ""}</div>` : `<div class="note small">In-house: reminders go to the pastor 2 months, 1 month and 2 weeks before.<br>Guest: the 2-month welcome note comes to you first, the hosting link goes to the PIC 2 weeks before, and you get the apartment prep reminder 3 days before.</div>`}
    <datalist id="pastorList">${pastors.map(p => `<option>${esc(p)}</option>`).join("")}</datalist><datalist id="svcList">${["Celebration Service", "Communion Service", "Special Meeting", "Mother's Day Service", "Father's Day Service", "Christmas Service", "Good Friday Service", "Easter Service"].map(s => `<option>${s}</option>`).join("")}</datalist>`,
    `${r["Preach ID"] && r.Type !== "Guest" ? '<button class="btn sm" id="pMsg">💬 Reminder text</button>' : ""}${r["Preach ID"] && r.Type === "Guest" ? '<button class="btn sm" id="pMsg">✉️ 2-month note</button>' : ""}<button class="btn sm pri" id="pSave">Save</button>`);
  const sync = () => { const g = $("pTy").value === "Guest"; document.querySelectorAll(".gonly").forEach(x => x.style.display = g ? "" : "none"); document.querySelectorAll(".hfonly").forEach(x => x.style.display = g ? "none" : "") };
  $("pTy").onchange = sync; sync();
  $("pSp").onchange = () => { const p = person($("pSp").value); if (p && !$("pEm").value) { $("pEm").value = p.Email || ""; $("pWa").value = $("pWa").value || p.WhatsApp || "" } if (p && /pastor/i.test(p.Role || "")) { $("pTy").value = "In-house"; sync() } };
  $("pPic").onchange = () => { const p = person($("pPic").value); if (p) { $("pPe").value = $("pPe").value || p.Email || ""; $("pPw").value = $("pPw").value || p.WhatsApp || "" } };
  if ($("pMsg")) $("pMsg").onclick = () => openMsg(r, r.Type === "Guest" ? "2M" : (["2W", "1M", "2M"].find(s => stageDates(dOnly(r.Date))[s] <= today0()) || "2M"));
  $("pSave").onclick = async () => {
    const rec = { "Preach ID": r["Preach ID"] || "", Date: $("pD").value, "End Date": $("pE").value, Time: $("pT").value, Language: $("pL").value, Service: $("pSv").value.trim(), Speaker: $("pSp").value.trim(), Type: $("pTy").value, Status: $("pSt").value, From: $("pFr").value.trim(), Email: $("pEm").value.trim(), WhatsApp: $("pWa").value.trim(), "Host PIC": $("pPic").value.trim(), "Host PIC WhatsApp": $("pPw").value.trim(), "Host PIC Email": $("pPe").value.trim(), "Needs Apartment": $("pAp").value, Notes: $("pN").value.trim() };
    if (!rec.Date || !rec.Speaker) return toast("Please enter the date and speaker.");
    if (!rec["Preach ID"]) delete rec["Preach ID"];
    $("pSave").disabled = true; try { await hcall("preSave", { record: rec }); closeDrawer(); toast("Saved · calendar updated") } catch (e) { $("pSave").disabled = false; toast(e.message) }
  };
}
/** Message drawer: preaching reminders and the guest 2-month note. */
function preMessage(r, stage) {
  const d = dOnly(r.Date), when = rangeTxt(d, dOnly(r["End Date"])) + " " + d.getFullYear();
  if (r.Type === "Guest") return { subject: "Looking Forward to Your Visit at Tabernacle of Worship, Seremban", body: `Dear ${r.Speaker},\n\nGreetings in the name of our Lord Jesus Christ!\nWe are delighted to be welcoming you to Tabernacle of Worship, Seremban for your preaching engagement on ${when}. Our congregation is looking forward with anticipation to your ministry with us.\n\nTo assist you during your visit, your Attending Personnel will be:\n• Name: ${r["Host PIC"] || "[Attending Personnel Name]"}\n• Mobile/WhatsApp: ${r["Host PIC WhatsApp"] || "[AP Number]"}\n\nThey will be in touch closer to the date to coordinate final details. In the meantime, we would be grateful if you could kindly share your mobile contact so that communication can be smooth and convenient.\n\nAs a gentle reminder, we kindly request that you send us your sermon slides at least one week before the event.\nWe are praying for your preparation and eagerly await the Word you will be sharing with us.\n\nWarmly in Christ,\nTOW Administration\nTabernacle of Worship, Seremban\n(On behalf of Rev. Christopher Mun)` };
  const head = `Date: ${when}${r.Time ? ", " + fmtTime(r.Time) : ""}\nService: ${r.Service || "-"}${r.Language ? " (" + r.Language + ")" : ""}\nSpeaker: ${r.Speaker}`;
  const T = { "2M": ["Early Reminder – Preaching Assignment (" + when + ")", "This is an early reminder of your upcoming preaching assignment as detailed above. Kindly begin prayerful preparation for your sermon and consider any materials or supporting needs that may be required."], "1M": ["Preparation Reminder – " + (r.Service || "Preaching") + " (" + when + ")", "This is a reminder regarding your upcoming preaching assignment as detailed above. Kindly begin finalising your sermon preparation, including message outline, Scripture references, and any supporting materials (e.g. slides or notes).\nPlease also coordinate any logistical or ministry support required."], "2W": ["Upcoming Preaching Assignment – " + (r.Service || "Preaching") + " (" + when + ")", "This is a final reminder of your upcoming preaching assignment as detailed above. Kindly ensure your sermon and all required materials are fully prepared.\nPlease confirm your readiness and coordinate any final support needed for the service."] }[stage];
  return { subject: T[0], body: `Dear ${r.Speaker},\n\n${head}\n\n${T[1]}\n\nThank you and God bless,\nTOW Church Admin` };
}
function openMsg(r, stage) {
  const m = preMessage(r, stage), to = r.Type === "Guest" ? (r.WhatsApp || "") : r.WhatsApp || (person(r.Speaker) || {}).WhatsApp || "";
  const email = r.Type === "Guest" ? "" : r.Email || "";
  openDrawer(r.Type === "Guest" ? "2-month welcome note" : ({ "2M": "2-month", "1M": "1-month", "2W": "2-week" })[stage] + " reminder", `<p class="small muted">${esc(r.Speaker)} · ${esc(rangeTxt(dOnly(r.Date), dOnly(r["End Date"])))}${r.Type === "Guest" ? " · check the details, then forward it (the guest's contact usually goes through the PIC)." : ""}</p>
    <div class="f"><label>Subject</label><input id="mSub" value="${esc(m.subject)}"></div><div class="f"><label>Message</label><textarea id="mBody" rows="16" style="width:100%">${esc(m.body)}</textarea></div>
    <div class="f"><label>Send to WhatsApp number (optional)</label><input id="mTo" value="${esc(to)}" placeholder="e.g. 012-345 6789"></div>`,
    `<button class="btn sm" id="mCopy">📋 Copy</button><button class="btn sm" id="mMail">✉️ Email</button><button class="btn sm" id="mWa">💬 WhatsApp</button><button class="btn sm pri" id="mDone">✓ Mark as sent</button>`);
  $("mCopy").onclick = e => copyText($("mBody").value, e.target);
  $("mWa").onclick = () => window.open($("mTo").value ? waLink($("mTo").value, $("mBody").value) : "https://wa.me/?text=" + encodeURIComponent($("mBody").value), "_blank");
  $("mMail").onclick = () => window.open(`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent($("mSub").value)}&body=${encodeURIComponent($("mBody").value)}`, "_blank");
  $("mDone").onclick = async () => { $("mDone").disabled = true; try { await hcall("markSent", { id: r["Preach ID"], stage }); closeDrawer(); toast("Marked as sent") } catch (e) { $("mDone").disabled = false; toast(e.message) } };
}
/** Paste rows copied from Excel / Google Sheets / Word: Date | Service | Speaker | Language (any order of the last three is fine if headed). */
function pasteSchedule() {
  openDrawer("Paste preaching schedule", `<p class="small">Copy the rows from the quarterly schedule (Excel, Google Sheets or a Word table) and paste them below. One service per line: <b>Date · Service · Speaker</b> (Language optional). You'll see a preview before anything is saved.</p>
    <textarea id="psTxt" rows="9" style="width:100%" placeholder="3 Jan 2027	Celebration Service	Ps. Derick Wong	English&#10;9 Jan 2027	Communion Service	Ps. Viven Tan	Chinese"></textarea><div class="btns" style="margin-top:8px"><button class="btn sm" id="psPrev">Preview</button></div><div id="psOut"></div>`, `<button class="btn sm pri" id="psSave" disabled>Save all</button>`);
  let rows = [];
  $("psPrev").onclick = () => {
    rows = $("psTxt").value.split(/\n/).map(l => l.trim()).filter(Boolean).map(l => l.split(/\t| \| |\s{3,}|,(?=\s*(?:Ps\.|Rev\.|Pastor))/).map(s => s.trim()).filter(Boolean)).filter(c => c.length >= 2 && looseDate(c[0]))
      .map(c => { const d = looseDate(c[0]); const lang = c.find(x => /^(English|Chinese|Eng|Chi|Combined|Bilingual)$/i.test(x)); const rest = c.slice(1).filter(x => x !== lang); const sp = rest.find(x => /^(Ps\.?|Rev\.?|Pastor|Bishop|Dr\.?|Elder)\s/i.test(x)) || rest[rest.length - 1]; const sv = rest.find(x => x !== sp) || "";
        const p = person(sp); const L = lang ? (/^chi/i.test(lang) ? "Chinese" : /^eng/i.test(lang) ? "English" : "Combined") : "";
        const dup = H.pre.find(x => String(x.Date).slice(0, 10) === iso(d.a) && hnorm(x.Speaker) === hnorm(sp));
        return { Date: iso(d.a), "End Date": d.b ? iso(d.b) : "", Service: sv, Speaker: sp, Language: L, Type: p && /pastor/i.test(p.Role || "") ? "In-house" : /\(TOW\)|in.?house/i.test(sp) ? "In-house" : p ? "In-house" : "Guest", Status: "Confirmed", dup: !!dup, Source: "Pasted schedule" } });
    $("psOut").innerHTML = rows.length ? `<table class="htab" style="margin-top:10px"><thead><tr><th>Date</th><th>Service</th><th>Speaker</th><th>Type</th></tr></thead><tbody>${rows.map((r, i) => `<tr${r.dup ? ' class="cx"' : ""}><td>${esc(rangeTxt(toD(r.Date), r["End Date"] ? toD(r["End Date"]) : null))}</td><td>${esc(r.Service)}${r.Language ? `<div class="small muted">${r.Language}</div>` : ""}</td><td>${esc(r.Speaker)}${r.dup ? '<div class="small muted">already in the schedule · skipped</div>' : ""}</td><td><select data-ty="${i}">${opt(["In-house", "Guest"], r.Type)}</select></td></tr>`).join("")}</tbody></table>` : '<p class="warnt small">No rows with a date found. Check that each line starts with a date.</p>';
    document.querySelectorAll("[data-ty]").forEach(s => s.onchange = () => rows[+s.dataset.ty].Type = s.value);
    $("psSave").disabled = !rows.some(r => !r.dup);
  };
  $("psSave").onclick = async () => { const go = rows.filter(r => !r.dup).map(r => { const o = Object.assign({}, r); delete o.dup; return o }); $("psSave").disabled = true; try { await hcall("preImport", { rows: go }); closeDrawer(); toast(go.length + " dates saved · reminders and calendar set") } catch (e) { $("psSave").disabled = false; toast(e.message) } };
}
function looseDate(s) {
  s = String(s).replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\.?,?\s*/ig, "").trim(); let m;
  const M = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 }, yNow = new Date().getFullYear();
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return { a: new Date(+m[1], m[2] - 1, +m[3]) };
  if ((m = s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4})/))) return { a: new Date(+m[3] < 100 ? 2000 + +m[3] : +m[3], m[2] - 1, +m[1]) };
  if ((m = s.match(/^(\d{1,2})(?:\s*[-–&]\s*(\d{1,2}))?\s+([A-Za-z]{3,})\.?,?\s*(\d{4})?/)) && M[m[3].slice(0, 3).toLowerCase()] !== undefined) { const mo = M[m[3].slice(0, 3).toLowerCase()], y = m[4] ? +m[4] : guessY(mo); return { a: new Date(y, mo, +m[1]), b: m[2] ? new Date(y, mo, +m[2]) : null } }
  if ((m = s.match(/^([A-Za-z]{3,})\.?\s+(\d{1,2})(?:\s*[-–&]\s*(\d{1,2}))?,?\s*(\d{4})?/)) && M[m[1].slice(0, 3).toLowerCase()] !== undefined) { const mo = M[m[1].slice(0, 3).toLowerCase()], y = m[4] ? +m[4] : guessY(mo); return { a: new Date(y, mo, +m[2]), b: m[3] ? new Date(y, mo, +m[3]) : null } }
  return null;
  function guessY(mo) { const n = new Date(); return mo < n.getMonth() - 2 ? yNow + 1 : yNow }
}

/* ---------- Programmes ---------- */
function renderProg() {
  const t = today0(), showPast = store.get("hub-prog-past") === "1";
  const rows = H.prog.filter(r => showPast || (dOnly(r["End Date"]) || dOnly(r.Date) || t) >= t).sort((a, b) => dOnly(a.Date) - dOnly(b.Date));
  let last = "";
  const lastFile = H.files[H.files.length - 1];
  $("hubWrap").innerHTML = `<section class="card"><div class="calbar"><h2 style="margin:0">📅 Programmes &amp; ministry calendar</h2><div class="cb1"><button class="btn sm" id="progAdd">＋ Add event</button><label class="btn sm pri" style="cursor:pointer">⬆ Upload programme list (PDF)<input type="file" id="progFile" accept="application/pdf" hidden></label></div></div>
    <p class="small muted" style="margin:6px 0 10px">${lastFile ? `Last list: <b>${esc(fmtD(dOnly(lastFile["As Of"]), { day: "numeric", month: "short", year: "numeric" }))}</b>${lastFile["Drive URL"] ? ` · <a target="_blank" rel="noopener" href="${esc(lastFile["Drive URL"])}">open PDF</a>` : ""} · ` : ""}Each upload is saved in Drive (TOW Admin Hub → Upcoming Programme Lists). You review the changes before anything updates.</p>
    <div style="overflow-x:auto"><table class="htab"><thead><tr><th>Date</th><th>Event</th><th>Remarks</th><th></th></tr></thead><tbody>
    ${rows.map(r => { const d = dOnly(r.Date), m = fmtD(d, { month: "long", year: "numeric" }), h = m !== last ? `<tr class="mrow"><td colspan="4">${m}</td></tr>` : ""; last = m;
      return h + `<tr class="clk${r.Status === "Past" ? " past" : ""}" data-prog="${esc(r["Prog ID"])}"><td><b>${esc(rangeTxt(d, dOnly(r["End Date"])))}</b>${r.Time ? `<div class="small muted">${fmtTime(r.Time)}${r["End Time"] ? "–" + fmtTime(r["End Time"]) : ""}</div>` : ""}</td><td>${esc((r.Kind === "chris" ? "Ps. Chris preaching · " : "") + r.Event)}${r.Flags ? `<div class="small warnt">⚠️ ${esc(r.Flags)}</div>` : ""}</td><td class="small">${esc(r.Remarks || "")}</td><td>${tag(["ag", "chris"].includes(r.Kind) ? "min" : "prog")}</td></tr>` }).join("") || '<tr><td colspan="4" class="muted small">No programmes yet. Upload the latest programme list PDF.</td></tr>'}
    </tbody></table></div><p style="margin:10px 0 0" class="btns"><button class="btn sm" id="progPast">${showPast ? "Hide past" : "Show past"}</button>${H.files.length ? `<button class="btn sm" id="progFiles">🗂 Upload history (${H.files.length})</button>` : ""}</p></section>`;
  document.querySelectorAll("[data-prog]").forEach(b => b.onclick = () => openProg(H.prog.find(r => r["Prog ID"] === b.dataset.prog)));
  $("progPast").onclick = () => { store.set("hub-prog-past", showPast ? "0" : "1"); renderProg() };
  $("progAdd").onclick = () => openProg(null);
  $("progFile").onchange = e => { const f = e.target.files[0]; if (f) readProgramme(f); e.target.value = "" };
  if ($("progFiles")) $("progFiles").onclick = () => openDrawer("Upload history", `<table class="htab"><thead><tr><th>List as of</th><th>New</th><th>Changed</th><th>Removed</th><th></th></tr></thead><tbody>${H.files.slice().reverse().map(f => `<tr><td>${esc(fmtD(dOnly(f["As Of"]), { day: "numeric", month: "short", year: "numeric" }))}<div class="small muted">${esc(f["File Name"] || "")}</div></td><td>${f.New || 0}</td><td>${f.Changed || 0}</td><td>${f.Removed || 0}</td><td>${f["Drive URL"] ? `<a class="btn sm" target="_blank" rel="noopener" href="${esc(f["Drive URL"])}">PDF</a>` : ""}</td></tr>`).join("")}</tbody></table>`, "");
}
function openProg(r) {
  r = r || { Kind: "church" };
  openDrawer(r["Prog ID"] ? r.Event : "Add event", `
    <div class="f"><label>Event</label><input id="gEv" value="${esc(r.Event || "")}"></div>
    <div class="row"><div class="f"><label>Date</label><input type="date" id="gD" value="${esc(String(r.Date || "").slice(0, 10))}"></div><div class="f"><label>Until (optional)</label><input type="date" id="gE" value="${esc(String(r["End Date"] || "").slice(0, 10))}"></div></div>
    <div class="row"><div class="f"><label>Start time</label><input type="time" id="gT" value="${esc(r.Time || "")}"></div><div class="f"><label>End time</label><input type="time" id="gT2" value="${esc(r["End Time"] || "")}"></div></div>
    <div class="row"><div class="f"><label>Type</label><select id="gK">${[["church", "Church programme"], ["ag", "AG & ministerial"], ["chris", "Ps. Chris preaching elsewhere"]].map(([v, l]) => `<option value="${v}" ${r.Kind === v ? "selected" : ""}>${l}</option>`).join("")}</select></div><div class="f"><label>Section</label><input id="gS" value="${esc(r.Section || "")}"></div></div>
    <div class="f"><label>Remarks / venue</label><textarea id="gR" rows="3">${esc(r.Remarks || "")}</textarea></div>
    ${r.Flags ? `<div class="note small warnt">⚠️ ${esc(r.Flags)}<br><label class="inline"><input type="checkbox" id="gF"> Checked, clear this warning</label></div>` : ""}
    ${r.Source ? `<p class="small muted">Source: ${esc(r.Source)}</p>` : ""}`,
    `${r["Prog ID"] && r.Status !== "Removed" ? '<button class="btn sm" id="gDel">Remove</button>' : ""}<button class="btn sm pri" id="gSave">Save</button>`);
  const rec = () => ({ "Prog ID": r["Prog ID"] || "", Event: $("gEv").value.trim(), Date: $("gD").value, "End Date": $("gE").value, Time: $("gT").value, "End Time": $("gT2").value, Kind: $("gK").value, Section: $("gS").value.trim(), Remarks: $("gR").value.trim(), Flags: $("gF") && $("gF").checked ? "" : (r.Flags || ""), Status: "Active" });
  $("gSave").onclick = async () => { const o = rec(); if (!o.Event || !o.Date) return toast("Please enter the event and date."); if (!o["Prog ID"]) delete o["Prog ID"]; $("gSave").disabled = true; try { await hcall("progSave", { record: o }); closeDrawer(); toast("Saved · calendar updated") } catch (e) { $("gSave").disabled = false; toast(e.message) } };
  if ($("gDel")) $("gDel").onclick = async () => { const b = $("gDel"); if (b.dataset.c !== "1") { b.dataset.c = "1"; b.textContent = "Tap again to remove"; return } try { await hcall("progSave", { record: { "Prog ID": r["Prog ID"], Status: "Removed" } }); closeDrawer(); toast("Removed from the calendar") } catch (e) { toast(e.message) } };
}
let PDFJS = null;
async function loadPdfJs() {
  if (PDFJS) return PDFJS;
  await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"; s.onload = ok; s.onerror = () => no(new Error("Couldn't load the PDF reader. Check your internet connection.")); document.head.appendChild(s) });
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  return PDFJS = window.pdfjsLib;
}
async function readProgramme(file) {
  showStatus("Reading the PDF…");
  try {
    const buf = new Uint8Array(await file.arrayBuffer()), lib = await loadPdfJs();
    const parsed = parseProgramme(await pdfLines(lib, buf.slice()));
    if (!parsed.items.length) throw new Error("No dated rows found in this PDF. Is it the Upcoming Schedule & Ministry Updates list?");
    let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    showStatus("", "ok"); reviewProgramme(parsed, { name: file.name, b64: btoa(bin) });
  } catch (e) { showStatus(e.message, "err"); toast(e.message) }
}
/** Compare the new list with what's already in the hub. */
function diffProgramme(parsed) {
  const asOf = toD(parsed.asOf) || today0(), progs = H.prog.filter(r => r.Status !== "Removed").map(r => Object.assign({}, r)), used = new Set();
  const out = { add: [], change: [], same: [], remove: [], gAdd: [], gChange: [], check: [] };
  const fields = it => ({ Kind: it.kind, Section: [it.section, it.sub].filter(Boolean).join(" · "), Date: it.start, "End Date": it.end || "", Time: it.time || "", "End Time": it.endTime || "", Event: it.event, Remarks: it.remarks || "", Flags: it.flags.join("; ") });
  const diffs = (old, nw) => ["Date", "End Date", "Time", "End Time", "Remarks", "Event"].filter(k => String(old[k] || "").slice(0, k.includes("Date") ? 10 : 999) !== String(nw[k] || "")).map(k => ({ k, from: String(old[k] || "").slice(0, k.includes("Date") ? 10 : 999), to: nw[k] }));
  const seen = new Set();
  parsed.items = parsed.items.filter(it => { const k = it.kind === "guest" ? "g" : "p", key = k + hnorm(it.event) + it.start; if (seen.has(key)) return false; seen.add(key); return true });
  parsed.items.filter(it => it.kind !== "guest").forEach(it => {
    const nw = fields(it), n = hnorm(it.event);
    let m = progs.find(r => !used.has(r["Prog ID"]) && hnorm(r.Event) === n && String(r.Date).slice(0, 10) === it.start);
    if (!m) m = progs.filter(r => !used.has(r["Prog ID"]) && hnorm(r.Event) === n && (dOnly(r["End Date"]) || dOnly(r.Date)) >= asOf && Math.abs(dOnly(r.Date) - toD(it.start)) <= 60 * DAY && !parsed.items.some(o => o !== it && hnorm(o.event) === n && o.start === String(r.Date).slice(0, 10))).sort((a, b) => Math.abs(dOnly(a.Date) - toD(it.start)) - Math.abs(dOnly(b.Date) - toD(it.start)))[0];
    if (m) { used.add(m["Prog ID"]); const d = diffs(m, nw); if (d.length) out.change.push({ old: m, nw: Object.assign(nw, { "Prog ID": m["Prog ID"] }), d }); else out.same.push(m) }
    else out.add.push({ nw });
    if (it.flags.length) out.check.push({ t: it.event + " · " + rangeTxt(toD(it.start), it.end ? toD(it.end) : null), f: it.flags.join("; ") });
  });
  progs.filter(r => r.Status === "Active" && !used.has(r["Prog ID"]) && /^Upcoming Programme/.test(r.Source || "") && (dOnly(r["End Date"]) || dOnly(r.Date)) >= asOf).forEach(r => out.remove.push(r));
  parsed.items.filter(it => it.kind === "guest").forEach(it => {
    const sp = it.speaker || it.event, n = hnorm(sp), tbc = it.flags.includes("To be confirmed");
    const inHouse = /\(TOW\)|in.?house/i.test(sp) || (person(sp) && /pastor/i.test(person(sp).Role || ""));
    const nw = { Date: it.start, "End Date": it.end || "", Speaker: sp.replace(/\s*\((TOW|in house[^)]*)\)\s*/i, " ").trim(), Type: inHouse ? "In-house" : "Guest", Status: tbc ? "To confirm" : "Confirmed", Service: it.remarks.replace(/\(\w{3} \d{1,2},[^)]*\)\s*/g, "").trim().slice(0, 80), Notes: [it.event !== sp ? it.event : "", it.remarks].filter(Boolean).join(" · "), From: (sp.match(/\(([^)]+)\)\s*$/) || [])[1] || "" };
    if (nw.From && /TOW|in house/i.test(nw.From)) nw.From = "";
    let m = H.pre.find(r => hnorm(r.Speaker) === hnorm(nw.Speaker) && String(r.Date).slice(0, 10) === it.start);
    if (!m) m = H.pre.find(r => hnorm(r.Speaker) === hnorm(nw.Speaker) && Math.abs(dOnly(r.Date) - toD(it.start)) <= 60 * DAY);
    if (!m && tbc) m = H.pre.find(r => String(r.Date).slice(0, 10) === it.start && r.Type === "Guest");
    if (m) { const d = ["Date", "End Date", "Status"].filter(k => String(m[k] || "").slice(0, 10) !== String(nw[k] || "")).map(k => ({ k, from: String(m[k] || "").slice(0, 10), to: nw[k] })); if (d.length) out.gChange.push({ old: m, nw: Object.assign({ "Preach ID": m["Preach ID"], Date: nw.Date, "End Date": nw["End Date"], Status: nw.Status, Notes: nw.Notes }), d }) }
    else out.gAdd.push({ nw });
    if (it.flags.length) out.check.push({ t: sp + " · " + rangeTxt(toD(it.start), it.end ? toD(it.end) : null), f: it.flags.join("; ") });
  });
  return out;
}
function reviewProgramme(parsed, file) {
  const df = diffProgramme(parsed), lab = { "Date": "date", "End Date": "end", "Time": "time", "End Time": "end time", "Remarks": "notes", "Event": "name", "Status": "status" };
  const when = o => rangeTxt(toD(o.Date), o["End Date"] ? toD(o["End Date"]) : null) + " " + String(o.Date).slice(0, 4);
  const li = (id, html, on = true) => `<label class="rv"><input type="checkbox" data-rv="${id}" ${on ? "checked" : ""}><span>${html}</span></label>`;
  const chg = c => c.d.map(x => `<span class="small muted">${lab[x.k]}: <s>${esc(x.k.includes("Date") && x.from ? fmtD(toD(x.from)) : x.from || "–")}</s> → <b>${esc(x.k.includes("Date") && x.to ? fmtD(toD(x.to)) : x.to || "–")}</b></span>`).join("<br>");
  const sec = (title, arr, f) => arr.length ? `<h3 class="rvh">${title} <span class="cnt">${arr.length}</span></h3>` + arr.map(f).join("") : "";
  openDrawer("Review programme list · " + (parsed.asOf ? fmtD(toD(parsed.asOf), { day: "numeric", month: "short", year: "numeric" }) : file.name), `
    <p class="small muted">Untick anything you don't want to apply. The PDF is saved to Drive when you tap Apply. ${df.same.length} item${df.same.length === 1 ? "" : "s"} unchanged.</p>
    ${df.check.length ? `<div class="note small warnt"><b>⚠️ Please check (possible typos in the PDF)</b><br>${df.check.map(c => "• " + esc(c.t) + ": " + esc(c.f)).join("<br>")}</div>` : ""}
    ${sec("🆕 New", df.add, (x, i) => li("a" + i, `<b>${esc(x.nw.Event)}</b> · ${esc(when(x.nw))}${x.nw.Time ? " · " + fmtTime(x.nw.Time) : ""}<br><span class="small muted">${esc(x.nw.Remarks)}</span>`))}
    ${sec("✏️ Changed", df.change, (x, i) => li("c" + i, `<b>${esc(x.nw.Event)}</b> · ${esc(when(x.nw))}<br>${chg(x)}`))}
    ${sec("🗑 Removed from the list", df.remove, (x, i) => li("r" + i, `<b>${esc(x.Event)}</b> · ${esc(when(x))}<br><span class="small muted">no longer in the list · removed from the calendar</span>`))}
    ${sec("🎤 New preaching / guest speakers", df.gAdd, (x, i) => li("g" + i, `<b>${esc(x.nw.Speaker)}</b> ${tag(x.nw.Type === "Guest" ? "gs" : "pre")}${x.nw.Status === "To confirm" ? ' <span class="tag t-warn">TBC</span>' : ""} · ${esc(when(x.nw))}<br><span class="small muted">${esc(x.nw.Notes)}</span>`))}
    ${sec("🎤 Preaching / guest speaker changes", df.gChange, (x, i) => li("h" + i, `<b>${esc(x.old.Speaker)}</b> · ${esc(when(x.old))}<br>${chg(x)}`))}
    ${!df.add.length && !df.change.length && !df.remove.length && !df.gAdd.length && !df.gChange.length ? '<p>Nothing new in this list. You can still save the PDF to Drive.</p>' : ""}`,
    `<button class="btn sm" id="rvCancel">Cancel</button><button class="btn sm pri" id="rvApply">Apply &amp; save PDF</button>`);
  $("rvCancel").onclick = closeDrawer;
  $("rvApply").onclick = async () => {
    const on = id => { const c = document.querySelector(`[data-rv="${id}"]`); return c && c.checked };
    const items = [...df.add.filter((x, i) => on("a" + i)).map(x => x.nw), ...df.change.filter((x, i) => on("c" + i)).map(x => x.nw)];
    const removeIds = df.remove.filter((x, i) => on("r" + i)).map(x => x["Prog ID"]);
    const guests = [...df.gAdd.filter((x, i) => on("g" + i)).map(x => x.nw), ...df.gChange.filter((x, i) => on("h" + i)).map(x => x.nw)];
    $("rvApply").disabled = true;
    try { await hcall("progApply", { file, asOf: parsed.asOf, items, removeIds, guests, counts: { new: df.add.filter((x, i) => on("a" + i)).length + df.gAdd.filter((x, i) => on("g" + i)).length, changed: df.change.filter((x, i) => on("c" + i)).length + df.gChange.filter((x, i) => on("h" + i)).length, removed: removeIds.length } }); closeDrawer(); toast("Applied · PDF saved to Drive · calendar updated") }
    catch (e) { $("rvApply").disabled = false; toast(e.message) }
  };
}

/* ---------- Routine tasks ---------- */
function renderTasks() {
  const t = today0(), hidden = new Set(JSON.parse(store.get("hub-task-hidden") || '["Done"]'));
  const groups = {}; H.tasks.forEach(x => { const g = x.Active === "Yes" ? (x.Group || "Other") : "Done"; (groups[g] = groups[g] || []).push(x) });
  const order = Object.keys(groups).sort((a, b) => (a === "Done") - (b === "Done") || a.localeCompare(b));
  $("hubWrap").innerHTML = `<section class="card"><div class="calbar"><h2 style="margin:0">🔁 Routine tasks</h2><div class="cb1"><button class="btn sm pri" id="taskAdd">＋ Add task</button></div></div>
    <p class="small muted" style="margin:6px 0 10px">On the due date the PIC gets a reminder ${H.settings.channel === "whatsapp" ? "(you send it on WhatsApp from Home)" : "by email"}, then the next date is set automatically. Your own tasks just show on Home.</p>
    <div style="overflow-x:auto"><table class="htab"><thead><tr><th>Task</th><th>PIC</th><th>Repeats</th><th>Next due</th><th></th></tr></thead><tbody>
    ${order.map(g => { const off = hidden.has(g), list = groups[g].sort((a, b) => (dOnly(a["Next Due"]) || 0) - (dOnly(b["Next Due"]) || 0));
      return `<tr class="grow${off ? " off" : ""}" data-tg="${esc(g)}"><td colspan="5"><span class="geye">${off ? EYE_OFF_SVG : EYE_SVG}</span><b>${esc(g)}</b><span class="gcnt">${list.length} task${list.length === 1 ? "" : "s"}</span></td></tr>` + (off ? "" : list.map(x => { const d = dOnly(x["Next Due"]), od = x.Active === "Yes" && d && d < t;
        return `<tr class="clk" data-task="${esc(x["Task ID"])}"><td><b>${esc(x.Task)}</b>${x.Details ? `<div class="small muted clamp">${esc(String(x.Details).split("\n")[0])}</div>` : ""}</td><td class="small">${esc(x.PIC || "")}</td><td class="small">${esc(x.Repeat || "")}</td><td class="small ${od ? "warnt" : ""}">${d ? fmtD(d, { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "–"}${od ? " · overdue" : ""}${x["Last Sent"] ? `<div class="muted">last: ${fmtD(dOnly(x["Last Sent"]), { day: "numeric", month: "short" })}</div>` : ""}</td><td>${x.Active === "Yes" ? `<button class="btn sm tdone" data-id="${esc(x["Task ID"])}">✓ Done</button>` : ""}</td></tr>` }).join("")) }).join("") || '<tr><td colspan="5" class="muted small">No tasks yet.</td></tr>'}
    </tbody></table></div></section>`;
  document.querySelectorAll("[data-tg]").forEach(b => b.onclick = () => { const g = b.dataset.tg; hidden.has(g) ? hidden.delete(g) : hidden.add(g); store.set("hub-task-hidden", JSON.stringify([...hidden])); renderTasks() });
  document.querySelectorAll("[data-task]").forEach(b => b.onclick = e => { if (e.target.closest(".tdone")) return; openTask(H.tasks.find(x => x["Task ID"] === b.dataset.task)) });
  document.querySelectorAll(".tdone").forEach(b => b.onclick = () => taskDone(H.tasks.find(x => x["Task ID"] === b.dataset.id)));
  $("taskAdd").onclick = () => openTask(null);
}
async function taskDone(x) { try { await hcall("taskDone", { id: x["Task ID"] }); toast(/^Every/.test(x.Repeat || "") ? "Done · next date set" : "Done") } catch (e) { toast(e.message) } }
function openTask(x) {
  x = x || { Active: "Yes", Group: "Recurring", Repeat: "Every 1 month" };
  const m = String(x.Repeat || "").match(/(\d+)\s*(day|week|month|year)/i);
  openDrawer(x["Task ID"] ? x.Task : "Add routine task", `
    <div class="f"><label>Task</label><input id="kT" value="${esc(x.Task || "")}"></div>
    <div class="f"><label>Details (sent in the reminder)</label><textarea id="kD" rows="4">${esc(x.Details || "")}</textarea></div>
    <div class="row"><div class="f"><label>PIC</label><input id="kP" list="people" value="${esc(x.PIC || "")}"></div><div class="f"><label>Group</label><input id="kG" list="tgList" value="${esc(x.Group || "")}"></div></div>
    <div class="row"><div class="f"><label>PIC email</label><input id="kE" type="email" value="${esc(x["PIC Email"] || "")}"></div><div class="f"><label>PIC WhatsApp</label><input id="kW" value="${esc(x["PIC WhatsApp"] || "")}"></div></div>
    <div class="row"><div class="f"><label>Repeats</label><div style="display:flex;gap:6px"><select id="kR1"><option value="once" ${!m ? "selected" : ""}>One-time</option><option value="every" ${m ? "selected" : ""}>Every</option></select><input id="kN" type="number" min="1" value="${m ? m[1] : 1}" style="width:70px"><select id="kU">${["day", "week", "month", "year"].map(u => `<option ${m && m[2].toLowerCase() === u ? "selected" : ""}>${u}</option>`).join("")}</select></div></div><div class="f"><label>Next due</label><input type="date" id="kNx" value="${esc(String(x["Next Due"] || "").slice(0, 10))}"></div></div>
    <div class="f"><label>Status</label><select id="kA">${opt(["Yes", "Paused", "Done"], x.Active)}</select></div>
    <datalist id="tgList"><option>Recurring</option><option>Christian Education</option><option>Facilities</option><option>HR</option><option>Other</option></datalist>`,
    `<button class="btn sm pri" id="kSave">Save</button>`);
  $("kP").onchange = () => { const p = person($("kP").value); if (p) { $("kE").value = $("kE").value || p.Email || ""; $("kW").value = $("kW").value || p.WhatsApp || "" } };
  $("kSave").onclick = async () => {
    const n = Math.max(1, +$("kN").value || 1), u = $("kU").value;
    const rec = { "Task ID": x["Task ID"] || "", Task: $("kT").value.trim(), Details: $("kD").value, PIC: $("kP").value.trim(), Group: $("kG").value.trim() || "Other", "PIC Email": $("kE").value.trim(), "PIC WhatsApp": $("kW").value.trim(), Repeat: $("kR1").value === "once" ? "One-time" : `Every ${n} ${u}${n > 1 ? "s" : ""}`, "Next Due": $("kNx").value, Active: $("kA").value };
    if (!rec.Task || !rec["Next Due"]) return toast("Please enter the task and the next due date.");
    if (!rec["Task ID"]) { delete rec["Task ID"]; rec["Start Date"] = rec["Next Due"] }
    $("kSave").disabled = true; try { await hcall("taskSave", { record: rec }); closeDrawer(); toast("Saved · calendar updated") } catch (e) { $("kSave").disabled = false; toast(e.message) }
  };
}

/* ---------- extra box on the ⚙ Admin tab ---------- */
function hubAdminBox() {
  const adm = document.querySelector("#adminWrap .adm"); if (!adm || $("hubAdm")) return;
  const c = H.calendars || {}, cal = (l, u) => u ? `<a class="btn sm" target="_blank" rel="noopener" href="${esc(u)}">${l}</a>` : "";
  const box = document.createElement("div"); box.className = "box"; box.id = "hubAdm"; box.style.setProperty("--accent", "#5b3f7a");
  box.innerHTML = `<h3>🔔 Reminders &amp; calendars</h3>
    <p>How should reminders reach pastors and task PICs?</p>
    <div class="btns" style="margin-bottom:12px"><label class="inline"><input type="radio" name="hch" value="email" ${H.settings.channel !== "whatsapp" ? "checked" : ""}> ✉️ Email automatically (like now)</label><label class="inline"><input type="radio" name="hch" value="whatsapp" ${H.settings.channel === "whatsapp" ? "checked" : ""}> 💬 WhatsApp: I send them from Home</label></div>
    <p class="small muted">Guest speakers' 2-month notes always come to you first. Your own tasks never email you; they show on Home (and Telegram, if set up).</p>
    <div class="btns" style="margin:10px 0">${cal("📖 Preaching calendar", c.preaching)}${cal("⛪ Ministry calendar", c.ministry)}${cal("🔁 Routine calendar", c.routine)}${cal("🏠 Church Space calendar", c.space)}<button class="btn sm" id="hubSync">🔄 Sync all to Google Calendar</button></div>
    <p class="small muted">${H.settings.lastDaily ? "Daily check last ran " + fmtShort(H.settings.lastDaily.slice(0, 16)) + "." : "The daily check runs at 8am once the daily jobs are on."}</p>
    <h3 style="margin-top:16px">🏠 Apartment admin access</h3>
    <p class="small">A second passcode for the other admin. It opens <b>Apartments</b> (Inbox, guest speaker stays, paid stays) and <b>Reports</b> only. Preaching, programmes, tasks, the vault and passcodes stay with you. ${APT_CODE_SET ? "<b>Status: on.</b>" : "<b>Status: not set yet.</b>"}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end"><label style="flex:1;min-width:200px">New apartment admin passcode<div class="pw"><input type="password" id="aptCode" autocomplete="new-password" style="width:100%"><button type="button" class="pwbtn" id="aptEye">👁</button></div></label><button class="btn sm pri" id="aptSave">Save</button>${APT_CODE_SET ? '<button class="btn sm" id="aptOff">Turn off</button>' : ""}</div>
    <p class="small muted" style="margin-top:6px">They use the same admin page link. Give them the passcode in person or by phone, not in a group chat.</p>
    <h3 style="margin-top:16px">👥 People (emails &amp; WhatsApp for reminders)</h3>
    <div style="overflow-x:auto"><table class="htab"><thead><tr><th>Name</th><th>Role</th><th>Email</th><th>WhatsApp</th></tr></thead><tbody>${H.people.map((p, i) => `<tr class="clk" data-pp="${i}"><td>${esc(p.Name)}</td><td class="small">${esc(p.Role || "")}</td><td class="small">${esc(p.Email || "")}</td><td class="small">${esc(p.WhatsApp || "")}</td></tr>`).join("")}</tbody></table></div>
    <div class="btns" style="margin-top:8px"><button class="btn sm" id="ppAdd">＋ Add person</button></div>`;
  adm.insertBefore(box, adm.firstChild);
  box.querySelectorAll("[name=hch]").forEach(r => r.onchange = async () => { try { await hcall("hubSettings", { settings: { channel: r.value } }); toast(r.value === "email" ? "Reminders will be emailed automatically" : "Reminders will wait on Home for you to send") } catch (e) { toast(e.message) } });
  $("aptEye").onclick = () => { const i = $("aptCode"); i.type = i.type === "password" ? "text" : "password" };
  const setApt = async code => { try { const r = await call("setAptCode", { code }); APT_CODE_SET = !!r.aptCodeSet; $("hubAdm").remove(); hubAdminBox(); toast(APT_CODE_SET ? "Apartment admin passcode saved" : "Apartment admin access turned off") } catch (e) { toast(e.message) } };
  $("aptSave").onclick = () => { const v = $("aptCode").value.trim(); if (v.length < 6) return toast("Use at least 6 characters."); setApt(v) };
  if ($("aptOff")) $("aptOff").onclick = () => setApt("");
  $("hubSync").onclick = async () => { $("hubSync").disabled = true; try { const j = await hcall("hubSync", {}); toast(j.synced + " calendar event" + (j.synced === 1 ? "" : "s") + " updated") } catch (e) { $("hubSync").disabled = false; toast(e.message) } };
  const edit = p => { p = p || {}; openDrawer(p.Name || "Add person", `<div class="f"><label>Name</label><input id="ppN" value="${esc(p.Name || "")}"></div><div class="f"><label>Role</label><select id="ppR">${opt(["Pastor", "Staff", "Leader", "Other"], p.Role)}</select></div><div class="row"><div class="f"><label>Email</label><input id="ppE" type="email" value="${esc(p.Email || "")}"></div><div class="f"><label>WhatsApp</label><input id="ppW" value="${esc(p.WhatsApp || "")}"></div></div>`, `<button class="btn sm pri" id="ppSave">Save</button>`);
    $("ppSave").onclick = async () => { const rec = { Name: $("ppN").value.trim(), Role: $("ppR").value, Email: $("ppE").value.trim(), WhatsApp: $("ppW").value.trim() }; if (!rec.Name) return toast("Please enter a name."); try { await hcall("personSave", { record: rec }); closeDrawer(); toast("Saved") } catch (e) { toast(e.message) } } };
  box.querySelectorAll("[data-pp]").forEach(r => r.onclick = () => edit(H.people[+r.dataset.pp]));
  $("ppAdd").onclick = () => edit(null);
}
