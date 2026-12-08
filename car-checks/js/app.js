// Car Checks: records when each car job was last done and works out when it's next due.
// Everything is saved in this browser's localStorage, so it stays on the phone.

{
  // ---- The checks -------------------------------------------------------
  // Each check: id, name, group, how often (number + unit), and a short tip.
  // Units: "d" = days, "w" = weeks, "m" = months.
  const GROUPS = {
    legal: "Legal & servicing",
    month: "Monthly checks",
    week: "Weekly",
    clean: "Cleaning & seasonal",
  };

  const CHECKS = [
    ["mot", "MOT", "legal", 12, "m", "Book up to a month (minus a day) early and keep the same renewal date."],
    ["tax", "Vehicle tax", "legal", 12, "m", "Renew when the DVLA reminder arrives, or pay by Direct Debit."],
    ["ins", "Insurance renewal", "legal", 12, "m", "Start comparing quotes 3–4 weeks before. Don't auto-renew."],
    ["brk", "Breakdown cover", "legal", 12, "m", "Check it isn't already included with insurance or your bank."],
    ["svc", "Full service", "legal", 12, "m", "Or every 12,000 miles, whichever is first. Follow the manufacturer's schedule."],
    ["isvc", "Interim service", "legal", 6, "m", "Or every 6,000 miles. Optional if you drive low mileage."],
    ["v5c", "V5C and licence details", "legal", 12, "m", "Check your address is right on both."],
    ["lic", "Photocard licence", "legal", 120, "m", "The photocard needs renewing every 10 years."],
    ["ulez", "ULEZ/LEZ compliance", "legal", 12, "m", "Recheck when you change car or the zones change."],
    ["recall", "Recall check", "legal", 6, "m", "Check your registration on GOV.UK."],
    ["tp", "Tyre pressures", "month", 1, "m", "Check when the tyres are cold, using the figures on the door sill."],
    ["tt", "Tyre tread and condition", "month", 1, "m", "The legal minimum is 1.6 mm. Replace at about 3 mm, and look for cuts and bulges."],
    ["oil", "Oil level", "month", 1, "m", "Check on level ground with the engine cold."],
    ["fl", "Coolant, brake fluid, screenwash", "month", 1, "m", "Use winter-grade screenwash from October."],
    ["lt", "Lights", "month", 1, "m", "Check every bulb, including the brake lights and the number plate light."],
    ["wb", "Wiper blades replaced", "month", 12, "m", "Replace sooner if they smear or judder."],
    ["walk", "Walk-round check", "week", 1, "w", "Look for new damage, warning lights and leaks."],
    ["wash", "Exterior wash", "week", 2, "w", "Rinse the underside and arches in winter to remove road salt."],
    ["int", "Interior clean", "clean", 1, "m", "Vacuum, wipe down surfaces and clean the inside of the glass."],
    ["boot", "Boot kit", "clean", 6, "m", "Check the spare wheel or inflator, jack, warning triangle and first-aid kit."],
    ["wax", "Wax or sealant", "clean", 6, "m", "Apply before winter and again in spring."],
    ["bat", "Battery check", "clean", 6, "m", "Look at the terminals. Get it tested before winter if it's 4+ years old."],
    ["wk", "Winter kit", "clean", 12, "m", "Pack a scraper, de-icer, blanket, torch and charger each October."],
  ].map(([id, name, group, n, unit, tip]) => ({ id, name, group, n, unit, tip }));

  const UNITS = { d: "days", w: "weeks", m: "months" };
  const STORE_KEY = "car-checks-v1";

  // ---- Saved data ---------------------------------------------------------
  // state.items[id] = { last: "YYYY-MM-DD", n: number, u: "d" | "w" | "m" }
  let state = { items: {}, savedAt: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (saved && saved.items) state = saved;
  } catch (e) { /* storage unavailable: start empty */ }

  let filter = "all";
  let sortBy = "due";
  try { sortBy = localStorage.getItem("car-checks-sort") || "due"; } catch (e) {}

  // ---- Date helpers (all in local time, never UTC) ----------------------------
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const parseDate = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const pad = (n) => String(n).padStart(2, "0");
  const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); };
  const daysBetween = (a, b) => Math.round((b - a) / 864e5);
  const pretty = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

  // Add n days/weeks/months. Months keep the same day, or the month's last day (31 Jan + 1 month = 28/29 Feb).
  function addInterval(date, n, unit) {
    const r = new Date(date);
    if (unit === "d") r.setDate(r.getDate() + n);
    else if (unit === "w") r.setDate(r.getDate() + 7 * n);
    else {
      const day = r.getDate();
      r.setDate(1);
      r.setMonth(r.getMonth() + n);
      const lastDay = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
      r.setDate(Math.min(day, lastDay));
    }
    return r;
  }

  function describe(days) {
    if (days < 0) return plural(-days, "day") + " overdue";
    if (days === 0) return "Due today";
    if (days === 1) return "Due tomorrow";
    if (days <= 60) return "In " + plural(days, "day");
    if (days <= 730) return "In " + Math.round(days / 30.44) + " months";
    return "In " + (days / 365).toFixed(1) + " years";
  }

  // Work out a check's interval, next due date and status: over / soon / ok / unset.
  function statusOf(check) {
    const saved = state.items[check.id] || {};
    const n = Math.max(1, Math.min(240, parseInt(saved.n) || check.n));
    const u = UNITS[saved.u] ? saved.u : check.unit;
    if (!isDate(saved.last)) return { n, u, status: "unset", daysLeft: Infinity };

    const last = parseDate(saved.last);
    const next = addInterval(last, n, u);
    const daysLeft = daysBetween(today(), next);
    // "Due soon" window: a tenth of the interval, at least 2 days and at most 30.
    const soon = Math.min(30, Math.max(2, Math.round(daysBetween(last, next) * 0.1)));
    const status = daysLeft < 0 ? "over" : daysLeft <= soon ? "soon" : "ok";
    return { n, u, last: saved.last, next, daysLeft, status };
  }

  const RANK = { over: 0, soon: 1, ok: 2, unset: 3 };
  const byUrgency = (a, b) => RANK[a.s.status] - RANK[b.s.status] || a.s.daysLeft - b.s.daysLeft;

  // ---- Drawing the page ------------------------------------------------------
  function rowHTML(c, s) {
    const badge = s.status === "unset" ? "Not set" : describe(s.daysLeft);
    const options = Object.entries(UNITS)
      .map(([k, v]) => `<option value="${k}"${k === s.u ? " selected" : ""}>${v}</option>`).join("");
    return `<li class="row s-${s.status}" data-id="${c.id}">
      <div class="nm"><h3>${esc(c.name)}</h3><p>${esc(c.tip)}</p></div>
      <div class="ld">
        <label for="d-${c.id}">Last done</label>
        <div class="in">
          <input type="date" id="d-${c.id}" data-k="last" value="${s.last ? esc(s.last) : ""}" max="${toISO(today())}">
          <button type="button" data-act="today">Done today</button>
        </div>
        ${s.last ? '<button type="button" class="clr" data-act="clear">Clear date</button>' : ""}
      </div>
      <div class="iv">
        <label for="n-${c.id}">Every</label>
        <div class="in">
          <input type="number" inputmode="numeric" id="n-${c.id}" data-k="n" min="1" max="240" value="${s.n}" aria-label="Interval">
          <select data-k="u" aria-label="Interval unit">${options}</select>
        </div>
      </div>
      <div class="nx"><span class="badge">${badge}</span>${s.next ? `<b>${pretty(s.next)}</b>` : ""}</div>
    </li>`;
  }

  function render() {
    const all = CHECKS.map((c) => ({ c, s: statusOf(c) }));
    const count = { over: 0, soon: 0, ok: 0, unset: 0 };
    all.forEach((x) => count[x.s.status]++);

    // Filter buttons
    const chips = [
      ["all", "All", all.length],
      ["attn", "Needs attention", count.over + count.soon],
      ...Object.entries(GROUPS).map(([k, v]) => [k, v, all.filter((x) => x.c.group === k).length]),
    ];
    $("chips").innerHTML = chips
      .map(([k, v, n]) => `<button type="button" class="chip" data-f="${k}" aria-pressed="${filter === k}">${v}<b>${n}</b></button>`).join("");

    // Number plate: the most urgent job that has a date
    const next = all.filter((x) => x.s.status !== "unset").sort((a, b) => a.s.daysLeft - b.s.daysLeft)[0];
    $("plate").innerHTML = next
      ? `<small>Next up${count.over ? " · " + count.over + " overdue" : ""}</small><strong>${esc(next.c.name)}</strong><span>${describe(next.s.daysLeft)} · ${pretty(next.s.next)}</span>`
      : `<small>Next up</small><strong>Add your dates</strong><span>Start with your MOT, tax and insurance</span>`;

    // The list
    const shown = all.filter((x) =>
      filter === "all" ||
      (filter === "attn" ? x.s.status === "over" || x.s.status === "soon" : x.c.group === filter));

    let html = "";
    if (!shown.length) {
      html = '<li class="empty">Nothing needs attention right now.</li>';
    } else if ((sortBy === "group" && filter === "all") || filter in GROUPS) {
      for (const g of Object.keys(GROUPS)) {
        const inGroup = shown.filter((x) => x.c.group === g);
        if (!inGroup.length) continue;
        if (filter === "all") html += `<li><h2 class="grp">${GROUPS[g]}</h2></li>`;
        html += inGroup.sort(byUrgency).map((x) => rowHTML(x.c, x.s)).join("");
      }
    } else {
      html = shown.sort(byUrgency).map((x) => rowHTML(x.c, x.s)).join("");
    }
    $("list").innerHTML = html;
    $("sort").value = sortBy;
    $("saved").textContent = state.savedAt
      ? "Last saved " + new Date(state.savedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
      : "Nothing saved yet";
  }

  // ---- Saving -----------------------------------------------------------------
  function save() {
    state.savedAt = Date.now();
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch (e) { $("saved").textContent = "Couldn't save on this device"; }
    render();
  }

  function setValue(id, key, value) {
    const item = (state.items[id] = state.items[id] || {});
    if (value === null) delete item[key]; else item[key] = value;
    save();
  }

  // ---- Buttons and inputs ------------------------------------------------------------
  $("list").addEventListener("change", (e) => {
    const t = e.target, row = t.closest(".row");
    if (!row || !t.dataset.k) return;
    const id = row.dataset.id;
    if (t.dataset.k === "last") setValue(id, "last", isDate(t.value) ? t.value : null);
    else if (t.dataset.k === "n") {
      const n = parseInt(t.value);
      if (n >= 1 && n <= 240) setValue(id, "n", n); else render();
    } else if (t.dataset.k === "u" && UNITS[t.value]) setValue(id, "u", t.value);
  });

  $("list").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    const id = b.closest(".row").dataset.id;
    setValue(id, "last", b.dataset.act === "today" ? toISO(today()) : null);
  });

  $("chips").addEventListener("click", (e) => {
    const b = e.target.closest("[data-f]");
    if (!b) return;
    filter = b.dataset.f;
    render();
  });

  $("sort").addEventListener("change", (e) => {
    sortBy = e.target.value;
    try { localStorage.setItem("car-checks-sort", sortBy); } catch (x) {}
    render();
  });

  // Backup: download the saved data as a small JSON file
  $("export").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `car-checks-backup-${toISO(today())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  // Restore: read a backup file and keep only valid values from it
  $("import").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const items = {};
      for (const c of CHECKS) {
        const it = data && data.items && data.items[c.id];
        if (!it) continue;
        const clean = {};
        if (isDate(it.last)) clean.last = it.last;
        if (parseInt(it.n) >= 1 && parseInt(it.n) <= 240) clean.n = parseInt(it.n);
        if (UNITS[it.u]) clean.u = it.u;
        items[c.id] = clean;
      }
      state.items = items;
      save();
      $("saved").textContent = "Backup restored";
    } catch (err) {
      $("saved").textContent = "That file isn't a Car Checks backup";
    }
  });

  render();

  // Save the app on the phone so it opens offline
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}
