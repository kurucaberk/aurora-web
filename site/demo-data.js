/**
 * Aurora Web Demo — Dynamic Sample Dataset & Canned AI Replies
 * Generates dates relative to "today" so the demo always feels alive and relevant.
 */
(() => {
  const pad = (n) => String(n).padStart(2, "0");

  function ymdOffset(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function futureTimeToday(hoursAhead, fallbackHour = 19) {
    const now = new Date();
    const targetH = Math.min(22, Math.max(now.getHours() + hoursAhead, fallbackHour));
    return `${pad(targetH)}:00`;
  }

  function buildDemoState() {
    const nowIso = new Date().toISOString();
    const today = ymdOffset(0);
    const tomorrow = ymdOffset(1);
    const tSlotA = futureTimeToday(1, 14);
    const hA = parseInt(tSlotA.slice(0, 2), 10);
    const tSlotB = `${pad(hA)}:30`;
    const tSlotLate = `${pad(Math.min(23, hA + 3))}:00`;

    const roleConfig = {
      exams: [
        {
          id: "demo_exam_1",
          course: "İstatistik",
          type: "Final",
          startDate: ymdOffset(5),
          endDate: ymdOffset(5),
          time: "10:00",
          priority: 3,
        },
        {
          id: "demo_exam_2",
          course: "Veri Yapıları",
          type: "Final",
          startDate: ymdOffset(7),
          endDate: ymdOffset(7),
          time: "14:00",
          priority: 2,
        },
      ],
    };

    const userSettings = {
      name: "Misafir",
      role: "student",
      theme: "system",
      roleConfig,
      nvidiaApiKey: "",
      hasApiKey: true,
      aiKeyVerified: true,
      nvidiaModel: "nvidia/nemotron-3.5-super-vl-120b-a12b",
      aiPersonalInstructions: "Yanıtları kısa, net ve doğrudan ver.",
      aiTone: "balanced",
      aiAutoOrganize: true,
      aiAmbientEnabled: true,
      lastView: "home",
    };

    const items = [
      {
        id: "demo_item_1",
        type: "event",
        title: "Proje Sunumu Hazırlığı",
        content: "Slaytları gözden geçir ve son demoyu kontrol et.",
        date: today,
        time: tSlotA,
        durationMin: 90,
        tags: ["proje", "hazırlık"],
        source: "demo",
        updatedAt: nowIso,
        priority: 3,
        completed: false,
        shortLabel: "Sunum",
      },
      {
        id: "demo_item_2",
        type: "event",
        title: "İstatistik Soru Çözümü",
        content: "Regresyon ve hipotez testi tekrar soruları (çakışma örneği).",
        date: today,
        time: tSlotB,
        durationMin: 60,
        tags: ["sınav", "çalışma"],
        source: "demo",
        updatedAt: nowIso,
        priority: 2,
        completed: false,
        shortLabel: "İstatistik",
      },
      {
        id: "demo_item_3",
        type: "note",
        title: "Kargo Takip Kontrolü",
        content: "Akşam teslimat kodunu kontrol etmeyi unutma.",
        date: today,
        time: "",
        durationMin: 60,
        tags: ["kişisel"],
        source: "demo",
        updatedAt: nowIso,
        priority: 1,
        completed: false,
        shortLabel: "Kargo",
      },
      {
        id: "demo_item_4",
        type: "event",
        title: "Akşam Koşusu",
        content: "Sahilde 30 dk hafif tempo yürüyüş / koşu.",
        date: today,
        time: tSlotLate,
        durationMin: 45,
        tags: ["spor"],
        source: "demo",
        updatedAt: nowIso,
        priority: 1,
        completed: false,
        shortLabel: "Spor",
      },
      {
        id: "demo_item_5",
        type: "event",
        title: "Ekip Haftalık Toplantısı",
        content: "Sprint görev dağılımı ve hafta sonu hedefleri.",
        date: tomorrow,
        time: "11:00",
        durationMin: 60,
        tags: ["toplantı", "proje"],
        source: "demo",
        updatedAt: nowIso,
        priority: 2,
        completed: false,
        shortLabel: "Toplantı",
      },
      {
        id: "demo_item_6",
        type: "event",
        title: "İstanbul - İzmir Uçuşu",
        content: "Güzergâh: IST -> ADB • Varış: 11:25 • PNR: AUR300",
        date: ymdOffset(3),
        time: "10:15",
        durationMin: 90,
        tags: ["bilet", "seyahat"],
        source: "vision",
        updatedAt: nowIso,
        priority: 3,
        completed: false,
        shortLabel: "Uçuş",
      },
      {
        id: "demo_item_7",
        type: "event",
        title: "Haftalık Spor Antrenmanı",
        content: "45 dk kuvvet antrenmanı tamamlandı.",
        date: ymdOffset(-1),
        time: "18:00",
        durationMin: 60,
        tags: ["spor"],
        source: "demo",
        updatedAt: nowIso,
        priority: 1,
        completed: true,
        shortLabel: "Spor",
      },
      {
        id: "demo_item_8",
        type: "note",
        title: "Okunacak Kitaplar & Fikirler",
        content: `• Atomik Alışkanlıklar
• Deep Work
• Hafta sonu Bursa rota notları`,
        date: "",
        time: "",
        durationMin: 60,
        tags: ["not", "kişisel"],
        source: "demo",
        updatedAt: nowIso,
        priority: 0,
        completed: false,
        shortLabel: "Kitaplar",
      },
    ];

    items.push({
      ...items[6], id: "demo_item_9", title: "Proje değerlendirmesi", shortLabel: "Toplantı",
      content: "Ekiple haftalık değerlendirme.", tags: ["proje"], date: ymdOffset(-3), time: "11:00"
    });

    const sessions = [
      {
        id: "demo_chat_1",
        title: "Bugünkü Plan & Çakışma Özeti",
        createdAt: nowIso,
        updatedAt: nowIso,
        messages: [
          {
            id: "demo_m_1",
            role: "user",
            content: "Bugünkü planlarımı özetler misin?",
            actions: [],
            imagesCount: 0,
            createdAt: nowIso,
          },
          {
            id: "demo_m_2",
            role: "assistant",
            content:
              `Hoş geldin! Bugün ${tSlotA}'daki "Proje Sunumu Hazırlığı" ile ${tSlotB}'daki "İstatistik Soru Çözümü" üst üste biniyor. Takvim → Günlük Akış görünümünden tek tıkla "Çakışmaları Çöz" diyebilir veya aşağıdan yarına ekstra bir tekrar bloğu ekleyebilirsin. (Demo Modu örnek yanıtıdır.)`,
            actions: [
              {
                op: "add",
                label: "İstatistik Tekrar Bloğu",
                title: "İstatistik Özet & Tekrar",
                shortLabel: "Tekrar",
                content: "Formül kağıdı ve çıkmış soru çözümü",
                type: "event",
                date: tomorrow,
                time: "15:00",
                priority: 2,
                tags: ["sınav", "tekrar"],
              },
            ],
            imagesCount: 0,
            createdAt: nowIso,
          },
        ],
      },
    ];

    return {
      sampleDay: today,
      sampleStamp: nowIso,
      userSettings,
      items,
      habitProfile: {
        topTags: ["proje", "sınav", "spor"],
        activeHourRange: "Öğleden Sonra (12:00 - 17:00)",
        totalItems: items.length,
        upcoming7DaysCount: 6,
        lastCalculated: nowIso,
      },
      dailyAiCache: null,
      sessions,
    };
  }

  window.__AURORA_DEMO_DATA__ = {
    ymdOffset,
    futureTimeToday,
    buildDemoState,
  };
})();
