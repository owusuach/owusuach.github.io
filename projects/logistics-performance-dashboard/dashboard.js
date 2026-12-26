// WW Logistics dashboard: rebuilds the four Power BI pages in the browser from shipments.csv.
const AS_AT = Date.UTC(2026, 11, 26), DAY = 864e5;
const WAREHOUSES = { // capacity and stock in units; op = recorded as operating
  "Tema Main Hub": { town: "Tema", cap: 4500, stock: 698, op: false },
  "Accra Central Store": { town: "Accra", cap: 2000, stock: 3883, op: true },
  "Tamale North Depot": { town: "Tamale", cap: 3500, stock: 1832, op: true },
  "Takoradi Terminal": { town: "Takoradi", cap: 3500, stock: 422, op: false },
  "Kumasi Distribution": { town: "Kumasi", cap: 3000, stock: 541, op: false },
  "Koforidua East Warehouse": { town: "Koforidua", cap: 3000, stock: 169, op: true },
  "Sunyani Freight Hub": { town: "Sunyani", cap: 3500, stock: 2353, op: true },
  "Cape Coast Store": { town: "Cape Coast", cap: 500, stock: 2736, op: false }
};
const TOWNS = { Tema: [5.67, -0.02], Accra: [5.6, -0.19], Kumasi: [6.69, -1.62], Takoradi: [4.9, -1.76], Tamale: [9.4, -0.84], Sunyani: [7.34, -2.33], Koforidua: [6.09, -0.26], "Cape Coast": [5.11, -1.25] };
// Simplified outline of Ghana: longitude, latitude
const GHANA = [[-2.83, 11], [-1.6, 11], [-.15, 11.13], [.03, 11.06], [.36, 10.3], [.35, 9.6], [.5, 8.8], [.6, 8.2], [.55, 7.4], [.7, 6.6], [1.2, 6.1], [1, 5.87], [.25, 5.76], [-.2, 5.53], [-1, 5.18], [-1.6, 5], [-2.1, 4.74], [-2.9, 4.97], [-2.8, 5.35], [-3.25, 6.6], [-2.95, 7.2], [-2.5, 8.2], [-2.8, 9], [-2.7, 9.6], [-2.9, 10.4]];
const MON = "Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec".split(",");

const miles = (a, b) => {
  const [p, q, u, v] = [...TOWNS[a], ...TOWNS[b]].map(x => x * Math.PI / 180);
  return 3959 * 2 * Math.asin(Math.sqrt(Math.sin((u - p) / 2) ** 2 + Math.cos(p) * Math.cos(u) * Math.sin((v - q) / 2) ** 2));
};
function parse(text) {
  return text.trim().split(/\r?\n/).slice(1).map(l => {
    const a = l.split(","), d = Date.parse(a[0]), e = Date.parse(a[1]), t = a[2] ? (Date.parse(a[2]) - d) / DAY : null, p = (e - d) / DAY;
    return { ym: a[0].slice(0, 7), y: a[0].slice(0, 4), e, p, t, carrier: a[3], warehouse: a[4], region: a[5], kg: +a[6], cost: +a[7], status: a[8], mi: miles(WAREHOUSES[a[4]].town, a[5]), late: t !== null && t > p, od: t === null && e < AS_AT };
  });
}
const sum = (x, f) => x.reduce((s, r) => s + f(r), 0);
const group = (x, k) => { const g = new Map(); for (const r of x) { const v = typeof k === "function" ? k(r) : r[k]; g.has(v) ? g.get(v).push(r) : g.set(v, [r]); } return g; };
// On-time rate for each number of promised days, over all the data. "Expected" compares against this.
function baseline(all) {
  const o = {};
  for (const [p, x] of group(all.filter(r => r.t !== null), "p")) o[p] = x.filter(r => !r.late).length / x.length;
  return o;
}
function stats(x, base) {
  const n = x.length, done = x.filter(r => r.t !== null), D = done.length, late = done.filter(r => r.late).length, od = x.filter(r => r.od).length, far = x.filter(r => r.mi > 0);
  const failed = x.filter(r => r.status === "Failed").length, returned = x.filter(r => r.status === "Returned").length;
  const s = { n, done: D, late, open: n - D, od, od30: x.filter(r => r.od && (AS_AT - r.e) / DAY > 30).length, ontime: D - late, issues: late + od, failed, returned, cost: sum(x, r => r.cost), kg: sum(x, r => r.kg),
    fr: failed + returned, frArrived: done.filter(r => r.status === "Failed" || r.status === "Returned").length };
  s.ot = D ? 100 * (D - late) / D : null; s.prob = n ? 100 * s.issues / n : null; s.days = D ? sum(done, r => r.t) / D : null; s.prom = D ? sum(done, r => r.p) / D : null; s.cps = n ? s.cost / n : null;
  s.cpm = far.length ? sum(far, r => r.cost) / sum(far, r => r.mi) : null;
  s.exp = D ? 100 * sum(done, r => base[r.p]) / D : null; s.gap = D ? s.ot - s.exp : null;
  s.if7 = D ? 100 * done.filter(r => r.t <= Math.max(r.p, 7)).length / D : null;
  return s;
}
if (typeof module !== "undefined") module.exports = { parse, baseline, stats, group };

if (typeof document !== "undefined") {
  const $ = i => document.getElementById(i);
  const esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
  const f2 = v => v === null ? "n/a" : v.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const int = v => v.toLocaleString("en-GB"), pc = v => v === null ? "n/a" : f2(v) + "%", cedi = v => v === null ? "n/a" : "GH₵" + f2(v);
  const short = v => v >= 1e6 ? "GH₵" + f2(v / 1e6) + "M" : v >= 1e3 ? "GH₵" + f2(v / 1e3) + "K" : cedi(v);
  const sg = v => v === null ? "n/a" : (v > 0 ? "+" : "") + f2(v), monthName = m => MON[+m.slice(5) - 1] + " " + m.slice(0, 4);
  const PAGES = [["overview", "Overview", "Logistics Overview", "How shipments, costs and warehouses are performing"], ["carriers", "Carrier Operations", "Carrier Operations", "Why some carriers do better than others"], ["warehouses", "Warehouse Performance", "Warehouse Performance", "Which warehouses do well and what slows the rest"], ["issues", "Operational Issues", "Operational Issues", "Where shipments are delayed and which to chase first"]];
  const KEYS = ["month", "carrier", "warehouse", "region", "status"];
  const F = { years: new Set(), month: "", carrier: "", warehouse: "", region: "", status: "" };
  let ALL = [], BASE = {}, page = "overview";

  const pass = (r, skip) => (!F.years.size || F.years.has(r.y)) && KEYS.every(k => k === skip || !F[k] || r[k === "month" ? "ym" : k] === F[k]);
  // One entry per value of a field, with its stats, sorted by a measure (nulls last)
  const by = (x, k, m) => [...group(x, k)].map(([name, y]) => ({ name, ...stats(y, BASE) })).sort((a, b) => (b[m] ?? -1e9) - (a[m] ?? -1e9) || (a.name < b.name ? -1 : 1));
  const dated = a => a.filter(s => s.done);

  const card = (span, title, sub, body, cls = "") => `<section class="c s${span} ${cls}"><h4>${title}</h4>${sub ? `<p class="sub">${sub}</p>` : ""}${body}</section>`;
  const meter = (w, mark, cls = "") => `<div class="m"><i class="${cls}" style="width:${Math.min(100, Math.max(0, w))}%"></i>${mark == null ? "" : `<u style="left:${Math.min(99, mark)}%"></u>`}</div>`;
  const kpi = (span, k, v, n, extra = "", cls = "") => `<section class="c kp s${span}"><p class="k">${k}</p><p class="v ${cls}">${v}</p><p class="n">${n}</p>${extra}</section>`;
  const tip = t => ` data-tip="${esc(t)}"`;
  const row = (dim, name, bar, end, t) => `<button class="r" data-dim="${dim}" data-val="${esc(name)}" aria-pressed="${F[dim] === name}"${tip(t)}><span>${esc(name)}</span>${bar}<b>${end}</b></button>`;
  const bar = (w, cls = "") => `<span class="t"><i class="${cls}" style="width:${w}%"></i></span>`;
  const pill = ([t, c]) => `<span class="pill ${c}">${t}</span>`;
  const table = (heads, rows) => `<div class="tw" tabindex="0"><table><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
  const tr = (dim, name, cells) => `<tr class="go" data-on="${F[dim] === name}"><td><button data-dim="${dim}" data-val="${esc(name)}" aria-pressed="${F[dim] === name}">${esc(name)}</button></td>${cells.map(c => `<td>${c}</td>`).join("")}</tr>`;
  const say = (s, extra = "") => `${s.name}\n${int(s.n)} shipments\n${pc(s.ot)} on time${extra ? "\n" + extra : ""}`;
  const dos = a => `<div class="do">${a.map(([b, t]) => `<div><b>${b}</b>${t}</div>`).join("")}</div>`;
  const diverge = (dim, list) => { const mx = Math.max(1, ...list.map(s => Math.abs(s.gap))); return list.map(s => { const w = Math.abs(s.gap) / mx * 50; return row(dim, s.name, `<span class="dv"><i class="${s.gap < 0 ? "h" : ""}" style="width:${w}%;left:${s.gap < 0 ? 50 - w : 50}%"></i></span>`, sg(s.gap), say(s, `${pc(s.exp)} expected for its promised days`)); }).join(""); };
  const gapLine = list => { const w = list[list.length - 1]; return w.gap < 0 ? `${w.name} is ${f2(-w.gap)} points below expected` : "None falls below expected"; };
  const lateList = (x, dim) => { const l = by(x, dim, "prob"), mx = Math.max(1, l[0].prob); return [l, l.map((s, i) => row(dim, s.name, bar(s.prob / mx * 100, i ? "" : "h"), pc(s.prob), say(s, `${int(s.issues)} late or overdue`))).join("")]; };

  function overview(x, s) {
    // Trend covers the chosen years, so a chosen month is shown in context
    const T = F.month && !F.years.size ? ALL.filter(r => r.y === F.month.slice(0, 4) && KEYS.every(k => k === "month" || !F[k] || r[k] === F[k])) : ALL.filter(r => pass(r, "month"));
    const M = by(T, "ym", "n").sort((a, b) => a.name < b.name ? -1 : 1), at = F.month ? M.findIndex(m => m.name === F.month) : M.findLastIndex(m => m.name < "2026-12"), cur = M[at], prev = M[at - 1];
    const delta = (k, pts, good) => { if (!cur || !prev || cur[k] === null || prev[k] === null) return ""; const v = pts ? cur[k] - prev[k] : 100 * (cur[k] / prev[k] - 1); return `<span class="pill ${good && v < 0 ? "w" : ""}">${v < 0 ? "▼" : "▲"} ${f2(Math.abs(v))}${pts ? " points" : "%"}, ${MON[+cur.name.slice(5) - 1]} on ${MON[+prev.name.slice(5) - 1]}</span>`; };
    const ax = `<div class="ax"><span>${monthName(M[0].name)}</span><span>${M.length > 1 ? monthName(M[M.length - 1].name) : ""}</span></div>`;
    const cols = (k, fmt) => { const mx = Math.max(...M.map(m => m[k])); return `<div class="tr">${M.map(m => `<button class="${m.name === F.month ? "h" : ""}" data-dim="month" data-val="${m.name}" aria-pressed="${m.name === F.month}" aria-label="${monthName(m.name)}, ${fmt(m[k])}"${tip(monthName(m.name) + "\n" + fmt(m[k]))}><i style="height:${m[k] / mx * 100}%"></i></button>`).join("")}</div>${ax}`; };
    const P = M.filter(m => m.ot !== null), lo = Math.min(...P.map(m => m.ot)), hi = Math.max(...P.map(m => m.ot)), X = i => P.length > 1 ? i / (P.length - 1) * 300 : 150, Y = v => 66 - (v - lo) / (hi - lo || 1) * 60;
    const line = `<svg class="ln" viewBox="0 0 300 72" preserveAspectRatio="none" role="img" aria-label="On-time rate by month, from ${pc(lo)} to ${pc(hi)}"><path d="M${P.map((m, i) => X(i).toFixed(1) + " " + Y(m.ot).toFixed(1)).join("L")}" fill="none" stroke="#2a4359" stroke-width="2" vector-effect="non-scaling-stroke"/>${P.map((m, i) => `<rect x="${X(i) - 150 / P.length}" width="${300 / P.length}" height="72" fill="transparent"${tip(monthName(m.name) + "\n" + pc(m.ot) + " on time")}/>${m.name === F.month ? `<path d="M${X(i)} 0V72" stroke="#f3a65a" stroke-width="3" vector-effect="non-scaling-stroke"/>` : ""}`).join("")}</svg>${ax}`;
    const R = by(x, "region", "cost"), rx = R[0].cost, pt = ([a, b]) => [(b + 3.4) * 40, (11.3 - a) * 40], tot = sum(R, r => r.cost);
    const map = `<svg viewBox="0 0 190 275" role="img" aria-label="Simplified outline of Ghana with a dot for each destination, sized by freight cost"><path d="M${GHANA.map(([a, b]) => pt([b, a]).join(" ")).join("L")}Z" fill="#fde0bb" stroke="#a5672a" stroke-width="1.5"/>${R.map(r => { const [a, b] = pt(TOWNS[r.name]); return `<circle cx="${a}" cy="${b}" r="${4 + 5 * Math.sqrt(r.cost / rx)}" fill="#2a4359" stroke="#fde0bb" stroke-width="1.5" data-dim="region" data-val="${r.name}" style="cursor:pointer"${tip(say(r, short(r.cost) + " freight"))}/>`; }).join("")}</svg>`;
    const PD = [...group(x.filter(r => r.t !== null), "p")].map(([p, y]) => ({ p, ot: 100 * y.filter(r => !r.late).length / y.length, n: y.length })).sort((a, b) => a.p - b.p), weak = PD.filter(p => p.ot < s.ot);
    const C = by(x, "carrier", "cost").slice(0, 5), Wh = by(x, "warehouse", "n");
    const check = n => { const w = WAREHOUSES[n], over = w.stock > w.cap; return over && !w.op ? ["Recount, Confirm", "x"] : over ? ["Recount Stock", "x"] : !w.op ? ["Confirm Status", "w"] : ["Keep Watching", ""]; };
    const seg = [["On Time", s.ontime, ""], ["Late", s.late, "h"], ["Not Yet Received", s.open, "x"]];
    return `<div class="cards">
${kpi(4, "Total Shipments", int(s.n), delta("n") || "&nbsp;", cols("n", v => int(v) + " shipments"))}
${kpi(4, "Total Freight Cost", short(s.cost), delta("cost") || "&nbsp;", cols("cost", short))}
${kpi(4, "On-Time Rate", pc(s.ot), delta("ot", 1, 1) || "&nbsp;", P.length ? line : "")}
${kpi(4, "Problem Rate", pc(s.prob), `${int(s.issues)} late or overdue`, meter(s.prob, null, "h"), "bad")}
${kpi(4, "Not Yet Received", int(s.open), `${int(s.od30)} over 30 days overdue`, meter(s.open ? s.od30 / s.open * 100 : 0, null, "h"))}
${kpi(4, "Average Days Taken", f2(s.days), `against ${f2(s.prom)} days promised`, meter((s.days || 0) / 10 * 100, s.prom / 10 * 100))}
${card(6, "Freight Cost By Region", `${R[0].name} takes ${pc(100 * R[0].cost / tot)} of freight cost`, `<div class="mapw">${map}<div style="--l:84px;--e:92px">${R.map(r => row("region", r.name, bar(r.cost / rx * 100), short(r.cost), say(r, cedi(r.cps) + " a shipment"))).join("")}</div></div>`, "o")}
${card(6, "Short Promises Are Missed Most", weak.length ? `Below the ${pc(s.ot)} average: promises of ${weak.map(w => w.p).join(", ")} days` : "No promise length falls below the average", `<div style="--l:58px">${PD.map(p => `<div class="r"${tip(`Promised in ${p.p} days\n${pc(p.ot)} on time\n${int(p.n)} received`)}><span>${p.p} ${p.p === 1 ? "day" : "days"}</span>${bar(p.ot, p.ot < s.ot ? "h" : "")}<b>${pc(p.ot)}</b></div>`).join("")}</div>`)}
${card(12, "Warehouse Performance", (w => Wh.length > 1 ? `${w.name} has the highest problem rate at ${pc(w.prob)}` : `${w.name} has a problem rate of ${pc(w.prob)}`)([...Wh].sort((a, b) => b.prob - a.prob)[0]), `<div class="key">${seg.map(([n, v], i) => `<span style="--k:${["#2a4359", "#f3a65a", "#b0460c"][i]}">${n} <b>${int(v)}</b> (${pc(100 * v / s.n)})</span>`).join("")}</div><span class="t">${seg.map(([, v, c]) => v ? `<i class="${c}" style="flex:${v}"></i>` : "").join("")}</span><br>${table(["Warehouse", "Shipments", "Freight Cost", "On Time", "Problem Rate", "Capacity Used", "What To Check"], Wh.map(w => tr("warehouse", w.name, [int(w.n), short(w.cost), pc(w.ot), pc(w.prob), pc(100 * WAREHOUSES[w.name].stock / WAREHOUSES[w.name].cap), pill(check(w.name))])))}`)}
${card(12, "Top 5 Carriers By Freight Cost", `${C[0].name} costs the most at ${short(C[0].cost)}`, `<div style="--l:150px;--e:92px">${C.map(c => row("carrier", c.name, bar(c.cost / C[0].cost * 100), short(c.cost), say(c, cedi(c.cps) + " a shipment"))).join("")}</div>`)}</div>`;
  }

  function carriers(x, s) {
    const L = by(x, "carrier", "n"), G = dated(by(x, "carrier", "gap")), Q = by(x, "carrier", "cps");
    if (!G.length) return none("None of these shipments has been received yet.");
    const best = G[0], near = [...G].sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap))[0], long = [...G].sort((a, b) => b.days - a.days)[0], shortP = [...L].sort((a, b) => a.prom - b.prom)[0], longP = [...L].sort((a, b) => b.prom - a.prom)[0];
    const K = [...group(x.filter(r => r.late), "carrier")].map(([name, y]) => { const a = y.filter(r => r.p < 7 && r.t <= 7).length, b = y.filter(r => r.p < 7 && r.t > 7).length; return { name, n: y.length, a, b, c: y.length - a - b }; }).sort((a, b) => b.n - a.n), km = K.length ? K[0].n : 1, all = sum(K, k => k.n), under = sum(K, k => k.a + k.b);
    const cx = Math.max(1, ...Q.map(q => Math.abs(q.cps - s.cps)));
    const todo = c => c.gap === null ? null : c.gap < -3 ? ["Ask About Late Trips", "x"] : c.gap > 3 && c.prom < 5.8 ? ["Promise More Days", "w"] : c.gap > 5 ? ["Learn What Works", "w"] : ["Keep Watching", ""];
    const cheap = Q[Q.length - 1], dear = Q[0], one = L.length === 1;
    return `<div class="cards">
${kpi(3, "Most Above Expected", best.name, `${pc(best.ot)} on time, ${pc(best.exp)} expected`, meter(best.ot, best.exp), "name")}
${kpi(3, "Closest To Expected", near.name, `${pc(near.ot)} on time, ${pc(near.exp)} expected`, meter(near.ot, near.exp), "name")}
${kpi(3, "Longest Journeys", long.name, `${f2(long.days)} days, average ${f2(s.days)}`, meter(long.days * 10, s.days * 10), "name")}
${kpi(3, "Shortest Promises", shortP.name, `${f2(shortP.prom)} days, average ${f2(s.prom)}`, meter(shortP.prom * 10, s.prom * 10), "name")}
${card(4, "On-Time Rate Against Expected", gapLine(G), diverge("carrier", G))}
${card(4, "Why Late Deliveries Were Late", all ? `${pc(100 * under / all)} were promised in under 7 days` : "No late deliveries", all ? `<div class="key"><span style="--k:#f3a65a">Promised under 7 days</span><span style="--k:#c5c4bd">Both</span><span style="--k:#2a4359">Took over 7 days</span></div><div style="--e:36px">${K.map(k => row("carrier", k.name, `<span class="t clear" style="width:${k.n / km * 100}%">${[[k.a, "h"], [k.b, "g"], [k.c, ""]].map(([v, c]) => v ? `<i class="${c}" style="flex:${v}"></i>` : "").join("")}</span>`, int(k.n), `${k.name}\n${k.a} promised under 7 days\n${k.b} both\n${k.c} took over 7 days`)).join("")}</div>` : "")}
${card(4, "Freight Cost Per Shipment", one ? `${dear.name} averages ${cedi(dear.cps)}` : `${dear.name} costs ${cedi(dear.cps - cheap.cps)} more than ${cheap.name}`, `<div style="--e:78px">${Q.map(q => { const w = Math.abs(q.cps - s.cps) / cx * 50, lo = q.cps < s.cps; return row("carrier", q.name, `<span class="dv"><i class="${lo ? "" : "h"}" style="width:${w}%;left:${lo ? 50 - w : 50}%"></i></span>`, cedi(q.cps), say(q, `Average ${cedi(s.cps)}`)); }).join("")}</div><p class="n">Centre line: average ${cedi(s.cps)}. Orange: above it.</p>`)}
${card(12, "Carrier Scorecard", one ? `${L[0].name} is on time ${pc(L[0].ot)} of the time` : `${pc([...G].sort((a, b) => b.ot - a.ot)[0].ot)} on time at best, ${pc([...G].sort((a, b) => a.ot - b.ot)[0].ot)} at worst`, table(["Carrier", "Shipments", "Freight Cost", "Days Promised", "Days Taken", "On Time", "Not Yet Received", "What To Do"], [...L].sort((a, b) => (b.ot ?? -1) - (a.ot ?? -1)).map(c => tr("carrier", c.name, [int(c.n), short(c.cost), f2(c.prom), f2(c.days), pc(c.ot), int(c.open), todo(c) ? pill(todo(c)) : ""]))))}
${card(12, "Why Carriers Differ", "", dos([one ? ["The Promise", `${L[0].name} gets ${f2(L[0].prom)} days on average. More days make it easier.`] : ["The Promise", `${shortP.name} gets ${f2(shortP.prom)} days, ${longP.name} ${f2(longP.prom)}. More days make it easier.`], ["Journey Time", `Slowest: ${long.name} at ${f2(long.days)} days. Average ${f2(s.days)}.`], ["Price", one ? `${dear.name} averages ${cedi(dear.cps)} a shipment.` : `${cheap.name} is cheapest at ${pc(cheap.ot)} on time, ${dear.name} dearest at ${pc(dear.ot)}.`], ["Caution", "Data from April 2024 is simulated. Treat these gaps as examples, not findings."]]), "o")}</div>`;
  }

  function warehouses(x, s) {
    const L = by(x, "warehouse", "n"), G = dated(by(x, "warehouse", "gap"));
    if (!G.length) return none("None of these shipments has been received yet.");
    const O = [...G].sort((a, b) => b.ot - a.ot), hi = O[0], lo = O[O.length - 1], cost = by(x, "warehouse", "cps"), od = by(x, "warehouse", "od")[0], [cl, cb] = lateList(x, "carrier"), [rl, rb] = lateList(x, "region"), g = group(x, "warehouse");
    const weakest = (n, k) => by(g.get(n), k, "prob")[0], wc = new Map(L.map(w => [w.name, weakest(w.name, "carrier")])), count = [...group([...wc.values()], "name")].sort((a, b) => b[1].length - a[1].length)[0];
    const below = G.filter(w => w.gap <= -2).map(w => w.name), over = L.filter(w => WAREHOUSES[w.name].stock > WAREHOUSES[w.name].cap).map(w => w.name), closed = L.filter(w => !WAREHOUSES[w.name].op), and = a => a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0];
    return `<div class="cards">
${kpi(3, "Highest On-Time Rate", hi.name, `${pc(hi.ot)} on time, average ${pc(s.ot)}`, meter(hi.ot, s.ot), "name")}
${kpi(3, "Lowest On-Time Rate", lo.name, `${pc(lo.ot)} on time, average ${pc(s.ot)}`, meter(lo.ot, s.ot, "h"), "name bad")}
${kpi(3, "Highest Cost Per Shipment", cost[0].name, `${cedi(cost[0].cps)}, average ${cedi(s.cps)}`, "", "name")}
${kpi(3, "Most Overdue", od.od ? od.name : "None", od.od ? `${int(od.od)} of ${int(s.od)} overdue shipments` : "Nothing is overdue", "", "name")}
${card(4, "On-Time Rate Against Expected", gapLine(G), diverge("warehouse", G))}
${card(4, "Which Carriers Run Late", `${cl[0].name} is highest at ${pc(cl[0].prob)} late or overdue`, cb)}
${card(4, "Which Destinations Run Late", `${rl[0].name} is highest at ${pc(rl[0].prob)} late or overdue`, `<div style="--l:84px">${rb}</div>`)}
${card(12, "Warehouse Scorecard", O.length > 1 ? `${f2(hi.ot - lo.ot)} points separate the best and worst on-time rates` : `${hi.name} is on time ${pc(hi.ot)} of the time`, table(["Warehouse", "Shipments", "Cost Per Shipment", "Days Taken", "On Time", "Overdue", "Weakest Carrier", "Weakest Route"], [...L].sort((a, b) => (a.ot ?? 999) - (b.ot ?? 999)).map(w => { const c = wc.get(w.name), r = weakest(w.name, "region"), t = z => z.prob ? `${z.name} ${pc(z.prob)}` : "None late"; return tr("warehouse", w.name, [int(w.n), cedi(w.cps), f2(w.days), pc(w.ot), int(w.od), t(c), t(r)]); })))}
${card(12, "What To Check First", "", dos([["Delivery", below.length ? `${and(below)} ${below.length > 1 ? "are" : "is"} 2 points or more below expected.` : "No warehouse is 2 points or more below expected."], ["Carriers", L.length > 1 ? `${count[0]} is the weakest carrier at ${count[1].length} of ${L.length} sites.` : `${cl[0].name} is the weakest carrier here.`], ["Stock", over.length ? `Recount ${and(over)}. Stock is above stated capacity.` : "Stock is within stated capacity."], ["Records", closed.length ? `${closed.length} ${closed.length > 1 ? "sites" : "site"} marked not operating sent ${int(sum(closed, w => w.n))} shipments. Confirm the status.` : "Every site shown is marked as operating."]]), "o")}</div>`;
  }

  function issues(x, s) {
    const R = by(x, "region", "n"), J = dated(by(x, "warehouse", "days")), C = by(x, "carrier", "prob"), worst = [...R].sort((a, b) => b.late + b.open - a.late - a.open)[0], slowC = dated(by(x, "carrier", "gap")).filter(c => c.gap <= -2).map(c => c.name);
    const B = [["Same town", 0, .01], ["Under 75", .01, 75], ["75 to 149", 75, 150], ["150 to 224", 150, 225], ["225 or more", 225, 1e9]].map(([label, a, b]) => ({ label, ...stats(x.filter(r => r.mi >= a && r.mi < b), BASE) })).filter(b => b.done), bm = Math.max(...B.map(b => b.days)), cpm = by(x, "carrier", "cpm")[0];
    const jm = Math.max(10, ...J.map(j => Math.max(j.days, j.prom)));
    return `<div class="cards">
${kpi(4, "Shipments With Issues", int(s.issues), `${pc(s.prob)} late or overdue`, "", "bad")}
${kpi(4, "Not Yet Received", int(s.open), `${int(s.od30)} over 30 days overdue`, "", "bad")}
${kpi(4, "Failed Or Returned", int(s.fr), `${int(s.failed)} failed, ${int(s.returned)} returned`)}
${kpi(4, "Busiest Destination", R[0].name, `${int(R[0].n)} shipments`)}
${kpi(4, "Weight Shipped", f2(s.kg / 1000) + " t", `${f2(s.kg / s.n)} kg on average`)}
${kpi(4, "Cost Per Estimated Mile", cedi(s.cpm), s.cpm === null ? "Same-town trips only" : `Highest: ${cpm.name}`)}
${card(4, "Where Shipments Get Stuck", `${worst.name} has the most late or not yet received, ${int(worst.late + worst.open)}`, `<div class="key"><span style="--k:#f3a65a">Late</span><span style="--k:#b0460c">Not yet received</span><span style="--k:#2a4359">On time</span></div><div style="--l:84px;--e:48px">${R.map(r => row("region", r.name, `<span class="t clear" style="width:${r.n / R[0].n * 100}%">${[[r.late, "h"], [r.open, "x"], [r.ontime, ""]].map(([v, c]) => v ? `<i class="${c}" style="flex:${v}"></i>` : "").join("")}</span>`, int(r.n), `${r.name}\n${r.late} late\n${r.open} not yet received\n${r.ontime} on time`)).join("")}</div>`)}
${card(4, "Journey Time By Warehouse", J.length ? `${J[0].name} is slowest, promised ${f2(J[0].prom)} days` : "No deliveries received yet", `<div style="--l:140px;--e:40px">${J.map((j, i) => row("warehouse", j.name, bar(j.days / jm * 100, i ? "" : "h"), f2(j.days), `${j.name}\n${f2(j.days)} days taken\n${f2(j.prom)} days promised`)).join("")}</div>`)}
${card(4, "Does Distance Slow Delivery?", B.length > 1 ? (d => `The farthest trips take ${f2(Math.abs(d))} days ${d < 0 ? "less" : "more"} than the nearest`)(+f2(B[B.length - 1].days) - +f2(B[0].days)) : "One distance band only", `<div class="cols" style="height:210px">${B.map(b => `<div${tip(`${b.label}${b.label === "Same town" ? "" : " miles"}\n${f2(b.days)} days\n${int(b.done)} received`)}>${f2(b.days)}<i style="height:${b.days / bm * 68}%"></i><span>${b.label}</span></div>`).join("")}</div><p class="n" style="text-align:center">Estimated Miles</p>`)}
${card(12, "Carrier Problem Tracker", `${C[0].name} is highest at ${pc(C[0].prob)} late or overdue`, table(["Carrier", "Shipments", "Late", "Not Yet Received", "Failed", "Returned", "With Issues", "Cost Per Est. Mile"], C.map(c => tr("carrier", c.name, [int(c.n), int(c.late), int(c.open), int(c.failed), int(c.returned), pc(c.prob), cedi(c.cpm)]))))}
${card(12, "What To Investigate First", "", dos([["Overdue", s.od30 ? `Trace the ${int(s.od30)} shipments over 30 days overdue.` : "No shipment is over 30 days overdue."], ["Promises", s.if7 > s.ot ? `Give 7 days or more. On time could go from ${pc(s.ot)} to ${pc(s.if7)}.` : "Longer promises would not change the on-time rate here."], ["Carriers", slowC.length ? `Ask ${slowC.join(" and ")} why they miss promises.` : "No carrier is 2 points or more below expected."], ["Records", s.fr ? `Fix statuses. ${int(s.frArrived)} of ${int(s.fr)} failed or returned did arrive.` : "No shipment is marked failed or returned."]]), "o")}</div>`;
  }
  const none = m => `<div class="c msg"><h4>${m}</h4><p class="sub">Change or clear a filter to see more.</p></div>`;

  function fill(id, label, vals, name = v => v) { $("f-" + id).innerHTML = `<option value="">All</option>` + vals.map(v => `<option value="${esc(v)}">${esc(name(v))}</option>`).join(""); }
  function render() {
    const months = [...new Set(ALL.map(r => r.ym))].filter(m => !F.years.size || F.years.has(m.slice(0, 4)));
    if (F.month && !months.includes(F.month)) F.month = "";
    fill("month", "Month", months, monthName);
    KEYS.forEach(k => $("f-" + k).value = F[k]);
    document.querySelectorAll("#years button").forEach(b => b.setAttribute("aria-pressed", F.years.has(b.textContent)));
    const on = (F.years.size ? 1 : 0) + KEYS.filter(k => F[k]).length; $("count").textContent = on ? on + " On" : "All Data";
    const P = PAGES.find(p => p[0] === page);
    document.querySelectorAll("#pages button").forEach(b => { const s = b.dataset.p === page; b.setAttribute("aria-selected", s); b.tabIndex = s ? 0 : -1; });
    $("ptitle").textContent = P[2]; $("psub").textContent = P[3];
    const x = ALL.filter(r => pass(r));
    $("view").innerHTML = x.length ? { overview, carriers, warehouses, issues }[page](x, stats(x, BASE)) : none("No shipments match these filters.");
    $("live").textContent = `${int(x.length)} shipments shown`; $("tip").hidden = true;
  }
  function start(text) {
    ALL = parse(text); BASE = baseline(ALL);
    $("dash").innerHTML = `<div class="rail"><p class="logo">WW Logistics</p><div id="pages" role="tablist" aria-label="Report pages">${PAGES.map(p => `<button role="tab" data-p="${p[0]}" aria-controls="view">${p[1]}</button>`).join("")}</div><div class="fh">Filters <span id="count"></span></div><div id="years" role="group" aria-label="Year">${["2024", "2025", "2026"].map(y => `<button>${y}</button>`).join("")}</div>${[["month", "Month"], ["carrier", "Carrier"], ["warehouse", "Warehouse"], ["region", "Delivery Region"], ["status", "Recorded Status"]].map(([k, l]) => `<label>${l}<select id="f-${k}"></select></label>`).join("")}<button id="clear">Clear Filters</button></div><div class="main"><div class="head"><div><h3 id="ptitle"></h3><p id="psub"></p></div><a class="who" href="https://www.linkedin.com/in/owusu-achiaw-374780175/">Owusu Achiaw</a></div><div id="view"></div><p class="n">Data to 26 December 2026. Shipments from April 2024 onwards are simulated. Click a name or bar to filter. <span id="live" role="status"></span></p></div>`;
    const uniq = k => [...new Set(ALL.map(r => r[k]))].sort();
    ["carrier", "warehouse", "region", "status"].forEach(k => { fill(k, k, uniq(k)); });
    KEYS.forEach(k => $("f-" + k).onchange = e => { F[k] = e.target.value; render(); });
    $("clear").onclick = () => { F.years.clear(); KEYS.forEach(k => F[k] = ""); render(); };
    $("years").onclick = e => { const y = e.target.closest("button")?.textContent; if (y) { F.years.has(y) ? F.years.delete(y) : F.years.add(y); render(); } };
    $("pages").onclick = e => { const b = e.target.closest("button"); if (b) { page = b.dataset.p; render(); } };
    $("pages").onkeydown = e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); page = PAGES[(PAGES.findIndex(p => p[0] === page) + d + 4) % 4][0]; render(); document.querySelector("#pages [aria-selected=true]").focus(); };
    $("view").onclick = e => {
      const b = e.target.closest("[data-dim]") || e.target.closest("tr.go")?.querySelector("[data-dim]"); if (!b) return;
      const { dim, val } = b.dataset; F[dim] = F[dim] === val ? "" : val; render();
      [...document.querySelectorAll("#view button[data-dim]")].find(n => n.dataset.dim === dim && n.dataset.val === val)?.focus({ preventScroll: true });
    };
    const T = document.createElement("div"); T.id = "tip"; T.hidden = true; document.body.append(T);
    const show = (el, x, y) => { T.textContent = el.dataset.tip; T.hidden = false; const w = T.offsetWidth, h = T.offsetHeight; T.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 14)) + "px"; T.style.top = (y + h + 22 > innerHeight ? y - h - 12 : y + 16) + "px"; };
    $("view").addEventListener("pointermove", e => { const el = e.target.closest("[data-tip]"); el ? show(el, e.clientX, e.clientY) : T.hidden = true; });
    $("view").addEventListener("pointerleave", () => T.hidden = true);
    $("view").addEventListener("focusin", e => { const el = e.target.closest("[data-tip]"); if (el && el.matches(":focus-visible")) { const r = el.getBoundingClientRect(); show(el, r.left, r.bottom - 10); } });
    $("view").addEventListener("focusout", () => T.hidden = true);
    render();
  }
  fetch("shipments.csv").then(r => { if (!r.ok) throw Error(r.status); return r.text(); }).then(start).catch(e => { console.error(e); $("load").textContent = "The dashboard data could not be loaded. Please refresh the page."; });
}
