// Car Checks: records when each car job was last done and works out when it's next due.
// Tabs: Dashboard (red/amber/green), Overdue, Upcoming, In date, Settings.
// Everything is saved in this browser's localStorage, so it stays on the phone.

{
  // ---- The checks -------------------------------------------------------
  // Each check: id, name, group, how often (number + unit), and a short tip.
  // Units: "d" = days, "w" = weeks, "m" = months.
  const GROUPS = {
    legal: "Legal & admin",
    service: "Servicing",
    month: "Monthly checks",
    week: "Weekly",
    clean: "Cleaning & seasonal",
  };

  const CHECKS = [
    ["mot", "MOT", "legal", 12, "m", "Book up to a month (minus a day) early and keep the same renewal date."],
    ["tax", "Vehicle tax", "legal", 12, "m", "Renew when the DVLA reminder arrives, or pay by Direct Debit."],
    ["ins", "Insurance renewal", "legal", 12, "m", "Start comparing quotes 3–4 weeks before. Don't auto-renew."],
    ["brk", "Breakdown cover", "legal", 12, "m", "Check it isn't already included with insurance or your bank."],
    ["v5c", "V5C and licence details", "legal", 12, "m", "Check your address is right on both."],
    ["lic", "Photocard licence", "legal", 120, "m", "The photocard needs renewing every 10 years."],
    ["ulez", "ULEZ/LEZ compliance", "legal", 12, "m", "Recheck when you change car or the zones change."],
    ["recall", "Recall check", "legal", 6, "m", "Check your registration on GOV.UK."],
    ["svc", "Full service", "service", 12, "m", "Or every 12,000 miles, whichever is first. Follow the manufacturer's schedule."],
    ["isvc", "Interim service", "service", 6, "m", "Or every 6,000 miles. Optional if you drive low mileage."],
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

  const TABS = ["dashboard", "overdue", "upcoming", "indate", "settings"];
  // Which tab shows each status
  const TAB_FOR = { over: "overdue", soon: "upcoming", ok: "indate", unset: "dashboard" };

  // ---- Saved data ---------------------------------------------------------
  // state.items[id] = { last: "YYYY-MM-DD", n: number, u: "d" | "w" | "m" }
  // state.amber = "auto" or a number of days
  let state = { items: {}, amber: "auto", savedAt: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (saved && saved.items) state = Object.assign(state, saved);
  } catch (e) { /* storage unavailable: start empty */ }

  // ---- Helpers (dates are local time, never UTC) ---------------------------------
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
  const isFixed = (c) => c.group === "legal"; // legal & admin intervals can't be changed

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

  // The interval in use: the default for legal checks, otherwise the user's setting if they changed it.
  function intervalOf(c) {
    const saved = state.items[c.id] || {};
    if (isFixed(c)) return { n: c.n, u: c.unit };
    const n = parseInt(saved.n);
    return { n: n >= 1 && n <= 240 ? n : c.n, u: UNITS[saved.u] ? saved.u : c.unit };
  }

  // Work out a check's next due date and status: over (red) / soon (amber) / ok (green) / unset.
  function statusOf(c) {
    const { n, u } = intervalOf(c);
    const last = (state.items[c.id] || {}).last;
    if (!isDate(last)) return { n, u, status: "unset", daysLeft: Infinity };

    const lastDate = parseDate(last);
    const next = addInterval(lastDate, n, u);
    const daysLeft = daysBetween(today(), next);
    const window = state.amber === "auto"
      ? Math.min(30, Math.max(2, Math.round(daysBetween(lastDate, next) * 0.1)))
      : Math.min(Number(state.amber) || 14, daysBetween(lastDate, next) - 1);
    const status = daysLeft < 0 ? "over" : daysLeft <= window ? "soon" : "ok";
    return { n, u, last, next, daysLeft, status };
  }

  const all = () => CHECKS.map((c) => ({ c, s: statusOf(c) }));
  const soonest = (a, b) => a.s.daysLeft - b.s.daysLeft;

  // ---- Drawing: a task row (used in the Overdue, Upcoming and In date tabs) ---------------
  function rowHTML(c, s) {
    const badge = s.status === "unset" ? "Not set" : describe(s.daysLeft);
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
      <div class="nx"><span class="badge">${badge}</span>${s.next ? `<b>${pretty(s.next)}</b>` : `<b class="sub">Every ${plural(s.n, UNITS[s.u].slice(0, -1))}</b>`}</div>
    </li>`;
  }

  // ---- Drawing: Dashboard ----------------------------------------------------------
  function renderDashboard(list, count) {
    const next = list.filter((x) => x.s.status !== "unset").sort(soonest)[0];
    $("plate").innerHTML = next
      ? `<small>Next up${count.over ? " · " + count.over + " overdue" : ""}</small><strong>${esc(next.c.name)}</strong><span>${describe(next.s.daysLeft)} · ${pretty(next.s.next)}</span>`
      : `<small>Next up</small><strong>Add your dates</strong><span>Start with your MOT, tax and insurance below</span>`;

    const tiles = [["r", "over", "Overdue", "overdue"], ["a", "soon", "Due soon", "upcoming"], ["g", "ok", "In date", "indate"]];
    $("rag").innerHTML = tiles.map(([cls, st, label, tab]) =>
      `<a class="tile ${cls}${count[st] ? "" : " zero"}" href="#${tab}"><strong>${count[st]}</strong><span>${label}</span></a>`).join("");

    const set = count.over + count.soon + count.ok;
    $("ragbar").innerHTML = set
      ? tiles.map(([cls, st]) => `<i class="${cls}" style="width:${(100 * count[st]) / set}%"></i>`).join("")
      : "";

    // Every check as a coloured light, grouped. Tapping one opens its tab.
    let html = `<p class="ragnote">${set} of ${list.length} checks have a date${count.unset ? `, ${count.unset} still to add` : ""}.</p><div class="board">`;
    for (const [g, label] of Object.entries(GROUPS)) {
      const items = list.filter((x) => x.c.group === g && x.s.status !== "unset").sort(soonest);
      if (!items.length) continue;
      html += `<h2>${label}</h2><ul class="lights">` + items.map((x) =>
        `<li><a href="#${TAB_FOR[x.s.status]}"><span class="dot ${x.s.status}"></span><span class="nm2">${esc(x.c.name)}</span><em>${describe(x.s.daysLeft)}</em></a></li>`).join("") + "</ul>";
    }
    $("board").innerHTML = html + "</div>";

    // Checks with no date yet: enter them here
    const unset = list.filter((x) => x.s.status === "unset");
    $("unset").innerHTML = unset.length
      ? `<h2 class="sh">Add when last done</h2><p class="lede">These checks have no date yet. Add one and it moves to the right tab.</p><ul class="list">${unset.map((x) => rowHTML(x.c, x.s)).join("")}</ul>`
      : "";
  }

  // ---- Drawing: the three task tabs -----------------------------------------------------
  const EMPTY = {
    over: "Nothing overdue. Nice work.",
    soon: "Nothing due soon.",
    ok: "Nothing in date yet. Add dates on the Dashboard.",
  };
  function renderList(id, list, status) {
    const items = list.filter((x) => x.s.status === status).sort(soonest);
    $(id).innerHTML = items.length
      ? items.map((x) => rowHTML(x.c, x.s)).join("")
      : `<li class="empty">${EMPTY[status]}</li>`;
  }

  // ---- Drawing: Settings ----------------------------------------------------------
  function renderSettings() {
    let html = "";
    // Editable groups first, fixed legal & admin last
    const order = Object.entries(GROUPS).sort(([a], [b]) => (a === "legal") - (b === "legal"));
    for (const [g, label] of order) {
      const checks = CHECKS.filter((c) => c.group === g);
      html += `<h3>${label}${g === "legal" ? " (fixed)" : ""}</h3><ul class="freq">`;
      html += checks.map((c) => {
        const iv = intervalOf(c);
        if (isFixed(c)) {
          return `<li><span class="nm2">${esc(c.name)}</span><span class="fixed">Every ${plural(iv.n, UNITS[iv.u].slice(0, -1))}</span></li>`;
        }
        const changed = iv.n !== c.n || iv.u !== c.unit;
        const opts = Object.entries(UNITS).map(([k, v]) => `<option value="${k}"${k === iv.u ? " selected" : ""}>${v}</option>`).join("");
        return `<li data-id="${c.id}"><span class="nm2">${esc(c.name)}</span>
          <span class="in">
            <input type="number" inputmode="numeric" min="1" max="240" value="${iv.n}" data-k="n" aria-label="${esc(c.name)}: how many">
            <select data-k="u" aria-label="${esc(c.name)}: unit">${opts}</select>
            ${changed ? '<button type="button" class="reset" data-act="reset">Reset</button>' : ""}
          </span></li>`;
      }).join("") + "</ul>";
    }
    $("freq").innerHTML = html;
    $("amber").value = String(state.amber);
    $("saved").textContent = state.savedAt
      ? "Last saved " + new Date(state.savedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
      : "Nothing saved yet";
  }

  // ---- Tabs ----------------------------------------------------------------------
  let tab = "dashboard";
  function render() {
    const list = all();
    const count = { over: 0, soon: 0, ok: 0, unset: 0 };
    list.forEach((x) => count[x.s.status]++);

    $("n-overdue").textContent = count.over || "";
    $("n-upcoming").textContent = count.soon || "";

    if (tab === "dashboard") renderDashboard(list, count);
    else if (tab === "overdue") renderList("list-overdue", list, "over");
    else if (tab === "upcoming") renderList("list-upcoming", list, "soon");
    else if (tab === "indate") renderList("list-indate", list, "ok");
    else renderSettings();
  }

  function showTab() {
    const name = location.hash.slice(1);
    const next = TABS.includes(name) ? name : "dashboard";
    if (next !== tab) window.scrollTo(0, 0);
    tab = next;
    for (const t of TABS) $("view-" + t).hidden = t !== tab;
    document.querySelectorAll("#tabs a").forEach((a) => {
      if (a.dataset.tab === tab) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    render();
  }
  window.addEventListener("hashchange", showTab);

  // ---- Saving -----------------------------------------------------------------
  function save() {
    state.savedAt = Date.now();
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch (e) { /* storage full or blocked: the change still shows until the app closes */ }
    render();
  }

  function setValue(id, key, value) {
    const item = (state.items[id] = state.items[id] || {});
    if (value === null) delete item[key]; else item[key] = value;
    save();
  }

  // ---- Buttons and inputs ------------------------------------------------------------
  // Date boxes and "Done today" / "Clear date" in any task list
  document.querySelector("main").addEventListener("change", (e) => {
    const t = e.target, row = t.closest(".row");
    if (row && t.dataset.k === "last") setValue(row.dataset.id, "last", isDate(t.value) ? t.value : null);
  });
  document.querySelector("main").addEventListener("click", (e) => {
    const b = e.target.closest(".row button[data-act]");
    if (!b) return;
    setValue(b.closest(".row").dataset.id, "last", b.dataset.act === "today" ? toISO(today()) : null);
  });

  // Settings: how often each check comes round
  $("freq").addEventListener("change", (e) => {
    const t = e.target, li = t.closest("li[data-id]");
    if (!li) return;
    const id = li.dataset.id;
    if (t.dataset.k === "n") {
      const n = parseInt(t.value);
      if (n >= 1 && n <= 240) setValue(id, "n", n); else render();
    } else if (t.dataset.k === "u" && UNITS[t.value]) setValue(id, "u", t.value);
  });
  $("freq").addEventListener("click", (e) => {
    const b = e.target.closest("[data-act=reset]");
    if (!b) return;
    const item = state.items[b.closest("li").dataset.id] || {};
    delete item.n; delete item.u;
    save();
  });

  $("amber").addEventListener("change", (e) => {
    state.amber = e.target.value === "auto" ? "auto" : Number(e.target.value);
    save();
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
      if (data.amber === "auto" || [3, 7, 14, 30].includes(Number(data.amber))) state.amber = data.amber;
      save();
      $("saved").textContent = "Backup restored";
    } catch (err) {
      $("saved").textContent = "That file isn't a Car Checks backup";
    }
  });

  showTab();

  // Save the app on the phone so it opens offline
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}
