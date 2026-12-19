/* cccc1000 · The Evening Program
   Four views from one data file (data/program.js, written by tools/agendagen.py):
     #/program/<date>   the evening's playbill (agenda)
     #/stage/<date>     projector slides with a live "now playing" card
     #/lobby/<date>     settle-in carousel of lobby cards (#/lobby/modernism for all cards)
     #/season           the semester as a wall of tickets
   Times are always Pacific (the class's time zone), whatever the viewer's clock says.
   For testing, add ?now=2027-01-20T19:20 before the # to pretend it's that moment. */
(function () {
  "use strict";
  const D = window.CCCC;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const main = $("#main");
  const TZ = "America/Los_Angeles";
  const meetings = D.meetings;
  const byDate = Object.fromEntries(meetings.map((m) => [m.date, m]));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- time ----------
  const override = new URLSearchParams(location.search).get("now");
  const loadedAt = Date.now();
  function nowLA() {
    if (override) {
      const [d, t = "18:00"] = override.split("T");
      const [h, mi] = t.split(":").map(Number);
      const s = Math.floor((Date.now() - loadedAt) / 1000);
      return { date: d, mins: h * 60 + mi + s / 60, secs: (h * 3600 + mi * 60 + s) };
    }
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).map((x) => [x.type, x.value]));
    const secs = +p.hour * 3600 + +p.minute * 60 + +p.second;
    return { date: `${p.year}-${p.month}-${p.day}`, mins: secs / 60, secs };
  }
  const toMins = (hm) => { const [h, m] = hm.split(":").map(Number); return (h < 12 ? h + 12 : h) * 60 + m; }; // program times are evening: "6:00" = 18:00
  const parse24 = (hm) => { const [h, m] = hm.split(":").map(Number); return h * 60 + m; };
  const startMins = parse24(D.course.start), endMins = parse24(D.course.end);
  const fmtClock = (mins) => { const h = Math.floor(mins / 60), m = Math.floor(mins % 60); const h12 = ((h + 11) % 12) + 1; return `${h12}:${String(m).padStart(2, "0")}`; };
  const fmtCount = (secs) => { secs = Math.max(0, Math.round(secs)); const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60; return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`; };
  const dateObj = (iso) => new Date(iso + "T12:00:00");
  const longDate = (iso) => dateObj(iso).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const shortDate = (iso) => dateObj(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

  function segments(m) {
    const segs = (m.program || []).map((s) => ({ ...s, start: toMins(s.at) }));
    segs.forEach((s, i) => (s.end = i + 1 < segs.length ? segs[i + 1].start : endMins));
    return segs;
  }
  function liveState(m) {
    const n = nowLA();
    if (!m || n.date !== m.date) return { today: false, n };
    const segs = segments(m);
    const cur = segs.find((s) => n.mins >= s.start && n.mins < s.end);
    const next = cur ? segs[segs.indexOf(cur) + 1] : segs.find((s) => s.start > n.mins);
    return { today: true, n, segs, cur, next, before: n.mins < startMins, after: n.mins >= endMins };
  }
  function defaultMeeting() {
    const today = nowLA().date;
    return byDate[today] || meetings.find((m) => m.date >= today) || meetings[meetings.length - 1];
  }

  // ---------- small renderers ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const md = (s) => esc(s).replace(/\*([^*]+)\*/g, "<em>$1</em>");
  const ICONS = {
    raiser: '<path d="M4 20h16M6 20V9l6-5 6 5v11"/><path d="M10 20v-5h4v5"/>',
    talk: '<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M8 20h8M12 16v4"/>',
    discuss: '<path d="M4 5h11v8H8l-4 3z"/><path d="M15 9h5v8l-3-2h-6v-2"/>',
    write: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>',
    quiz: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 8l1.5 1.5L13 7M9 14h6M9 17h4"/>',
    workshop: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M3 20c0-3 2-5 5-5s5 2 5 5M11 20c0-3 2-5 5-5s5 2 5 5"/>',
    break: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2M8 3v3M12 3v3"/>',
    close: '<path d="M4 4h16v4c-2 0-3 1-3 3v9H7v-9c0-2-1-3-3-3z"/>',
  };
  const icon = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k] || ICONS.talk}</svg>`;
  const KIND = { raiser: "Curtain raiser", talk: "Presentation", discuss: "Discussion", write: "Writing", quiz: "Quiz", workshop: "Workshop", break: "Intermission", close: "Curtain call" };

  function fig(img, cls = "") {
    if (!img) return "";
    return `<figure><div class="fig ${img.contain ? "contain" : ""} ${cls}"><img src="${esc(img.src)}" data-alt-src="${esc(img.remote || "")}" alt="${esc(img.alt)}" loading="lazy" decoding="async"><div class="alt-fallback" aria-hidden="true">${esc(img.alt)}</div></div>${img.credit ? `<figcaption>${img.credit}</figcaption>` : ""}</figure>`;
  }
  // image fallback chain: local file -> Wikimedia -> framed alt text
  document.addEventListener("error", (e) => {
    const im = e.target;
    if (im.tagName !== "IMG") return;
    const alt = im.getAttribute("data-alt-src");
    if (alt && im.src !== alt) { im.setAttribute("data-alt-src", ""); im.src = alt; }
    else im.closest(".fig")?.classList.add("failed");
  }, true);

  function timeline(m, live) {
    return `<ol class="timeline">${segments(m).map((s) => `
      <li class="seg ${s.kind === "break" ? "break" : ""}" data-start="${s.start}" data-end="${s.end}">
        <time>${esc(s.at)}</time><span class="ico" title="${KIND[s.kind] || ""}">${icon(s.kind)}</span>
        <div class="what"><b>${md(s.title)}</b><span class="sr-only">(${KIND[s.kind] || "segment"})</span>${s.deck ? `<a href="${esc(D.course.slides_base)}/${esc(s.deck)}/" target="_blank" rel="noopener">Slides<span class="sr-only"> for ${esc(s.title)} (opens in a new tab)</span> ↗</a>` : ""}${s.detail ? `<span>${md(s.detail)}</span>` : ""}</div>
      </li>`).join("")}</ol>`;
  }
  function markTimeline(root, m) {
    const L = liveState(m);
    $$(".seg", root).forEach((li) => {
      const st = +li.dataset.start, en = +li.dataset.end;
      const now = L.today && L.n.mins >= st && L.n.mins < en;
      li.classList.toggle("now", now);
      li.classList.toggle("past", L.today && L.n.mins >= en);
      const tag = $(".nowtag", li);
      if (now && !tag) $("b", li).insertAdjacentHTML("afterend", '<span class="nowtag">Now</span>');
      if (!now && tag) tag.remove();
    });
  }
  const sloList = (m) => (m.slos || []).map((n) => `<div class="slo"><span class="num" aria-label="Outcome ${n}">${n}</span><span>${esc(D.slos[n])}</span></div>`).join("");
  const dueList = (m) => `<ul class="due">${(m.due || []).map((d) => `<li><b>${esc(d.when)}</b><span>${md(d.what)}</span></li>`).join("")}</ul>`;
  function ladder(m) {
    return `<div class="ladder" role="list" aria-label="The four papers">${Object.entries(D.papers).map(([n, p]) => {
      const st = +n === m.paper ? "current" : +n < m.paper ? "done" : "";
      const days = Math.round((dateObj(p.due) - dateObj(m.date)) / 864e5);
      const note = +n === m.paper ? (days > 0 ? ` · due in ${days} day${days === 1 ? "" : "s"}` : days === 0 ? " · due tonight" : "") : "";
      return `<div class="rung ${st}" role="listitem"${st === "current" ? ' aria-current="step"' : ""}><span class="verb">${esc(p.verb)}</span><b>Paper ${n}: ${esc(p.title)}</b>${esc(shortDate(p.due))}${note}</div>`;
    }).join("")}</div>`;
  }
  function prevNext(m) {
    const i = meetings.indexOf(m);
    return [meetings[i - 1], meetings[i + 1]];
  }

  // ---------- views ----------
  function viewProgram(m) {
    const [prev, next] = prevNext(m);
    const L = liveState(m);
    const opts = meetings.map((x) => `<option value="${x.date}" ${x === m ? "selected" : ""}>Wk ${x.week} · ${shortDate(x.date)}${x.title ? " · " + esc(x.title) : ""}</option>`).join("");
    main.innerHTML = `<div class="program">
      <nav class="datebar" aria-label="Choose an evening">
        ${prev ? `<a class="btn" href="#/program/${prev.date}">← <span class="sr-only">Previous evening: </span>${shortDate(prev.date)}</a>` : ""}
        ${next ? `<a class="btn" href="#/program/${next.date}"><span class="sr-only">Next evening: </span>${shortDate(next.date)} →</a>` : ""}
        <a class="btn" href="#/">Tonight</a>
        <span class="spacer"></span>
        <label class="sr-only" for="jump">Jump to an evening</label>
        <select id="jump">${opts}</select>
      </nav>
      <article class="playbill" aria-labelledby="bill-h">
        <div class="bill-head">
          <div class="bill-title">
            <div class="sunburst" aria-hidden="true"></div>
            <p class="kicker">${esc(m.kicker || (m.draft ? "Program to come" : ""))} · Week ${m.week}</p>
            <h1 id="bill-h">${md(m.title || "Program to come")}</h1>
            <p class="bill-date">${longDate(m.date)} · ${esc(fmtClock(startMins))}–${esc(fmtClock(endMins))} p.m.${L.today ? ' · <strong>Tonight</strong>' : ""}</p>
            ${m.quote ? `<blockquote class="epigraph"><p>“${md(m.quote.text)}”</p><cite>${esc(m.quote.by)}${m.quote.source ? ", " + md(m.quote.source) : ""}</cite></blockquote>` : ""}
          </div>
          <div class="bill-image">${fig(m.image) || '<div class="fig failed"><div class="alt-fallback">The Evening Program</div></div>'}</div>
        </div>
        ${ladder(m)}
        ${m.draft ? `<p class="draftnote">The full program for this evening will be posted before class. Check Canvas for this week's readings and assignments.</p>` : `
        <div class="bill-body">
          <div>
            <section aria-labelledby="h-prog"><h2 id="h-prog">Tonight's Program</h2>${timeline(m)}</section>
            ${m.vocab?.length ? `<section aria-labelledby="h-voc"><h2 id="h-voc">Words for Tonight</h2><dl class="vocab">${m.vocab.map((v) => `<dt>${esc(v.term)}</dt><dd>${md(v.def)}</dd>`).join("")}</dl></section>` : ""}
          </div>
          <div>
            ${m.raiser ? `<section class="raiser" aria-labelledby="h-rai"><p class="kicker" id="h-rai">Curtain raiser</p><p>${md(m.raiser)}</p></section>` : ""}
            <section aria-labelledby="h-goal"><h2 id="h-goal">By the Final Curtain</h2><p class="kicker">You'll be able to</p><ul class="goals">${(m.objectives || []).map((o) => `<li>${md(o)}</li>`).join("")}</ul></section>
            <section aria-labelledby="h-slo"><h2 id="h-slo">Course Outcomes</h2>${sloList(m)}</section>
            <section aria-labelledby="h-due"><h2 id="h-due">Coming Due</h2>${dueList(m)}</section>
          </div>
        </div>
        <div class="bill-foot">
          <a class="btn solid" href="#/stage/${m.date}">Open on stage</a>
          <a class="btn" href="#/lobby/${m.date}">Lobby cards</a>
          <a class="btn" href="${esc(D.course.canvas)}" target="_blank" rel="noopener">Canvas ↗</a>
          <button class="btn" type="button" onclick="window.print()">Print</button>
        </div>`}
      </article>
    </div>`;
    $("#jump").addEventListener("change", (e) => (location.hash = `#/program/${e.target.value}`));
    markTimeline(main, m);
    tickers.push(() => markTimeline(main, m));
    document.title = `${m.title || "Program"} · ${shortDate(m.date)} · cccc1000`;
  }

  function viewSeason() {
    const today = nowLA().date;
    const monday = (iso) => { const d = dateObj(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
    const weeks = {};
    meetings.forEach((m) => (weeks[monday(m.date)] ||= []).push(m));
    (D.dark || []).forEach((d) => (weeks[monday(d.date)] ||= []).push({ ...d, dark: true }));
    const dueDates = Object.fromEntries(Object.entries(D.papers).map(([n, p]) => [p.due, n]));
    let lastPaper = 0;
    const rows = Object.keys(weeks).sort().map((key) => {
      const items = weeks[key].sort((a, b) => a.date.localeCompare(b.date));
      const wkm = items.find((x) => x.week);
      const paper = items.find((x) => x.paper)?.paper || lastPaper;
      let band = "";
      if (paper !== lastPaper) { band = `<h2 class="paper-band">Paper ${paper} · ${esc(D.papers[paper].verb)}: ${esc(D.papers[paper].title)}</h2>`; lastPaper = paper; }
      const mon = items.find((x) => dateObj(x.date).getDay() === 1), wed = items.find((x) => dateObj(x.date).getDay() === 3);
      const cell = (x) => {
        if (!x) return "<div></div>";
        if (x.dark) return `<div class="ticket dark"><span class="d">${shortDate(x.date)}</span><span class="t">${esc(x.label)}</span><span class="sr-only">, no class</span></div>`;
        const flag = dueDates[x.date] ? `<span class="flag">Paper ${dueDates[x.date]} due</span>` : /quiz/i.test(x.title || "") || (x.program || []).some((s) => s.kind === "quiz") ? '<span class="flag quiz">Quiz</span>' : "";
        const wr = (x.program || []).some((s) => s.kind === "write") ? "write" : "";
        return `<a class="ticket ${x.draft ? "draft" : ""} ${wr} ${x.date === today ? "today" : ""}" href="#/program/${x.date}"${x.date === today ? ' aria-current="date"' : ""}>${flag}<span class="d">${shortDate(x.date)}${x.kicker ? " · " + esc(x.kicker) : ""}</span><span class="t">${md(x.title || "Program to come")}</span></a>`;
      };
      return `${band}<div class="weekrow"><div class="wk">${wkm ? "Week " + wkm.week : "Recess"}</div>${cell(mon)}${cell(wed)}</div>`;
    }).join("");
    main.innerHTML = `<div class="season"><p class="kicker">${esc(D.course.code)} · ${esc(D.course.term)}</p><h1>The Season</h1>
      <p class="lede">${esc(D.course.meets)} Choose any evening to see its program. Red-edged tickets are writing nights; gold flags mark paper deadlines.</p>${rows}</div>`;
    document.title = "The Season · cccc1000";
  }

  // ---------- STAGE ----------
  let stageIdx = 0;
  function viewStage(m, startAt) {
    document.body.classList.add("stage", "dark");
    const slides = [];
    slides.push({ id: "title", label: "Title", html: `<section class="slide s-title"><div><p class="kicker">${esc(D.course.code)} · ${esc(m.kicker || "")} · Week ${m.week}</p><h1>${md(m.title || "Program to come")}</h1><p class="bill-date">${longDate(m.date)}</p>${m.quote ? `<blockquote class="epigraph"><p>“${md(m.quote.text)}”</p><cite>${esc(m.quote.by)}${m.quote.source ? ", " + md(m.quote.source) : ""}</cite></blockquote>` : ""}</div><div>${fig(m.image)}</div></section>` });
    if (m.raiser) slides.push({ id: "raiser", label: "Curtain raiser", html: `<section class="slide s-raiser"><p class="kicker">Curtain raiser</p><p>${md(m.raiser)}</p><div class="timer"><span data-timer>3:00</span><button class="btn" type="button" data-set="180">3 min</button><button class="btn" type="button" data-set="300">5 min</button><button class="btn" type="button" data-go>Start</button></div></section>` });
    if (m.objectives?.length) slides.push({ id: "goals", label: "Goals", html: `<section class="slide s-goals"><p class="kicker">Tonight</p><h2>By the final curtain</h2><div class="cols"><div><h3>You'll be able to</h3><ul>${m.objectives.map((o) => `<li>${md(o)}</li>`).join("")}</ul></div><div><h3>Course outcomes</h3>${sloList(m)}</div></div></section>` });
    if (m.program?.length) slides.push({ id: "program", label: "Program", html: `<section class="slide s-program"><p class="kicker">${shortDate(m.date)}</p><h2>Tonight's program</h2><div class="grid">${timeline(m)}<div class="nowcard" data-nowcard></div></div></section>` });
    if (m.vocab?.length) slides.push({ id: "vocab", label: "Words", html: `<section class="slide s-vocab"><p class="kicker">Words for tonight</p><h2>Vocabulary</h2><dl>${m.vocab.map((v) => `<div><dt>${esc(v.term)}</dt><dd>${md(v.def)}</dd></div>`).join("")}</dl></section>` });
    slides.push({ id: "due", label: "Coming due", html: `<section class="slide s-due"><p class="kicker">Curtain call</p><h2>Coming due</h2>${m.due?.length ? dueList(m) : "<p>Nothing new. Keep writing.</p>"}<p class="bow">Thank you for coming. Good night.</p></section>` });
    stageIdx = Math.max(0, Math.min(slides.length - 1, startAt ?? (liveState(m).today && !liveState(m).before ? slides.findIndex((s) => s.id === "program") : 0)));
    main.innerHTML = `<div class="stage-wrap"><div class="stage-frame" role="region" aria-roledescription="slide deck" aria-label="${esc(m.title || "Program")}">${slides.map((s) => s.html).join("")}<div class="stage-clock" data-stageclock aria-hidden="true"></div></div>
      <div class="stage-bar" role="toolbar" aria-label="Slide controls">
        <button type="button" data-prev aria-label="Previous slide">◀</button>
        <div class="dots">${slides.map((s, i) => `<button type="button" class="dot" data-i="${i}" aria-label="${esc(s.label)}"></button>`).join("")}</div>
        <button type="button" data-next aria-label="Next slide">▶</button>
        <button type="button" data-fs>Full screen</button>
        <a href="#/lobby/${m.date}" style="color:var(--cream);font-family:var(--mono);font-size:.75rem;padding:.35rem .6rem">Lobby</a>
      </div><p class="sr-only" aria-live="polite" data-announce></p></div>`;
    const frame = $(".stage-frame");
    const show = (i) => {
      stageIdx = (i + slides.length) % slides.length;
      $$(".slide", frame).forEach((el, k) => el.classList.toggle("on", k === stageIdx));
      frame.classList.toggle("darkslide", slides[stageIdx].id === "raiser");
      $$(".dot").forEach((d, k) => d.setAttribute("aria-current", k === stageIdx ? "true" : "false"));
      $("[data-announce]").textContent = `Slide ${stageIdx + 1} of ${slides.length}: ${slides[stageIdx].label}`;
      history.replaceState(null, "", `#/stage/${m.date}/${stageIdx + 1}`);
    };
    $("[data-prev]").onclick = () => show(stageIdx - 1);
    $("[data-next]").onclick = () => show(stageIdx + 1);
    $$(".dot").forEach((d) => (d.onclick = () => show(+d.dataset.i)));
    $("[data-fs]").onclick = toggleFS;
    keyHandler = (e) => {
      if (e.target.closest("input, select, textarea")) return;
      if (["ArrowRight", "PageDown", " "].includes(e.key) && !e.target.closest("button")) { e.preventDefault(); show(stageIdx + 1); }
      else if (["ArrowRight", "PageDown"].includes(e.key)) { e.preventDefault(); show(stageIdx + 1); }
      else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); show(stageIdx - 1); }
      else if (e.key === "f" || e.key === "F") toggleFS();
      else if (e.key === "l" || e.key === "L") location.hash = `#/lobby/${m.date}`;
      else if (e.key === "Home") show(0);
      else if (e.key === "End") show(slides.length - 1);
    };
    // curtain-raiser timer
    const t = $("[data-timer]");
    if (t) {
      let left = 180, run = null;
      const paint = () => (t.textContent = fmtCount(left));
      $$("[data-set]").forEach((b) => (b.onclick = () => { left = +b.dataset.set; clearInterval(run); run = null; $("[data-go]").textContent = "Start"; paint(); }));
      $("[data-go]").onclick = (e) => {
        if (run) { clearInterval(run); run = null; e.target.textContent = "Start"; return; }
        e.target.textContent = "Pause";
        run = setInterval(() => { left = Math.max(0, left - 1); paint(); if (!left) { clearInterval(run); run = null; e.target.textContent = "Start"; } }, 1000);
      };
      cleanups.push(() => clearInterval(run));
    }
    const paintLive = () => {
      const L = liveState(m);
      $("[data-stageclock]").textContent = L.today ? fmtClock(L.n.mins) + " p.m." : shortDate(m.date);
      markTimeline(frame, m);
      const nc = $("[data-nowcard]");
      if (!nc) return;
      if (!L.today) nc.innerHTML = `<p class="kicker">On the bill</p><div class="big">${segments(m).length} acts, one intermission</div><p class="next">${esc(fmtClock(startMins))}–${esc(fmtClock(endMins))} p.m.</p>`;
      else if (L.before) nc.innerHTML = `<p class="kicker">Curtain in</p><div class="count">${fmtCount((startMins - L.n.mins) * 60)}</div><p class="next">First: ${md(segments(m)[0]?.title || "")}</p>`;
      else if (L.after || !L.cur) nc.innerHTML = `<p class="kicker">That's a wrap</p><div class="big">Good night.</div>`;
      else nc.innerHTML = `<p class="kicker">Now playing</p><div class="big">${md(L.cur.title)}</div><div class="count" aria-label="time left">${fmtCount((L.cur.end - L.n.mins) * 60)}</div><p class="next">${L.next ? `Next at ${esc(L.next.at)}: ${md(L.next.title)}` : "Then: good night."}</p>`;
    };
    paintLive();
    tickers.push(paintLive);
    show(stageIdx);
    document.title = `Stage · ${m.title || ""} · cccc1000`;
  }

  // ---------- LOBBY ----------
  function shuffle(a, seed) {
    let s = seed; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a;
  }
  function viewLobby(m, all) {
    document.body.classList.add("lobby", "dark");
    const seed = +(m?.date || "2027-01-01").replace(/-/g, "") % 233280;
    let cards;
    if (all) cards = shuffle(D.cards, Date.now() % 233280);
    else {
      const tags = new Set(m.lobby || []);
      const featured = shuffle(D.cards.filter((c) => c.tags.some((t) => tags.has(t))), seed);
      const others = shuffle(D.cards.filter((c) => !featured.includes(c)), seed + 7).slice(0, 8);
      cards = [{ type: "tonight", id: "tonight" }, ...featured.slice(0, 14), ...others];
      // repeat the "tonight" card every seven cards so latecomers see it
      for (let i = 7; i < cards.length; i += 8) cards.splice(i, 0, { type: "tonight", id: "tonight" + i });
    }
    const TYPES = { figure: "Lobby card · A figure of the era", work: "Lobby card · Now showing", term: "Lobby card · A word for it", trivia: "Lobby card · Intermission trivia", quote: "Lobby card · Overheard", tip: "Lobby card · Writer's craft" };
    const cardHTML = (c, i) => {
      if (c.type === "tonight") return `<div class="lcard tonight noimg" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${cards.length}: tonight"><div class="txt"><p class="type">${esc(D.course.code)} · Tonight · ${shortDate(m.date)}</p><h2>${md(m.title || "The Evening Program")}</h2><div class="big-time" data-lobbycount></div><p class="sub" data-lobbynote></p>${m.raiser ? `<p class="raiser-line">Curtain raiser: ${md(m.raiser)}</p>` : ""}</div></div>`;
      const img = c.image ? fig(c.image) : "";
      const GLYPH = { term: "§", trivia: "?", quote: "“", tip: "¶", figure: "◆", work: "◆" };
      const orn = img ? img.replace("<figcaption>", '<figcaption class="sr-only">') : `<div class="ornament" aria-hidden="true"><span>${GLYPH[c.type] || "◆"}</span></div>`;
      return `<div class="lcard ${c.type}" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${cards.length}">${orn}<div class="txt"><p class="type">${TYPES[c.type] || "Lobby card"}</p><h2>${md(c.title)}</h2>${c.sub ? `<p class="sub">${md(c.sub)}</p>` : ""}${c.body ? `<p class="body">${md(c.body)}</p>` : ""}${c.type === "trivia" ? `<p class="answer" hidden><strong>Answer:</strong> ${md(c.answer)}</p><p><button class="btn" type="button" data-reveal style="color:var(--cream);margin-top:1rem">Reveal the answer</button></p>` : ""}${c.image?.credit ? `<p class="credit">${c.image.credit}</p>` : ""}</div></div>`;
    };
    const choices = meetings.filter((x) => !x.draft).map((x) => `<option value="${x.date}" ${!all && x === m ? "selected" : ""}>Wk ${x.week} · ${shortDate(x.date)} · ${esc(x.title || "")}</option>`).join("");
    main.innerHTML = `<div class="lobby-wrap">
      <div class="lobby-top"><h1>${all ? "The Modernism Lobby" : "The Lobby"}</h1><span class="spacer"></span>
        <label class="sr-only" for="lobbysel">Choose a lobby</label>
        <select id="lobbysel"><option value="modernism" ${all ? "selected" : ""}>All of modernism</option>${choices}</select></div>
      <div class="carousel" role="region" aria-roledescription="carousel" aria-label="Lobby cards">
        <div data-slides aria-live="off">${cards.map(cardHTML).join("")}</div>
      </div>
      <div class="lobby-bar" role="group" aria-label="Carousel controls">
        <button class="btn" type="button" data-play aria-label="Pause the lobby cards">❚❚ Pause</button>
        <button class="btn" type="button" data-lprev aria-label="Previous card">◀</button>
        <button class="btn" type="button" data-lnext aria-label="Next card">▶</button>
        <div class="progress" aria-hidden="true"><i></i></div>
        <span class="count" data-lcount></span>
        <button class="btn" type="button" data-fs>Full screen</button>
        ${!all ? `<a class="btn" href="#/stage/${m.date}">Stage</a>` : ""}
      </div></div>`;
    $("#lobbysel").onchange = (e) => (location.hash = `#/lobby/${e.target.value}`);
    const els = $$(".lcard"), bar = $(".progress i"), playBtn = $("[data-play]"), region = $("[data-slides]");
    let idx = 0, t0 = performance.now(), playing = true, hold = false, elapsed = 0;
    const dur = (c) => (c.type === "trivia" ? 20000 : c.type === "quote" ? 11000 : c.type === "tonight" ? 15000 : 14000);
    const show = (i) => {
      idx = (i + els.length) % els.length; elapsed = 0; t0 = performance.now();
      els.forEach((el, k) => el.classList.toggle("on", k === idx));
      $$(".answer", els[idx]).forEach((a) => (a.hidden = true));
      $("[data-lcount]").textContent = `${idx + 1} / ${els.length}`;
    };
    const setPlaying = (p) => {
      playing = p; t0 = performance.now() - elapsed;
      playBtn.innerHTML = p ? "❚❚ Pause" : "▶ Play";
      playBtn.setAttribute("aria-label", p ? "Pause the lobby cards" : "Play the lobby cards");
      region.setAttribute("aria-live", p ? "off" : "polite");
    };
    playBtn.onclick = () => setPlaying(!playing);
    $("[data-lprev]").onclick = () => show(idx - 1);
    $("[data-lnext]").onclick = () => show(idx + 1);
    $(".lobby-wrap [data-fs]").onclick = toggleFS;
    main.addEventListener("click", (e) => { const b = e.target.closest("[data-reveal]"); if (b) { b.closest(".txt").querySelector(".answer").hidden = false; b.remove(); } });
    const car = $(".carousel");
    car.addEventListener("mouseenter", () => (hold = true)); car.addEventListener("mouseleave", () => (hold = false));
    car.addEventListener("focusin", () => (hold = true)); car.addEventListener("focusout", () => (hold = false));
    const loop = () => {
      if (!document.body.contains(region)) return;
      const c = cards[idx];
      if (playing && !hold) elapsed = performance.now() - t0; else t0 = performance.now() - elapsed;
      const d = dur(c);
      bar.style.width = `${Math.min(100, (elapsed / d) * 100)}%`;
      if (c.type === "trivia" && elapsed > d * 0.55) { const a = $(".answer", els[idx]); if (a?.hidden) { a.hidden = false; $("[data-reveal]", els[idx])?.remove(); } }
      if (elapsed >= d) show(idx + 1);
      raf = requestAnimationFrame(loop);
    };
    let raf = requestAnimationFrame(loop);
    cleanups.push(() => cancelAnimationFrame(raf));
    keyHandler = (e) => {
      if (e.target.closest("select")) return;
      if (e.key === "ArrowRight") show(idx + 1);
      else if (e.key === "ArrowLeft") show(idx - 1);
      else if ((e.key === " " && !e.target.closest("button, a")) || e.key === "p" || e.key === "P") { e.preventDefault(); setPlaying(!playing); }
      else if (e.key === "f" || e.key === "F") toggleFS();
    };
    const paintTonight = () => {
      if (all) return;
      const L = liveState(m);
      let big = "", note = "";
      if (!L.today) { big = fmtClock(startMins); note = `${longDate(m.date)} · curtain at ${fmtClock(startMins)} p.m.`; }
      else if (L.before) { const s = (startMins - L.n.mins) * 60; big = s > 3600 ? fmtClock(startMins) : fmtCount(s); note = s > 3600 ? "Curtain tonight" : "Until curtain"; }
      else if (L.cur?.kind === "break") { big = fmtCount((L.cur.end - L.n.mins) * 60); note = `Intermission · back at ${L.next?.at || ""}`; }
      else if (L.after) { big = "Good night"; note = "See you next time"; }
      else { big = fmtClock(L.n.mins); note = L.cur ? `Now: ${L.cur.title}` : ""; }
      $$("[data-lobbycount]").forEach((el) => (el.textContent = big));
      $$("[data-lobbynote]").forEach((el) => (el.textContent = note));
    };
    paintTonight();
    tickers.push(paintTonight);
    show(0);
    if (reduce) setPlaying(true);
    document.title = `${all ? "Modernism Lobby" : "Lobby · " + (m.title || "")} · cccc1000`;
  }

  // ---------- chrome ----------
  function toggleFS() {
    const on = !document.fullscreenElement;
    if (on) document.documentElement.requestFullscreen?.().catch(() => {}); else document.exitFullscreen?.();
  }
  document.addEventListener("fullscreenchange", () => document.body.classList.toggle("fs", !!document.fullscreenElement));
  let keyHandler = null;
  document.addEventListener("keydown", (e) => keyHandler && keyHandler(e));

  function chromeTick() {
    const n = nowLA();
    $("#clock-time").textContent = `${fmtClock(n.mins)} ${n.mins >= 720 ? "p.m." : "a.m."}`;
    const m = byDate[n.date];
    const L = m && liveState(m);
    const box = $("#intermission");
    if (L?.cur?.kind === "break" && !document.body.classList.contains("lobby")) {
      box.hidden = false;
      box.innerHTML = `Intermission · back at ${esc(L.next?.at || "")} p.m. · <span>${fmtCount((L.cur.end - L.n.mins) * 60)}</span> · <a href="#/lobby/${m.date}">Visit the lobby</a>`;
    } else box.hidden = true;
  }
  $("#colophon").innerHTML = `${esc(D.course.code)} · ${esc(D.course.name)} · ${esc(D.course.term)} · ${esc(D.course.meets)}<br>${esc(D.course.instructor)} · <a href="mailto:${esc(D.course.email)}">${esc(D.course.email)}</a> · Cerro Coso Community College · Images credited on each card; public domain unless noted.`;

  let tickers = [], cleanups = [];
  setInterval(() => { chromeTick(); tickers.forEach((f) => f()); }, 1000);

  function route() {
    cleanups.forEach((f) => f()); cleanups = []; tickers = []; keyHandler = null;
    document.body.classList.remove("stage", "lobby", "dark");
    const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    const view = parts[0] || "program";
    const m = parts[1] && byDate[parts[1]] ? byDate[parts[1]] : defaultMeeting();
    $$(".views a").forEach((a) => {
      a.toggleAttribute("aria-current", a.dataset.view === view);
      if (a.getAttribute("aria-current") !== null) a.setAttribute("aria-current", "page");
      if (a.dataset.view !== "season") a.href = `#/${a.dataset.view}/${m.date}`;
    });
    if (view === "season") viewSeason();
    else if (view === "stage") viewStage(m, parts[2] ? +parts[2] - 1 : undefined);
    else if (view === "lobby") viewLobby(m, parts[1] === "modernism");
    else viewProgram(m);
    chromeTick();
    if (!location.hash.startsWith("#/stage") || !main.contains(document.activeElement)) main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  route();
})();
