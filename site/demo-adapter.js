/**
 * Aurora Serverless Web Demo Adapter
 * Implements the full AuroraApi backend contract using localStorage + realistic Turkish canned AI replies.
 * Zero network requests, zero API keys, zero desktop dependencies.
 */
(() => {
  const STORAGE_KEY = "auroraDemoState_v3";
  const FIXED_MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b";
  const TR_MONTHS = [
    "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
    "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
  ];

  const pad = (n) => String(n).padStart(2, "0");

  function todayYmd() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function addDaysYmd(ymd, delta) {
    const [y, m, d] = ymd.split("-").map(Number);
    const dt = new Date(y, m - 1, d + delta);
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  }

  function foldTr(str) {
    return String(str || "")
      .toLocaleLowerCase("tr-TR")
      .replace(/ı/g, "i")
      .replace(/ğ/g, "g")
      .replace(/ü/g, "u")
      .replace(/ş/g, "s")
      .replace(/ö/g, "o")
      .replace(/ç/g, "c");
  }

  function toMin(t) {
    if (!t || !/^\d{2}:\d{2}$/.test(t)) return null;
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  }

  function fmtMin(m) {
    const c = Math.max(0, Math.min(23 * 60 + 59, Math.round(m)));
    return `${pad(Math.floor(c / 60))}:${pad(c % 60)}`;
  }

  // Advance only untouched examples. Keep personal entries, edits and deletions.
  function rollSamples(state) {
    if (state.sampleDay === todayYmd()) return false;
    const fresh = window.__AURORA_DEMO_DATA__.buildDemoState();
    const stamps = new Map();
    for (const row of state.items) {
      if (/^demo_item_[1-8]$/.test(row.id)) stamps.set(row.updatedAt, (stamps.get(row.updatedAt) || 0) + 1);
    }
    const oldStamp = state.sampleStamp || state.sessions.find(s => s.id === "demo_chat_1")?.createdAt
      || [...stamps].sort((a,b) => b[1]-a[1])[0]?.[0];
    const byId = new Map(fresh.items.map(it => [it.id, it]));
    state.items = state.items.map(it => {
      const next = byId.get(it.id);
      if (!next || it.sampleEdited || (oldStamp && it.updatedAt !== oldStamp)) return it;
      return {...it, date:next.date, time:next.time, updatedAt:next.updatedAt};
    });
    if (!state.sampleDay && !state.items.some(it => it.id === "demo_item_9")) {
      state.items.push(byId.get("demo_item_9"));
    }
    const exams = state.userSettings?.roleConfig?.exams;
    if (Array.isArray(exams)) for (const exam of exams) {
      const sample = fresh.userSettings.roleConfig.exams.find(e => e.id === exam.id);
      const previous = new Date((state.sampleDay || fresh.sampleDay) + "T12:00:00");
      previous.setDate(previous.getDate() + (exam.id === "demo_exam_1" ? 5 : 7));
      const wasSeed = !state.sampleDay || exam.startDate === [previous.getFullYear(), pad(previous.getMonth()+1), pad(previous.getDate())].join("-");
      if (sample && wasSeed && exam.course === sample.course && exam.startDate === exam.endDate) {
        exam.startDate = sample.startDate;
        exam.endDate = sample.endDate;
      }
    }
    const thread = state.sessions.find(s => s.id === "demo_chat_1");
    const reply = thread?.messages?.find(m => m.id === "demo_m_2");
    if (reply && thread.messages.length === 2) {
      const example = fresh.sessions[0].messages[1];
      reply.content = example.content;
      reply.actions = example.actions;
    }
    state.sampleDay = fresh.sampleDay;
    state.sampleStamp = fresh.sampleStamp;
    state.dailyAiCache = null;
    return true;
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && Array.isArray(parsed.items)) {
          if (!Array.isArray(parsed.sessions)) parsed.sessions = [];
          if (rollSamples(parsed)) saveStore(parsed);
          return parsed;
        }
      }
    } catch (_) {}
    const seeded = window.__AURORA_DEMO_DATA__.buildDemoState();
    saveStore(seeded);
    return seeded;
  }

  function saveStore(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state, (key, value) => key === "nvidiaApiKey" ? undefined : value));
      return true;
    } catch (_) {
      document.documentElement.classList.add("demo-volatile");
    }
  }

  let _db = loadStore();
  try { _db.userSettings.lastView = localStorage.getItem("auroraLastView") || _db.userSettings.lastView; } catch (_) {}

  async function advanceDay() {
    if (document.hidden || _db.sampleDay === todayYmd() || typeof DataStore === "undefined") return;
    await DataStore.whenWritesSettled();
    // Another tab may have newer local edits.
    const yesterday = _db.sampleDay;
    const latest = loadStore();
    if (latest.sampleDay === _db.sampleDay) return;
    _db = latest;
    await DataStore.syncFromServer();
    if (CalendarView.selectedDate === yesterday && !CalendarView.editingId && !$("calItemTitle")?.value && !$("calItemContent")?.value) {
      CalendarView.focusDate(latest.sampleDay);
    }
    if (typeof AIEngine !== "undefined") AIEngine.renderDailyCard(true);
  }
  document.addEventListener("visibilitychange", advanceDay);
  setInterval(advanceDay, 30000);

  function persist() {
    saveStore(_db);
  }

  function snapshotState() {
    const today = todayYmd();
    let advanced = false;
    for (const item of _db.items) {
      if (!item.date || item.date >= today || !Annual.kind(item)) continue;
      item.date = Annual.next(item,today);
      item.completed = false;
      item.updatedAt = new Date().toISOString();
      advanced = true;
    }
    if (advanced) persist();
    return {
      userSettings: { ..._db.userSettings, theme: window.AuroraWebTheme.choice, hasApiKey: true, aiKeyVerified: true, nvidiaApiKey: "" },
      items: _db.items.map((x) => ({ ...x })),
      habitProfile: { ...(_db.habitProfile || {}) },
      dailyAiCache: _db.dailyAiCache ? { ..._db.dailyAiCache } : null,
      drawerItems: [],
    };
  }

  // --- Client-side Schedule Analyzer (mirrors server.py conflict/auto-slot logic) ---
  function analyzeDay(dateStr, excludeId = "") {
    const dNorm = /^\d{4}-\d{2}-\d{2}$/.test(dateStr || "") ? dateStr : todayYmd();
    const now = new Date();
    const today = todayYmd();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const isPast = dNorm < today;
    const isToday = dNorm === today;

    const dayItems = Annual.range(_db.items,dNorm,dNorm).filter(it => it.id !== excludeId);
    const blocks = [];
    const allDayItems = [];

    dayItems.forEach((it) => {
      const sm = toMin(it.time);
      if (sm === null) {
        allDayItems.push(it);
        return;
      }
      const dur = Math.max(15, Math.min(960, Number(it.durationMin) || 60));
      const em = Math.min(24 * 60, sm + dur);
      blocks.push({
        id: it.id,
        title: it.title,
        shortLabel: it.shortLabel || "",
        type: it.type || "event",
        date: dNorm,
        time: fmtMin(sm),
        endTime: fmtMin(em),
        startMin: sm,
        endMin: em,
        durationMin: dur,
        priority: Number(it.priority) || 0,
        completed: Boolean(it.completed),
        tags: Array.isArray(it.tags) ? it.tags : [],
        conflict: false,
        duplicate: false,
      });
    });

    blocks.sort((a, b) => a.startMin - b.startMin || b.priority - a.priority);

    const active = blocks.filter((b) => !b.completed);
    const conflicts = [];
    const duplicates = [];
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i];
        const b = active[j];
        if (a.startMin < b.endMin && b.startMin < a.endMin) {
          if (foldTr(a.title) === foldTr(b.title) && Math.abs(a.startMin - b.startMin) <= 30) {
            a.duplicate = true;
            b.duplicate = true;
            duplicates.push({ aId: a.id, bId: b.id, aTitle: a.title, bTitle: b.title, time: a.time });
          } else {
            a.conflict = true;
            b.conflict = true;
            conflicts.push({
              aId: a.id,
              bId: b.id,
              aTitle: a.title,
              bTitle: b.title,
              aTime: a.time,
              bTime: b.time,
              overlapStart: fmtMin(Math.max(a.startMin, b.startMin)),
              overlapEnd: fmtMin(Math.min(a.endMin, b.endMin)),
            });
          }
        }
      }
    }

    const freeSlots = [];
    if (!isPast) {
      let cursor = isToday ? Math.min(24 * 60, Math.ceil((nowMin + 15) / 15) * 15) : 0;
      const busy = active.map((b) => [b.startMin, b.endMin]).sort((x, y) => x[0] - y[0]);
      const merged = [];
      busy.forEach(([s, e]) => {
        if (!merged.length || s > merged[merged.length - 1][1]) merged.push([s, e]);
        else merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
      });
      let prevEvent = false;
      merged.forEach(([s, e]) => {
        if (s > cursor && s - cursor >= 30) {
          freeSlots.push({
            startMin: cursor,
            endMin: s,
            start: fmtMin(cursor),
            end: fmtMin(s),
            durationMin: s - cursor,
            hasPrevBlock: prevEvent,
          });
        }
        if (e > cursor) {
          cursor = e;
          prevEvent = true;
        }
      });
      if (cursor < 24 * 60 && 24 * 60 - cursor >= 30) {
        freeSlots.push({
          startMin: cursor,
          endMin: 24 * 60,
          start: fmtMin(cursor),
          end: "24:00",
          durationMin: 24 * 60 - cursor,
          hasPrevBlock: prevEvent,
        });
      }
    }

    const exams = [];
    const cfg = _db.userSettings?.roleConfig || {};
    if (_db.userSettings?.role === "student" && Array.isArray(cfg.exams)) {
      cfg.exams.forEach((ex) => {
        const s = ex.startDate || ex.date || "";
        const e = ex.endDate || s;
        if (s && dNorm >= s && dNorm <= e) exams.push(ex);
      });
    }

    let dayInsight = "Bu gün şimdilik sakin görünüyor; dilediğin gibi şekillendirebilirsin.";
    if (conflicts.length) {
      dayInsight = `${conflicts[0].overlapStart} civarında '${conflicts[0].aTitle}' ile '${conflicts[0].bTitle}' çakışıyor; istersen tek tıkla düzenleyelim.`;
    } else if (exams.length) {
      dayInsight = `Bugün ${exams[0].course} ${exams[0].type} sınavın var; temponu dengeli tut.`;
    } else if (active.length) {
      dayInsight = `Önünde ${active[0].time}'te '${active[0].title}' ile başlayan ${active.length} plan var.`;
    }

    return {
      ok: true,
      date: dNorm,
      isPast,
      blocks,
      allDayItems,
      conflicts,
      duplicates,
      freeSlots,
      examBusy: exams,
      shiftBusy: [],
      leaveBusy: [],
      dayInsight,
    };
  }

  function findBestSlot({ durationMin = 60, date = "", priority = 0, excludeId = "" } = {}) {
    const dur = Math.max(15, Math.min(960, Number(durationMin) || 60));
    const today = todayYmd();
    const baseDate = date && date >= today ? date : today;
    const candidates = [];

    for (let offset = 0; offset < 4; offset++) {
      const candDate = addDaysYmd(baseDate, offset);
      const analysis = analyzeDay(candDate, excludeId);
      const load = analysis.blocks.filter((b) => !b.completed).length;

      analysis.freeSlots.forEach((slot) => {
        if (slot.endMin - slot.startMin < dur) return;
        let earliest = slot.hasPrevBlock && slot.endMin - (slot.startMin + 15) >= dur
          ? slot.startMin + 15
          : slot.startMin;
        earliest = Math.ceil(earliest / 15) * 15;
        if (earliest + dur > slot.endMin) earliest = slot.startMin;

        const starts = [earliest];
        [9 * 60, 14 * 60, 19 * 60].forEach((anchor) => {
          if (anchor > earliest && anchor + dur <= slot.endMin) starts.push(anchor);
        });

        starts.forEach((st) => {
          const hr = Math.floor(st / 60);
          let score = 100 - offset * 18 - load * 4;
          if (hr >= 9 && hr <= 12) score += priority >= 2 ? 12 : 6;
          else if (hr >= 14 && hr <= 17) score += 9;
          else if (hr >= 18 && hr <= 20) score += 3;
          else if (hr < 8 || hr >= 22) score -= 48;

          candidates.push({
            score,
            date: candDate,
            time: fmtMin(st),
            endTime: fmtMin(st + dur),
            durationMin: dur,
            reason: offset === 0 ? "Çakışmasız ilk uygun saat" : "Ertesi gün ferah aralık",
          });
        });
      });
    }

    candidates.sort((a, b) => b.score - a.score || a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
    const fallback = {
      date: addDaysYmd(baseDate, 1),
      time: "10:00",
      endTime: fmtMin(10 * 60 + dur),
      durationMin: dur,
      reason: "Ertesi sabah ilk uygun saat",
    };
    return {
      ok: true,
      slot: candidates[0] || fallback,
      alternatives: candidates.slice(1, 4),
    };
  }

  function canMoveTo(item,date,time) {
    const start = toMin(time);
    const duration = Math.max(15,Number(item.durationMin)||60);
    if (start === null || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < todayYmd()) return false;
    return analyzeDay(date,item.id).freeSlots.some(s => s.startMin <= start && start + duration <= s.endMin);
  }

  function conflictReply(question,history) {
    if (!/\b(?:duzelt|coz|gider|hallet|duzenle)(?:ir|er|sene|uver|ebilir|elim|un|in)?\b/.test(question)) return null;
    const last = foldTr(history.at(-1)?.role === "assistant" ? history.at(-1).content : "");
    const follow = /^(?:(?:bunu|su durumu|bu durumu|sunu|lutfen) )?(?:duzelt|coz|gider|hallet|duzenle)(?:sene|ir misin|er misin)?(?: bu durumu| bunu| sunu| lutfen)?$/.test(question);
    if (!/cakis|ust uste/.test(question) && !(follow && /cakis|ust uste/.test(last))) {
      return follow ? {reply:"Hangi etkinliği veya çakışmayı düzeltmemi istersin?",actions:[]} : null;
    }
    if (/hafta|dun|\d{1,2}[./-]\d{1,2}/.test(question)) return {reply:"Bugünün veya yarının çakışmalarına bakabilirim. Hangi günü seçelim?",actions:[]};
    const date = /yarin/.test(question) ? addDaysYmd(todayYmd(),1) : todayYmd();
    const open = [{op:"openDay",date}];
    if (!analyzeDay(date).conflicts.length) return {reply:"Seçilen günde çakışan etkinlik yok.",actions:open};
    const [move] = resolveConflictsForDay(date).proposals;
    if (!move) return {reply:"Güvenle önerebileceğim boş bir saat bulamadım. Günlük akıştan saatleri inceleyebilirsin.",actions:open};
    const when = move.toDate===todayYmd() ? "bugün" : move.toDate===addDaysYmd(todayYmd(),1) ? "yarın" : move.toDate;
    return {
      reply:"Çakışmayı gidermek için **"+move.title+"** etkinliğini "+when+" "+move.toTime+"–"+move.toEndTime+" aralığına taşıyabilirim. Taşı’ya dokununca mevcut kaydın saati değişir.",
      actions:[{op:"reschedule",itemId:move.itemId,title:move.title,from:{date,time:move.fromTime,conflict:true},
        date:move.toDate,time:move.toTime}]
    };
  }

  function resolveConflictsForDay(dateStr) {
    const dNorm = /^\d{4}-\d{2}-\d{2}$/.test(dateStr || "") ? dateStr : todayYmd();
    const analysis = analyzeDay(dNorm);
    if (!analysis.conflicts.length) return { ok: true, date: dNorm, proposals: [] };

    const byId = new Map(_db.items.map((it) => [it.id, it]));
    const moved = new Set();
    const proposals = [];

    analysis.conflicts.forEach((c) => {
      const a = byId.get(c.aId);
      const b = byId.get(c.bId);
      if (!a || !b) return;
      const mover = (Number(a.priority) || 0) >= (Number(b.priority) || 0) ? b : a;
      const anchor = mover === b ? a : b;
      if (moved.has(mover.id)) return;
      moved.add(mover.id);

      const dur = Math.max(15, Number(mover.durationMin) || 60);
      const res = findBestSlot({
        durationMin: dur,
        date: dNorm,
        priority: Number(mover.priority) || 0,
        excludeId: mover.id,
      });
      if (res.slot && mover.type === "event" && !Annual.kind(mover) &&
          canMoveTo(mover,res.slot.date,res.slot.time)) {
        proposals.push({
          itemId: mover.id,
          title: mover.title,
          fromDate: dNorm,
          fromTime: mover.time || "",
          toDate: res.slot.date,
          toTime: res.slot.time,
          toEndTime: res.slot.endTime,
          durationMin: dur,
          reason: `'${anchor.title}' ile çakışma giderildi`,
        });
      }
    });

    return { ok: true, date: dNorm, proposals };
  }

  // --- Browser Export / Import Helpers (JSON & RFC 5545 .ics) ---
  function triggerBlobDownload(content, mime, filename) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function buildIcs(items) {
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    const escIcs = s => String(s || "").replace(/[\\;,]/g, "\\$&").replace(/\r\n?|\n/g, "\\n");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Aurora Demo//TR",
      "CALSCALE:GREGORIAN",
      "X-WR-CALNAME:Aurora Demo Takvim",
    ];
    items.forEach((it) => {
      if (!it.date || !/^\d{4}-\d{2}-\d{2}$/.test(it.date)) return;
      const ymdCompact = it.date.replace(/-/g, "");
      lines.push("BEGIN:VEVENT");
      lines.push(`UID:${String(it.id || Date.now()).replace(/[^A-Za-z0-9_.-]/g, "")}@aurora.demo`);
      lines.push(`DTSTAMP:${stamp}`);
      if (it.time && /^\d{2}:\d{2}$/.test(it.time)) {
        const sm = toMin(it.time);
        const em = Math.min(23 * 60 + 59, sm + (Number(it.durationMin) || 60));
        lines.push(`DTSTART:${ymdCompact}T${it.time.replace(":", "")}00`);
        lines.push(`DTEND:${ymdCompact}T${fmtMin(em).replace(":", "")}00`);
      } else {
        const nextD = addDaysYmd(it.date, 1).replace(/-/g, "");
        lines.push(`DTSTART;VALUE=DATE:${ymdCompact}`);
        lines.push(`DTEND;VALUE=DATE:${nextD}`);
      }
      if (Annual.kind(it)) lines.push(it.source.endsWith(":leap")
        ? "RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1" : "RRULE:FREQ=YEARLY");
      lines.push(`SUMMARY:${escIcs(it.title)}`);
      if (it.content) lines.push(`DESCRIPTION:${escIcs(it.content)}`);
      lines.push("END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    return lines.join("\r\n") + "\r\n";
  }

  function parseIcs(text) {
    if (!text || !text.toUpperCase().includes("BEGIN:VEVENT")) return [];
    const lines = text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
    const out = [];
    let cur = null;
    const unesc = s => String(s || "").replace(/\\([nN\\;,])/g, (_, ch) => /n/i.test(ch) ? "\n" : ch).trim();
    lines.forEach((line) => {
      const s = line.trim();
      if (s.toUpperCase() === "BEGIN:VEVENT") { cur = {}; return; }
      if (s.toUpperCase() === "END:VEVENT") {
        if (cur && cur.DTSTART) {
          const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/.exec(cur.DTSTART);
          if (m) {
            out.push({
              id: `ics_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              type: "event",
              title: unesc(cur.SUMMARY) || "İçe Aktarılan Etkinlik",
              content: unesc(cur.DESCRIPTION) || "",
              date: `${m[1]}-${m[2]}-${m[3]}`,
              time: m[4] && m[5] ? `${m[4]}:${m[5]}` : "",
              durationMin: 60,
              tags: ["plan"],
              priority: 0,
              completed: false,
              shortLabel: "",
              source: "ics-import",
              updatedAt: new Date().toISOString(),
            });
          }
        }
        cur = null;
        return;
      }
      if (cur && s.includes(":")) {
        const idx = s.indexOf(":");
        const key = s.slice(0, idx).split(";")[0].trim().toUpperCase();
        if (["SUMMARY", "DESCRIPTION", "DTSTART", "DTEND"].includes(key)) {
          cur[key] = s.slice(idx + 1).trim();
        }
      }
    });
    return out;
  }

  // --- Canned AI Responses (Zero API Keys, Zero Network) ---
  function buildDemoDaily() {
    const today = todayYmd();
    const tomorrow = addDaysYmd(today, 1);
    const activeToday = _db.items.filter((i) => !i.completed && i.date === today);
    const analysis = analyzeDay(today);
    const role = _db.userSettings?.role || "student";
    const name = (_db.userSettings?.name || "").trim();
    const greet = name && name !== "Misafir" ? `${name}, ` : "";

    let headline = "Günün Odak Özeti (Demo)";
    let suggestion = `${greet}bugün takviminde sakin ve dengeli bir akış var. Öncelikli görevini günün ilk yarısında bitirip akşama dinlenme payı bırakabilirsin.`;

    if (analysis.conflicts.length) {
      headline = "Saat Çakışması Tespit Edildi";
      suggestion = `${greet}"${analysis.conflicts[0].aTitle}" ile "${analysis.conflicts[0].bTitle}" ${analysis.conflicts[0].overlapStart}–${analysis.conflicts[0].overlapEnd} arasında çakışıyor. Takvim → Günlük akış üzerinden saatleri inceleyebilirsin.`;
    } else if (activeToday.length) {
      headline = `Bugün ${activeToday.length} Aktif Planın Var`;
      suggestion = `${greet}"${activeToday[0].title}" ile güne odaklanıp aralarda kısa molalar vermen temponu korumanı sağlar.`;
    }

    const slot = findBestSlot({ durationMin: 60, date: tomorrow, priority: 2 }).slot;
    const roleAction =
      role === "employee"
        ? { label: "Haftalık Rapor Özeti", title: "Haftalık İş & Rapor Özeti", tags: ["iş", "özet"], priority: 2 }
        : role === "freelancer"
          ? { label: "Derin Odak Çalışması", title: "Proje Geliştirme Bloğu", tags: ["proje", "çalışma"], priority: 2 }
          : { label: "Sınav Tekrar Bloğu", title: "İstatistik Özet & Tekrar", tags: ["sınav", "tekrar"], priority: 2 };

    return {
      cached: false,
      fallback: false,
      demo: true,
      data: {
        headline,
        suggestion,
        quickActions: [
          {
            ...roleAction,
            type: "event",
            date: slot.date,
            time: slot.time,
            shortLabel: "Odak",
          },
          {
            label: "Akşam Dinlenme Molası",
            title: "Kitap & Dinlenme Molası",
            type: "event",
            date: tomorrow,
            time: "20:00",
            priority: 1,
            tags: ["mola", "dinlenme"],
            shortLabel: "Mola",
          },
        ],
      },
    };
  }

  const englishUI=()=>typeof Regions!=="undefined" && Regions.en();
  function buildDemoAmbient() {
    const today = todayYmd();
    const sched = analyzeDay(today);
    const activeNotes = _db.items.filter((i) => !i.completed && !i.date);
    return {
      ok: true,
      mode: "ai",
      cached: false,
      demo: true,
      insights: englishUI() ? {
        home: sched.conflicts.length ? "Your plans overlap today. Check the Day view." : "Open the Calendar to review today’s plans.",
        calendar: "Check the Week view to see how your plans fit together.",
        calendarDay: sched.conflicts.length ? "Your first overlap starts at "+sched.conflicts[0].overlapStart+"." : "No overlapping plans today.",
        notes: "Add a date to a note to see it on the Calendar.",
        holidays: "Choose a holiday calendar in Settings to plan your next break."
      } : {
        home: sched.conflicts.length
          ? `Bugün ${sched.conflicts.length} saat çakışması var; Günlük Akış görünümünden tek tıkla çözebilirsin.`
          : "Bugün tempon dengeli görünüyor; önemli işini erkenden aradan çıkarabilirsin.",
        calendar: sched.conflicts.length
          ? `Bugünkü çakışmayı giderirsen hafta boyu sınav ve proje tempon oldukça rahatlar.`
          : "Bu haftaki dağılımın dengeli; yaklaşan sınavlar için kısa tekrar blokları ekleyebilirsin.",
        calendarDay: sched.conflicts.length
          ? `${sched.conflicts[0].overlapStart} saatindeki çakışmayı çözersen günün geri kalanı çok daha ferah akacak.`
          : "akşamın geri kalanı oldukça sakin görünüyor, kendine dinlenme vakti ayırabilirsin.",
        notes: activeNotes.length
          ? `Tarihsiz duran ${activeNotes.length} notun var; önemlilerine tarih ekleyip takvimine bağlayabilirsin.`
          : "Notların düzenli duruyor; metin içine tarih yazarsan takvimine otomatik işlenir.",
        holidays: "Yaklaşan resmi tatilleri sınav ve çalışma düzenini bölmeden uzun molalara dönüştürebilirsin.",
      },
      updatedAt: new Date().toISOString(),
    };
  }

  function daySummary(today) {
    const sched = analyzeDay(today);
    const list = Annual.range(_db.items,today,today).filter(it => !it.completed)
      .sort((a,b) => (a.time || "").localeCompare(b.time || ""))
      .map(it => "• " + (it.time || (englishUI()?"All day":"Tüm gün")) + " — " + it.title);
    const overlaps = sched.conflicts.map(c => englishUI() ? "**"+c.aTitle+"** and **"+c.bTitle+"** overlap from "+c.overlapStart+" to "+c.overlapEnd+"." :
      "**" + c.aTitle + "** ile **" + c.bTitle + "** " + c.overlapStart + "–" + c.overlapEnd + " arasında çakışıyor.");
    return {
      reply: [...list, ...overlaps].join("\n") || (englishUI()?"No plans left today.":"Bugün için bekleyen planın yok."),
      actions: [{op:"openDay",date:today}]
    };
  }

  function englishDemo(q,history) {
    if (/holiday/.test(q)) return {reply:"Open Settings → Language & region → Holiday calendars. Download a country, then choose whether it counts towards leave.",actions:[]};
    if (/streak/.test(q)) return {reply:"Create a habit, choose the days you want to practise and mark each one complete. Days off do not interrupt your streak.",actions:[]};
    if (/free (time|slot)|focus/.test(q)) return {reply:"Select a duration to find free slots over the next seven days. Pick a slot to fill the form, then save your plan.",actions:[{op:"dayPlan"}]};
    const day=/tomorrow/.test(q)?addDaysYmd(todayYmd(),1):todayYmd();
    if (/fix|resolve/.test(q) && /conflict|overlap/.test(q+" "+(history.at(-1)?.content||"").toLowerCase())) {
      const result=conflictReply((day===todayYmd()?"bugunku":"yarinki")+" cakismayi duzelt",history);
      const action=result.actions[0];
      result.reply=action.op==="reschedule" ? "Select Move to reschedule **"+action.title+"** to "+action.date+" at "+action.time+". Nothing changes until you confirm." :
        analyzeDay(day).conflicts.length?"No suitable slot found. Review your plans in Day view.":"No overlapping plans on this day.";
      return result;
    }
    if (/summari[sz]e|conflict|overlap|show (my )?plans|schedule today/.test(q)) return daySummary(day);
    return {reply:"In this demo I can summarize your plans, check for conflicts or find a free slot. Try “Find schedule conflicts today”.",actions:[]};
  }

  function buildDemoChatReply(message, imageCount = 0) {
    const folded = foldTr(message);
    if (!imageCount && /zincir/.test(folded)) return {
      reply:"Ana sayfadaki Zinciri kırma bölümünde bir alışkanlık ekle ve hangi günlerde yapmak istediğini seç. Tamamladığın günleri işaretle. Örneğin hafta içi 10 dakika okuma hedefiyle başlayabilirsin.",actions:[]};
    if (!imageCount && /dogum gun|yil ?donum/.test(folded)) return {
      reply:"Takvimde başlangıç gününü seç. Geçmiş bir gün de olabilir. Kayıt türünden Doğum günü veya Yıl dönümü seçip başlığı yaz. İstersen buraya “12 Haziran 11:00 Evlilik yıl dönümümüzü ekle” yazabilirsin.",actions:[]};
    const today = todayYmd();
    const tomorrow = addDaysYmd(today, 1);

    if (imageCount > 0) {
      return {
        reply: "Demoda gerçek görseller işlenmez. Aşağıdaki örnek uçuşu takvimine ekleyebilirsin.",
        actions: [
          {
            op: "add",
            label: "Ankara - İstanbul Uçuşu",
            title: "Ankara - İstanbul Uçuşu",
            shortLabel: "Uçuş",
            content: "Güzergâh: ESB -> IST • Kalkış: 14:20 • Varış: 15:30 • PNR: DEMO42",
            type: "event",
            date: addDaysYmd(today, 4),
            time: "14:20",
            priority: 3,
            tags: ["bilet", "seyahat"],
          },
        ],
      };
    }

    if (/(sil|iptal|kaldir)/.test(folded)) {
      const matches = _db.items.filter(it => it.title && folded.includes(foldTr(it.title)));
      const target = matches.length === 1 ? matches[0] : null;
      if (target) {
        return {
          reply: `“${target.title}” kaydını buldum. Silmek için aşağıdan onayla.`,
          actions: [
            {
              op: "delete",
              itemId: target.id,
              label: `${target.title} (${target.date})`,
              title: target.title,
              date: target.date,
              time: target.time,
              type: target.type,
            },
          ],
        };
      }
      return { reply: "Hangi kaydı silmek istiyorsun? Başlığını ve tarihini yaz.", actions: [] };
    }

    if (/ozet|cakisma|cakisan|cakisiyor/.test(folded) && !/yarin|hafta|ekle|tasi/.test(folded)) return daySummary(today);
    if (/(calis|odak|blok|\bplanla\b|ekle|toplanti)/.test(folded)) {
      const parsed = typeof DateTimeParser !== "undefined" ? DateTimeParser.extract(message) : { date: "", time: "", cleanText: message };
      const targetDate = parsed.date || tomorrow;
      const slot = parsed.time ? { date: targetDate, time: parsed.time } : findBestSlot({ durationMin: 90, date: targetDate, priority: 2 }).slot;
      const title = (parsed.cleanText || "Odaklanma Çalışma Bloğu").slice(0, 60);
      return {
        reply: `Senin için çakışmasız en uygun saat olarak ${slot.date} saat ${slot.time} aralığını hazırladım. Aşağıdaki butona tıklayıp takvimine ekleyebilirsin. (Demo yanıtı)`,
        actions: [
          {
            op: "add",
            label: `${title} (${slot.time})`,
            title,
            shortLabel: "Odak",
            content: "Aurora Demo AI tarafından planlandı",
            type: "event",
            date: slot.date,
            time: slot.time,
            priority: 2,
            tags: ["çalışma", "plan"],
          },
        ],
      };
    }

    if (/(bugun|ozet|hafta|oncelik|ne var)/.test(folded)) return daySummary(today);

    return {
      reply: /^(merhaba|selam|hey)[!. ]*$/.test(folded)
        ? "Merhaba! Bugünkü planlarına mı bakalım, yoksa uygun bir saat mi bulalım?"
        : "İsteğini tam anlayamadım. Hangi etkinlik için ne yapmamı istersin?",
      actions: [],
    };
  }

  function sessionSummary(s) {
    const lastMsg = s.messages && s.messages.length ? s.messages[s.messages.length - 1].content : "";
    return {
      id: s.id,
      title: s.title,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
      groupName: s.groupName || "",
      trashed: !!s.trashed,
      messageCount: (s.messages || []).length,
      preview: String(lastMsg || "").slice(0, 90),
    };
  }

  const DemoAdapter = {
    name: "demo",
    isAvailable: () => true,
    getInitialState: () => snapshotState(),

    state: {
      get: async () => snapshotState(),
    },

    settings: {
      update: async (payload) => {
        const clean = { ...(payload || {}) };
        delete clean.nvidiaApiKey;
        clean.nvidiaModel = FIXED_MODEL;
        clean.hasApiKey = true;
        clean.aiKeyVerified = true;
        _db.userSettings = { ..._db.userSettings, ...clean };
        // Router already stores lastView separately. Avoid serializing all notes on navigation.
        if (Object.keys(payload || {}).some(key => key !== "lastView")) persist();
        return { userSettings: { ..._db.userSettings } };
      },
    },

    items: {
      createWeek: async (week) => {
        const dates = WeekPlan.dates(week);
        if (!dates) return {ok:false};
        const title = week.title.trim();
        const existing = new Set(_db.items.filter(it=>it.type==="event" && !it.time &&
          foldTr(it.title.trim())===foldTr(title)).map(it=>it.date));
        const items = dates.filter(date=>!existing.has(date)).map(date=>({
          id:"item_"+crypto.randomUUID(), date, title, type:"event", time:"", content:"",
          shortLabel:title.slice(0,18), priority:0, completed:false, tags:[], source:"ai-hub",
          durationMin:60, updatedAt:new Date().toISOString()
        }));
        if (items.length) {
          _db.items.unshift(...items);
          persist();
        }
        return {items};
      },
      create: async (item) => {
        const idx = _db.items.findIndex((x) => x.id === item.id);
        const items = [..._db.items];
        if (idx >= 0) items[idx] = { ...item };
        else items.unshift({ ...item });
        if (!saveStore({..._db,items})) return {ok:false};
        _db.items = items;
        return { item };
      },
      update: async (id, item) => {
        const idx = _db.items.findIndex((x) => x.id === id);
        if (item.moveFrom) {
          const current = _db.items[idx], from = item.moveFrom;
          if (!current || current.completed || current.type !== "event" || current.date !== from.date ||
              current.time !== from.time || !canMoveTo(current,item.date,item.time) ||
              (from.conflict && !analyzeDay(from.date).conflicts.some(c=>c.aId===id || c.bId===id))) return {ok:false};
          const updated = {...current,date:item.date,time:item.time,updatedAt:new Date().toISOString()};
          if (/^demo_item_/.test(id)) updated.sampleEdited = true;
          const items = _db.items.slice();
          items[idx] = updated;
          const next = {..._db,items,dailyAiCache:null};
          if (!saveStore(next)) return {ok:false};
          _db = next;
          return {ok:true,item:updated};
        }
        if (idx >= 0) {
          const updated = { ..._db.items[idx], ...item, id };
          if (/^demo_item_/.test(id)) updated.sampleEdited = true;
          _db.items[idx] = updated;
        }
        persist();
        return { item: _db.items[idx] || item };
      },
      delete: async (id) => {
        const items = _db.items.filter(x => x.id !== id);
        if (items.length === _db.items.length || !saveStore({..._db,items})) return {deleted:false,id};
        _db.items = items;
        return { deleted: true, id };
      },
    },

    habits: {
      update: async (profile) => {
        _db.habitProfile = { ...(profile || {}) };
        persist();
        return { ok: true, habitProfile: _db.habitProfile };
      },
    },

    // Desktop-only Smart Drawer is intentionally disabled in Web Demo
    drawer: {
      list: async () => ({ items: [] }),
      create: async () => ({ error: "Çekmece yalnızca masaüstü uygulamasında aktiftir." }),
      update: async () => ({ error: "Çekmece yalnızca masaüstü uygulamasında aktiftir." }),
      delete: async () => ({ error: "Çekmece yalnızca masaüstü uygulamasında aktiftir." }),
      getImageUrl: () => "",
      fetchImageBlob: async () => { throw new Error("Demo modunda kullanılamaz"); },
    },

    schedule: {
      getDay: async (dateStr) => analyzeDay(dateStr),
      autoSlot: async (payload) => findBestSlot(payload || {}),
      resolveConflicts: async (dateStr) => resolveConflictsForDay(dateStr),
    },

    backup: {
      exportJson: () => {
        const payload = {
          app: "Aurora",
          version: 3,
          demo: true,
          exportedAt: new Date().toISOString(),
          userSettings: { ..._db.userSettings, nvidiaApiKey: undefined },
          items: _db.items,
        };
        triggerBlobDownload(
          JSON.stringify(payload, null, 2),
          "application/json;charset=utf-8",
          `aurora-demo-yedek-${todayYmd()}.json`
        );
      },
      exportIcs: () => {
        triggerBlobDownload(
          buildIcs(_db.items),
          "text/calendar;charset=utf-8",
          `aurora-demo-takvim-${todayYmd()}.ics`
        );
      },
      importJson: async (data) => {
        if (!data || typeof data !== "object") throw new Error("Geçersiz JSON dosyası");
        let count = 0;
        if (Array.isArray(data.items)) {
          data.items.slice(0, 500).forEach((it) => {
            if (!it || typeof it !== "object") return;
            const id = it.id || `imp_${Date.now()}_${count}`;
            const idx = _db.items.findIndex((x) => x.id === id);
            const rec = { ...it, id };
            if (idx >= 0) _db.items[idx] = rec;
            else _db.items.unshift(rec);
            count++;
          });
        }
        persist();
        return { ok: true, importedItems: count, totalItems: _db.items.length };
      },
      importIcs: async (icsText) => {
        const parsed = parseIcs(icsText);
        if (!parsed.length) throw new Error("Dosyada geçerli takvim etkinliği (VEVENT) bulunamadı.");
        let imported = 0;
        let skipped = 0;
        const keys = new Set(_db.items.map((x) => `${foldTr(x.title)}|${x.date}|${x.time}`));
        parsed.forEach((ev) => {
          const k = `${foldTr(ev.title)}|${ev.date}|${ev.time}`;
          if (keys.has(k)) { skipped++; return; }
          keys.add(k);
          _db.items.unshift(ev);
          imported++;
        });
        persist();
        return { ok: true, imported, skipped, totalParsed: parsed.length };
      },
    },

    ai: {
      getDaily: async () => buildDemoDaily(),
      getAmbient: async () => {
        if (_db.userSettings?.aiAmbientEnabled === false) {
          return { ok: true, disabled: true, mode: "off", insights: {} };
        }
        return buildDemoAmbient();
      },
      getStatus: async () => ({
        ok: true,
        demo: true,
        hasKey: true,
        verified: true,
        model: FIXED_MODEL,
        maxVisionImages: 5,
        aiPersonalInstructions: _db.userSettings.aiPersonalInstructions || "",
        aiTone: _db.userSettings.aiTone || "balanced",
        aiAutoOrganize: _db.userSettings.aiAutoOrganize !== false,
        aiAmbientEnabled: _db.userSettings.aiAmbientEnabled !== false,
      }),
      test: async () => ({
        ok: true,
        demo: true,
        model: FIXED_MODEL,
        latencyMs: 12,
        response: "Demo Modu (Hazır Örnek Yanıt)",
      }),
      plan: async ({ prompt, context } = {}) => {
        const parsed = typeof DateTimeParser !== "undefined" ? DateTimeParser.extract(prompt || "") : { date: "", time: "", cleanText: prompt };
        const date = parsed.date || context?.detectedDate || todayYmd();
        const time = parsed.time || context?.detectedTime || "15:00";
        const title = (parsed.cleanText || prompt || "Yeni Plan").slice(0, 64);
        return {
          fallback: false,
          demo: true,
          summary: `"${title}" için örnek plan adımları hazırlandı. (Demo Modu)`,
          actions: [
            {
              title,
              shortLabel: title.split(/\s+/)[0].slice(0, 12),
              content: "Demo AI planlayıcı tarafından oluşturuldu",
              type: "event",
              date,
              time,
              priority: 2,
              tags: ["plan", "hazırlık"],
            },
          ],
        };
      },
      chat: async ({ history = [], message = "", sessionId = "", imageDataUrls = [], calendarPlan, undoLast } = {}) => {
        const imgsCount = Array.isArray(imageDataUrls) ? imageDataUrls.length : 0;
        if (!imgsCount && (calendarPlan || undoLast)) {
          const next = structuredClone(_db);
          const session = next.sessions.find(s=>s.id === sessionId);
          if (!session) throw Error("Sohbet bulunamadı.");
          const now = new Date().toISOString();
          const added = [], removed = [], actions = [];
          let reply;
          if (undoLast) {
            const receipt = session.messages.at(-1)?.actions?.[0];
            if (["savedWeek","savedEvent"].includes(receipt?.op)) {
              next.items = next.items.filter(item => {
                const same = (item.source==="ai-hub" || Annual.kind(item)) && receipt.created.some(old =>
                  old.id===item.id && JSON.stringify(old)===JSON.stringify(item));
                if (same) removed.push(item.id);
                return !same;
              });
            }
            reply = removed.length ? "Son eklediğim "+removed.length+" kaydı kaldırdım. Diğer kayıtlarını korudum."
              : "Geri alabileceğim bir kayıt bulamadım. Hiçbir şeyi silmedim. Hangi kaydı kastediyorsun?";
          } else if (calendarPlan.op==="annualPrompt") {
            actions.push({...calendarPlan});
            const {title,startDate} = calendarPlan;
            reply = !startDate ? (title ? "Başlangıç tarihi ne olsun?" : "Hangi tarih ve başlıkla kaydedeyim? Örneğin “12 Haziran 11:00 Evlilik” yazabilirsin.")
              : !title ? "Hangi başlıkla kaydedeyim?"
              : "“"+title+"” için başlangıç tarihi "+startDate.split("-").reverse().join(".")+". Hangi saatte hatırlatayım? “Tüm gün” de diyebilirsin.";
          } else if (calendarPlan.op==="routine") {
            reply = "Rutin tahmini masaüstü uygulamasında çalışır. Demoda tarih, saat ve başlık yazarak etkinlik ekleyebilirsin.";
          } else {
            const {title,date,time="",endDate} = calendarPlan;
            const yearly = calendarPlan.op==="annual";
            const event = yearly || calendarPlan.op==="addEvent";
            let source = "ai-hub";
            if (yearly) {
              if (!Annual.labels[calendarPlan.kind] || !date || date<todayYmd()) throw Error("Yıllık kayıt tarihini kontrol et.");
              source = Annual.source(calendarPlan.kind, calendarPlan.startDate || date);
              if (calendarPlan.leap && !source.endsWith(":leap")) source+=":leap";
            }
            const days = event ? [date] : WeekPlan.dates(calendarPlan);
            if (!days || !title) throw Error("Geçersiz tarih.");
            for (const day of days) {
              if (next.items.some(it => it.type==="event" && it.date===day && (it.time||"")===time &&
                (!yearly || it.source===source) && foldTr(it.title.trim())===foldTr(title))) continue;
              added.push({id:"item_"+crypto.randomUUID(), date:day, title, type:"event", time,
                content:"", shortLabel:title.slice(0,18), priority:0, completed:false, tags:[],
                source, durationMin:60, updatedAt:now});
            }
            next.items.unshift(...added);
            actions.push({op:event?"savedEvent":"savedWeek",date,time,endDate,title,created:structuredClone(added)});
            reply = !added.length ? "Bu plan zaten takviminde." : yearly
              ? "“"+Annual.displayTitle(added[0])+"” her yıl takviminde. Sıradaki tarih "+date.split("-").reverse().join(".")+" "+(time || "tüm gün")+"."
              : "“"+title+"” için takvime "+added.length+" kayıt ekledim.";
          }
          session.messages.push(
            {id:crypto.randomUUID(),role:"user",content:message,actions:[],createdAt:now},
            {id:crypto.randomUUID(),role:"assistant",content:reply,actions,createdAt:now}
          );
          session.updatedAt = now;
          next.dailyAiCache = null;
          if (!saveStore(next)) throw Error("Tarayıcıya kaydedilemedi.");
          _db = next;
          return {reply,actions,added,removed,session:sessionSummary(session)};
        }
        const question=foldTr(message).trim().replace(/[?!.,]+$/,"");
        const about=q=>/^(?:aurora )?ne(?:ler)? yapabili(?:rsin|yorsun)$/.test(q);
        const prior=[...history].reverse().find(m=>m.role==="user")?.content || "";
        const repair = !imgsCount && conflictReply(question,history);
        const result = repair || (!imgsCount && englishUI() && englishDemo(question,history)) || (!imgsCount && about(question)
          ? {reply:"Aurora’da şunları deneyebilirsin\n\n- Takvime tarihli bir plan ekle.\n- Odak zamanı bul.\n- Yıl dönümü kaydet.\n- Sohbetlerini gruplandır.\n\nBaşka örnekler için “başka” yaz.",actions:[]}
          : !imgsCount && /^(?:baska|devam|devam et)$/.test(question) && about(foldTr(prior).replace(/[?!.,]+$/,""))
          ? {reply:"Zinciri kırma ile alışkanlıklarını takip edebilir, yedi günlük yoğunluğunu inceleyebilir ve silinen sohbetleri çöp kutusundan geri alabilirsin.",actions:[]}
          : !imgsCount && /^(odak zamani bul|simdi neye vaktim var|haftalik yogunlugu goster|ne zaman odaklanabilirim)$/.test(question)
          ? {reply:"Süreyi seçip önündeki yedi günün boş saatlerini görebilirsin.",actions:[{op:"dayPlan"}]}
          : buildDemoChatReply(message, imgsCount));
        const {aiTone, aiPersonalInstructions = ""} = _db.userSettings;
        const instructions = foldTr(aiPersonalInstructions || "");
        if (!repair && !result.actions?.some(a=>a.op==="openDay") && (aiTone === "concise" || /kisa|ozet/.test(instructions))) {
          result.reply = result.reply.split(/(?<=[.!?])\s+/)[0];
        } else if (!englishUI() && aiTone === "motivating") {
          result.reply = "**Küçük bir adımla başlayalım!**\n\n" + result.reply;
        } else if (!englishUI() && aiTone === "formal") {
          result.reply = "**Plan özeti**\n\n" + result.reply.replaceAll("ekleyebilirsin.", "ekleyebilirsiniz.").replaceAll("silebilirsin.", "silebilirsiniz.");
        }
        if (/madde|liste/.test(instructions)) {
          result.reply = result.reply.split(/(?<=[.!?])\s+/).map(line => "- " + line).join("\n");
        }
        let sessMeta = null;
        if (sessionId) {
          const now = new Date().toISOString();
          let sess = _db.sessions.find((s) => s.id === sessionId);
          if (!sess) {
            sess = {
              id: sessionId,
              title: (message || "Görsel Analizi").slice(0, 52) || "Yeni Sohbet",
              createdAt: now,
              updatedAt: now,
              messages: [],
            };
            _db.sessions.unshift(sess);
          }
          if (sess.title === "Yeni Sohbet" && message) {
            sess.title = message.slice(0, 52);
          }
          sess.messages.push(
            { id: `dm_${Date.now()}u`, role: "user", content: message || `[${imgsCount} görsel]`, actions: [], imagesCount: imgsCount, createdAt: now },
            { id: `dm_${Date.now()}a`, role: "assistant", content: result.reply, actions: result.actions, imagesCount: 0, createdAt: now }
          );
          sess.updatedAt = now;
          persist();
          sessMeta = { id: sess.id, title: sess.title, updatedAt: now };
        }
        return { fallback: false, demo: true, reply: result.reply, actions: result.actions, session: sessMeta };
      },
      vision: async ({ imageDataUrls = [] } = {}) => {
        const cnt = Array.isArray(imageDataUrls) && imageDataUrls.length ? imageDataUrls.length : 1;
        const today = todayYmd();
        return {
          fallback: false,
          demo: true,
          summary: `${cnt} görsel için örnek demo analizi tamamlandı (Canlı Vision AI masaüstü uygulamasında çalışır).`,
          items: [
            {
              title: "İstanbul - Antalya Uçuşu (Örnek)",
              type: "event",
              date: addDaysYmd(today, 4),
              time: "09:40",
              description: "Güzergâh: IST -> AYT • Varış: 10:55 • PNR: DEMO99",
              tags: ["bilet", "seyahat"],
              priority: 3,
              shortLabel: "Uçuş",
            },
            {
              title: "Büyük Veri Final Sınavı (Örnek)",
              type: "event",
              date: addDaysYmd(today, 6),
              time: "13:30",
              description: "B Blok 204 Nolu Amfi • Kimlik ve hesap makinesi",
              tags: ["sınav", "ders"],
              priority: 3,
              shortLabel: "Sınav",
            },
          ],
        };
      },
      parseQuick: async ({ text = "", today = "" } = {}) => {
        const parsed = typeof DateTimeParser !== "undefined" ? DateTimeParser.extract(text) : { date: "", time: "", cleanText: text };
        const item = {
          title: (parsed.cleanText || text || "Plan").slice(0, 70),
          date: parsed.date || today || todayYmd(),
          time: parsed.time || null,
          durationMin: 60,
          type: TextUtils.quickType(text,parsed),
          shortLabel: TextUtils.quickLabel(parsed.cleanText || text),
          priority: /(acil|kritik|sinav|bilet)/.test(foldTr(text)) ? 3 : 0,
          description: parsed.cleanText || text,
          tags: ["plan"],
        };
        return { fallback: false, demo: true, parsed: item, items: [item] };
      },
      organize: async () => {
        let updated = 0;
        _db.items.forEach((it) => {
          if (!it.shortLabel && it.title) {
            it.shortLabel = it.title.split(/\s+/)[0].slice(0, 12);
            updated++;
          }
          if (!Array.isArray(it.tags) || !it.tags.length) {
            it.tags = [it.type === "event" ? "plan" : "not"];
            updated++;
          }
        });
        if (updated) persist();
        return { ok: true, updated, mode: "demo" };
      },
      polish: async ({ title = "", content = "" } = {}) => {
        const cleanTitle = (title || content.split("\n")[0] || "Düzenlenmiş Not").trim().slice(0, 70);
        const cleanContent = (content || title).trim().replace(/\s+/g, " ");
        return {
          ok: true,
          demo: true,
          item: {
            title: cleanTitle.charAt(0).toLocaleUpperCase("tr-TR") + cleanTitle.slice(1),
            content: cleanContent,
            type: "note",
            date: "",
            time: "",
            priority: 1,
            tags: ["not", "özet"],
            shortLabel: cleanTitle.split(/\s+/)[0].slice(0, 12),
          },
        };
      },
      optimizePrompt: async ({ instructions = "", tone = "balanced" } = {}) => {
        const toneText = {
          concise: "Yanıtları en fazla 2-3 cümleyle doğrudan ver.",
          motivating: "Destekleyici ve harekete geçirici bir üslup kullan.",
          formal: "Saygılı ve profesyonel bir dil kullan.",
          balanced: "Doğal, dengeli ve akıcı Türkçe kullan.",
        }[tone] || "Doğal ve net Türkçe kullan.";
        return {
          ok: true,
          demo: true,
          optimized: `${toneText} Kullanıcının şu tercihini her zaman uygula: ${instructions.trim().slice(0, 360)}`,
        };
      },
      sessions: {
        list: async () => ({ ok:true, sessions:_db.sessions.map(sessionSummary).sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt))) }),
        search: async (query,trash) => _db.sessions.filter(s=>!!s.trashed===trash && s.messages?.some(m=>foldTr(m.content).includes(foldTr(query)))).map(s=>s.id),
        generateTitle: async (id,expected) => {
          const s=_db.sessions.find(x=>x.id===id);
          const first=s?.messages?.find(m=>m.role==="user")?.content;
          if(!first || s.trashed || s.title!==expected) return {ok:false};
          const q=foldTr(first);
          s.title=/neler yap|ne yapabil/.test(q)?"Aurora’nın özellikleri":
            /yil ?donum/.test(q)?"Yıl dönümü planı":/dogum gun/.test(q)?"Doğum günü hatırlatıcısı":
            /odak|bos saat/.test(q)?"Odak zamanı":/zincir/.test(q)?"Alışkanlık takibi":
            /merhaba|^selam/.test(q)?"Tanışma ve sohbet":/hafta/.test(q)?"Haftalık plan":
            first.trim().split(/\s+/).slice(0,5).join(" ").slice(0,42);
          persist();
          return {ok:true,title:s.title};
        },
        organize: async (ids,op,group="")=>{
          const chosen=new Set(ids),rows=_db.sessions.filter(s=>chosen.has(s.id));
          if (!ids.length || rows.length!==chosen.size || group.length>36 ||
             !["trash","restore","group","purge"].includes(op) ||
             rows.some(s=>op==="purge"&&!s.trashed || op==="group"&&s.trashed)) return {ok:false};
          const sessions=_db.sessions.filter(s=>op!=="purge"||!chosen.has(s.id)).map(s=>
            !chosen.has(s.id)?s:op==="group"?{...s,groupName:group.trim()}:{...s,trashed:op==="trash"});
          if(!saveStore({..._db,sessions}) && !document.documentElement.classList.contains("demo-volatile")) return {ok:false};
          _db.sessions=sessions;
          return {ok:true};
        },
        create: async (title = "Yeni Sohbet") => {
          const now = new Date().toISOString();
          const sess = {
            id: `demo_chat_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            title: String(title || "Yeni Sohbet").slice(0, 80),
            createdAt: now,
            updatedAt: now,
            messages: [],
          };
          _db.sessions.unshift(sess);
          persist();
          return { ok: true, session: sessionSummary(sess) };
        },
        get: async (id) => {
          const s = _db.sessions.find((x) => x.id === id);
          if (!s) return null;
          const messages = (s.messages || []).map(m => {
            if (s.id !== "demo_chat_1" || m.id !== "demo_m_2") return m;
            const summary = daySummary(todayYmd());
            return {...m,content:summary.reply,actions:summary.actions};
          });
          return {ok:true, session:{...s,messages}};
        },
        rename: async (id, title) => {
          const s = _db.sessions.find((x) => x.id === id);
          if (!s) throw new Error("Sohbet bulunamadı");
          s.title = String(title || "Sohbet").slice(0, 80);
          persist();
          return { ok: true, id, title: s.title };
        },
        delete: async (id) => {
          _db.sessions = _db.sessions.filter((x) => x.id !== id);
          persist();
          return { ok: true, deleted: true, id };
        },
      },
    },
  };

  window.__AURORA_DEMO_ADAPTER__ = DemoAdapter;
  window.AuroraDemo = {
    storageKey: STORAGE_KEY,
    reset() {
      _db = window.__AURORA_DEMO_DATA__.buildDemoState();
      saveStore(_db);
      try {
        sessionStorage.removeItem("auroraChatHistory");
        localStorage.removeItem("auroraLastView");
        localStorage.removeItem("aurora.habitChains.v1");
      } catch (_) {}
      window.location.reload();
    },
  };
})();
