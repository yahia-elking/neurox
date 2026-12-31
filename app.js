/* ============================================================================
   NEUROX — Your Digital Brain
   A static learning workspace: AI assistant UI, cybersecurity lab,
   C++ playground, and gamified missions. No build step, no backend.
   Data lives in localStorage. See README.md.
   ========================================================================== */

const APP = (() => {
  'use strict';

  /* ---------------------------------------------------------------- utils */

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function ltrNum(value) {
    return '\u2066' + value + '\u2069';
  }

  function num(value) {
    return `<span dir="ltr" style="unicode-bidi:isolate">${value}</span>`;
  }

  function esc(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }

  function todayKey(d = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function daysBetween(aKey, bKey) {
    const a = new Date(aKey + 'T00:00:00');
    const b = new Date(bKey + 'T00:00:00');
    return Math.round((b - a) / 86400000);
  }

  function timeAgo(ts) {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    const ar = isArabic();
    if (mins < 1) return ar ? 'دلوقتي' : 'just now';
    if (mins < 60) return ar ? `من ${mins} دقيقة` : `${mins} min ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return ar ? `من ${hours} ساعة` : `${hours} h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return ar ? `من ${days} يوم` : `${days} d ago`;
    return new Date(ts).toLocaleDateString(ar ? 'ar-EG' : undefined);
  }

  function greeting() {
    const h = new Date().getHours();
    if (h < 5) return t('greet.late');
    if (h < 12) return t('greet.morning');
    if (h < 17) return t('greet.afternoon');
    if (h < 22) return t('greet.evening');
    return t('greet.night');
  }

  function hashString(str) {
    let h = 0;
    for (let i = 0; i < str.length; i += 1) {
      h = (h * 31 + str.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
  }

  /* -------------------------------------------------------------- storage */

  const STORAGE_KEY = 'neurox.state.v1';
  const memoryFallback = { value: null };
  let storageWorks = true;

  function storageGet() {
    if (memoryFallback.value) return memoryFallback.value;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      storageWorks = false;
      return null;
    }
  }

  function storageSet(value) {
    memoryFallback.value = value;
    if (!storageWorks) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch (err) {
      storageWorks = false;
    }
  }

  /* ---------------------------------------------------------------- state */

  function freshState() {
    return {
      version: 1,
      createdAt: Date.now(),
      xp: 0,
      streak: { count: 0, last: '' },
      badges: {},
      activity: [],
      xpLog: {},
      counters: { quizRuns: 0, phishingAnswered: 0, phishingCorrect: 0, passwordChecks: 0, examplesOpened: [], challengesViewed: [], chatOpened: 0 },
      quiz: { best: 0, last: 0, runs: 0, history: [] },
      missions: { day: '', done: {} },
      chat: [],
      ai: { provider: 'gemini', key: '', model: '', endpoint: '' },
      lang: 'en',
      passwordLog: 0
    };
  }

  function loadState() {
    const saved = storageGet();
    const base = freshState();
    if (!saved || typeof saved !== 'object') return base;
    const merged = Object.assign(base, saved);
    merged.streak = Object.assign(base.streak, saved.streak || {});
    merged.counters = Object.assign(base.counters, saved.counters || {});
    merged.quiz = Object.assign(base.quiz, saved.quiz || {});
    merged.missions = Object.assign(base.missions, saved.missions || {});
    merged.ai = Object.assign(base.ai, saved.ai || {});
    if (!merged.ai.provider) merged.ai.provider = 'gemini';
    if (!merged.ai.model) merged.ai.model = '';
    if (typeof merged.ai.key !== 'string') merged.ai.key = '';
    if (!Array.isArray(merged.activity)) merged.activity = [];
    if (!merged.xpLog || typeof merged.xpLog !== 'object') merged.xpLog = {};
    if (!Array.isArray(merged.quiz.history)) merged.quiz.history = [];
    if (!Array.isArray(merged.chat)) merged.chat = [];
    if (!Array.isArray(merged.counters.examplesOpened)) merged.counters.examplesOpened = [];
    if (!Array.isArray(merged.counters.challengesViewed)) merged.counters.challengesViewed = [];
    if (!merged.badges || typeof merged.badges !== 'object') merged.badges = {};
    return merged;
  }

  let state = loadState();
  let route = 'dashboard';

  /* ------------------------------------------------------------- language */

  const STR = { en: {}, ar: {} };

  addStrings({
    en: {
      'greet.late': 'Still up',
      'greet.morning': 'Morning',
      'greet.afternoon': 'Afternoon',
      'greet.evening': 'Evening',
      'greet.night': 'Late session'
    },
    ar: {
      'greet.late': 'لسه صاحي',
      'greet.morning': 'صباح الخير',
      'greet.afternoon': 'مساء الخير',
      'greet.evening': 'مساء الخير',
      'greet.night': 'جلسة آخر الليل'
    }
  });

  addStrings({
    en: {
      'viz.last7': 'Last 7 days',
      'viz.noruns': 'No runs yet',
      'viz.noXp': 'No XP logged this week',
      'viz.overall': 'Overall',
      'viz.quizruns': 'Quiz runs',
      'err.title': 'This module failed to render',
      'err.sub': 'Nothing was lost. The rest of the workspace still works.',
      'err.retry': 'Reload module',
      'a11y.menu': 'Menu',
      'a11y.send': 'Send message',
      'a11y.clear': 'Clear conversation'
    },
    ar: {
      'viz.last7': 'آخر 7 أيام',
      'viz.noruns': 'مفيش جولات لسه',
      'viz.noXp': 'مفيش نقاط الأسبوع ده',
      'viz.overall': 'الإجمالي',
      'viz.quizruns': 'جولات الكويز',
      'err.title': 'الوحدة دي مش راضية تفتح',
      'err.sub': 'مفيش حاجة ضاعت. باقي مساحة العمل شغالة.',
      'err.retry': 'حمّل تاني',
      'a11y.menu': 'القائمة',
      'a11y.send': 'ابعت',
      'a11y.clear': 'امسح المحادثة'
    }
  });

  function addStrings(block) {
    if (block.en) Object.assign(STR.en, block.en);
    if (block.ar) Object.assign(STR.ar, block.ar);
  }

  let lang = state.lang === 'ar' ? 'ar' : 'en';

  function t(key, vars) {
    const table = STR[lang] || STR.en;
    let text = table[key];
    if (text === undefined) text = STR.en[key];
    if (text === undefined) text = key;
    if (vars) {
      text = text.replace(/\{(\w+)\}/g, (match, name) => (vars[name] === undefined ? match : String(vars[name])));
    }
    // Arabic only: keep a Latin run like "C++" from being reordered by the bidi
    // algorithm, which would otherwise print it as "++C" inside an RTL line.
    if (lang === 'ar') text = text.replace(/C\+\+/g, '\u2066C++\u2069');
    return text;
  }

  function isArabic() { return lang === 'ar'; }

  function applyLanguage() {
    const root = document.documentElement;
    root.setAttribute('lang', lang);
    root.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    document.title = 'NEUROX — Yahia Alsharif';
  }

  function setLang(next) {
    lang = next === 'ar' ? 'ar' : 'en';
    state.lang = lang;
    save();
    applyLanguage();
    mountShell();
    render();
    toast(t('toast.lang'), ICONS.spark, 'ok');
  }

  function localDate(date) {
    return date.toLocaleDateString(isArabic() ? 'ar-EG' : undefined, { weekday: 'long', day: 'numeric', month: 'short' });
  }

  function save() { storageSet(state); }

  /* --------------------------------------------------------------- levels */

  const LEVELS = [
    { xp: 0, name: 'Novice' },
    { xp: 120, name: 'Initiate' },
    { xp: 300, name: 'Operator' },
    { xp: 550, name: 'Analyst' },
    { xp: 850, name: 'Specialist' },
    { xp: 1200, name: 'Guardian' },
    { xp: 1600, name: 'Architect' }
  ];

  function levelInfo(xp) {
    let index = 0;
    for (let i = 0; i < LEVELS.length; i += 1) {
      if (xp >= LEVELS[i].xp) index = i;
    }
    const current = LEVELS[index];
    const next = LEVELS[index + 1] || null;
    const span = next ? next.xp - current.xp : 1;
    const into = xp - current.xp;
    return {
      index,
      name: current.name,
      next: next ? next.name : null,
      into,
      span,
      pct: next ? clamp(Math.round((into / span) * 100), 0, 100) : 100,
      remaining: next ? Math.max(0, next.xp - xp) : 0
    };
  }

  /* -------------------------------------------------------------- missions */

  const MISSION_POOL = [
    { id: 'quiz', label: 'Finish one quiz run', xp: 40 },
    { id: 'phish', label: 'Judge 3 phishing emails', xp: 30 },
    { id: 'password', label: 'Test 3 passwords', xp: 25 },
    { id: 'code', label: 'Open 2 C++ examples', xp: 25 },
    { id: 'challenge', label: 'Read one challenge solution', xp: 30 },
    { id: 'chat', label: 'Open the assistant connection note', xp: 15 }
  ];

  function missionsForToday() {
    const seed = hashString(todayKey());
    const picked = [];
    for (let i = 0; i < 3; i += 1) {
      picked.push(MISSION_POOL[(seed + i * 2) % MISSION_POOL.length]);
    }
    const unique = [];
    picked.forEach((m) => { if (!unique.some((u) => u.id === m.id)) unique.push(m); });
    MISSION_POOL.forEach((m) => {
      if (unique.length < 3 && !unique.some((u) => u.id === m.id)) unique.push(m);
    });
    return unique.slice(0, 3);
  }

  function missionsState() {
    const day = todayKey();
    if (state.missions.day !== day) {
      state.missions = { day, done: {} };
      save();
    }
    return state.missions;
  }

  /* ---------------------------------------------------------------- badges */

  const BADGES = [
    { id: 'first', name: 'First mission', desc: 'Finish your first mission', icon: 'bolt', check: () => Object.keys(state.missions.done).length >= 1 },
    { id: 'quiz', name: 'Quiz 70', desc: 'Score 70% or more on the cyber quiz', icon: 'shield', check: () => state.quiz.best >= 70 },
    { id: 'phish', name: 'Five calls', desc: 'Judge 5 emails correctly', icon: 'target', check: () => state.counters.phishingCorrect >= 5 },
    { id: 'keys', name: 'Five passwords', desc: 'Analyze 5 passwords', icon: 'lock', check: () => state.counters.passwordChecks >= 5 },
    { id: 'code', name: 'Every example', desc: 'Open every C++ example', icon: 'code', check: () => state.counters.examplesOpened.length >= EXAMPLES.length },
    { id: 'streak', name: 'Three days', desc: 'show up three days in a row', icon: 'flame', check: () => state.streak.count >= 3 },
    { id: 'xp500', name: '500 XP', desc: 'Reach 500 XP', icon: 'trophy', check: () => state.xp >= 500 },
    { id: 'missions', name: 'Clean sweep', desc: 'Finish every mission of a day', icon: 'check', check: () => { const m = missionsForToday(); return m.every((x) => state.missions.done[x.id]); } }
  ];

  /* ------------------------------------------------------------------ data */

  const QUIZ = [
    {
      q: 'Which of these passwords is the strongest?',
      options: ['Summer2026!', 'Nile#7River!Quartz', 'password123', 'Yahia2008'],
      answer: 1,
      why: 'Length plus mixed character types wins. "Nile#7River!Quartz" is long and unpredictable, while the others follow patterns an attacker tries first.'
    },
    {
      q: 'What does HTTPS actually guarantee?',
      options: ['The site is trustworthy', 'The traffic is encrypted in transit', 'The site has no malware', 'Your data is never stored'],
      answer: 1,
      why: 'HTTPS encrypts the connection between your browser and the server. It says nothing about whether the site owner is honest.'
    },
    {
      q: 'An email says your account will be closed in 24 hours unless you confirm your password. This is a classic sign of…',
      options: ['A routine security notice', 'Phishing that uses urgency', 'A software update', 'A firewall alert'],
      answer: 1,
      why: 'Urgency plus a request for credentials is the core phishing pattern. Real services do not ask for your password by email.'
    },
    {
      q: 'What does multi-factor authentication (MFA) add?',
      options: ['A longer password', 'A second, different proof of identity', 'A backup email address', 'An antivirus scan'],
      answer: 1,
      why: 'MFA combines something you know with something you have or are, so a stolen password alone is not enough.'
    },
    {
      q: 'How do you stop SQL injection in a login form?',
      options: ['Escape quotes in JavaScript', 'Use parameterized queries on the server', 'hide the database errors', 'Use POST instead of GET'],
      answer: 1,
      why: 'Parameterized queries keep user input as data, never as SQL code, which removes the injection point entirely.'
    },
    {
      q: 'What is a zero-day?',
      options: ['A bug fixed on release day', 'A flaw attackers know about before the vendor has a fix', 'A virus that deletes files at midnight', 'A password that expires daily'],
      answer: 1,
      why: 'Zero-day means defenders have had zero days to patch it, so the exposure window is open when the attack starts.'
    },
    {
      q: 'Why should passwords be stored as salted hashes instead of plain text?',
      options: ['It makes the database smaller', 'A leak then does not hand over usable passwords', 'It speeds up login', 'It is required by HTML'],
      answer: 1,
      why: 'A slow salted hash makes each leaked password expensive to crack, and the salt stops one rainbow table from unlocking everyone.'
    },
    {
      q: 'What does a VPN hide?',
      options: ['Everything from the website you visit', 'Your traffic from the local network and ISP', 'Your identity from the police', 'Your files from malware'],
      answer: 1,
      why: 'A VPN tunnels traffic past the local network and ISP. The destination site still sees you, and malware on your device is untouched.'
    },
    {
      q: 'Social engineering attacks target…',
      options: ['Servers', 'People', 'Routers', 'Firewalls'],
      answer: 1,
      why: 'It is easier to convince a person than to break encryption, so attackers impersonate IT, a boss or a friend.'
    },
    {
      q: 'Ransomware is malware that…',
      options: ['Encrypts your files and demands payment', 'Steals your Wi-Fi password', 'Slows down your browser', 'Ads pop-ups to your desktop'],
      answer: 0,
      why: 'It locks your data with encryption and sells the key back to you. Offline backups are the reliable answer.'
    },
    {
      q: 'A friend sends a link to a "free premium account" generator. The realistic risk is…',
      options: ['Only a slow download', 'Credential theft or malware in the page', 'Nothing, it is just ads', 'A ban from the game only'],
      answer: 1,
      why: 'Free-account pages are a standard lure: they harvest logins or push an installer. The cost is your account, not the download.'
    },
    {
      q: 'What is the safest way to reuse a password across sites?',
      options: ['Add the site name at the end', 'Never reuse it — use a password manager', 'Change one letter per site', 'Reuse only on trusted sites'],
      answer: 1,
      why: 'One breach then unlocks every account. A password manager generates a different strong password per site.'
    }
  ];

  const PHISH = [
    {
      id: 'p1',
      from: 'NilePay Security',
      addr: 'security@nilepay-verify.example',
      subject: 'Urgent: your account is suspended in 24 hours',
      body: 'Dear customer,\n\nWe detected unusual activity on your NilePay wallet. To avoid permanent suspension you must confirm your identity within 24 hours.\n\nConfirm now: nilepay-verify.example/login\n\nNilePay Security Team',
      verdict: 'phish',
      flags: [
        { kind: 'red', text: 'Urgency and a deadline ("24 hours") push you to act before thinking.' },
        { kind: 'red', text: 'The domain is nilepay-verify.example, not the company\'s real domain — a lookalike.' },
        { kind: 'red', text: '"Dear customer" instead of your name: the sender does not know who you are.' }
      ]
    },
    {
      id: 'p2',
      from: 'SwiftBox Courier',
      addr: 'no-reply@swiftbox-delivery.example',
      subject: 'Your parcel is held — pay the 25 EGP customs fee',
      body: 'Your parcel SB-4471 is held at the depot. A customs fee of 25 EGP is required before delivery.\n\nPay here: swiftbox-fees.example/pay\n\nIf payment is not received in 48 hours the parcel returns to sender.',
      verdict: 'phish',
      flags: [
        { kind: 'red', text: 'You are asked to pay through a link in the message instead of the courier\'s official app.' },
        { kind: 'red', text: 'A small fee is used to make the request feel harmless and worth clicking.' },
        { kind: 'red', text: 'The link domain does not match the courier company.' }
      ]
    },
    {
      id: 'p3',
      from: 'Nile University Portal',
      addr: 'no-reply@portal.nile-univ.example',
      subject: 'Spring exam timetable published',
      body: 'Hello,\n\nThe spring exam timetable is now published on the student portal. Sign in at portal.nile-univ.example with your usual student account to view your room and time.\n\nThis is an automated message. Do not reply.',
      verdict: 'safe',
      flags: [
        { kind: 'green', text: 'The link points to the portal domain the university actually uses.' },
        { kind: 'green', text: 'No password, card or code is requested in the message itself.' },
        { kind: 'green', text: 'No artificial deadline or threat.' }
      ]
    },
    {
      id: 'p4',
      from: 'GitHub',
      addr: 'noreply@github.example',
      subject: 'New sign-in from Chrome on Windows',
      body: 'Hi,\n\nA new sign-in to your account was detected from Chrome on Windows.\n\nIf this was you, no action is needed. If not, review your sessions at github.example/settings/sessions and change your password.',
      verdict: 'safe',
      flags: [
        { kind: 'green', text: 'Security notices like this normally tell you to open the site yourself, not to sign in through the email.' },
        { kind: 'green', text: 'It states "no action is needed" when the activity is yours.' },
        { kind: 'green', text: 'No attachment and no request for credentials.' }
      ]
    },
    {
      id: 'p5',
      from: 'HR Department',
      addr: 'payroll@company-hr-portal.example',
      subject: 'Salary increase approved — open the attached form',
      body: 'Congratulations,\n\nYour salary increase has been approved. Please open the attached form to confirm your bank details so the new amount can be processed.\n\nAttachment: salary_update_2027.pdf.exe',
      verdict: 'phish',
      flags: [
        { kind: 'red', text: 'The attachment is a double extension (.pdf.exe): it is an executable pretending to be a PDF.' },
        { kind: 'red', text: 'It asks for bank details, which HR never collects by email attachment.' },
        { kind: 'red', text: 'good news plus a deadline is bait: excitement lowers your guard.' }
      ]
    },
    {
      id: 'p6',
      from: 'Library Services',
      addr: 'library@nile-univ.example',
      subject: 'Reminder: borrowed book due Friday',
      body: 'Hello,\n\nThis is a reminder that "Introduction to Algorithms" is due on Friday. You can renew it once from your library account at library.nile-univ.example.\n\nLibrary Services',
      verdict: 'safe',
      flags: [
        { kind: 'green', text: 'The sender domain matches the university library.' },
        { kind: 'green', text: 'It asks for nothing sensitive, only a renewal you initiated by borrowing.' },
        { kind: 'green', text: 'You can verify it independently by opening the library site yourself.' }
      ]
    }
  ];

  const TIPS = [
    { title: 'Use a passphrase, not a word', text: 'Four unrelated words beat "P@ssw0rd". Length is the part attackers cannot shortcut.' },
    { title: 'One password per account', text: 'Reuse turns one leaked database into every account you own. A password manager makes unique passwords practical.' },
    { title: 'Turn on MFA everywhere', text: 'Email, GitHub and your university portal first. An authenticator app beats SMS.' },
    { title: 'Check the domain, not the design', text: 'A page can look perfect and still be a clone. Read the address bar character by character before typing anything.' },
    { title: 'Hover before you click', text: 'On a computer, rest the cursor on a link to see the real destination. On a phone, press and hold.' },
    { title: 'Update on purpose', text: 'Most real attacks use bugs that were patched months earlier. Enable automatic updates.' },
    { title: 'Back up offline', text: 'One copy on an external drive that stays disconnected is the honest answer to ransomware.' },
    { title: 'Slow down on urgency', text: 'Every phishing script needs you to act fast. The 60 seconds you take to verify is the whole defence.' }
  ];

  const EXAMPLES = [
    {
      id: 'hello',
      title: 'Hello, world',
      level: 'Beginner',
      blurb: 'The smallest complete C++ program: a preprocessor include, a main function, and output to the console.',
      code: '#include <iostream>\n\nint main() {\n    std::cout << "Hello, NEUROX!" << std::endl;\n    return 0;\n}',
      notes: [
        '#include <iostream> pulls in the input/output library.',
        'main() is where execution starts, and it returns an int to the operating system.',
        'std::cout writes to standard output; std::endl adds a newline and flushes.'
      ]
    },
    {
      id: 'types',
      title: 'Variables and types',
      level: 'Beginner',
      blurb: 'Declaring the basic types, and why the type matters when you do arithmetic.',
      code: '#include <iostream>\n#include <string>\n\nint main() {\n    int age = 18;\n    double gpa = 3.7;\n    char grade = \'A\';\n    bool passed = true;\n    std::string name = "Yahia";\n\n    std::cout << name << " is " << age << " years old\\n";\n    std::cout << "GPA: " << gpa << " | grade " << grade << "\\n";\n    std::cout << "passed: " << passed << "\\n";\n    return 0;\n}',
      notes: [
        'int holds whole numbers, double holds decimals, char holds one character.',
        'std::string needs #include <string>; it is not a built-in type.',
        'bool prints as 1 or 0 by default.'
      ]
    },
    {
      id: 'loops',
      title: 'Conditions and loops',
      level: 'Beginner',
      blurb: 'if / else if / else with a for loop and a while loop doing the same work.',
      code: '#include <iostream>\n\nint main() {\n    int total = 0;\n\n    for (int i = 1; i <= 5; ++i) {\n        total += i;\n    }\n\n    if (total > 10) {\n        std::cout << "Sum is large: " << total << "\\n";\n    } else {\n        std::cout << "Sum is small: " << total << "\\n";\n    }\n\n    int countdown = 3;\n    while (countdown > 0) {\n        std::cout << countdown << "...\\n";\n        --countdown;\n    }\n    std::cout << "Liftoff\\n";\n    return 0;\n}',
      notes: [
        'A for loop is best when you know how many times to repeat.',
        'A while loop fits when a condition decides the stop.',
        '++i and i++ both add one; in a loop header it rarely matters.'
      ]
    },
    {
      id: 'functions',
      title: 'Functions and parameters',
      level: 'Beginner',
      blurb: 'Breaking a program into small named pieces, with a return value and a default argument.',
      code: '#include <iostream>\n\nint square(int value) {\n    return value * value;\n}\n\nvoid greet(const std::string& name) {\n    std::cout << "Hello, " << name << "!\\n";\n}\n\nint main() {\n    greet("NEUROX");\n    std::cout << "7 squared is " << square(7) << "\\n";\n    return 0;\n}',
      notes: [
        'A function signature says the return type, name and parameter types.',
        'void means the function returns nothing.',
        'Passing a std::string by const reference avoids copying it.'
      ]
    },
    {
      id: 'vectors',
      title: 'Arrays and vectors',
      level: 'Intermediate',
      blurb: 'A fixed C array next to a std::vector that grows, plus a range-based loop.',
      code: '#include <iostream>\n#include <vector>\n\nint main() {\n    int fixed[3] = {10, 20, 30};\n\n    std::vector<int> scores;\n    scores.push_back(85);\n    scores.push_back(92);\n    scores.push_back(78);\n\n    int sum = 0;\n    for (int score : scores) {\n        sum += score;\n    }\n\n    std::cout << "First fixed value: " << fixed[0] << "\\n";\n    std::cout << "Scores: " << scores.size() << "\\n";\n    std::cout << "Average: " << (double)sum / scores.size() << "\\n";\n    return 0;\n}',
      notes: [
        'A raw array has a fixed size known at compile time.',
        'std::vector resizes itself and knows its own size.',
        'for (int score : scores) walks the whole vector without an index.'
      ]
    },
    {
      id: 'pointers',
      title: 'Pointers and references',
      level: 'Intermediate',
      blurb: 'What an address actually is, why references are usually the safer choice, and how to pass without copying.',
      code: '#include <iostream>\n\nvoid addBonus(int& score) {\n    score += 5;\n}\n\nint main() {\n    int value = 42;\n    int* ptr = &value;\n\n    std::cout << "value: " << value << "\\n";\n    std::cout << "address: " << ptr << "\\n";\n    std::cout << "through pointer: " << *ptr << "\\n";\n\n    *ptr = 50;\n    addBonus(value);\n\n    std::cout << "now: " << value << "\\n";\n    return 0;\n}',
      notes: [
        '& takes an address, * reads or writes the value at an address.',
        'A reference (int&) is an alias: no null, no pointer arithmetic.',
        'Prefer references for parameters; use pointers when "nothing" is a valid state.'
      ]
    },
    {
      id: 'classes',
      title: 'Structs and classes',
      level: 'Intermediate',
      blurb: 'A struct holding data with a constructor and a method, then using it from main.',
      code: '#include <iostream>\n#include <string>\n\nstruct Student {\n    std::string name;\n    int level;\n    double gpa;\n\n    Student(std::string n, int l, double g)\n        : name(n), level(l), gpa(g) {}\n\n    bool isHonours() const {\n        return gpa >= 3.5;\n    }\n};\n\nint main() {\n    Student s("Yahia", 1, 3.7);\n    std::cout << s.name << " (level " << s.level << ")\\n";\n    std::cout << "Honours: " << (s.isHonours() ? "yes" : "no") << "\\n";\n    return 0;\n}',
      notes: [
        'The member initializer list (: name(n), ...) builds members directly.',
        'const after a method means it does not modify the object.',
        'struct members are public by default; class members are private.'
      ]
    },
    {
      id: 'input',
      title: 'Reading input and error handling',
      level: 'Advanced',
      blurb: 'cin with a loop, and checking the stream after a bad value instead of trusting the user.',
      code: '#include <iostream>\n#include <limits>\n\nint main() {\n    int number = 0;\n    std::cout << "Enter a number: ";\n\n    while (!(std::cin >> number)) {\n        std::cout << "That was not a number. Try again: ";\n        std::cin.clear();\n        std::cin.ignore(std::numeric_limits<std::streamsize>::max(), \'\\n\');\n    }\n\n    std::cout << "You entered " << number << "\\n";\n    return 0;\n}',
      notes: [
        'cin >> returns the stream, which converts to false when it fails.',
        'clear() resets the error flag; ignore() drops the bad characters.',
        'Validating input is the first habit of defensive programming.'
      ]
    }
  ];

  const CHALLENGES = [
    {
      id: 'c1',
      title: 'Sum of 1 to N',
      level: 'Beginner',
      prompt: 'Read an integer N and print the sum of every number from 1 to N. Use a loop, not a formula.',
      hint: 'Keep a running total in a variable, then add each value of the loop counter.',
      solution: '#include <iostream>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n\n    int sum = 0;\n    for (int i = 1; i <= n; ++i) {\n        sum += i;\n    }\n\n    std::cout << sum << "\\n";\n    return 0;\n}',
      xp: 25
    },
    {
      id: 'c2',
      title: 'Reverse a string',
      level: 'Beginner',
      prompt: 'Read a word and print it backwards. Try it with a loop before you reach for a library function.',
      hint: 'Start at the last index (word.size() - 1) and count down to 0.',
      solution: '#include <iostream>\n#include <string>\n\nint main() {\n    std::string word;\n    std::cin >> word;\n\n    for (int i = (int)word.size() - 1; i >= 0; --i) {\n        std::cout << word[i];\n    }\n    std::cout << "\\n";\n    return 0;\n}',
      xp: 25
    },
    {
      id: 'c3',
      title: 'Count the vowels',
      level: 'Beginner',
      prompt: 'Count how many vowels (a, e, i, o, u) appear in a line of text, upper or lower case.',
      hint: 'Write a helper function isVowel(char) and lower-case each character with tolower().',
      solution: '#include <iostream>\n#include <string>\n#include <cctype>\n\nbool isVowel(char c) {\n    char lower = (char)std::tolower(c);\n    return lower == \'a\' || lower == \'e\' || lower == \'i\' || lower == \'o\' || lower == \'u\';\n}\n\nint main() {\n    std::string line;\n    std::getline(std::cin, line);\n\n    int count = 0;\n    for (char c : line) {\n        if (isVowel(c)) ++count;\n    }\n\n    std::cout << "Vowels: " << count << "\\n";\n    return 0;\n}',
      xp: 30
    },
    {
      id: 'c4',
      title: 'Is it a prime number?',
      level: 'Intermediate',
      prompt: 'Decide whether an integer is prime. Stop the loop early: you only need to test divisors up to the square root.',
      hint: 'Handle numbers below 2 first, then loop i from 2 while i * i <= n.',
      solution: '#include <iostream>\n\nbool isPrime(int n) {\n    if (n < 2) return false;\n    for (int i = 2; i * i <= n; ++i) {\n        if (n % i == 0) return false;\n    }\n    return true;\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::cout << n << (isPrime(n) ? " is prime\\n" : " is not prime\\n");\n    return 0;\n}',
      xp: 35
    },
    {
      id: 'c5',
      title: 'Password strength meter',
      level: 'Advanced',
      prompt: 'Score a password from 0 to 4 using its length and the character classes it contains. Print the score and a label.',
      hint: 'Track four booleans (lower, upper, digit, symbol) and add a point per class, then adjust for length.',
      solution: '#include <iostream>\n#include <string>\n#include <cctype>\n\nint main() {\n    std::string pw;\n    std::getline(std::cin, pw);\n\n    bool lower = false, upper = false, digit = false, symbol = false;\n    for (char c : pw) {\n        if (std::islower((unsigned char)c)) lower = true;\n        else if (std::isupper((unsigned char)c)) upper = true;\n        else if (std::isdigit((unsigned char)c)) digit = true;\n        else symbol = true;\n    }\n\n    int score = lower + upper + digit + symbol;\n    if (pw.size() >= 12) score += 1;\n    if (pw.size() < 8) score = 0;\n    if (score > 4) score = 4;\n\n    std::cout << "Score: " << score << " / 4\\n";\n    return 0;\n}',
      xp: 40
    }
  ];

  /* ----------------------------------------------------------------- icons */

  addStrings({
    en: {
      'toast.region': 'Notifications',
      'toast.dismiss': 'Dismiss',
      'toast.xp': '+{n} XP',
      'toast.lang': 'Language switched',
      'toast.reset': 'Progress cleared',
      'pal.title': 'Command palette',
      'pal.open': 'Commands',
      'pal.ph': 'Search modules, tabs and actions',
      'pal.empty': 'Nothing matches that.',
      'pal.go': 'go',
      'pal.tab': 'tab',
      'pal.action': 'action',
      'pal.lang': 'Switch language',
      'pal.settings': 'Open settings',
      'pal.mission': 'Mission: {label}',
      'pal.shortcuts': 'Keyboard shortcuts',
      'pal.nav': 'move',
      'pal.run': 'run',
      'pal.close': 'close',
      'keys.title': 'Keyboard shortcuts',
      'keys.hero': 'Start a tool from the dashboard',
      'keys.pal': 'Open the command palette',
      'keys.mod': 'Jump to a module',
      'keys.nav': 'Move in the sidebar',
      'keys.keys': 'Show this list',
      'keys.esc': 'Close a panel',
      'a11y.palette': 'Open the command palette',
      'a11y.shortcuts': 'Keyboard shortcuts'
    },
    ar: {
      'toast.region': 'التنبيهات',
      'toast.dismiss': 'إغلاق',
      'toast.xp': '+{n} نقطة',
      'toast.lang': 'اللغة اتغيرت',
      'toast.reset': 'التقدم اتمسح',
      'pal.title': 'لوحة الأوامر',
      'pal.open': 'أوامر',
      'pal.ph': 'دوّر على وحدة أو تاب أو أمر',
      'pal.empty': 'مفيش حاجة بالاسم ده.',
      'pal.go': 'انتقل',
      'pal.tab': 'تاب',
      'pal.action': 'أمر',
      'pal.lang': 'غيّر اللغة',
      'pal.settings': 'افتح الإعدادات',
      'pal.mission': 'مهمة: {label}',
      'pal.shortcuts': 'اختصارات الكيبورد',
      'pal.nav': 'تنقل',
      'pal.run': 'نفّذ',
      'pal.close': 'إغلاق',
      'keys.title': 'اختصارات الكيبورد',
      'keys.hero': 'ابدأ أداة من لوحة النظرة العامة',
      'keys.pal': 'افتح لوحة الأوامر',
      'keys.mod': 'روح لوحدة',
      'keys.nav': 'تنقل في القائمة',
      'keys.keys': 'اعرض القائمة دي',
      'keys.esc': 'اقفل أي نافذة',
      'a11y.palette': 'افتح لوحة الأوامر',
      'a11y.shortcuts': 'اختصارات الكيبورد'
    }
  });

  const ICON_PATHS = {
    dashboard: '<rect x="3.5" y="3.5" width="7" height="7"/><rect x="13.5" y="3.5" width="7" height="4.5"/><rect x="13.5" y="10.5" width="7" height="10"/><rect x="3.5" y="13" width="7" height="7.5"/>',
    brain: '<path d="M3.5 4.5h17v11.5h-9L6.5 20.5v-4.5h-3z"/><path d="M7.5 8.5h9"/><path d="M7.5 12h5.5"/>',
    shield: '<path d="M12 3.5l8 3v6c0 4.5-3.4 8-8 8.5-4.6-.5-8-4-8-8.5v-6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    code: '<path d="M8.5 6.5L3 12l5.5 5.5"/><path d="M15.5 6.5L21 12l-5.5 5.5"/><path d="M13.5 5l-3 14"/>',
    target: '<path d="M12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4"/><rect x="7.5" y="7.5" width="9" height="9"/><rect x="10.5" y="10.5" width="3" height="3" fill="currentColor" stroke="none"/>',
    play: '<path d="M8 4.5l11 7.5-11 7.5z"/>',
    bolt: '<path d="M13.5 2.5L5 13.5h6L9.5 21.5 19 10.5h-6z"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 5.5H4.5V7A3.5 3.5 0 0 0 8 10.5"/><path d="M16 5.5h3.5V7A3.5 3.5 0 0 1 16 10.5"/><path d="M12 13v4"/><path d="M8.5 20.5h7"/>',
    flame: '<path d="M12 2.5l4.5 6.5-2 2.5 3 3.5-5.5 6.5-5.5-6.5 3-3.5-2-2.5z"/>',
    arrow: '<path d="M4 12h14"/><path d="M13 6.5l5.5 5.5-5.5 5.5"/>',
    copy: '<rect x="8.5" y="8.5" width="12" height="12"/><path d="M15.5 4.5h-11v11"/>',
    check: '<path d="M4 12.5l5.5 5.5L20 6.5"/>',
    send: '<path d="M3.5 12L20.5 3.5 14 20.5l-3.5-7z"/><path d="M10.5 13.5L20.5 3.5"/>',
    alert: '<path d="M12 3.5l9 17H3z"/><path d="M12 9.5v5"/><path d="M12 17.5v.01"/>',
    lock: '<rect x="4" y="10.5" width="16" height="9.5"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
    reset: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 3.5V9h-5.5"/>',
    spark: '<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/>',
    external: '<path d="M14 4h6v6"/><path d="M20 4l-8.5 8.5"/><path d="M18 14v6H4V6h6"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
    close: '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>',
    keyboard: '<rect x="2.5" y="6.5" width="19" height="11"/><path d="M6 10.5h1.5M10.2 10.5h1.5M14.4 10.5h1.5M18.6 10.5H20M7.5 14.5h9"/>'
  };

  const ICON_SIZE = { copy: 14, check: 14, reset: 14, external: 14, arrow: 15, close: 12, play: 16, search: 15, keyboard: 15 };

  const ICONS = {};
  Object.keys(ICON_PATHS).forEach((name) => {
    const size = ICON_SIZE[name] || 18;
    ICONS[name] = '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">' + ICON_PATHS[name] + '</svg>';
  });

  const LOGO = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter"><path d="M12 3l7.5 4.5v9L12 21l-7.5-4.5v-9z"/><path d="M12 8.5l3.5 2v3L12 15.5l-3.5-2v-3z" fill="currentColor" stroke="none"/></svg>';

  /* ------------------------------------------------------- password engine */

  const COMMON_PASSWORDS = ['password', '123456', '12345678', 'qwerty', 'abc123', '111111', 'iloveyou', 'admin', 'welcome', 'monkey', 'letmein', 'dragon', 'football', 'master', 'sunshine', 'princess', 'password1', 'qwerty123', '123456789', 'egypt123', 'ahmed123', 'yahia123'];

  function analyzePassword(pw) {
    const checks = [
      { id: 'len', label: 'lab.check.len', pass: pw.length >= 12 },
      { id: 'lower', label: 'lab.check.lower', pass: /[a-z]/.test(pw) },
      { id: 'upper', label: 'lab.check.upper', pass: /[A-Z]/.test(pw) },
      { id: 'digit', label: 'lab.check.digit', pass: /[0-9]/.test(pw) },
      { id: 'symbol', label: 'lab.check.symbol', pass: /[^A-Za-z0-9]/.test(pw) },
      { id: 'noCommon', label: 'lab.check.common', pass: pw.length > 0 && !COMMON_PASSWORDS.some((c) => pw.toLowerCase().includes(c)) },
      { id: 'noRepeat', label: 'lab.check.repeat', pass: !/(.)\1\1/.test(pw) },
      { id: 'noSequence', label: 'lab.check.seq', pass: pw.length > 0 && !/(012|123|234|345|456|567|678|789|abc|qwe|asd|zxc)/i.test(pw) }
    ];

    let pool = 0;
    if (/[a-z]/.test(pw)) pool += 26;
    if (/[A-Z]/.test(pw)) pool += 26;
    if (/[0-9]/.test(pw)) pool += 10;
    if (/[^A-Za-z0-9]/.test(pw)) pool += 33;
    const entropy = pw.length && pool ? Math.round(pw.length * (Math.log(pool) / Math.log(2))) : 0;

    const failed = checks.filter((c) => !c.pass).length;
    let score = 0;
    if (entropy >= 30) score = 1;
    if (entropy >= 45) score = 2;
    if (entropy >= 60) score = 3;
    if (entropy >= 75) score = 4;
    if (entropy >= 95) score = 5;
    if (pw.length > 0) score = clamp(score - (failed > 2 ? 1 : 0), 0, 5);

    const labels = ['pw.vw', 'pw.vw', 'pw.w', 'pw.f', 'pw.s', 'pw.vs'];
    const guesses = Math.pow(2, entropy);
    const seconds = guesses / 1e10;
    let crack = t('crack.now');
    if (pw.length === 0) crack = t('crack.dash');
    else if (seconds > 3.15e9) crack = t('crack.centuries');
    else if (seconds > 31536000) crack = t('crack.years', { n: Math.round(seconds / 31536000).toLocaleString() });
    else if (seconds > 86400) crack = t('crack.days', { n: Math.round(seconds / 86400) });
    else if (seconds > 3600) crack = t('crack.hours', { n: Math.round(seconds / 3600) });
    else if (seconds > 60) crack = t('crack.minutes', { n: Math.round(seconds / 60) });
    else if (seconds > 1) crack = t('crack.seconds', { n: Math.round(seconds) });
    else crack = t('crack.now');

    return { score, label: t(labels[score]), entropy, crack, checks, failed };
  }

  /* ------------------------------------------------------- code highlight */

  const CPP_KEYWORDS = new Set(['int', 'double', 'char', 'bool', 'void', 'float', 'long', 'short', 'unsigned', 'const', 'return', 'if', 'else', 'for', 'while', 'do', 'break', 'continue', 'switch', 'case', 'default', 'struct', 'class', 'public', 'private', 'protected', 'new', 'delete', 'true', 'false', 'nullptr', 'using', 'namespace', 'std', 'string', 'vector', 'auto', 'static', 'template', 'typename', 'try', 'catch', 'throw', 'sizeof']);
  const CPP_TYPES = new Set(['string', 'vector', 'size_t', 'int', 'double', 'char', 'bool', 'void', 'float', 'long', 'unsigned', 'auto']);

  function highlightCpp(src) {
    const pattern = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(^[ \t]*#[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)|([^\sA-Za-z0-9_])/gm;
    let out = '';
    let match;
    let last = 0;
    while ((match = pattern.exec(src)) !== null) {
      if (match.index > last) out += esc(src.slice(last, match.index));
      const [text, comment, pre, str, num, word, op] = match;
      if (comment) out += `<span class="tk-com">${esc(text)}</span>`;
      else if (pre) out += `<span class="tk-pre">${esc(text)}</span>`;
      else if (str) out += `<span class="tk-str">${esc(text)}</span>`;
      else if (num) out += `<span class="tk-num">${esc(text)}</span>`;
      else if (word) {
        const nextChar = src[match.index + text.length] || '';
        if (CPP_KEYWORDS.has(text)) out += `<span class="tk-key">${esc(text)}</span>`;
        else if (CPP_TYPES.has(text)) out += `<span class="tk-type">${esc(text)}</span>`;
        else if (nextChar === '(') out += `<span class="tk-fn">${esc(text)}</span>`;
        else out += esc(text);
      } else if (op) out += `<span class="tk-op">${esc(text)}</span>`;
      else out += esc(text);
      last = match.index + text.length;
    }
    if (last < src.length) out += esc(src.slice(last));
    return out;
  }

  /* ------------------------------------------------------------- feedback */

  const TOAST_MAX = 4;

  function toastHost() {
    let host = $('#nx-toasts');
    if (!host) {
      host = document.createElement('div');
      host.id = 'nx-toasts';
      host.className = 'nx-toasts';
      const live = document.createElement('div');
      live.className = 'nx-sr';
      live.id = 'nx-live';
      live.setAttribute('role', 'status');
      live.setAttribute('aria-live', 'polite');
      live.setAttribute('aria-atomic', 'true');
      host.appendChild(live);
      document.body.appendChild(host);
    }
    return host;
  }

  function toast(message, icon, kind) {
    const host = toastHost();
    const live = $('#nx-live', host);
    if (live) live.textContent = message;
    const node = document.createElement('div');
    node.className = 'nx-toast' + (kind ? ' is-' + kind : '');
    node.innerHTML = '<span class="nx-toast-icon">' + (icon || ICONS.spark) + '</span>'
      + '<span class="nx-toast-text">' + esc(message) + '</span>'
      + '<button class="nx-toast-x" type="button" aria-label="' + esc(t('toast.dismiss')) + '">' + ICONS.close + '</button>'
      + '<span class="nx-toast-timer" aria-hidden="true"></span>';
    const kill = () => {
      if (!node.isConnected) return;
      node.classList.add('is-out');
      setTimeout(() => node.remove(), reduceMotion() ? 0 : 200);
    };
    const x = $('.nx-toast-x', node);
    if (x) x.addEventListener('click', kill);
    node.addEventListener('mouseenter', () => node.classList.add('is-hold'));
    node.addEventListener('mouseleave', () => node.classList.remove('is-hold'));
    host.appendChild(node);
    const items = $$('.nx-toast', host);
    if (items.length > TOAST_MAX) items.slice(0, items.length - TOAST_MAX).forEach((n) => n.remove());
    setTimeout(kill, 4200);
  }

  function copyText(text, button) {
    const done = () => {
      if (button) {
        const original = button.innerHTML;
        button.innerHTML = `${ICONS.check}<span>${esc(t('pg.copied'))}</span>`;
        setTimeout(() => { button.innerHTML = original; }, 1600);
      }
      toast(t('toast.copy.ok'), ICONS.check, 'ok');
    };
    const fallback = () => {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try { document.execCommand('copy'); done(); }
      catch (err) { toast(t('toast.copy.fail'), ICONS.alert); }
      area.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
  }

  /* -------------------------------------------------------- localisation */

  const AR_CONTENT = {
    levels: {
      Novice: 'مبتدئ',
      Initiate: 'مُبتدئ متقدم',
      Operator: 'مشغّل',
      Analyst: 'محلّل',
      Specialist: 'متخصص',
      Guardian: 'حامي',
      Architect: 'مهندس'
    },
    missions: {
      quiz: 'خلّص جولة كويز واحدة',
      phish: 'احكم على 3 إيميلات تصيد',
      password: 'جرّب 3 باسوردات',
      code: 'افتح مثالين C++',
      challenge: 'اقرا حل تحدي واحد',
      chat: 'افتح ملاحظة اتصال المساعد'
    },
    badges: {
      first: { name: 'أول مهمة', desc: 'خلّص أول مهمة' },
      quiz: { name: 'كويز 70', desc: 'اجمع 70% أو أكتر في كويز الأمن' },
      phish: { name: '5 قرارات', desc: 'احكم صح على 5 إيميلات' },
      keys: { name: '5 باسوردات', desc: 'حلّل 5 باسوردات' },
      code: { name: 'كل الأمثلة', desc: 'افتح كل أمثلة C++' },
      streak: { name: '3 أيام', desc: 'ادخل 3 أيام ورا بعض' },
      xp500: { name: '500 نقطة', desc: 'اوصل لـ 500 نقطة' },
      missions: { name: 'يوم كامل', desc: 'خلّص كل مهام يوم كامل' }
    },
    tips: [
      { title: 'استخدم عبارة، مش كلمة', text: 'أربع كلمات مش مرتبطة أقوى من "P@ssw0rd". الطول هو الحاجة اللي المهاجم مش بيقدر يختصرها.' },
      { title: 'باسورد مختلف لكل حساب', text: 'إعادة الاستخدام بتخلي تسريب واحد يفتح كل حساباتك. مدير الباسوردات بيخلي الباسوردات الفريدة عملية.' },
      { title: 'فعّل التحقق بخطوتين في كل حاجة', text: 'الإيميل و GitHub وبوابة الجامعة الأول. تطبيق المصادقة أفضل من الرسائل النصية.' },
      { title: 'بص على الدومين، مش على الشكل', text: 'الصفحة ممكن تبان مثالية وهي نسخة مقلدة. اقرا شريط العنوان حرف حرف قبل ما تكتب أي حاجة.' },
      { title: 'قف على اللينك قبل ما تدوس', text: 'على الكمبيوتر حط الماوس على اللينك تشوف الوجهة الحقيقية. على الموبايل اضغط مطوّل.' },
      { title: 'حدّث بنفسك', text: 'أغلب الهجمات الحقيقية بتستغل ثغرات اتصلحت من شهور. فعّل التحديث التلقائي.' },
      { title: 'خُد نسخة احتياطية أوفلاين', text: 'نسخة واحدة على هارد خارجي مش موصول هي الرد الحقيقي على الفدية.' },
      { title: 'خُد وقتك مع الاستعجال', text: 'كل سيناريو تصيد محتاج منك تتصرف بسرعة. الـ60 ثانية اللي بتتحقق فيها هي الدفاع كله.' }
    ],
    examples: {
      hello: { title: 'أهلاً بالعالم', blurb: 'أصغر برنامج C++ كامل: تضمين مكتبة، دالة main، وطباعة على الشاشة.', notes: ['‎#include <iostream>‎ بتجيب مكتبة الإدخال والإخراج.', 'main() هي نقطة بداية التنفيذ، وبترجع int لنظام التشغيل.', 'std::cout بتكتب على المخرج القياسي، و std::endl بتنزل سطر جديد.'] },
      types: { title: 'المتغيرات والأنواع', blurb: 'تعريف الأنواع الأساسية، وليه النوع مهم في الحساب.', notes: ['int للأعداد الصحيحة، double للكسور، char لحرف واحد.', 'std::string محتاج ‎#include <string>‎، مش نوع مدمج.', 'bool بيطبع 1 أو 0 بشكل افتراضي.'] },
      loops: { title: 'الشروط والحلقات', blurb: 'if و else مع for و while بيعملوا نفس الشغل.', notes: ['for أفضل لما تعرف عدد التكرارات.', 'while مناسب لما شرط هو اللي يحدد التوقف.', '++i و i++ بيزودوا واحد، والفرق مش مؤثر في رأس الحلقة.'] },
      functions: { title: 'الدوال والمعاملات', blurb: 'تقسيم البرنامج لأجزاء صغيرة، مع قيمة راجعة ومعامل افتراضي.', notes: ['توقيع الدالة بيحدد نوع الإرجاع والاسم وأنواع المعاملات.', 'void معناها الدالة مش بترجع حاجة.', 'تمرير std::string كـ const reference يمنع النسخ.'] },
      vectors: { title: 'المصفوفات و vectors', blurb: 'مصفوفة C ثابتة جنب std::vector بيكبر، مع حلقة على كل العناصر.', notes: ['المصفوفة الخام حجمها ثابت وقت الترجمة.', 'std::vector بتكبر لوحدها وبتعرف حجمها.', 'for (int score : scores) بتمر على كل العناصر بدون فهرس.'] },
      pointers: { title: 'المؤشرات والمراجع', blurb: 'إيه هو العنوان فعلاً، وليه المراجع غالباً أأمن، وإزاي تمرر بدون نسخ.', notes: ['& بتجيب العنوان، و * بتقرا أو تكتب القيمة اللي على العنوان.', 'المرجع (int&) اسم بديل: مفيش null ولا حساب مؤشرات.', 'استخدم المراجع للمعاملات، والمؤشرات لما "مفيش حاجة" تكون حالة صحيحة.'] },
      classes: { title: 'Structs و Classes', blurb: 'struct فيه بيانات ومُنشئ ودالة، وبعدين استخدامه من main.', notes: ['قائمة التهيئة (: name(n), ...) بتبني الأعضاء مباشرة.', 'const بعد الدالة معناها إنها مش بتعدل الكائن.', 'أعضاء struct عامة افتراضياً، وأعضاء class خاصة.'] },
      input: { title: 'قراءة المدخلات ومعالجة الأخطاء', blurb: 'cin مع حلقة، والتحقق من الحالة بعد قيمة غلط بدل الثقة في المستخدم.', notes: ['cin >> بترجع الستريم، وبتتحول لـ false لما تفشل.', 'clear() بتصفّر علم الخطأ، و ignore() بترمي الحروف الغلط.', 'التحقق من المدخلات أول عادة في البرمجة الدفاعية.'] }
    },
    challenges: {
      c1: { title: 'مجموع من 1 لـ N', prompt: 'اقرا عدد صحيح N واطبع مجموع كل الأعداد من 1 لـ N. استخدم حلقة، مش قانون.', hint: 'احتفظ بمجموع في متغير، وضيف عليه قيمة العداد كل لفة.' },
      c2: { title: 'اعكس النص', prompt: 'اقرا كلمة واطبعها بالمقلوب. جرّب بحلقة الأول قبل ما تستخدم دالة جاهزة.', hint: 'ابدأ من آخر فهرس (size() - 1) وعدّ نازل لحد 0.' },
      c3: { title: 'عُدّ الحروف المتحركة', prompt: 'احسب كام حرف متحرك (a, e, i, o, u) في سطر نص، كبير أو صغير.', hint: 'اعمل دالة مساعدة isVowel(char) وحوّل كل حرف لصغير بـ tolower().' },
      c4: { title: 'هل العدد أولي؟', prompt: 'حدد إذا كان العدد أولي. وقف الحلقة بدري: محتاج تختبر القواسم لحد الجذر التربيعي بس.', hint: 'اتعامل مع الأعداد أقل من 2 الأول، وبعدين لف من 2 طول ما i*i <= n.' },
      c5: { title: 'مقياس قوة الباسورد', prompt: 'قيّم باسورد من 0 لـ 4 حسب طوله وأنواع الحروف اللي فيه. اطبع الدرجة والتقييم.', hint: 'تتبّع أربع قيم (صغير، كبير، رقم، رمز) وضيف نقطة لكل نوع، وبعدين عدّل حسب الطول.' }
    },
    quiz: [
      { q: 'أنهي باسورد أقوى؟', options: ['Summer2026!', 'Nile#7River!Quartz', 'password123', 'Yahia2008'], why: 'الطول مع تنويع الحروف بيكسب. "Nile#7River!Quartz" طويل وغير متوقع، والباقي أنماط بيجربها المهاجم الأول.' },
      { q: 'HTTPS بيضمن إيه بالظبط؟', options: ['إن الموقع موثوق', 'إن الترافيك مشفّر أثناء النقل', 'إن الموقع مفيهوش فيروسات', 'إن بياناتك مش بتتخزن'], why: 'HTTPS بيشفّر الاتصال بين المتصفح والسيرفر. مبيقولش حاجة عن نية صاحب الموقع.' },
      { q: 'إيميل بيقول حسابك هيتقفل خلال 24 ساعة إلا لو أكدت الباسورد. ده علامة على…', options: ['إشعار أمني عادي', 'تصيد بيستخدم الاستعجال', 'تحديث برنامج', 'تنبيه جدار حماية'], why: 'الاستعجال مع طلب بيانات دخول هو جوهر التصيد. الخدمات الحقيقية مش بتطلب باسوردك في إيميل.' },
      { q: 'التحقق متعدد العوامل (MFA) بيضيف إيه؟', options: ['باسورد أطول', 'دليل هوية تاني مختلف', 'إيميل احتياطي', 'فحص أنتي فيروس'], why: 'MFA بيجمع حاجة تعرفها مع حاجة تملكها أو خاصة بيك، فسرقة الباسورد لوحدها مش كفاية.' },
      { q: 'إزاي تمنع SQL injection في فورم تسجيل الدخول؟', options: ['تهرب علامات التنصيص في JavaScript', 'تستخدم استعلامات معاملات (parameterized) على السيرفر', 'تخفي رسائل خطأ قاعدة البيانات', 'تستخدم POST بدل GET'], why: 'الاستعلامات المعاملات بتخلي مدخلات المستخدم بيانات، مش كود SQL، وده بيلغي نقطة الحقن.' },
      { q: 'إيه هي ثغرة zero-day؟', options: ['خطأ اتصلح يوم الإصدار', 'خلل المهاجمين يعرفوه قبل ما المطوّر يطلع تصليح', 'فيروس بيمسح الملفات نص الليل', 'باسورد بينتهي كل يوم'], why: 'zero-day معناها إن المدافعين عندهم صفر أيام للتصليح، فنافذة التعرض مفتوحة وقت الهجوم.' },
      { q: 'ليه الباسوردات بتتخزن كـ salted hash مش نص صريح؟', options: ['عشان قاعدة البيانات تبقى أصغر', 'عشان التسريب مايسلّمش باسوردات صالحة', 'عشان تسريع الدخول', 'لأن HTML بيطلب كده'], why: 'الهاش البطيء مع الملح بيخلي كل باسورد مسرّب مكلف في الكسر، والملح بيمنع جدول واحد يفتح الكل.' },
      { q: 'الـ VPN بيخفي إيه؟', options: ['كل حاجة عن الموقع اللي بتزوره', 'ترافيكك عن الشبكة المحلية ومزود الخدمة', 'هويتك عن السلطات', 'ملفاتك عن البرمجيات الخبيثة'], why: 'الـ VPN بينفق الترافيك بعيد عن الشبكة المحلية والـ ISP. الموقع نفسه لسه شايفك، والبرمجيات الخبيثة على جهازك مش بتتأثر.' },
      { q: 'هندسة الاجتماعية بتستهدف…', options: ['السيرفرات', 'البشر', 'الراوترات', 'جدران الحماية'], why: 'إقناع إنسان أسهل من كسر تشفير، فالمهاجم بيتنكر في شكل الدعم الفني أو المدير أو صاحب.' },
      { q: 'برمجيات الفدية (ransomware) هي برمجية…', options: ['بتشفّر ملفاتك وتطلب فلوس', 'بتسرق باسورد الواي فاي', 'بتبطّأ المتصفح', 'بتفتح إعلانات على الشاشة'], why: 'بتقفل بياناتك بالتشفير وتبيعلك المفتاح. النسخ الاحتياطية الأوفلاين هي الحل الموثوق.' },
      { q: 'صاحبك بعتلك لينك "مولّد حسابات بريميوم مجاناً". الخطر الحقيقي إيه؟', options: ['تحميل بطيء بس', 'سرقة بيانات دخول أو برمجية خبيثة في الصفحة', 'مفيش خطر، إعلانات بس', 'حظر من اللعبة بس'], why: 'صفحات الحسابات المجانية فخ معروف: بتجمع بيانات الدخول أو بتدفع مثبّت. التكلفة حسابك مش التحميل.' },
      { q: 'إيه أأمن طريقة لإعادة استخدام باسورد بين المواقع؟', options: ['ضيف اسم الموقع في الآخر', 'متعيدش استخدامه — استخدم مدير باسوردات', 'غيّر حرف لكل موقع', 'أعد استخدامه في المواقع الموثوقة بس'], why: 'تسريب واحد بيفتح كل الحسابات. مدير الباسوردات بيولّد باسورد قوي مختلف لكل موقع.' }
    ],
    phish: {
      p1: { from: 'أمان NilePay', subject: 'عاجل: حسابك هيتوقف خلال 24 ساعة', body: 'عزيزي العميل،\n\nلاحظنا نشاط غير معتاد على محفظة NilePay بتاعتك. لتجنب الإيقاف الدائم لازم تأكد هويتك خلال 24 ساعة.\n\nأكّد الآن: nilepay-verify.example/login\n\nفريق أمان NilePay', flags: [{ kind: 'red', text: 'استعجال وموعد نهائي ("24 ساعة") بيخليك تتصرف قبل ما تفكر.' }, { kind: 'red', text: 'الدومين nilepay-verify.example مش دومين الشركة الحقيقي — نسخة مشابهة.' }, { kind: 'red', text: '"عزيزي العميل" بدل اسمك: المرسل مش عارف انت مين.' }] },
      p2: { from: 'شحن SwiftBox', subject: 'الشحنة موقوفة — ادفع رسوم جمركية 25 جنيه', body: 'شحنتك SB-4471 موقوفة في المخزن. مطلوب رسوم جمركية 25 جنيه قبل التسليم.\n\nادفع هنا: swiftbox-fees.example/pay\n\nلو الدفع متمش خلال 48 ساعة الشحنة هترجع للمرسل.', flags: [{ kind: 'red', text: 'بيطلب منك تدفع من خلال لينك في الرسالة بدل تطبيق الشحن الرسمي.' }, { kind: 'red', text: 'مبلغ صغير بيخلي الطلب يبان غير مؤذي ويستاهل الضغط.' }, { kind: 'red', text: 'دومين اللينك مش تابع لشركة الشحن.' }] },
      p3: { from: 'بوابة جامعة النيل', subject: 'جدول امتحانات الترم ات publiش', body: 'مرحباً،\n\nجدول امتحانات الترم متاح الآن على بوابة الطالب. سجّل الدخول على portal.nile-univ.example بحسابك الطلابي المعتاد تشوف لجنتك ووقتك.\n\nرسالة تلقائية، متردش عليها.', flags: [{ kind: 'green', text: 'اللينك بيوصل لدومين البوابة اللي الجامعة فعلاً بتستخدمه.' }, { kind: 'green', text: 'مفيش طلب باسورد أو كارت أو كود في الرسالة نفسها.' }, { kind: 'green', text: 'مفيش موعد نهائي مصطنع ولا تهديد.' }] },
      p4: { from: 'GitHub', subject: 'تسجيل دخول جديد من Chrome على Windows', body: 'أهلاً،\n\nتم رصد تسجيل دخول جديد لحسابك من Chrome على Windows.\n\nلو ده انت، مش مطلوب منك أي حاجة. لو مش انت، راجع الجلسات على github.example/settings/sessions وغيّر باسوردك.', flags: [{ kind: 'green', text: 'إشعارات الأمان زي دي بتطلب منك تفتح الموقع بنفسك، مش تسجل دخول من الإيميل.' }, { kind: 'green', text: 'بتقول "مش مطلوب منك أي حاجة" لو النشاط بتاعك.' }, { kind: 'green', text: 'مفيش مرفقات ولا طلب بيانات دخول.' }] },
      p5: { from: 'إدارة الموارد البشرية', subject: 'تمت الموافقة على زيادة الراتب — افتح النموذج المرفق', body: 'مبروك،\n\nتمت الموافقة على زيادة راتبك. من فضلك افتح النموذج المرفق لتأكيد بياناتك البنكية عشان المبلغ الجديد يتنفذ.\n\nالمرفق: salary_update_2027.pdf.exe', flags: [{ kind: 'red', text: 'المرفق بامتداد مزدوج (.pdf.exe): ده ملف تنفيذي بيتنكر في شكل PDF.' }, { kind: 'red', text: 'بيطلب بيانات بنكية، والموارد البشرية عمرها ما بتجمعها في مرفق إيميل.' }, { kind: 'red', text: 'خبر حلو مع موعد نهائي = طعم: الفرحة بتقلل حذرك.' }] },
      p6: { from: 'خدمات المكتبة', subject: 'تذكير: الكتاب المستعار مستحق يوم الجمعة', body: 'مرحباً،\n\nتذكير إن كتاب "Introduction to Algorithms" مستحق يوم الجمعة. تقدر تجدده مرة واحدة من حسابك على library.nile-univ.example.\n\nخدمات المكتبة', flags: [{ kind: 'green', text: 'دومين المرسل مطابق لمكتبة الجامعة.' }, { kind: 'green', text: 'مش بيطلب أي حاجة حساسة، بس تجديد انت اللي بدأته بالاستعارة.' }, { kind: 'green', text: 'تقدر تتحقق منه بنفسك بفتح موقع المكتبة مباشرة.' }] }
    }
  };

  function levelLabel(level) {
    if (level === 'Beginner') return t('lvl.beginner');
    if (level === 'Intermediate') return t('lvl.intermediate');
    if (level === 'Advanced') return t('lvl.advanced');
    return level;
  }

  function levelName(name) {
    return isArabic() && AR_CONTENT.levels[name] ? AR_CONTENT.levels[name] : name;
  }

  function quizItems() {
    return QUIZ.map((q, i) => (isArabic() && AR_CONTENT.quiz[i] ? Object.assign({}, q, AR_CONTENT.quiz[i]) : q));
  }

  function phishItems() {
    return PHISH.map((p) => {
      const ar = isArabic() ? AR_CONTENT.phish[p.id] : null;
      return ar ? Object.assign({}, p, ar) : p;
    });
  }

  function tipItems() {
    return isArabic() ? AR_CONTENT.tips : TIPS;
  }

  function badgeItems() {
    return BADGES.map((b) => {
      const ar = isArabic() ? AR_CONTENT.badges[b.id] : null;
      return ar ? Object.assign({}, b, ar) : b;
    });
  }

  function exampleItems() {
    return EXAMPLES.map((ex) => {
      const ar = isArabic() ? AR_CONTENT.examples[ex.id] : null;
      return ar ? Object.assign({}, ex, ar) : ex;
    });
  }

  function challengeItems() {
    return CHALLENGES.map((ch) => {
      const ar = isArabic() ? AR_CONTENT.challenges[ch.id] : null;
      return ar ? Object.assign({}, ch, ar) : ch;
    });
  }

  function missionLabel(id, fallback) {
    return isArabic() && AR_CONTENT.missions[id] ? AR_CONTENT.missions[id] : fallback;
  }

  function missionItems() {
    return missionsForToday().map((m) => Object.assign({}, m, {
      label: isArabic() && AR_CONTENT.missions[m.id] ? AR_CONTENT.missions[m.id] : m.label
    }));
  }

  /* ------------------------------------------------------- progress model */

  function pushActivity(text, kind, arText) {
    state.activity.unshift({ ts: Date.now(), text, ar: arText || '', kind: kind || 'cyan' });
    state.activity = state.activity.slice(0, 40);
    save();
  }

  function addXp(amount, reason, quiet) {
    const before = levelInfo(state.xp);
    state.xp += amount;
    const dayKey = todayKey();
    state.xpLog[dayKey] = (state.xpLog[dayKey] || 0) + amount;
    const after = levelInfo(state.xp);
    if (reason) pushActivity(t('act.xp', { reason, n: amount }), 'purple', t('act.xp', { reason, n: amount }));
    if (!quiet) toast(t('toast.xp', { n: amount }), ICONS.bolt, 'ok');
    if (after.index > before.index) {
      toast(t('toast.levelup', { name: levelName(after.name) }), ICONS.trophy, 'ok');
      pushActivity(`Reached level ${after.name}`, 'ok', t('act.level', { name: levelName(after.name) }));
    }
    checkBadges();
    save();
    refreshChrome();
  }

  function earnBadge(id) {
    if (state.badges[id]) return;
    const badge = BADGES.find((b) => b.id === id);
    if (!badge) return;
    state.badges[id] = Date.now();
    const shown = isArabic() && AR_CONTENT.badges[id] ? AR_CONTENT.badges[id].name : badge.name;
    toast(t('toast.badge', { name: shown }), ICONS.trophy, 'ok');
    pushActivity(`Unlocked the "${badge.name}" badge`, 'ok', t('act.badge', { name: shown }));
    save();
  }

  function checkBadges() {
    BADGES.forEach((badge) => {
      if (state.badges[badge.id]) return;
      let ok = false;
      try { ok = badge.check(); } catch (err) { ok = false; }
      if (ok) earnBadge(badge.id);
    });
  }

  function completeMission(id) {
    const m = missionsState();
    const mission = missionsForToday().find((x) => x.id === id);
    if (!mission || m.done[id]) return;
    m.done[id] = Date.now();
    save();
    addXp(mission.xp, t('act.mission', { label: missionLabel(mission.id, mission.label) }), true);
    toast(t('toast.mission', { n: mission.xp }), ICONS.check, 'ok');
    refreshChrome();
    if (route === 'missions') render();
  }

  function trackCounter(key, amount) {
    state.counters[key] = (state.counters[key] || 0) + (amount || 1);
    save();
    const m = missionsState();
    if (key === 'passwordChecks' && state.counters.passwordChecks >= 3 && !m.done.password) completeMission('password');
    if (key === 'phishingAnswered' && state.counters.phishingAnswered >= 3 && !m.done.phish) completeMission('phish');
    if (key === 'quizRuns' && !m.done.quiz) completeMission('quiz');
    if (key === 'chatOpened' && !m.done.chat) completeMission('chat');
    checkBadges();
  }

  function markExample(id) {
    if (!state.counters.examplesOpened.includes(id)) {
      state.counters.examplesOpened.push(id);
      save();
      if (state.counters.examplesOpened.length >= 2) {
        const m = missionsState();
        if (!m.done.code) completeMission('code');
      }
      checkBadges();
    }
  }

  function markChallenge(id) {
    if (!state.counters.challengesViewed.includes(id)) {
      state.counters.challengesViewed.push(id);
      save();
      const m = missionsState();
      if (!m.done.challenge) completeMission('challenge');
      checkBadges();
    }
  }

  function touchStreak() {
    const today = todayKey();
    if (state.streak.last === today) return;
    if (!state.streak.last) {
      state.streak = { count: 1, last: today };
    } else {
      const gap = daysBetween(state.streak.last, today);
      state.streak = { count: gap === 1 ? state.streak.count + 1 : 1, last: today };
    }
    save();
    checkBadges();
  }

  function moduleProgress() {
    const quiz = clamp(state.quiz.best, 0, 100);
    const phishTotal = state.counters.phishingAnswered || 0;
    const phish = phishTotal ? Math.round((state.counters.phishingCorrect / phishTotal) * 100) : 0;
    const code = Math.round((state.counters.examplesOpened.length / EXAMPLES.length) * 100);
    const missions = missionsForToday();
    const done = missions.filter((m) => state.missions.done[m.id]).length;
    return {
      quiz,
      phish,
      phishTotal,
      code,
      missionsPct: Math.round((done / missions.length) * 100),
      missionsDone: done,
      missionsTotal: missions.length
    };
  }

  /* ------------------------------------------------------------- charts */

  function reduceMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function last7Days() {
    const out = [];
    const now = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      out.push(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i));
    }
    return out;
  }

  function xpSeries() {
    return last7Days().map((d) => state.xpLog[todayKey(d)] || 0);
  }

  function quizSeries() {
    return (state.quiz.history || []).slice(-7);
  }

  function sparklineSvg(values) {
    const w = 140; const h = 36; const pad = 3;
    const max = Math.max(1, Math.max.apply(null, values));
    const step = values.length > 1 ? (w - pad * 2) / (values.length - 1) : 0;
    const pts = values.map((v, i) => [pad + i * step, h - pad - (v / max) * (h - pad * 2)]);
    const line = pts.map((pt, i) => (i ? 'L' : 'M') + pt[0].toFixed(1) + ' ' + pt[1].toFixed(1)).join(' ');
    const area = line + ' L' + pts[pts.length - 1][0].toFixed(1) + ' ' + h + ' L' + pts[0][0].toFixed(1) + ' ' + h + ' Z';
    const last = pts[pts.length - 1];
    return '<svg class="nx-spark-svg" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">'
      + '<path d="' + area + '" fill="rgba(214,255,60,.09)"/>'
      + '<path d="' + line + '" fill="none" stroke="var(--acid)" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>'
      + '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="2.2" fill="var(--acid)"/>'
      + '</svg>';
  }

  function barsSvg(values) {
    const w = 140; const h = 36; const gap = 4;
    const n = Math.max(values.length, 1);
    const bw = (w - gap * (n - 1)) / n;
    const rects = values.map((v, i) => {
      const bh = Math.max(2, (clamp(v, 0, 100) / 100) * (h - 2));
      const fill = v >= 70 ? 'var(--acid)' : (v >= 40 ? '#8a9a3c' : '#3c3c33');
      return '<rect x="' + (i * (bw + gap)).toFixed(1) + '" y="' + (h - bh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" fill="' + fill + '"/>';
    }).join('');
    return '<svg class="nx-bars-svg" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' + rects + '</svg>';
  }

  function donutSvg(pct) {
    const r = 26; const c = 2 * Math.PI * r;
    const off = c * (1 - clamp(pct, 0, 100) / 100);
    return '<svg class="nx-donut-svg" viewBox="0 0 64 64" aria-hidden="true">'
      + '<circle cx="32" cy="32" r="' + r + '" fill="none" stroke="#232320" stroke-width="6"/>'
      + '<circle cx="32" cy="32" r="' + r + '" fill="none" stroke="var(--acid)" stroke-width="6" stroke-linecap="butt" '
      + 'stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 32 32)"/>'
      + '</svg>';
  }

  function streakStripHtml() {
    const letters = isArabic()
      ? ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س']
      : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const count = Math.max(0, Math.min(7, Number(state.streak && state.streak.count) || 0));
    const lit = {};
    if (count > 0) {
      const anchor = (state.streak && state.streak.last) || todayKey();
      const parts = String(anchor).split('-').map(Number);
      for (let i = 0; i < count; i += 1) {
        lit[todayKey(new Date(parts[0], parts[1] - 1, parts[2] - i))] = true;
      }
    }
    const cells = last7Days().map((d) => {
      const key = todayKey(d);
      const on = !!lit[key];
      const today = key === todayKey();
      return '<span class="nx-strip-cell' + (on ? ' is-on' : '') + (today ? ' is-today' : '') + '">'
        + '<b>' + letters[d.getDay()] + '</b></span>';
    }).join('');
    return '<div class="nx-strip">' + cells + '</div>';
  }

  function animateNumbers(root) {
    if (reduceMotion()) return;
    $$('[data-count]', root).forEach((el) => {
      const to = Number(el.getAttribute('data-count')) || 0;
      if (!to) { el.textContent = '0'; return; }
      const start = performance.now();
      const dur = 480;
      const tick = (now) => {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = String(Math.round(to * eased));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  function skeletonHtml() {
    return '<div class="nx-skeleton" aria-hidden="true">'
      + '<div class="nx-sk-line is-lg"></div><div class="nx-sk-line is-md"></div>'
      + '<div class="nx-sk-grid"><div class="nx-sk-card"></div><div class="nx-sk-card"></div>'
      + '<div class="nx-sk-card"></div><div class="nx-sk-card"></div></div>'
      + '<div class="nx-sk-block"></div></div>';
  }

  function viewErrorHtml() {
    return '<div class="nx-error" role="alert">'
      + '<div class="nx-error-mark">' + ICONS.alert + '</div>'
      + '<h2 class="nx-error-title">' + esc(t('err.title')) + '</h2>'
      + '<p class="nx-error-sub">' + esc(t('err.sub')) + '</p>'
      + '<button class="nx-btn" type="button" data-retry>' + esc(t('err.retry')) + '</button>'
      + '</div>';
  }

  /* ----------------------------------------------------------- app shell */

  const NAV_LABELS = {
    dashboard: 'nav.dashboard',
    assistant: 'nav.assistant',
    lab: 'nav.lab',
    playground: 'nav.playground',
    missions: 'nav.missions'
  };

  const NAV = [
    { id: 'dashboard', label: 'Overview', icon: 'dashboard' },
    { id: 'assistant', label: 'Assistant', icon: 'brain' },
    { id: 'lab', label: 'Cyber lab', icon: 'shield' },
    { id: 'playground', label: 'Playground', icon: 'code' },
    { id: 'missions', label: 'Missions', icon: 'target' }
  ];

  addStrings({
    en: {
      'ai.name': 'NEUROX Assistant',
      'ai.s1': 'How does a phishing attack work?',
      'ai.s2': 'What is a zero-day?',
      'ai.s3': 'Where do I start with C++?',
      'ai.s4': 'Why is my password weak?',
      'ai.sub': 'A chat that posts to the provider you choose, with your key. No key, no answer: it says so instead of making one up.',
      'ai.chip.on': 'key saved',
      'ai.chip.off': 'no key',
      'ai.banner.on': 'Requests go from this browser to {provider}. A bad key, a spent quota or a dropped connection prints the provider error in the chat.',
      'ai.banner.onlead': 'Connected.',
      'ai.banner.offlead': 'Nothing connected.',
      'ai.banner.off': "Paste your own API key in Connection below. It is saved only in this browser's local storage, never in the site's files, and it is sent only to the provider you pick.",
      'ai.status.on': '{provider} · your key',
      'ai.status.off': 'no key · demo mode',
      'ai.offline': 'offline',
      'ai.clear': 'clear',
      'ai.placeholder.on': 'Ask something…',
      'ai.placeholder.off': 'Add a key to switch the assistant on…',
      'ai.empty': 'No messages. With a key saved, replies come from the model.',
      'ai.settings': 'Connection',
      'ai.settings.sub': 'your key, your quota',
      'ai.ready': 'ready',
      'ai.emptyfield': 'empty',
      'ai.provider': 'Provider',
      'ai.key': 'API key',
      'ai.key.placeholder': 'paste key',
      'ai.show': 'show',
      'ai.hide': 'hide',
      'ai.model': 'Model',
      'ai.endpoint': 'Endpoint',
      'ai.endpoint.hint': 'Editable, so a proxy or another region works without touching the code.',
      'ai.key.saved': 'Stored in this browser only.',
      'ai.save': 'Save',
      'ai.check': 'Check key',
      'ai.remove': 'Remove key',
      'ai.wiring': 'How the key travels',
      'ai.wiring.sub': 'no key ships with this site',
      'ai.w1': 'the visitor types the key',
      'ai.w2': "It lives in this browser's local storage, not in index.html or app.js",
      'ai.w3': 'the browser calls the provider and prints the reply',
      'ai.w4': "Bad key, quota and network failures show the provider's own error",
      'ai.w5': 'every other visitor uses their own key and quota',
      'ai.why': 'The page is static, so a key written into the source would be readable by every visitor. That is what the field is for: the key stays on the device that typed it.',
      'ai.demo': 'No key is saved in this browser, so the assistant is off.\n\nOpen "Connection" under the chat, pick a provider (Gemini is free to start), paste a key and press Save. The key stays in this browser and is never written into the site files.\n\nThe rest of NEUROX works without a key: password meter, phishing set, quiz, C++ examples, missions.',
      'ai.toast.nokey': 'Add a key first',
      'ai.toast.openai': 'Send a message to test this key',
      'ai.toast.switched': 'Key works — model set to {model}',
      'ai.toast.works': 'Key works — {n} models available',
      'ai.toast.unreachable': 'Gemini did not answer. Check the connection and the endpoint.',
      'ai.toast.saved': 'Saved — assistant on',
      'ai.toast.savedplain': 'Saved',
      'ai.toast.removed': 'Key removed from this browser',
      'ai.toast.cleared': 'Chat cleared',
      'ai.netfail': 'The request never reached the provider: network, a browser block, or a wrong endpoint. Check both and try again.',
      'ai.exchange': 'Assistant exchange',
      'lab.sub': 'Runs in the browser: measure a password, judge six fake emails, answer twelve questions.',
      'lab.sandbox': 'local sandbox',
      'lab.tab.password': 'Password',
      'lab.tab.phishing': 'Phishing',
      'lab.tab.quiz': 'Quiz',
      'lab.tab.tips': 'Habits',
      'lab.pw.label': 'Test a password',
      'lab.pw.placeholder': 'type anything, it stays on this page',
      'lab.pw.hint': 'The check runs in JavaScript on this device. Nothing is sent.',
      'lab.pw.waiting': 'waiting for input',
      'lab.pw.bits': '{n} bits',
      'lab.pw.entropy': 'Estimated entropy',
      'lab.pw.crack': 'Offline crack time at 10B guesses/s',
      'lab.pw.pool': 'Pool',
      'lab.pw.length': 'Length',
      'lab.pw.checks': 'Checks',
      'lab.pw.start': 'Type to see the score, the checks and a crack-time estimate.',
      'lab.pw.strong': 'Strong. Put it in a password manager and do not reuse it.',
      'lab.pw.gaps': 'Too many gaps. Length buys the most: three or four unrelated words plus a symbol beats a short scramble.',
      'lab.pw.almost': 'Close. Add length first, then the missing character types, and stay away from names, dates and keyboard runs.',
      'lab.check.len': '12 characters or more',
      'lab.check.lower': 'Lowercase letter',
      'lab.check.upper': 'Uppercase letter',
      'lab.check.digit': 'Number',
      'lab.check.symbol': 'Symbol',
      'lab.check.common': 'Not a common password',
      'lab.check.repeat': 'No 3 repeated characters',
      'lab.check.seq': 'No keyboard or number run',
      'lab.ph.title': 'Phishing or not?',
      'lab.ph.meta': 'Email {a} of {b} · senders are fictional',
      'lab.ph.correct': 'Right so far: {n}',
      'lab.ph.verdict.phish': 'Phishing',
      'lab.ph.verdict.safe': 'Safe',
      'lab.ph.right': 'Right.',
      'lab.ph.wrong': 'Not this one.',
      'lab.ph.isphish': 'This email is a phishing attempt.',
      'lab.ph.issafe': 'This email is legitimate.',
      'lab.ph.reason': 'Why:',
      'lab.ph.next': 'Next email',
      'lab.ph.restart': 'Start over',
      'lab.quiz.title': 'Cyber quiz',
      'lab.quiz.sub': '{n} questions on passwords, phishing, malware and how attacks work. Every answer comes with the reasoning.',
      'lab.quiz.start': 'Start',
      'lab.quiz.best': 'Best: {n}%',
      'lab.quiz.qs': 'questions',
      'lab.quiz.bestlbl': 'best score',
      'lab.quiz.q': 'Question {a}/{b}',
      'lab.quiz.score': 'Score: {n}',
      'lab.quiz.pct': '{n}%',
      'lab.quiz.right': 'Right.',
      'lab.quiz.wrong': 'Not this one.',
      'lab.quiz.next': 'Next',
      'lab.quiz.result': 'Result',
      'lab.quiz.done': 'Run finished',
      'lab.quiz.summary': '{a}/{b} correct · best {c}%',
      'lab.quiz.pass': 'Passed. The phishing set is the next thing worth doing: the pattern matters more than the definition.',
      'lab.quiz.fail': 'Under 70%. Read the explanation on each miss, then run it again. Questions shuffle every run.',
      'lab.quiz.again': 'Run again',
      'lab.quiz.back': 'Back to the lab',
      'lab.tips.title': 'Eight habits',
      'lab.tips.sub': 'Short, and each one closes a real door.',
      'nav.workspace': 'Index',
      'nav.dashboard': 'Overview',
      'nav.assistant': 'Assistant',
      'nav.lab': 'Cyber lab',
      'nav.playground': 'Playground',
      'nav.missions': 'Missions',
      'brand.tagline': 'local workspace',
      'side.saved': 'Saved in this browser.',
      'side.preview': 'Preview: nothing is saved here.',
      'level.level': 'Level {n}',
      'level.to': '{n} to {name}',
      'level.max': 'Top level',
      'level.xp': '{n} XP',
      'foot.left': 'static build / html + css + js',
      'foot.right': 'no data leaves this browser',
      'dash.eyebrow': '{date}',
      'dash.title': 'everything below runs on this device.',
      'dash.sub': 'Four tools on one page: a chat that calls the model with your own key, a password and phishing lab, a C++ reference, and daily missions. State stays in this browser.',
      'dash.cta1': 'Cyber lab',
      'dash.cta2': 'C++ playground',
      'chip.level': 'Level {n} · {name}',
      'chip.streak': '{n} day streak',
      'chip.badges': '{a} / {b} badges',
      'chip.missions': '{a} missions today',
      'stat.xp': 'XP total',
      'stat.quiz': 'Quiz best',
      'stat.examples': 'C++ examples',
      'stat.streak': 'Streak',
      'stat.runs': '{n} runs',
      'stat.passed': 'passed',
      'stat.target': 'target 70%',
      'stat.explored': 'opened',
      'stat.left': '{n} left',
      'stat.alive': 'keep it going',
      'stat.active': 'active today',
      'stat.train': 'train today',
      'stat.max': 'max',
      'prog.title': 'Progress',
      'prog.sub': 'counted from finished work',
      'prog.live': 'live',
      'prog.quiz': 'Cyber quiz',
      'prog.phish': 'Phishing answers right',
      'prog.code': 'C++ examples opened',
      'prog.missions': "Today's missions",
      'act.title': 'Activity',
      'act.sub': 'last actions on this device',
      'act.viewall': 'all',
      'act.empty': 'Nothing yet. Finish a mission or a quiz run.',
      'mod.title': 'Tools',
      'mod.waiting': '{n} missions open',
      'mod.assistant.name': 'Assistant',
      'mod.assistant.desc': 'Chat that posts to the provider you pick, with your key.',
      'mod.assistant.cta': 'open',
      'mod.lab.name': 'Cyber lab',
      'mod.lab.desc': 'Password meter, phishing set, quiz.',
      'mod.lab.cta': 'open',
      'mod.playground.name': 'Playground',
      'mod.playground.desc': 'C++ examples with notes and copy.',
      'mod.playground.cta': 'open',
      'mod.missions.name': 'Missions',
      'mod.missions.desc': 'Daily missions, XP, badges.',
      'mod.missions.cta': 'open'
    },
    ar: {
      'ai.name': 'مساعد NEUROX',
      'ai.s1': 'هجوم التصيد بيحصل إزاي؟',
      'ai.s2': 'الثغرة zero-day يعني إيه؟',
      'ai.s3': 'أبدأ C++ منين؟',
      'ai.s4': 'ليه الباسورد بتاعي ضعيف؟',
      'ai.sub': 'شات بيبعت للمزوّد اللي تختاره بمفتاحك. من غير مفتاح مفيش رد: بيقولك كده بدل ما يخترع.',
      'ai.chip.on': 'المفتاح محفوظ',
      'ai.chip.off': 'مفيش مفتاح',
      'ai.banner.on': 'الطلبات بتروح من المتصفح ده لـ {provider}. مفتاح غلط أو كوتا خلصت أو شبكة وقعت، خطأ المزوّد نفسه بيظهر في الشات.',
      'ai.banner.onlead': 'متوصل.',
      'ai.banner.offlead': 'مفيش اتصال.',
      'ai.banner.off': 'حط مفتاح API بتاعك في الاتصال تحت. بيتحفظ في تخزين المتصفح ده بس، مش في ملفات الموقع، وبيتبعت للمزوّد اللي تختاره بس.',
      'ai.status.on': '{provider} · بمفتاحك',
      'ai.status.off': 'مفيش مفتاح · وضع العرض',
      'ai.offline': 'أوفلاين',
      'ai.clear': 'مسح',
      'ai.placeholder.on': 'اسأل أي حاجة…',
      'ai.placeholder.off': 'حط مفتاح عشان المساعد يشتغل…',
      'ai.empty': 'مفيش رسايل. لما يكون فيه مفتاح، الرد بيجي من الموديل.',
      'ai.settings': 'الاتصال',
      'ai.settings.sub': 'مفتاحك، كوتتك',
      'ai.ready': 'جاهز',
      'ai.emptyfield': 'فاضي',
      'ai.provider': 'المزوّد',
      'ai.key': 'مفتاح API',
      'ai.key.placeholder': 'الصق المفتاح',
      'ai.show': 'إظهار',
      'ai.hide': 'إخفاء',
      'ai.model': 'الموديل',
      'ai.endpoint': 'الـ Endpoint',
      'ai.endpoint.hint': 'قابل للتعديل، فبروكسي أو منطقة تانية تشتغل من غير ما تلمس الكود.',
      'ai.key.saved': 'محفوظ في المتصفح ده بس.',
      'ai.save': 'حفظ',
      'ai.check': 'اختبر المفتاح',
      'ai.remove': 'شيل المفتاح',
      'ai.wiring': 'المفتاح بيمشي إزاي',
      'ai.wiring.sub': 'مفيش مفتاح جاي مع الموقع',
      'ai.w1': 'الزائر بيكتب المفتاح',
      'ai.w2': 'بيتخزن في تخزين المتصفح، مش في index.html ولا app.js',
      'ai.w3': 'المتصفح بينادي المزوّد وبيعرض الرد',
      'ai.w4': 'المفتاح الغلط والكوتا والشبكة بيعرضوا خطأ المزوّد نفسه',
      'ai.w5': 'أي زائر تاني بيستخدم مفتاحه وكوتته',
      'ai.why': 'الصفحة ثابتة، فأي مفتاح مكتوب في الكود يبقى مقروء لأي زائر. عشان كده الخانة موجودة: المفتاح بيفضل على الجهاز اللي كتبه.',
      'ai.demo': 'المساعد مقفول لأن مفيش مفتاح محفوظ في المتصفح ده.\n\nافتح "الاتصال" تحت الشات، اختار مزوّد (Gemini مجاني للبداية)، الصق المفتاح واضغط حفظ. المفتاح بيفضل في المتصفح ومش بيتكتب في ملفات الموقع.\n\nوكل حاجة تانية في NEUROX شغالة فعلاً بدون مفتاح: الباسورد، التصيد، الكويز، أمثلة C++ والمهام.',
      'ai.toast.nokey': 'حط مفتاح الأول',
      'ai.toast.openai': 'ابعت رسالة عشان تختبر المفتاح ده',
      'ai.toast.switched': 'المفتاح شغال — الموديل بقى {model}',
      'ai.toast.works': 'المفتاح شغال — {n} موديل متاح',
      'ai.toast.unreachable': 'Gemini مردّش. اتأكد من الشبكة والرابط.',
      'ai.toast.saved': 'اتحفظ — المساعد شغال',
      'ai.toast.savedplain': 'اتحفظ',
      'ai.toast.removed': 'المفتاح اتشال من المتصفح ده',
      'ai.toast.cleared': 'الشات اتمسح',
      'ai.netfail': 'الطلب عمره ما وصل للمزوّد: شبكة، أو حجب من المتصفح، أو endpoint غلط. اتأكد من الاتنين وجرّب تاني.',
      'ai.exchange': 'محادثة مع المساعد',
      'lab.sub': 'بيشتغل في المتصفح: قيس باسورد، احكم على 6 إيميلات وهمية، جاوب 12 سؤال.',
      'lab.sandbox': 'بيئة محلية',
      'lab.tab.password': 'الباسورد',
      'lab.tab.phishing': 'التصيد',
      'lab.tab.quiz': 'الكويز',
      'lab.tab.tips': 'العادات',
      'lab.pw.label': 'اختبر باسورد',
      'lab.pw.placeholder': 'اكتب أي حاجة، بتفضل على الصفحة دي',
      'lab.pw.hint': 'الفحص بيحصل بـ JavaScript على الجهاز ده. مفيش حاجة بتتبعت.',
      'lab.pw.waiting': 'مستني إدخال',
      'lab.pw.bits': '{n} بت',
      'lab.pw.entropy': 'الإنتروبيا التقديرية',
      'lab.pw.crack': 'زمن الكسر أوفلاين بـ 10 مليار تخمين/ث',
      'lab.pw.pool': 'المجموعة',
      'lab.pw.length': 'الطول',
      'lab.pw.checks': 'الفحوصات',
      'lab.pw.start': 'اكتب عشان تشوف الدرجة والفحوصات وتقدير زمن الكسر.',
      'lab.pw.strong': 'قوي. حطه في مدير باسوردات ومتعيدوش.',
      'lab.pw.gaps': 'نواقص كتير. الطول بيكسب أكتر: تلات أو أربع كلمات مش مرتبطة مع رمز أقوى من خلطة قصيرة.',
      'lab.pw.almost': 'قربت. زوّد الطول الأول، بعدين أنواع الحروف الناقصة، وابعد عن الأسماء والتواريخ وتسلسل الكيبورد.',
      'lab.check.len': '12 حرف أو أكتر',
      'lab.check.lower': 'حروف صغيرة',
      'lab.check.upper': 'حروف كبيرة',
      'lab.check.digit': 'رقم',
      'lab.check.symbol': 'رمز',
      'lab.check.common': 'مش باسورد شائع',
      'lab.check.repeat': 'مفيش 3 حروف مكررة',
      'lab.check.seq': 'مفيش تسلسل كيبورد أو أرقام',
      'lab.ph.title': 'تصيد ولا لأ؟',
      'lab.ph.meta': 'إيميل {a} من {b} · المرسلين أمثلة وهمية',
      'lab.ph.correct': 'صح لحد الآن: {n}',
      'lab.ph.verdict.phish': 'تصيد',
      'lab.ph.verdict.safe': 'سليم',
      'lab.ph.right': 'صح.',
      'lab.ph.wrong': 'مش دي.',
      'lab.ph.isphish': 'الإيميل ده محاولة تصيد.',
      'lab.ph.issafe': 'الإيميل ده سليم.',
      'lab.ph.reason': 'السبب:',
      'lab.ph.next': 'الإيميل اللي بعده',
      'lab.ph.restart': 'من الأول',
      'lab.quiz.title': 'كويز الأمن',
      'lab.quiz.sub': '{n} سؤال عن الباسوردات والتصيد والبرمجيات الخبيثة وإزاي الهجمات بتحصل. كل إجابة معاها السبب.',
      'lab.quiz.start': 'ابدأ',
      'lab.quiz.best': 'أعلى نتيجة: {n}%',
      'lab.quiz.qs': 'سؤال',
      'lab.quiz.bestlbl': 'أفضل نتيجة',
      'lab.quiz.q': 'سؤال {a}/{b}',
      'lab.quiz.score': 'النتيجة: {n}',
      'lab.quiz.pct': '{n}%',
      'lab.quiz.right': 'صح.',
      'lab.quiz.wrong': 'مش دي.',
      'lab.quiz.next': 'السؤال اللي بعده',
      'lab.quiz.result': 'النتيجة',
      'lab.quiz.done': 'الجولة خلصت',
      'lab.quiz.summary': '{a}/{b} صح · أعلى {c}%',
      'lab.quiz.pass': 'نجحت. الخطوة اللي بعدها محاكي التصيد: النمط أهم من التعريف.',
      'lab.quiz.fail': 'أقل من 70%. اقرا التفسير في كل سؤال غلطت فيه وجرّب تاني. الأسئلة بتتخلط كل جولة.',
      'lab.quiz.again': 'جولة تانية',
      'lab.quiz.back': 'رجوع للمعمل',
      'lab.tips.title': 'تمانية عادات',
      'lab.tips.sub': 'قصيرة، وكل واحدة بتقفل باب حقيقي.',
      'greet.late': 'لسه صاحي', 'greet.morning': 'صباح الخير', 'greet.afternoon': 'مساء الخير', 'greet.evening': 'مساء الخير', 'greet.night': 'جلسة آخر الليل',
      'nav.workspace': 'الفهرس',
      'nav.dashboard': 'نظرة عامة',
      'nav.assistant': 'المساعد',
      'nav.lab': 'معمل الأمن',
      'nav.playground': 'ملعب C++',
      'nav.missions': 'المهام',
      'brand.tagline': 'مساحة عمل محلية',
      'side.saved': 'محفوظ في المتصفح ده.',
      'side.preview': 'معاينة: مفيش حفظ هنا.',
      'level.level': 'المستوى {n}',
      'level.to': '{n} للوصول إلى {name}',
      'level.max': 'أعلى مستوى',
      'level.xp': '{n} نقطة',
      'foot.left': 'نسخة ثابتة / html + css + js',
      'foot.right': 'مفيش بيانات بتسيب المتصفح ده',
      'dash.eyebrow': '{date}',
      'dash.title': 'كل حاجة تحت شغالة على الجهاز ده.',
      'dash.sub': 'أربع أدوات في صفحة واحدة: شات بينادي الموديل بمفتاحك، معمل باسورد وتصيد، مرجع C++، ومهام يومية. الحالة بتتحفظ في المتصفح ده.',
      'dash.cta1': 'معمل الأمن',
      'dash.cta2': 'ملعب C++',
      'chip.level': 'المستوى {n} · {name}',
      'chip.streak': '{n} يوم متواصل',
      'chip.badges': '{a} / {b} شارة',
      'chip.missions': '{a} مهمة النهاردة',
      'stat.xp': 'إجمالي النقاط',
      'stat.quiz': 'أعلى نتيجة',
      'stat.examples': 'أمثلة C++',
      'stat.streak': 'أيام متواصلة',
      'stat.runs': '{n} محاولة',
      'stat.passed': 'نجحت',
      'stat.target': 'الهدف 70%',
      'stat.explored': 'اتفتحت',
      'stat.left': 'فاضل {n}',
      'stat.alive': 'خلّيها ماشية',
      'stat.active': 'نشط النهاردة',
      'stat.train': 'اتدرب النهاردة',
      'stat.max': 'الأقصى',
      'prog.title': 'التقدم',
      'prog.sub': 'محسوب من الشغل اللي خلص',
      'prog.live': 'مباشر',
      'prog.quiz': 'كويز الأمن',
      'prog.phish': 'قرارات تصيد صح',
      'prog.code': 'أمثلة C++ اتفتحت',
      'prog.missions': 'مهام النهاردة',
      'act.title': 'النشاط',
      'act.sub': 'آخر حاجات على الجهاز ده',
      'act.viewall': 'الكل',
      'act.empty': 'لسه مفيش حاجة. خلّص مهمة أو كويز.',
      'mod.title': 'الأدوات',
      'mod.waiting': '{n} مهام مفتوحة',
      'mod.assistant.name': 'المساعد',
      'mod.assistant.desc': 'شات بيبعت للمزوّد اللي تختاره بمفتاحك.',
      'mod.assistant.cta': 'افتح',
      'mod.lab.name': 'معمل الأمن',
      'mod.lab.desc': 'مقياس باسورد، مجموعة تصيد، كويز.',
      'mod.lab.cta': 'افتح',
      'mod.playground.name': 'ملعب C++',
      'mod.playground.desc': 'أمثلة C++ بملاحظات ونسخ.',
      'mod.playground.cta': 'افتح',
      'mod.missions.name': 'المهام',
      'mod.missions.desc': 'مهام يومية ونقاط وشارات.',
      'mod.missions.cta': 'افتح'
    }
  });

  addStrings({
    en: {
      'pw.vw': 'Very weak', 'pw.w': 'Weak', 'pw.f': 'Fair', 'pw.s': 'Strong', 'pw.vs': 'Very strong',
      'crack.now': 'instantly', 'crack.centuries': 'centuries', 'crack.years': '{n} years', 'crack.days': '{n} days',
      'crack.hours': '{n} hours', 'crack.minutes': '{n} minutes', 'crack.seconds': '{n} seconds', 'crack.dash': '—',
      'ai.err.gemini': 'Gemini answered HTTP {status}.{hint}',
      'ai.err.provider': 'The provider answered HTTP {status}.{hint}',
      'ai.err.key': ' The key was not accepted — check it was copied whole and belongs to this provider.',
      'ai.err.rejected': ' The key was rejected, or it is not allowed to use this model.',
      'ai.err.quota': ' Quota or rate limit reached. Wait a minute, or check the plan on that key.',
      'ai.err.model': ' That model or endpoint does not exist. Check the model name and the URL.',
      'ai.err.server': ' The provider had a server error. Try again in a moment.',
      'ai.err.empty': 'The provider returned an empty answer.',
      'ai.err.safety': 'Gemini refused that answer on safety grounds. Try rephrasing the question.'
    },
    ar: {
      'pw.vw': 'ضعيف جداً', 'pw.w': 'ضعيف', 'pw.f': 'متوسط', 'pw.s': 'قوي', 'pw.vs': 'قوي جداً',
      'crack.now': 'في لحظة', 'crack.centuries': 'قرون', 'crack.years': '{n} سنة', 'crack.days': '{n} يوم',
      'crack.hours': '{n} ساعة', 'crack.minutes': '{n} دقيقة', 'crack.seconds': '{n} ثانية', 'crack.dash': '—',
      'ai.err.gemini': 'Gemini رد بـ HTTP {status}.{hint}',
      'ai.err.provider': 'المزوّد رد بـ HTTP {status}.{hint}',
      'ai.err.key': ' المفتاح مش مقبول — اتأكد إنه متنسخ كامل وإنه تابع للمزوّد ده.',
      'ai.err.rejected': ' المفتاح اترفض، أو مش مسموح له يستخدم الموديل ده.',
      'ai.err.quota': ' الكوتا أو حد المعدل وصل. استنى دقيقة أو راجع خطة المفتاح.',
      'ai.err.model': ' الموديل أو الرابط مش موجود. اتأكد من اسم الموديل والرابط.',
      'ai.err.server': ' المزوّد عنده خطأ في السيرفر. جرّب تاني بعد شوية.',
      'ai.err.empty': 'المزوّد رجّع إجابة فاضية.',
      'ai.err.safety': 'Gemini رفض الإجابة لأسباب أمان. جرّب تعيد صياغة السؤال.'
    }
  });

  addStrings({
    en: {
      'pg.sub': 'C++ you can read: highlighted, annotated line by line, copy-ready. Nothing here compiles, and this page never pretends it does.',
      'pg.chip': '{a} examples · {b} challenges',
      'pg.examples': 'Examples',
      'pg.notes': 'Notes',
      'pg.practice': 'Challenges',
      'pg.practice.title': 'Challenges',
      'pg.practice.chip': 'solutions hidden until you try',
      'pg.hint': 'Hint',
      'pg.hint.hide': 'hide hint',
      'pg.solution': 'Solution',
      'pg.solution.hide': 'hide solution',
      'pg.copy': 'Copy',
      'pg.copied': 'Copied',
      'lvl.beginner': 'Beginner',
      'lvl.intermediate': 'Intermediate',
      'lvl.advanced': 'Advanced',
      'ms.sub': 'Three missions a day. They tick when you do the work, not when you press a button.',
      'ms.xp.level': '{n} XP · Level {m}',
      'ms.today': "Today's missions",
      'ms.today.meta': '{a}/{b} done · resets at midnight',
      'ms.cleared': 'done',
      'ms.progress': 'open',
      'ms.go': 'go',
      'ms.path': 'Level path',
      'ms.path.to': '{n} XP to {name}',
      'ms.badges.count': '{a} / {b} badges',
      'ms.here': '{n} XP · you are here',
      'ms.achievements': 'Badges',
      'ms.badges': 'Badges',
      'ms.unlocked': '{n} unlocked',
      'ms.history': 'Log',
      'ms.log': 'Log',
      'ms.entries': '{n} entries',
      'ms.entries.one': '{n} entry',
      'ms.reset.hint': 'Resets XP, badges, missions and history on this device.',
      'ms.reset': 'Reset',
      'ms.confirm': 'Tap again',
      'toast.copy.ok': 'Copied',
      'toast.copy.fail': 'Copy failed, select the code',
      'toast.levelup': 'Level up — {name}',
      'toast.badge': 'Badge — {name}',
      'toast.mission': 'Mission done — +{n} XP',
      'toast.reset': 'Progress reset',
      'act.init': 'Workspace started',
      'act.xp': '{reason} (+{n} XP)',
      'act.level': 'Level {name}',
      'act.badge': 'Badge "{name}"',
      'act.reset': 'Index reset',
      'act.mission': 'Mission: {label}',
      'act.answer': 'Quiz answer',
      'act.quizrun': 'Quiz run finished',
      'act.study': 'Read "{title}"'
    },
    ar: {
      'pg.sub': 'C++ مقروء بتلوين حقيقي وملاحظات سطر بسطر وأكواد جاهزة للنسخ. التنفيذ على جهازك — الصفحة دي مش بتدّعي إنها بتترجم.',
      'pg.chip': '{a} مثال · {b} تحدي',
      'pg.examples': 'الأمثلة',
      'pg.notes': 'سطر بسطر',
      'pg.practice': 'تدريب',
      'pg.practice.title': 'تحديات من المبتدئ للمتقدم',
      'pg.practice.chip': 'الحل بيظهر بعد ما تحاول',
      'pg.hint': 'شوف التلميح',
      'pg.hint.hide': 'اخفي التلميح',
      'pg.solution': 'اظهر الحل',
      'pg.solution.hide': 'اخفي الحل',
      'pg.copy': 'نسخ',
      'pg.copied': 'اتنسخ',
      'lvl.beginner': 'مبتدئ',
      'lvl.intermediate': 'متوسط',
      'lvl.advanced': 'متقدم',
      'ms.sub': 'تلات مهام بتتبدل كل يوم. بتخلص لوحدها لما تعمل الشغل فعلاً — مفيش زرار بيكدب عليك.',
      'ms.xp.level': '{n} نقطة · المستوى {m}',
      'ms.today': 'مهام النهاردة',
      'ms.today.meta': '{a} من {b} خلصت · بتتصفر نص الليل',
      'ms.cleared': 'خلصت',
      'ms.progress': 'شغال',
      'ms.go': 'روح',
      'ms.path': 'مسار مستواك',
      'ms.path.to': 'فاضل {n} نقطة للوصول إلى {name}',
      'ms.badges.count': '{a} / {b} شارة',
      'ms.here': '{n} نقطة · انت هنا',
      'ms.achievements': 'الإنجازات',
      'ms.badges': 'الشارات',
      'ms.unlocked': '{n} مفتوحة',
      'ms.history': 'السجل',
      'ms.log': 'سجل النشاط',
      'ms.entries': '{n} حدث',
      'ms.entries.one': '{n} حدث',
      'ms.reset.hint': 'التصفير بيمسح النقاط والشارات والمهام والسجل على الجهاز ده.',
      'ms.reset': 'صفّر التقدم',
      'ms.confirm': 'دوس تاني للتأكيد',
      'toast.copy.ok': 'اتنسخ على الكليبورد',
      'toast.copy.fail': 'النسخ فشل — حدد الكود بإيدك',
      'toast.levelup': 'مستوى جديد — {name}',
      'toast.badge': 'شارة جديدة — {name}',
      'toast.mission': 'مهمة خلصت — +{n} نقطة',
      'toast.reset': 'التقدم اتصفّر',
      'act.init': 'مساحة NEUROX اشتغلت',
      'act.xp': '{reason} (+{n} نقطة)',
      'act.level': 'وصلت للمستوى {name}',
      'act.badge': 'فتحت شارة "{name}"',
      'act.reset': 'الفهرس اتصفّرت',
      'act.mission': 'مهمة: {label}',
      'act.answer': 'إجابة كويز',
      'act.quizrun': 'خلّصت جولة كويز',
      'act.study': 'درست "{title}"'
    }
  });

  function navHtml() {
    return NAV.map((item) => `
      <button class="nx-nav-item" type="button" data-route="${item.id}">
        ${ICONS[item.icon]}<span>${esc(t(NAV_LABELS[item.id]))}</span>
      </button>`).join('');
  }

  function langToggleHtml() {
    return `
      <div class="nx-lang" role="group" aria-label="Language">
        <button type="button" data-lang="en" class="${lang === 'en' ? 'is-active' : ''}">EN</button>
        <button type="button" data-lang="ar" class="${lang === 'ar' ? 'is-active' : ''}">عربي</button>
      </div>`;
  }

  function levelMiniHtml() {
    const info = levelInfo(state.xp);
    return `
      <div class="nx-level-mini">
        <div class="nx-level-mini-top">
          <span class="nx-level-mini-name">${esc(levelName(info.name))}</span>
          <span class="nx-level-mini-xp">${t('level.xp', { n: state.xp })}</span>
        </div>
        <div class="nx-bar"><i style="width:${info.pct}%"></i></div>
        <div class="nx-bar-meta"><span>${t('level.level', { n: info.index + 1 })}</span><span>${info.next ? esc(t('level.to', { n: info.remaining, name: levelName(info.next) })) : esc(t('level.max'))}</span></div>
      </div>`;
  }

  function shellHtml() {
    return `
      <div class="nx-bg" aria-hidden="true">
        <span class="nx-orb nx-orb-1"></span>
        <span class="nx-orb nx-orb-2"></span>
        <span class="nx-orb nx-orb-3"></span>
      </div>
      <div class="nx-grain" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" focusable="false"><filter id="nxNoise"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#nxNoise)" opacity="0.6"/></svg></div>
      <div class="nx-scrim" data-scrim></div>
      <div class="nx-app">
        <aside class="nx-side" id="nx-side">
          <div class="nx-brand">
            <div class="nx-logo">${LOGO}</div>
            <div>
              <div class="nx-brand-name">NEUROX</div>
              <div class="nx-brand-sub">${esc(t('brand.tagline'))}</div>
            </div>
          </div>
          <nav class="nx-nav" aria-label="${esc(t('nav.workspace'))}">
            <div class="nx-nav-label">${esc(t('nav.workspace'))}</div>
            ${navHtml()}
          </nav>
          <div class="nx-side-foot">
            ${langToggleHtml()}
            <div id="nx-level-mini">${levelMiniHtml()}</div>
            <div class="nx-side-note">${esc(storageWorks ? t('side.saved') : t('side.preview'))}</div>
            <div class="nx-credit">Yahia Alsharif</div>
          </div>
        </aside>
        <div class="nx-content">
          <header class="nx-topbar">
            <button class="nx-burger" type="button" data-burger aria-label="${esc(t('a11y.menu'))}" data-tip="${esc(t('a11y.menu'))}"><span></span></button>
            <div class="nx-top-brand">
              <div class="nx-logo" style="width:30px;height:30px;flex-basis:30px;border-radius:9px">${LOGO}</div>
              <div class="nx-brand-name">NEUROX</div>
            </div>
            <div class="nx-crumb" id="nx-crumb"></div>
            <div class="nx-top-tools">
              <button class="nx-cmd" type="button" data-palette-open aria-label="${esc(t('a11y.palette'))}" data-tip="${esc(t('a11y.palette'))}">
                ${ICONS.search}<span class="nx-cmd-label">${esc(t('pal.open'))}</span><span class="nx-kbd">⌘K</span>
              </button>
              <button class="nx-icon-btn" type="button" data-keys-open aria-label="${esc(t('a11y.shortcuts'))}" data-tip="${esc(t('a11y.shortcuts'))}">${ICONS.keyboard}</button>
              <div class="nx-top-lang">${langToggleHtml()}</div>
            </div>
          </header>
          <div class="nx-progress" id="nx-progress" aria-hidden="true"><i id="nx-progress-fill"></i></div>
          <main class="nx-main">
            <div class="nx-view" id="nx-view"></div>
          </main>
        </div>
      </div>
      <div class="nx-modal" id="nx-palette" hidden>
        <div class="nx-modal-scrim" data-pal-dismiss></div>
        <div class="nx-pal" role="dialog" aria-modal="true" aria-label="${esc(t('pal.title'))}">
          <div class="nx-pal-head">
            ${ICONS.search}
            <input class="nx-pal-input" id="nx-pal-input" type="text" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="nx-pal-list" aria-autocomplete="list" placeholder="${esc(t('pal.ph'))}">
            <span class="nx-kbd">esc</span>
          </div>
          <div class="nx-pal-list" id="nx-pal-list" role="listbox" aria-label="${esc(t('pal.title'))}"></div>
          <div class="nx-pal-foot"><span>↑↓ ${esc(t('pal.nav'))}</span><span>↵ ${esc(t('pal.run'))}</span><span>esc ${esc(t('pal.close'))}</span></div>
        </div>
      </div>
      <div class="nx-modal" id="nx-keys" hidden>
        <div class="nx-modal-scrim" data-keys-dismiss></div>
        <div class="nx-keys" role="dialog" aria-modal="true" aria-label="${esc(t('keys.title'))}">
          <div class="nx-keys-head">
            <span class="nx-keys-title">${esc(t('keys.title'))}</span>
            <button class="nx-keys-x" type="button" data-keys-close aria-label="${esc(t('pal.close'))}">${ICONS.close}</button>
          </div>
          <div class="nx-keys-list">
            <div class="nx-keys-row"><span>${esc(t('keys.pal'))}</span><span class="nx-kbd">⌘K</span></div>
            <div class="nx-keys-row"><span>${esc(t('keys.hero'))}</span><span class="nx-kbd">1 2</span></div>
            <div class="nx-keys-row"><span>${esc(t('keys.mod'))}</span><span class="nx-kbd">1 – 5</span></div>
            <div class="nx-keys-row"><span>${esc(t('keys.nav'))}</span><span class="nx-kbd">↑ ↓</span></div>
            <div class="nx-keys-row"><span>${esc(t('keys.keys'))}</span><span class="nx-kbd">?</span></div>
            <div class="nx-keys-row"><span>${esc(t('keys.esc'))}</span><span class="nx-kbd">esc</span></div>
          </div>
        </div>
      </div>`;
  }

  function refreshChrome() {
    const mini = $('#nx-level-mini');
    if (mini) mini.innerHTML = levelMiniHtml();
    const note = $('.nx-side-note');
    if (note) note.textContent = storageWorks ? t('side.saved') : t('side.preview');
  }

  /* -------------------------------------------------------------- routing */

  function currentRouteFromHash() {
    const raw = (window.location.hash || '').replace(/^#\/?/, '');
    const id = raw.split('?')[0];
    return NAV.some((n) => n.id === id) ? id : 'dashboard';
  }

  function navigate(id) {
    if (!NAV.some((n) => n.id === id)) id = 'dashboard';
    if (window.location.hash !== `#/${id}`) {
      window.location.hash = `#/${id}`;
      return;
    }
    route = id;
    render();
  }

  let lastRoute = '';

  function labTabFromHash() {
    const match = /[?&]tab=([a-z]+)/.exec(window.location.hash || '');
    return match && LAB_TABS.some((t2) => t2.id === match[1]) ? match[1] : null;
  }

  function render() {
    const previous = lastRoute;
    route = currentRouteFromHash();
    const crumbEl = $('#nx-crumb');
    if (crumbEl) crumbEl.textContent = t(NAV_LABELS[route] || NAV_LABELS.dashboard);
    if (route === 'lab' && previous !== 'lab') {
      const requested = labTabFromHash();
      if (requested) labTab = requested;
    }
    lastRoute = route;
    const view = $('#nx-view');
    if (!view) return;
    const builders = {
      dashboard: viewOverview,
      assistant: viewAssistant,
      lab: viewLab,
      playground: viewPlayground,
      missions: viewMissions
    };
    const builder = builders[route] || viewOverview;

    const paint = () => {
      let markup;
      try {
        markup = builder();
      } catch (err) {
        markup = viewErrorHtml();
      }
      view.innerHTML = markup;
      view.classList.remove('nx-enter');
      void view.offsetWidth;
      view.classList.add('nx-enter');
      if (!reduceMotion()) {
        Array.from(view.children).slice(0, 14).forEach((el, i) => el.style.setProperty('--i', i));
      }
      $$('.nx-nav-item').forEach((btn) => {
        const active = btn.dataset.route === route;
        btn.classList.toggle('is-active', active);
        if (active) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      });
      closeDrawer();
      const retry = $('[data-retry]', view);
      if (retry) retry.addEventListener('click', () => { render(); });
      const wire = {
        dashboard: wireOverview,
        assistant: wireAssistant,
        lab: wireLab,
        playground: wirePlayground,
        missions: wireMissions
      }[route];
      if (wire) {
        try { wire(); } catch (err) { /* the view is still usable */ }
      }
      animateNumbers(view);
      refreshChrome();
      positionTabIndicator();
      updateScrollProgress();
      if (route === 'assistant') trackCounter('chatOpened');
    };

    if (previous && previous !== route && !reduceMotion()) {
      view.classList.add('is-leaving');
      setTimeout(() => {
        view.classList.remove('is-leaving');
        paint();
      }, 110);
    } else {
      paint();
    }
  }

  function closeDrawer() {
    const side = $('#nx-side');
    const scrim = $('[data-scrim]');
    if (side) side.classList.remove('is-open');
    if (scrim) scrim.classList.remove('is-open');
  }

  function footerHtml() {
    return `
      <div class="nx-foot">
        <span><strong>NEUROX</strong> v1.2 · ${esc(t('foot.left'))}</span>
        <span>${esc(t('foot.right'))}</span>
      </div>`;
  }

  /* ------------------------------------------------------------ dashboard */

  function viewOverview() {
    const info = levelInfo(state.xp);
    const progress = moduleProgress();
    const overallPct = Math.round((progress.quiz + progress.phish + progress.code + progress.missionsPct) / 4);
    const missions = missionsForToday();
    const badgesEarned = Object.keys(state.badges).length;
    const recent = state.activity.slice(0, 6);

    const modules = [
      { id: 'assistant', icon: 'brain' },
      { id: 'lab', icon: 'shield' },
      { id: 'playground', icon: 'code' },
      { id: 'missions', icon: 'target' }
    ];

    return `
      <section class="nx-hero">
        <div class="nx-eyebrow">${esc(t('dash.eyebrow', { date: localDate(new Date()) }))}</div>
        <h1 class="nx-hero-title">${esc(greeting())}<span>${esc(t('dash.title'))}</span></h1>
        <p class="nx-hero-sub">${esc(t('dash.sub'))}</p>
        <div class="nx-hero-actions">
          <button class="nx-cta nx-cta-primary" type="button" data-go="lab" data-hero="1">
            <span class="nx-cta-ico">${ICONS.shield}</span>
            <span class="nx-cta-label">${esc(t('dash.cta1'))}</span>
            <span class="nx-cta-arrow" aria-hidden="true">${ICONS.arrow}</span>
            <kbd class="nx-keycap" aria-hidden="true">1</kbd>
          </button>
          <button class="nx-cta nx-cta-secondary" type="button" data-go="playground" data-hero="2">
            <span class="nx-cta-ico">${ICONS.code}</span>
            <span class="nx-cta-label">${esc(t('dash.cta2'))}</span>
            <kbd class="nx-keycap" aria-hidden="true">2</kbd>
          </button>
        </div>
        <div class="nx-hero-strip">
          <span class="nx-chip is-cyan">${ICONS.bolt} ${esc(t('chip.level', { n: info.index + 1, name: levelName(info.name) }))}</span>
          <span class="nx-chip">${ICONS.flame} ${esc(t('chip.streak', { n: state.streak.count }))}</span>
          <span class="nx-chip is-purple">${ICONS.trophy} ${esc(t('chip.badges', { a: badgesEarned, b: BADGES.length }))}</span>
          <span class="nx-chip is-ok">${ICONS.check} ${esc(t('chip.missions', { a: ltrNum(progress.missionsDone + '/' + progress.missionsTotal), b: '' }))}</span>
        </div>
      </section>

      <div class="nx-grid nx-grid-4 nx-stats" style="margin-top:18px">
        <div class="nx-card nx-stat is-lead">
          <div class="nx-stat-head">
            <span class="nx-stat-icon">${ICONS.bolt}</span>
            <span class="nx-stat-label">${esc(t('stat.xp'))}</span>
          </div>
          <div class="nx-stat-value"><span data-count="${state.xp}">${state.xp}</span><small>XP</small></div>
          <div class="nx-viz">${xpSeries().some((v) => v > 0) ? sparklineSvg(xpSeries()) + `<span class="nx-viz-cap">${esc(t('viz.last7'))}</span>` : `<span class="nx-viz-empty">${esc(t('viz.noXp'))}</span>`}</div>
          <div class="nx-bar-meta"><span>${esc(levelName(info.name))}</span><span>${info.next ? esc(t('level.to', { n: info.remaining, name: levelName(info.next) })) : esc(t('level.max'))}</span></div>
        </div>
        <div class="nx-card nx-stat">
          <div class="nx-stat-head">
            <span class="nx-stat-icon">${ICONS.shield}</span>
            <span class="nx-stat-label">${esc(t('stat.quiz'))}</span>
          </div>
          <div class="nx-stat-value"><span data-count="${progress.quiz}">${progress.quiz}</span><small>%</small></div>
          <div class="nx-viz">${quizSeries().length ? barsSvg(quizSeries()) : `<span class="nx-viz-empty">${esc(t('viz.noruns'))}</span>`}</div>
          <div class="nx-bar-meta"><span>${esc(t('stat.runs', { n: state.quiz.runs }))}</span><span>${progress.quiz >= 70 ? esc(t('stat.passed')) : esc(t('stat.target'))}</span></div>
        </div>
        <div class="nx-card nx-stat">
          <div class="nx-stat-head">
            <span class="nx-stat-icon">${ICONS.code}</span>
            <span class="nx-stat-label">${esc(t('stat.examples'))}</span>
          </div>
          <div class="nx-stat-value">${num(state.counters.examplesOpened.length + ' / ' + EXAMPLES.length)}</div>
          <div class="nx-seg">${EXAMPLES.map((ex) => `<i class="${state.counters.examplesOpened.indexOf(ex.id) > -1 ? 'is-on' : ''}"></i>`).join('')}</div>
          <div class="nx-bar-meta"><span>${esc(t('stat.explored'))}</span><span>${esc(t('stat.left', { n: EXAMPLES.length - state.counters.examplesOpened.length }))}</span></div>
        </div>
        <div class="nx-card nx-stat">
          <div class="nx-stat-head">
            <span class="nx-stat-icon">${ICONS.flame}</span>
            <span class="nx-stat-label">${esc(t('stat.streak'))}</span>
          </div>
          <div class="nx-stat-value"><span data-count="${state.streak.count}">${state.streak.count}</span><small>${esc(isArabic() ? 'يوم' : (state.streak.count === 1 ? 'day' : 'days'))}</small></div>
          ${streakStripHtml()}
          <div class="nx-bar-meta"><span>${esc(t('stat.alive'))}</span><span>${state.streak.last === todayKey() ? esc(t('stat.active')) : esc(t('stat.train'))}</span></div>
        </div>
      </div>

      <div class="nx-grid nx-grid-2" style="margin-top:18px">
        <div class="nx-card">
          <div class="nx-card-head">
            <div>
              <div class="nx-card-title">${esc(t('prog.title'))}</div>
              <div class="nx-card-sub">${esc(t('prog.sub'))}</div>
            </div>
            <span class="nx-chip is-cyan">${esc(t('prog.live'))}</span>
          </div>
          <div class="nx-prog-head">
            <div class="nx-donut">${donutSvg(overallPct)}<span class="nx-donut-val">${overallPct}<small>%</small></span></div>
            <div class="nx-prog-legend">
              <div class="nx-legend-row"><span>${esc(t('viz.overall'))}</span><b>${overallPct}%</b></div>
              <div class="nx-legend-row"><span>${esc(t('prog.missions'))}</span><b>${num(progress.missionsDone + '/' + progress.missionsTotal)}</b></div>
              <div class="nx-legend-row"><span>${esc(t('viz.quizruns'))}</span><b>${num(state.quiz.runs)}</b></div>
            </div>
          </div>
          <div style="display:grid;gap:16px">
            <div>
              <div class="nx-bar-meta" style="margin:0 0 7px"><span>${esc(t('prog.quiz'))}</span><span>${progress.quiz}%</span></div>
              <div class="nx-bar"><i style="width:${progress.quiz}%"></i></div>
            </div>
            <div>
              <div class="nx-bar-meta" style="margin:0 0 7px"><span>${esc(t('prog.phish'))}</span><span>${progress.phishTotal ? `${progress.phish}%` : '—'}</span></div>
              <div class="nx-bar"><i style="width:${progress.phish}%"></i></div>
            </div>
            <div>
              <div class="nx-bar-meta" style="margin:0 0 7px"><span>${esc(t('prog.code'))}</span><span>${progress.code}%</span></div>
              <div class="nx-bar"><i style="width:${progress.code}%"></i></div>
            </div>
            <div>
              <div class="nx-bar-meta" style="margin:0 0 7px"><span>${esc(t('prog.missions'))}</span><span>${num(progress.missionsDone + '/' + progress.missionsTotal)}</span></div>
              <div class="nx-bar"><i style="width:${progress.missionsPct}%"></i></div>
            </div>
          </div>
        </div>
        <div class="nx-card">
          <div class="nx-card-head">
            <div>
              <div class="nx-card-title">${esc(t('act.title'))}</div>
              <div class="nx-card-sub">${esc(t('act.sub'))}</div>
            </div>
            <button class="nx-btn nx-btn-ghost nx-btn-sm" type="button" data-go="missions">${esc(t('act.viewall'))}</button>
          </div>
          <div class="nx-feed">
            ${recent.length ? recent.map((item) => `
              <div class="nx-feed-item">
                <span class="nx-feed-dot ${item.kind === 'purple' ? 'is-purple' : item.kind === 'ok' ? 'is-ok' : ''}"></span>
                <div>
                  <div class="nx-feed-text">${esc(isArabic() && item.ar ? item.ar : item.text)}</div>
                  <div class="nx-feed-time">${timeAgo(item.ts)}</div>
                </div>
              </div>`).join('') : `<div class="nx-empty">${esc(t('act.empty'))}</div>`}
          </div>
        </div>
      </div>

      <div class="nx-page-head" style="margin:26px 0 14px">
        <div>
          <h2 class="nx-page-title" style="font-size:20px">${esc(t('mod.title'))}</h2>
        </div>
        <span class="nx-chip">${esc(t('mod.waiting', { n: missions.length }))}</span>
      </div>
      <div class="nx-grid nx-grid-2">
        ${modules.map((m) => `
          <button class="nx-card nx-module is-hoverable" type="button" data-go="${m.id}">
            <div class="nx-module-top">
              <span class="nx-module-icon">${ICONS[m.icon]}</span>
              <span class="nx-module-name">${esc(t(`mod.${m.id}.name`))}</span>
            </div>
            <span class="nx-module-desc">${esc(t(`mod.${m.id}.desc`))}</span>
            <span class="nx-module-cta">${esc(t(`mod.${m.id}.cta`))} ${ICONS.arrow}</span>
          </button>`).join('')}
      </div>
      ${footerHtml()}`;
  }

  function wireOverview() {
    $$('[data-go]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.go));
    });
  }

  /* ------------------------------------------------------------ assistant */

  const PROVIDERS = {
    gemini: {
      label: 'Google Gemini',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
      model: 'gemini-2.0-flash',
      keyHint: 'Free key from Google AI Studio (aistudio.google.com/apikey).'
    },
    openai: {
      label: 'OpenAI-compatible',
      endpoint: 'https://api.openai.com/v1/chat/completions',
      model: 'gpt-4o-mini',
      keyHint: 'Works with OpenAI, Groq, OpenRouter or any server that speaks the same /chat/completions format.'
    }
  };

  function providerLabel(id) {
    return 'Google Gemini';
    if (id === 'openai') return isArabic() ? 'متوافق مع OpenAI' : 'OpenAI-compatible';
    return id;
  }

  function providerHint(id) {
    if (id === 'gemini') {
      return isArabic()
        ? 'مفتاح مجاني من Google AI Studio (aistudio.google.com/apikey).'
        : 'Free key from Google AI Studio (aistudio.google.com/apikey).';
    }
    return isArabic()
      ? 'بيشتغل مع OpenAI و Groq و OpenRouter أو أي سيرفر بنفس صيغة /chat/completions.'
      : 'Works with OpenAI, Groq, OpenRouter or any server that speaks the same /chat/completions format.';
  }

  function aiSettings() {
    const provider = PROVIDERS[state.ai.provider] ? state.ai.provider : 'gemini';
    const preset = PROVIDERS[provider];
    return {
      provider,
      key: (state.ai.key || '').trim(),
      model: (state.ai.model || '').trim() || preset.model,
      endpoint: (state.ai.endpoint || '').trim() || preset.endpoint
    };
  }

  function chatStatus() {
    const cfg = aiSettings();
    if (!cfg.key) return { label: t('ai.status.off'), cls: 'is-warn', on: false };
    return { label: t('ai.status.on', { provider: providerLabel(cfg.provider) }), cls: 'is-info', on: true };
  }

  function chatMessagesHtml() {
    if (!state.chat.length) {
      return `<div class="nx-empty" style="text-align:center;padding:26px 10px">
        ${esc(t('ai.empty'))}
      </div>`;
    }
    return state.chat.map((m) => `
      <div class="nx-msg ${m.role === 'user' ? 'is-user' : ''}">
        <div class="nx-msg-avatar">${m.role === 'user' ? 'YOU' : 'NX'}</div>
        <div class="nx-bubble">${esc(m.text)}</div>
      </div>`).join('');
  }

  function viewAssistant() {
    const cfg = aiSettings();
    const status = chatStatus();
    const preset = PROVIDERS[cfg.provider];
    const suggestions = [t('ai.s1'), t('ai.s2'), t('ai.s3'), t('ai.s4')];
    return `
      <div class="nx-page-head">
        <div>
          <div class="nx-eyebrow">${esc(t('mod.assistant.name'))}</div>
          <h1 class="nx-page-title">${esc(t('mod.assistant.name'))}</h1>
          <p class="nx-page-sub">${esc(t('ai.sub'))}</p>
        </div>
        <span class="nx-chip ${status.on ? 'is-ok' : 'is-warn'}">${esc(status.on ? t('ai.chip.on') : t('ai.chip.off'))}</span>
      </div>

      <div class="nx-banner ${status.cls}">
        ${status.on ? ICONS.check : ICONS.alert}
        <div>
          ${status.on
            ? `<strong>${esc(t('ai.banner.onlead'))}</strong> ${esc(t('ai.banner.on', { provider: providerLabel(cfg.provider) }))}`
            : `<strong>${esc(t('ai.banner.offlead'))}</strong> ${esc(t('ai.banner.off'))}`}
        </div>
      </div>

      <div class="nx-card nx-chat">
        <div class="nx-chat-head">
          <div class="nx-chat-avatar">NX</div>
          <div style="flex:1">
            <div class="nx-chat-name">${esc(t('ai.name'))}</div>
            <div class="nx-chat-status"><span class="nx-dot-live"></span>${status.on ? esc(providerLabel(cfg.provider)) + ' · ' + esc(cfg.model) : esc(t('ai.offline'))}</div>
          </div>
          <button class="nx-btn nx-btn-ghost nx-btn-sm" type="button" data-clear-chat>${esc(t('ai.clear'))}</button>
        </div>
        <div class="nx-chat-log" id="nx-chat-log">${chatMessagesHtml()}</div>
        <div class="nx-chat-suggest">
          ${suggestions.map((s) => `<button class="nx-suggest" type="button" data-suggest="${esc(s)}">${esc(s)}</button>`).join('')}
        </div>
        <div class="nx-chat-input" id="nx-chat-form">
          <input class="nx-input" id="nx-chat-field" type="text" autocomplete="off" placeholder="${esc(status.on ? t('ai.placeholder.on') : t('ai.placeholder.off'))}" aria-label="Message" />
          <button class="nx-send" type="button" data-send aria-label="${esc(t('a11y.send'))}" data-tip="${esc(t('a11y.send'))}">${ICONS.send}</button>
        </div>
      </div>

      <div class="nx-grid nx-grid-2" style="margin-top:18px">
        <div class="nx-card">
          <div class="nx-card-head">
            <div>
              <div class="nx-card-title">${esc(t('ai.settings'))}</div>
              <div class="nx-card-sub">${esc(t('ai.settings.sub'))}</div>
            </div>
            <span class="nx-chip ${status.on ? 'is-ok' : ''}">${esc(status.on ? t('ai.ready') : t('ai.emptyfield'))}</span>
          </div>
          <div class="nx-field" style="margin-bottom:14px">
            <label class="nx-label" for="nx-provider">${esc(t('ai.provider'))}</label>
            <select class="nx-select" id="nx-provider">
              ${Object.keys(PROVIDERS).map((id) => `<option value="${id}" ${id === cfg.provider ? 'selected' : ''}>${esc(providerLabel(id))}</option>`).join('')}
            </select>
          </div>
          <div class="nx-field" style="margin-bottom:14px">
            <label class="nx-label" for="nx-key">${esc(t('ai.key'))}</label>
            <div style="display:flex;gap:10px">
              <input class="nx-input" id="nx-key" type="password" value="${esc(cfg.key)}" placeholder="${esc(t('ai.key.placeholder'))}" autocomplete="off" spellcheck="false" />
              <button class="nx-btn nx-btn-ghost nx-btn-sm" type="button" data-toggle-key>${esc(t('ai.show'))}</button>
            </div>
            <span class="nx-hint">${esc(providerHint(cfg.provider))} ${esc(t('ai.key.saved'))}</span>
          </div>
          <div class="nx-field" style="margin-bottom:14px">
            <label class="nx-label" for="nx-model">${esc(t('ai.model'))}</label>
            <input class="nx-input" id="nx-model" type="text" value="${esc(cfg.model)}" placeholder="${esc(preset.model)}" autocomplete="off" spellcheck="false" />
          </div>
          <div class="nx-field">
            <label class="nx-label" for="nx-endpoint">${esc(t('ai.endpoint'))}</label>
            <input class="nx-input" id="nx-endpoint" type="url" value="${esc(cfg.endpoint)}" placeholder="${esc(preset.endpoint)}" autocomplete="off" spellcheck="false" />
            <span class="nx-hint">${esc(t('ai.endpoint.hint'))}</span>
          </div>
          <div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">
            <button class="nx-btn nx-btn-primary nx-btn-sm" type="button" data-save-ai>${esc(t('ai.save'))}</button>
            <button class="nx-btn nx-btn-ghost nx-btn-sm" type="button" data-check-key>${esc(t('ai.check'))}</button>
            <button class="nx-btn nx-btn-ghost nx-btn-sm" type="button" data-clear-key>${esc(t('ai.remove'))}</button>
          </div>
        </div>
        <div class="nx-card">
          <div class="nx-card-head">
            <div>
              <div class="nx-card-title">${esc(t('ai.wiring'))}</div>
              <div class="nx-card-sub">${esc(t('ai.wiring.sub'))}</div>
            </div>
          </div>
          <div class="nx-check-list">
            <div class="nx-check is-ok"><i>✓</i><span>${esc(t('ai.w1'))}</span></div>
            <div class="nx-check is-ok"><i>✓</i><span>${esc(t('ai.w2'))}</span></div>
            <div class="nx-check is-ok"><i>✓</i><span>${esc(t('ai.w3'))}</span></div>
            <div class="nx-check is-ok"><i>✓</i><span>${esc(t('ai.w4'))}</span></div>
            <div class="nx-check"><i>·</i><span>${esc(t('ai.w5'))}</span></div>
          </div>
          <div class="nx-explain" style="margin-top:14px">
            ${esc(t('ai.why'))}
          </div>
        </div>
      </div>
      ${footerHtml()}`;
  }

  function pushChat(role, text) {
    state.chat.push({ role, text, ts: Date.now() });
    state.chat = state.chat.slice(-40);
    save();
  }

  function renderChatLog() {
    const log = $('#nx-chat-log');
    if (!log) return;
    log.innerHTML = chatMessagesHtml();
    log.scrollTop = log.scrollHeight;
  }

  function showTyping() {
    const log = $('#nx-chat-log');
    if (!log) return;
    const node = document.createElement('div');
    node.className = 'nx-msg';
    node.id = 'nx-typing';
    node.innerHTML = '<div class="nx-msg-avatar">NX</div><div class="nx-bubble"><span class="nx-typing"><i></i><i></i><i></i></span></div>';
    log.appendChild(node);
    log.scrollTop = log.scrollHeight;
  }

  function hideTyping() {
    const node = $('#nx-typing');
    if (node) node.remove();
  }

  function demoReply() { return t('ai.demo'); }

  function providerError(status, data, whoKey) {
    const detail = (data && data.error && (data.error.message || data.error.status)) || '';
    let hint = '';
    if (/api key not valid|api_key_invalid/i.test(detail)) hint = t('ai.err.key');
    else if (status === 401 || status === 403) hint = t('ai.err.rejected');
    else if (status === 429) hint = t('ai.err.quota');
    else if (status === 404) hint = t('ai.err.model');
    else if (status >= 500) hint = t('ai.err.server');
    return t(whoKey, { status, hint }) + (detail ? `\n\n${detail}` : '');
  }

  async function requestGemini(cfg, messages) {
    const url = cfg.endpoint + (cfg.endpoint.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(cfg.key);
    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text }]
    }));
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents, generationConfig: { temperature: 0.7, maxOutputTokens: 900 } })
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(providerError(response.status, data, 'ai.err.gemini'));
    const candidate = data && data.candidates && data.candidates[0];
    const parts = candidate && candidate.content && candidate.content.parts;
    const text = Array.isArray(parts) ? parts.map((p) => p.text || '').join('').trim() : '';
    if (!text) {
      if (candidate && candidate.finishReason === 'SAFETY') throw new Error(t('ai.err.safety'));
      throw new Error(t('ai.err.empty'));
    }
    return text;
  }

  async function requestOpenAI(cfg, messages) {
    const response = await fetch(cfg.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.key },
      body: JSON.stringify({
        model: cfg.model,
        messages: messages.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.text }))
      })
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(providerError(response.status, data, 'ai.err.provider'));
    const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (!text) throw new Error(t('ai.err.empty'));
    return String(text).trim();
  }

  async function sendChat(text) {
    const message = text.trim();
    if (!message) return;
    pushChat('user', message);
    renderChatLog();
    showTyping();
    const cfg = aiSettings();

    if (!cfg.key) {
      setTimeout(() => {
        hideTyping();
        pushChat('assistant', demoReply());
        renderChatLog();
      }, 700);
      return;
    }

    try {
      const messages = state.chat.map((m) => ({ role: m.role, text: m.text }));
      const reply = cfg.provider === 'gemini' ? await requestGemini(cfg, messages) : await requestOpenAI(cfg, messages);
      hideTyping();
      pushChat('assistant', reply);
      renderChatLog();
      addXp(5, t('ai.exchange'));
    } catch (err) {
      hideTyping();
      const raw = (err && err.message) || 'Unknown error';
      const friendly = /failed to fetch|networkerror|load failed/i.test(raw)
        ? t('ai.netfail')
        : raw;
      pushChat('assistant', friendly);
      renderChatLog();
    }
  }

  async function checkKey() {
    const cfg = aiSettings();
    if (!cfg.key) { toast(t('ai.toast.nokey'), ICONS.alert); return; }
    if (cfg.provider !== 'gemini') {
      toast(t('ai.toast.openai'), ICONS.spark);
      return;
    }
    const base = cfg.endpoint.split('/models/')[0];
    try {
      const response = await fetch(`${base}/models?key=${encodeURIComponent(cfg.key)}`);
      const data = await response.json().catch(() => null);
      if (!response.ok) { toast(providerError(response.status, data, 'ai.err.gemini'), ICONS.alert); return; }
      const names = ((data && data.models) || [])
        .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
        .map((m) => String(m.name || '').replace('models/', ''));
      if (!names.length) { toast(t('ai.toast.unreachable'), ICONS.alert); return; }
      if (!names.includes(cfg.model)) {
        const fallback = names.find((n) => n.includes('flash')) || names[0];
        state.ai.model = fallback;
        state.ai.provider = 'gemini';
        state.ai.endpoint = cfg.endpoint;
        state.ai.key = cfg.key;
        save();
        toast(t('ai.toast.switched', { model: fallback }), ICONS.check);
      } else {
        toast(t('ai.toast.works', { n: names.length }), ICONS.check);
      }
      render();
    } catch (err) {
      toast(t('ai.toast.unreachable'), ICONS.alert);
    }
  }

  function saveAiSettings() {
    const provider = ($('#nx-provider') && $('#nx-provider').value) || 'gemini';
    const preset = PROVIDERS[provider] ? PROVIDERS[provider] : PROVIDERS.gemini;
    state.ai = {
      provider,
      key: (($('#nx-key') && $('#nx-key').value) || '').trim(),
      model: (($('#nx-model') && $('#nx-model').value) || '').trim() || preset.model,
      endpoint: (($('#nx-endpoint') && $('#nx-endpoint').value) || '').trim() || preset.endpoint
    };
    save();
    toast(state.ai.key ? t('ai.toast.saved') : t('ai.toast.savedplain'), ICONS.check, 'ok');
    render();
  }

  function wireAssistant() {
    const sendBtn = $('[data-send]');
    const field = $('#nx-chat-field');
    const submit = () => {
      if (!field) return;
      const value = field.value;
      field.value = '';
      sendChat(value);
    };
    if (sendBtn) sendBtn.addEventListener('click', submit);
    if (field) {
      field.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          submit();
        }
      });
    }
    $$('[data-suggest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const box = $('#nx-chat-field');
        if (box) { box.value = btn.dataset.suggest; box.focus(); }
      });
    });
    const clear = $('[data-clear-chat]');
    if (clear) {
      clear.addEventListener('click', () => {
        state.chat = [];
        save();
        renderChatLog();
        toast(t('ai.toast.cleared'), ICONS.check);
      });
    }
    const provider = $('#nx-provider');
    if (provider) {
      provider.addEventListener('change', () => {
        const preset = PROVIDERS[provider.value];
        const model = $('#nx-model');
        const endpoint = $('#nx-endpoint');
        if (preset && model) model.value = preset.model;
        if (preset && endpoint) endpoint.value = preset.endpoint;
        const hint = $('.nx-hint');
        if (hint && preset) hint.textContent = providerHint(provider.value) + ' ' + t('ai.key.saved');
      });
    }
    const toggleKey = $('[data-toggle-key]');
    if (toggleKey) {
      toggleKey.addEventListener('click', () => {
        const keyField = $('#nx-key');
        if (!keyField) return;
        const showing = keyField.type === 'text';
        keyField.type = showing ? 'password' : 'text';
        toggleKey.textContent = showing ? t('ai.show') : t('ai.hide');
      });
    }
    const saveBtn = $('[data-save-ai]');
    if (saveBtn) saveBtn.addEventListener('click', saveAiSettings);
    const checkBtn = $('[data-check-key]');
    if (checkBtn) checkBtn.addEventListener('click', () => { saveAiSettings(); checkKey(); });
    const removeBtn = $('[data-clear-key]');
    if (removeBtn) {
      removeBtn.addEventListener('click', () => {
        state.ai.key = '';
        save();
        toast(t('ai.toast.removed'), ICONS.check);
        render();
      });
    }
  }

  /* ------------------------------------------------------------- cyber lab */

  let labTab = 'password';
  let pwVisible = false;
  let pwValue = '';
  let phishIndex = 0;
  let phishAnswer = null;
  let quizSession = null;

  const LAB_TABS = [
    { id: 'password', label: 'lab.tab.password' },
    { id: 'phishing', label: 'lab.tab.phishing' },
    { id: 'quiz', label: 'lab.tab.quiz' },
    { id: 'tips', label: 'lab.tab.tips' }
  ];

  function passwordPanelHtml() {
    const result = analyzePassword(pwValue);
    const segments = [1, 2, 3, 4, 5].map((i) => `<span class="nx-meter-seg ${result.score >= i ? `is-on-${result.score}` : ''}"></span>`).join('');
    return `
      <div class="nx-grid nx-grid-2">
        <div>
          <div class="nx-field">
            <label class="nx-label" for="nx-pw">${esc(t('lab.pw.label'))}</label>
            <div style="display:flex;gap:10px">
              <input class="nx-input" id="nx-pw" type="${pwVisible ? 'text' : 'password'}" value="${esc(pwValue)}" placeholder="${esc(t('lab.pw.placeholder'))}" autocomplete="off" spellcheck="false" />
              <button class="nx-btn nx-btn-ghost nx-btn-sm" type="button" data-toggle-pw>${esc(pwVisible ? t('ai.hide') : t('ai.show'))}</button>
            </div>
            <span class="nx-hint">${esc(t('lab.pw.hint'))}</span>
          </div>
          <div class="nx-meter" style="margin-top:18px">
            <div class="nx-meter-track">${segments}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
              <strong style="font-size:15px">${esc(pwValue ? result.label : t('lab.pw.waiting'))}</strong>
              <span class="nx-chip ${result.score >= 4 ? 'is-ok' : result.score >= 2 ? 'is-warn' : 'is-bad'}">${esc(t('lab.pw.bits', { n: pwValue ? result.entropy : 0 }))}</span>
            </div>
          </div>
          <div style="margin-top:16px">
            <div class="nx-kv"><span>${esc(t('lab.pw.entropy'))}</span><span>${pwValue ? esc(t('lab.pw.bits', { n: result.entropy })) : '—'}</span></div>
            <div class="nx-kv"><span>${esc(t('lab.pw.crack'))}</span><span>${pwValue ? esc(result.crack) : '—'}</span></div>
            <div class="nx-kv"><span>${esc(t('lab.pw.pool'))}</span><span>${pwValue ? (pwValue.length ? Math.round(Math.pow(2, result.entropy / pwValue.length)) : 0) : '—'}</span></div>
            <div class="nx-kv"><span>${esc(t('lab.pw.length'))}</span><span>${pwValue.length}</span></div>
          </div>
        </div>
        <div>
          <div class="nx-card-title" style="font-size:13px;margin-bottom:12px">${esc(t('lab.pw.checks'))}</div>
          <div class="nx-check-list">
            ${result.checks.map((c) => `<div class="nx-check ${c.pass ? 'is-ok' : ''}"><i>✓</i><span>${esc(t(c.label))}</span></div>`).join('')}
          </div>
          <div class="nx-explain" style="margin-top:16px">
            ${esc(pwValue
              ? (result.score >= 4
                ? t('lab.pw.strong')
                : result.failed > 3
                  ? t('lab.pw.gaps')
                  : t('lab.pw.almost'))
              : t('lab.pw.start'))}
          </div>
        </div>
      </div>`;
  }

  function phishingPanelHtml() {
    const mail = phishItems()[phishIndex];
    const answered = phishAnswer !== null;
    const correct = answered && phishAnswer === mail.verdict;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px">
        <div>
          <div class="nx-card-title">${esc(t('lab.ph.title'))}</div>
          <div class="nx-card-sub">${esc(t('lab.ph.meta', { a: phishIndex + 1, b: PHISH.length }))}</div>
        </div>
        <span class="nx-chip is-cyan">${esc(t('lab.ph.correct', { n: state.counters.phishingCorrect }))}</span>
      </div>
      <div class="nx-mail">
        <div class="nx-mail-head">
          <div class="nx-mail-avatar">${esc(mail.from.slice(0, 2).toUpperCase())}</div>
          <div>
            <div class="nx-mail-from">${esc(mail.from)}</div>
            <div class="nx-mail-addr">&lt;${esc(mail.addr)}&gt;</div>
          </div>
        </div>
        <div class="nx-mail-subject">${esc(mail.subject)}</div>
        <div class="nx-mail-body">${esc(mail.body)}</div>
        <div class="nx-mail-actions">
          <button class="nx-btn ${answered && mail.verdict === 'phish' ? 'nx-btn-primary' : 'nx-btn-ghost'} nx-btn-sm" type="button" data-verdict="phish" ${answered ? 'disabled' : ''}>${esc(t('lab.ph.verdict.phish'))}</button>
          <button class="nx-btn ${answered && mail.verdict === 'safe' ? 'nx-btn-primary' : 'nx-btn-ghost'} nx-btn-sm" type="button" data-verdict="safe" ${answered ? 'disabled' : ''}>${esc(t('lab.ph.verdict.safe'))}</button>
        </div>
        ${answered ? `
          <div class="nx-explain ${correct ? 'is-ok' : 'is-bad'}">
            <strong>${esc(correct ? t('lab.ph.right') : t('lab.ph.wrong'))}</strong> ${esc(mail.verdict === 'phish' ? t('lab.ph.isphish') : t('lab.ph.issafe'))} ${esc(t('lab.ph.reason'))}
          </div>
          <div class="nx-flag-list">
            ${mail.flags.map((f) => `<div class="nx-flag ${f.kind === 'red' ? 'is-red' : 'is-green'}"><span>${f.kind === 'red' ? '⚠' : '✓'}</span><span>${esc(f.text)}</span></div>`).join('')}
          </div>
          <div class="nx-mail-actions">
            <button class="nx-btn nx-btn-primary nx-btn-sm" type="button" data-next-mail>${esc(phishIndex + 1 < PHISH.length ? t('lab.ph.next') : t('lab.ph.restart'))}</button>
          </div>` : ''}
      </div>`;
  }

  function quizPanelHtml() {
    if (!quizSession) {
      return `
        <div style="text-align:center;padding:20px 10px">
          <div class="nx-card-title" style="font-size:18px">${esc(t('lab.quiz.title'))}</div>
          <p class="nx-card-sub" style="max-width:46ch;margin:8px auto 0">${esc(t('lab.quiz.sub', { n: QUIZ.length }))}</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:20px">
            <button class="nx-btn nx-btn-primary" type="button" data-start-quiz>${ICONS.play}<span>${esc(t('lab.quiz.start'))}</span></button>
          </div>
          <div class="nx-quiz-meta">
            <div><b>${num(QUIZ.length)}</b><span>${esc(t('lab.quiz.qs'))}</span></div>
            <div><b>${num(state.quiz.best + '%')}</b><span>${esc(t('lab.quiz.bestlbl'))}</span></div>
            <div><b>${num(state.quiz.runs)}</b><span>${esc(t('viz.quizruns'))}</span></div>
          </div>
        </div>`;
    }
    const q = quizItems()[quizSession.order[quizSession.index]];
    const picked = quizSession.picked;
    const answered = picked !== null;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px">
        <div>
          <div class="nx-card-title">${esc(t('lab.quiz.q', { a: quizSession.index + 1, b: quizSession.order.length }))}</div>
          <div class="nx-card-sub">${esc(t('lab.quiz.score', { n: quizSession.score }))}</div>
        </div>
        <span class="nx-chip">${esc(t('lab.quiz.pct', { n: Math.round(((quizSession.index) / quizSession.order.length) * 100) }))}</span>
      </div>
      <div class="nx-bar" style="margin-bottom:20px"><i style="width:${Math.round((quizSession.index / quizSession.order.length) * 100)}%"></i></div>
      <div style="font-size:16px;font-weight:650;margin-bottom:16px;line-height:1.45">${esc(q.q)}</div>
      <div style="display:grid;gap:9px">
        ${q.options.map((opt, i) => {
          let cls = '';
          if (answered) {
            if (i === q.answer) cls = 'is-correct';
            else if (i === picked) cls = 'is-wrong';
          }
          return `<button class="nx-option ${cls}" type="button" data-answer="${i}" ${answered ? 'disabled' : ''}>
            <span class="nx-option-letter">${String.fromCharCode(65 + i)}</span><span>${esc(opt)}</span>
          </button>`;
        }).join('')}
      </div>
      ${answered ? `
        <div class="nx-explain ${picked === q.answer ? 'is-ok' : 'is-bad'}">
          <strong>${esc(picked === q.answer ? t('lab.quiz.right') : t('lab.quiz.wrong'))}</strong> ${esc(q.why)}
        </div>
        <div style="margin-top:14px">
          <button class="nx-btn nx-btn-primary nx-btn-sm" type="button" data-next-question>${esc(quizSession.index + 1 < quizSession.order.length ? t('lab.quiz.next') : t('lab.quiz.result'))}</button>
        </div>` : ''}`;
  }

  function quizResultHtml() {
    const total = quizSession.order.length;
    const pct = Math.round((quizSession.score / total) * 100);
    const passed = pct >= 70;
    return `
      <div style="text-align:center;padding:14px 8px">
        <div class="nx-eyebrow" style="justify-content:center">${esc(t('lab.quiz.done'))}</div>
        <div style="font-size:44px;font-weight:800;letter-spacing:-0.03em;background:var(--nx-grad);-webkit-background-clip:text;background-clip:text;color:transparent">${pct}%</div>
        <p class="nx-card-sub" style="margin-top:6px">${esc(t('lab.quiz.summary', { a: quizSession.score, b: total, c: state.quiz.best }))}</p>
        <div class="nx-explain ${passed ? 'is-ok' : 'is-bad'}" style="margin-top:16px;text-align:left">
          ${esc(passed ? t('lab.quiz.pass') : t('lab.quiz.fail'))}
        </div>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:18px">
          <button class="nx-btn nx-btn-primary nx-btn-sm" type="button" data-start-quiz>${esc(t('lab.quiz.again'))}</button>
          <button class="nx-btn nx-btn-ghost nx-btn-sm" type="button" data-go="lab">${esc(t('lab.quiz.back'))}</button>
        </div>
      </div>`;
  }

  function tipsPanelHtml() {
    return `
      <div class="nx-card-title" style="margin-bottom:4px">${esc(t('lab.tips.title'))}</div>
      <div class="nx-card-sub" style="margin-bottom:16px">${esc(t('lab.tips.sub'))}</div>
      <div class="nx-grid nx-grid-2">
        ${tipItems().map((tip, i) => `
          <div class="nx-card" style="padding:16px;background:rgba(122,178,255,0.04)">
            <div style="display:flex;gap:10px;align-items:flex-start">
              <span class="nx-chip is-cyan" style="padding:2px 8px">${String(i + 1).padStart(2, '0')}</span>
              <div>
                <div class="nx-card-title" style="font-size:13.5px">${esc(tip.title)}</div>
                <div class="nx-card-sub" style="margin-top:4px">${esc(tip.text)}</div>
              </div>
            </div>
          </div>`).join('')}
      </div>`;
  }

  function viewLab() {
    const body = {
      password: passwordPanelHtml,
      phishing: phishingPanelHtml,
      quiz: () => (quizSession && quizSession.finished ? quizResultHtml() : quizPanelHtml()),
      tips: tipsPanelHtml
    }[labTab]();
    return `
      <div class="nx-page-head">
        <div>
          <div class="nx-eyebrow">${esc(t('mod.lab.name'))}</div>
          <h1 class="nx-page-title">${esc(t('mod.lab.name'))}</h1>
          <p class="nx-page-sub">${esc(t('lab.sub'))}</p>
        </div>
        <span class="nx-chip is-ok">${ICONS.shield} ${esc(t('lab.sandbox'))}</span>
      </div>
      <div class="nx-tabs">
        ${LAB_TABS.map((tab) => `<button class="nx-tab ${labTab === tab.id ? 'is-active' : ''}" type="button" data-labtab="${tab.id}">${esc(t(tab.label))}</button>`).join('')}
        <span class="nx-tab-ind" aria-hidden="true"></span>
      </div>
      <div class="nx-card">${body}</div>
      ${footerHtml()}`;
  }

  function wireLab() {
    $$('[data-labtab]').forEach((btn) => {
      btn.addEventListener('click', () => { labTab = btn.dataset.labtab; render(); });
    });
    positionTabIndicator();

    const pw = $('#nx-pw');
    if (pw) {
      pw.addEventListener('input', () => {
        const before = pwValue;
        pwValue = pw.value;
        const panel = pw.closest('.nx-card');
        if (panel) panel.innerHTML = passwordPanelHtml();
        const field = $('#nx-pw');
        if (field) { field.focus(); field.setSelectionRange(field.value.length, field.value.length); }
        if (before.length === 0 && pwValue.length > 0) trackCounter('passwordChecks');
        wireLab();
      });
    }
    const toggle = $('[data-toggle-pw]');
    if (toggle) {
      toggle.addEventListener('click', () => {
        pwVisible = !pwVisible;
        const panel = pw.closest('.nx-card');
        if (panel) panel.innerHTML = passwordPanelHtml();
        wireLab();
      });
    }

    $$('[data-verdict]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (phishAnswer !== null) return;
        const mail = phishItems()[phishIndex];
        phishAnswer = btn.dataset.verdict;
        if (phishAnswer === mail.verdict) {
          state.counters.phishingCorrect = (state.counters.phishingCorrect || 0) + 1;
          save();
        }
        trackCounter('phishingAnswered');
        render();
      });
    });
    const next = $('[data-next-mail]');
    if (next) {
      next.addEventListener('click', () => {
        phishIndex = (phishIndex + 1) % PHISH.length;
        phishAnswer = null;
        render();
      });
    }

    const start = $('[data-start-quiz]');
    if (start) {
      start.addEventListener('click', () => {
        const order = QUIZ.map((_, i) => i);
        for (let i = order.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [order[i], order[j]] = [order[j], order[i]];
        }
        quizSession = { order, index: 0, score: 0, picked: null, finished: false };
        render();
      });
    }

    $$('[data-answer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!quizSession || quizSession.picked !== null) return;
        const picked = Number(btn.dataset.answer);
        const q = quizItems()[quizSession.order[quizSession.index]];
        quizSession.picked = picked;
        if (picked === q.answer) {
          quizSession.score += 1;
          addXp(5, t('act.answer'));
        }
        render();
      });
    });

    const nextQ = $('[data-next-question]');
    if (nextQ) {
      nextQ.addEventListener('click', () => {
        if (!quizSession) return;
        if (quizSession.index + 1 < quizSession.order.length) {
          quizSession.index += 1;
          quizSession.picked = null;
          render();
        } else {
          const pct = Math.round((quizSession.score / quizSession.order.length) * 100);
          quizSession.finished = true;
          state.quiz.runs += 1;
          state.quiz.last = pct;
          state.quiz.history = (state.quiz.history || []).concat([pct]).slice(-12);
          state.quiz.best = Math.max(state.quiz.best, pct);
          save();
          trackCounter('quizRuns');
          addXp(10, t('act.quizrun'));
          render();
        }
      });
    }

    $$('[data-go]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.go));
    });
  }

  /* --------------------------------------------------------- code playground */

  let exampleId = EXAMPLES[0].id;
  let openSolution = null;

  function codeBlockHtml(code, filename, id) {
    return `
      <div class="nx-code-wrap">
        <div class="nx-code-head">
          <div class="nx-code-file"><span class="nx-code-dots"><i></i><i></i><i></i></span>${esc(filename)}</div>
          <button class="nx-btn nx-btn-ghost nx-btn-sm" type="button" data-copy="${id}">${ICONS.copy}<span>${esc(t('pg.copy'))}</span></button>
        </div>
        <pre class="nx-code"><code>${highlightCpp(code)}</code></pre>
      </div>`;
  }

  function viewPlayground() {
    const examples = exampleItems();
    const challenges = challengeItems();
    const example = examples.find((e) => e.id === exampleId) || examples[0];
    return `
      <div class="nx-page-head">
        <div>
          <div class="nx-eyebrow">${esc(t('mod.playground.name'))}</div>
          <h1 class="nx-page-title">${esc(t('mod.playground.name'))}</h1>
          <p class="nx-page-sub">${esc(t('pg.sub'))}</p>
        </div>
        <span class="nx-chip is-purple">${esc(t('pg.chip', { a: EXAMPLES.length, b: CHALLENGES.length }))}</span>
      </div>

      <div class="nx-grid" style="grid-template-columns:minmax(0,280px) minmax(0,1fr);align-items:start">
        <div class="nx-card" style="padding:16px">
          <div class="nx-card-title" style="font-size:13px;margin-bottom:12px">${esc(t('pg.examples'))}</div>
          <div class="nx-example-list">
            ${examples.map((ex, i) => `
              <button class="nx-example-btn ${ex.id === example.id ? 'is-active' : ''}" type="button" data-example="${ex.id}">
                <span class="nx-example-num">${String(i + 1).padStart(2, '0')}</span>
                <span style="flex:1">${esc(ex.title)}</span>
              </button>`).join('')}
          </div>
        </div>
        <div class="nx-card">
          <div class="nx-card-head">
            <div>
              <div class="nx-card-title">${esc(example.title)}</div>
              <div class="nx-card-sub">${esc(example.blurb)}</div>
            </div>
            <span class="nx-chip ${example.level === 'Beginner' ? 'is-ok' : example.level === 'Intermediate' ? 'is-warn' : 'is-bad'}">${esc(levelLabel(example.level))}</span>
          </div>
          ${codeBlockHtml(example.code, `${example.id}.cpp`, example.id)}
          <div style="margin-top:16px">
            <div class="nx-card-title" style="font-size:12.5px;margin-bottom:8px">${esc(t('pg.notes'))}</div>
            <div class="nx-check-list">
              ${example.notes.map((n) => `<div class="nx-check is-ok"><i>✓</i><span>${esc(n)}</span></div>`).join('')}
            </div>
          </div>
        </div>
      </div>

      <div class="nx-page-head" style="margin:28px 0 14px">
        <div>
          <div class="nx-eyebrow">${esc(t('pg.practice'))}</div>
          <h2 class="nx-page-title" style="font-size:20px">${esc(t('pg.practice.title'))}</h2>
        </div>
        <span class="nx-chip">${esc(t('pg.practice.chip'))}</span>
      </div>
      <div style="display:grid;gap:14px">
        ${challenges.map((ch) => `
          <div class="nx-card">
            <div class="nx-card-head">
              <div>
                <div class="nx-card-title">${esc(ch.title)}</div>
                <div class="nx-card-sub">${esc(ch.prompt)}</div>
              </div>
              <span class="nx-chip ${ch.level === 'Beginner' ? 'is-ok' : ch.level === 'Intermediate' ? 'is-warn' : 'is-bad'}">${esc(levelLabel(ch.level))}</span>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap">
              <button class="nx-btn nx-btn-ghost nx-btn-sm" type="button" data-hint="${ch.id}">${esc(t('pg.hint'))}</button>
              <button class="nx-btn nx-btn-primary nx-btn-sm" type="button" data-solution="${ch.id}">${esc(openSolution === ch.id ? t('pg.solution.hide') : t('pg.solution'))}</button>
              <span class="nx-chip is-cyan">+${ch.xp} XP</span>
            </div>
            <div id="hint-${ch.id}" style="display:none;margin-top:12px" class="nx-explain">${esc(ch.hint)}</div>
            ${openSolution === ch.id ? `<div style="margin-top:14px">${codeBlockHtml(ch.solution, `${ch.id}-solution.cpp`, `sol-${ch.id}`)}</div>` : ''}
          </div>`).join('')}
      </div>
      ${footerHtml()}`;
  }

  function wirePlayground() {
    $$('[data-example]').forEach((btn) => {
      btn.addEventListener('click', () => {
        exampleId = btn.dataset.example;
        markExample(exampleId);
        render();
      });
    });
    $$('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.copy;
        let code = '';
        const ex = EXAMPLES.find((e) => e.id === id);
        if (ex) code = ex.code;
        else {
          const ch = CHALLENGES.find((c) => `sol-${c.id}` === id);
          if (ch) code = ch.solution;
        }
        copyText(code, btn);
      });
    });
    $$('[data-hint]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const box = $('#hint-' + btn.dataset.hint);
        if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
      });
    });
    $$('[data-solution]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.solution;
        const first = !state.counters.challengesViewed.includes(id);
        openSolution = openSolution === id ? null : id;
        if (openSolution && first) {
          const ch = CHALLENGES.find((c) => c.id === id);
          markChallenge(id);
          if (ch) addXp(ch.xp, t('act.study', { title: (challengeItems().find((c) => c.id === id) || ch).title }));
        }
        render();
      });
    });
    markExample(exampleId);
  }

  /* --------------------------------------------------------------- missions */

  function viewMissions() {
    const info = levelInfo(state.xp);
    const missions = missionItems();
    const done = missions.filter((m) => state.missions.done[m.id]).length;
    const earned = Object.keys(state.badges).length;
    const goFor = { quiz: 'lab', phish: 'lab', password: 'lab', code: 'playground', challenge: 'playground', chat: 'assistant' };

    return `
      <div class="nx-page-head">
        <div>
          <div class="nx-eyebrow">${esc(t('mod.missions.name'))}</div>
          <h1 class="nx-page-title">${esc(t('mod.missions.name'))}</h1>
          <p class="nx-page-sub">${esc(t('ms.sub'))}</p>
        </div>
        <span class="nx-chip is-cyan">${ICONS.bolt} ${esc(t('ms.xp.level', { n: state.xp, m: info.index + 1 }))}</span>
      </div>

      <div class="nx-grid nx-grid-2" style="align-items:start">
        <div class="nx-card">
          <div class="nx-card-head">
            <div>
              <div class="nx-card-title">${esc(t('ms.today'))}</div>
              <div class="nx-card-sub">${esc(t('ms.today.meta', { a: done, b: missions.length }))}</div>
            </div>
            <span class="nx-chip ${done === missions.length ? 'is-ok' : 'is-warn'}">${esc(done === missions.length ? t('ms.cleared') : t('ms.progress'))}</span>
          </div>
          <div class="nx-bar" style="margin-bottom:16px"><i style="width:${Math.round((done / missions.length) * 100)}%"></i></div>
          <div style="display:grid;gap:10px">
            ${missions.map((m) => {
              const isDone = Boolean(state.missions.done[m.id]);
              return `
                <div class="nx-mission ${isDone ? 'is-done' : ''}">
                  <span class="nx-mission-check">${isDone ? '✓' : ''}</span>
                  <span class="nx-mission-text">${esc(m.label)}</span>
                  <span class="nx-mission-xp">+${m.xp} XP</span>
                  ${isDone ? '' : `<button class="nx-btn nx-btn-ghost nx-btn-sm" type="button" data-go="${goFor[m.id] || 'dashboard'}">${esc(t('ms.go'))}</button>`}
                </div>`;
            }).join('')}
          </div>
        </div>

        <div class="nx-card">
          <div class="nx-card-head">
            <div>
              <div class="nx-card-title">${esc(t('ms.path'))}</div>
              <div class="nx-card-sub">${info.next ? esc(t('ms.path.to', { n: info.remaining, name: levelName(info.next) })) : esc(t('level.max'))}</div>
            </div>
            <span class="nx-chip is-purple">${num(earned + ' / ' + BADGES.length)}</span>
          </div>
          <div class="nx-bar is-tall" style="margin-bottom:18px"><i style="width:${info.pct}%"></i></div>
          <div class="nx-path">
            ${LEVELS.map((level, i) => {
              const stateCls = i < info.index ? 'is-done' : i === info.index ? 'is-current' : '';
              return `
                <div class="nx-path-item ${stateCls}">
                  <span class="nx-path-dot">${i < info.index ? '✓' : i + 1}</span>
                  <div>
                    <div class="nx-path-name">${esc(levelName(level.name))}</div>
                    <div class="nx-path-xp">${i === info.index ? esc(t('ms.here', { n: level.xp })) : `${level.xp} XP`}</div>
                  </div>
                </div>`;
            }).join('')}
          </div>
        </div>
      </div>

      <div class="nx-page-head" style="margin:28px 0 14px">
        <div>
          <div class="nx-eyebrow">${esc(t('ms.achievements'))}</div>
          <h2 class="nx-page-title" style="font-size:20px">${esc(t('ms.badges'))}</h2>
        </div>
        <span class="nx-chip">${esc(t('ms.unlocked', { n: earned }))}</span>
      </div>
      <div class="nx-badges">
        ${badgeItems().map((badge) => {
          const isEarned = Boolean(state.badges[badge.id]);
          return `
            <div class="nx-badge ${isEarned ? 'is-earned' : ''}">
              <div class="nx-badge-icon">${ICONS[badge.icon] || ICONS.spark}</div>
              <div class="nx-badge-name">${esc(badge.name)}</div>
              <div class="nx-badge-desc">${esc(badge.desc)}</div>
            </div>`;
        }).join('')}
      </div>

      <div class="nx-page-head" style="margin:28px 0 14px">
        <div>
          <div class="nx-eyebrow">${esc(t('ms.history'))}</div>
          <h2 class="nx-page-title" style="font-size:20px">${esc(t('ms.log'))}</h2>
        </div>
        <span class="nx-chip">${esc(state.activity.length === 1 ? t('ms.entries.one', { n: 1 }) : t('ms.entries', { n: state.activity.length }))}</span>
      </div>
      <div class="nx-card">
        <div class="nx-feed">
          ${state.activity.length ? state.activity.map((item) => `
            <div class="nx-feed-item">
              <span class="nx-feed-dot ${item.kind === 'purple' ? 'is-purple' : item.kind === 'ok' ? 'is-ok' : ''}"></span>
              <div style="flex:1">
                <div class="nx-feed-text">${esc(isArabic() && item.ar ? item.ar : item.text)}</div>
                <div class="nx-feed-time">${timeAgo(item.ts)}</div>
              </div>
            </div>`).join('') : '<div class="nx-empty">No activity yet.</div>'}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:18px;padding-top:16px;border-top:1px solid var(--nx-line)">
          <span class="nx-hint">${esc(t('ms.reset.hint'))}</span>
          <button class="nx-btn nx-btn-ghost nx-btn-sm" type="button" data-reset-progress>${ICONS.reset}<span>${esc(t('ms.reset'))}</span></button>
        </div>
      </div>
      ${footerHtml()}`;
  }

  let resetArmed = false;

  function wireMissions() {
    $$('[data-go]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.go));
    });
    const reset = $('[data-reset-progress]');
    if (reset) {
      reset.addEventListener('click', () => {
        if (!resetArmed) {
          resetArmed = true;
          reset.innerHTML = `${ICONS.alert}<span>${esc(t('ms.confirm'))}</span>`;
          setTimeout(() => {
            resetArmed = false;
            const btn = $('[data-reset-progress]');
            if (btn) btn.innerHTML = `${ICONS.reset}<span>${esc(t('ms.reset'))}</span>`;
          }, 4000);
          return;
        }
        resetArmed = false;
        const keepLang = lang;
        state = freshState();
        state.lang = keepLang;
        save();
        pushActivity('Index reset', 'ok', t('act.reset'));
        toast(t('toast.reset'), ICONS.reset);
        render();
      });
    }
  }

  /* ------------------------------------------------------------------ boot */

  /* ------------------------------------------- palette, overlays, progress */

  function isTypingTarget(node) {
    if (!node || !node.tagName) return false;
    const tag = node.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || node.isContentEditable === true;
  }

  function paletteCommands() {
    const list = [];
    NAV.forEach((item) => {
      list.push({ id: 'go.' + item.id, label: t(NAV_LABELS[item.id]), hint: t('pal.go'), icon: ICONS[item.icon], run: () => navigate(item.id) });
    });
    LAB_TABS.forEach((tab) => {
      list.push({
        id: 'tab.' + tab.id,
        label: t(tab.label),
        hint: t('pal.tab'),
        icon: ICONS.shield,
        run: () => { labTab = tab.id; if (route === 'lab') render(); else navigate('lab'); }
      });
    });
    const ms = missionsState();
    missionsForToday().forEach((mission) => {
      if (ms.done[mission.id]) return;
      list.push({
        id: 'ms.' + mission.id,
        label: t('pal.mission', { label: missionLabel(mission.id, mission.label) }),
        hint: '+' + mission.xp + ' XP',
        icon: ICONS.target,
        run: () => navigate('missions')
      });
    });
    list.push({ id: 'act.lang', label: t('pal.lang'), hint: lang === 'ar' ? 'EN' : 'AR', icon: ICONS.spark, run: () => setLang(lang === 'ar' ? 'en' : 'ar') });
    list.push({
      id: 'act.settings',
      label: t('pal.settings'),
      hint: t('pal.go'),
      icon: ICONS.lock,
      run: () => {
        navigate('assistant');
        setTimeout(() => {
          const field = $('#nx-key');
          if (field) {
            field.focus();
            field.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
          }
        }, 90);
      }
    });
    list.push({ id: 'act.keys', label: t('pal.shortcuts'), hint: '?', icon: ICONS.keyboard, run: () => openKeys() });
    return list;
  }

  function fuzzyScore(needle, haystack) {
    if (!needle) return 1;
    const n = needle.toLowerCase();
    const h = haystack.toLowerCase();
    let i = 0;
    let score = 0;
    let streak = 0;
    for (let j = 0; j < h.length && i < n.length; j += 1) {
      if (h.charAt(j) === n.charAt(i)) {
        i += 1;
        streak += 1;
        score += 1 + streak;
        if (j === 0 || h.charAt(j - 1) === ' ' || h.charAt(j - 1) === ':') score += 3;
      } else {
        streak = 0;
      }
    }
    return i === n.length ? score : -1;
  }

  let paletteItems = [];
  let paletteIndex = 0;
  let paletteReturn = null;

  function palettePaint() {
    const listEl = $('#nx-pal-list');
    if (!listEl) return;
    if (!paletteItems.length) {
      listEl.innerHTML = '<div class="nx-pal-empty">' + esc(t('pal.empty')) + '</div>';
      return;
    }
    listEl.innerHTML = paletteItems.map((cmd, i) => (
      '<button class="nx-pal-item' + (i === paletteIndex ? ' is-on' : '') + '" type="button" role="option" id="nx-pal-opt-' + i + '" aria-selected="' + (i === paletteIndex ? 'true' : 'false') + '" data-pal-index="' + i + '">'
      + '<span class="nx-pal-ico">' + cmd.icon + '</span>'
      + '<span class="nx-pal-label">' + esc(cmd.label) + '</span>'
      + '<span class="nx-pal-hint">' + esc(cmd.hint) + '</span>'
      + '</button>'
    )).join('');
    $$('.nx-pal-item', listEl).forEach((btn) => {
      btn.addEventListener('click', () => runPalette(Number(btn.dataset.palIndex)));
      btn.addEventListener('mousemove', () => {
        const i = Number(btn.dataset.palIndex);
        if (i === paletteIndex) return;
        paletteIndex = i;
        $$('.nx-pal-item', listEl).forEach((node, k) => {
          node.classList.toggle('is-on', k === i);
          node.setAttribute('aria-selected', k === i ? 'true' : 'false');
        });
      });
    });
    const input = $('#nx-pal-input');
    if (input) input.setAttribute('aria-activedescendant', 'nx-pal-opt-' + paletteIndex);
  }

  function paletteFilter() {
    const input = $('#nx-pal-input');
    const query = input ? input.value.trim() : '';
    paletteItems = paletteCommands()
      .map((cmd) => ({ cmd, score: fuzzyScore(query, cmd.label + ' ' + cmd.hint) }))
      .filter((row) => row.score >= 0)
      .sort((a, b) => b.score - a.score)
      .map((row) => row.cmd);
    if (paletteIndex >= paletteItems.length) paletteIndex = Math.max(0, paletteItems.length - 1);
    palettePaint();
  }

  function movePalette(delta) {
    if (!paletteItems.length) return;
    paletteIndex = (paletteIndex + delta + paletteItems.length) % paletteItems.length;
    const listEl = $('#nx-pal-list');
    $$('.nx-pal-item', listEl).forEach((node, k) => {
      node.classList.toggle('is-on', k === paletteIndex);
      node.setAttribute('aria-selected', k === paletteIndex ? 'true' : 'false');
    });
    const active = $('#nx-pal-opt-' + paletteIndex);
    if (active) active.scrollIntoView({ block: 'nearest' });
    const input = $('#nx-pal-input');
    if (input) input.setAttribute('aria-activedescendant', 'nx-pal-opt-' + paletteIndex);
  }

  function runPalette(index) {
    const cmd = paletteItems[index];
    if (!cmd) return;
    closePalette();
    setTimeout(() => { try { cmd.run(); } catch (err) { /* a command never takes the app down */ } }, 0);
  }

  function openPalette() {
    const el = $('#nx-palette');
    const input = $('#nx-pal-input');
    if (!el || !input || !el.hidden) return;
    paletteReturn = document.activeElement;
    paletteIndex = 0;
    input.value = '';
    paletteFilter();
    el.hidden = false;
    document.body.classList.add('nx-modal-open');
    input.focus();
  }

  function closePalette() {
    const el = $('#nx-palette');
    if (!el || el.hidden) return;
    el.hidden = true;
    document.body.classList.remove('nx-modal-open');
    if (paletteReturn && typeof paletteReturn.focus === 'function') paletteReturn.focus();
    paletteReturn = null;
  }

  let keysReturn = null;

  function openKeys() {
    const el = $('#nx-keys');
    if (!el) return;
    closePalette();
    keysReturn = document.activeElement;
    el.hidden = false;
    document.body.classList.add('nx-modal-open');
    const close = $('[data-keys-close]', el);
    if (close) close.focus();
  }

  function closeKeys() {
    const el = $('#nx-keys');
    if (!el || el.hidden) return;
    el.hidden = true;
    document.body.classList.remove('nx-modal-open');
    if (keysReturn && typeof keysReturn.focus === 'function') keysReturn.focus();
    keysReturn = null;
  }

  function positionTabIndicator() {
    const tabs = $('.nx-tabs');
    if (!tabs) return;
    const active = $('.nx-tab.is-active', tabs);
    const ind = $('.nx-tab-ind', tabs);
    if (!active || !ind) return;
    ind.style.width = active.offsetWidth + 'px';
    ind.style.transform = 'translateX(' + active.offsetLeft + 'px)';
    ind.style.opacity = '1';
  }

  let progressRaf = 0;

  function updateScrollProgress() {
    const bar = $('#nx-progress');
    const fill = $('#nx-progress-fill');
    if (!bar || !fill) return;
    const doc = document.scrollingElement || document.documentElement;
    const max = doc.scrollHeight - doc.clientHeight;
    if (max <= 8) {
      bar.classList.add('is-off');
      fill.style.width = '0%';
      return;
    }
    bar.classList.remove('is-off');
    const pct = Math.min(1, Math.max(0, doc.scrollTop / max));
    fill.style.width = (pct * 100).toFixed(2) + '%';
  }

  function onScrollProgress() {
    if (progressRaf) return;
    progressRaf = requestAnimationFrame(() => { progressRaf = 0; updateScrollProgress(); });
  }

  function mountShell() {
    let host = document.getElementById('neurox-app');
    if (!host) {
      host = document.createElement('div');
      host.id = 'neurox-app';
      const mount = document.getElementById('root') || document.body;
      mount.appendChild(host);
    }
    host.innerHTML = shellHtml();

    $$('.nx-nav-item').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.route));
    });
    const navButtons = $$('.nx-nav-item');
    navButtons.forEach((btn, i) => {
      btn.addEventListener('keydown', (ev) => {
        if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp' && ev.key !== 'Home' && ev.key !== 'End') return;
        ev.preventDefault();
        let next = i;
        if (ev.key === 'ArrowDown') next = (i + 1) % navButtons.length;
        if (ev.key === 'ArrowUp') next = (i - 1 + navButtons.length) % navButtons.length;
        if (ev.key === 'Home') next = 0;
        if (ev.key === 'End') next = navButtons.length - 1;
        navButtons[next].focus();
      });
    });
    const burger = $('[data-burger]');
    const side = $('#nx-side');
    const scrim = $('[data-scrim]');
    if (burger && side && scrim) {
      burger.addEventListener('click', () => {
        side.classList.add('is-open');
        scrim.classList.add('is-open');
      });
      scrim.addEventListener('click', closeDrawer);
    }
    $$('[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.lang !== lang) setLang(btn.dataset.lang);
      });
    });

    $$('[data-palette-open]').forEach((btn) => btn.addEventListener('click', openPalette));
    $$('[data-keys-open]').forEach((btn) => btn.addEventListener('click', openKeys));
    $$('[data-keys-close]').forEach((btn) => btn.addEventListener('click', closeKeys));
    const palScrim = $('[data-pal-dismiss]');
    if (palScrim) palScrim.addEventListener('click', closePalette);
    const keysScrim = $('[data-keys-dismiss]');
    if (keysScrim) keysScrim.addEventListener('click', closeKeys);
    const palInput = $('#nx-pal-input');
    if (palInput) {
      palInput.addEventListener('input', () => { paletteIndex = 0; paletteFilter(); });
      palInput.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowDown') { ev.preventDefault(); movePalette(1); return; }
        if (ev.key === 'ArrowUp') { ev.preventDefault(); movePalette(-1); return; }
        if (ev.key === 'Enter') { ev.preventDefault(); runPalette(paletteIndex); return; }
        if (ev.key === 'Escape') { ev.preventDefault(); closePalette(); return; }
        if (ev.key === 'Tab') {
          ev.preventDefault();
          const items = $$('.nx-pal-item');
          if (!items.length) return;
          const at = items.indexOf(document.activeElement);
          const next = ev.shiftKey ? (at <= 0 ? items.length - 1 : at - 1) : (at === items.length - 1 || at < 0 ? 0 : at + 1);
          items[next].focus();
        }
      });
    }
  }

  function init() {
    const requested = (new URLSearchParams(window.location.search).get('lang') || '').toLowerCase();
    if (requested === 'ar' || requested === 'en') {
      lang = requested;
      state.lang = requested;
      save();
    }
    applyLanguage();
    mountShell();
    touchStreak();
    missionsState();
    if (!state.activity.length) {
      pushActivity('Workspace started', 'ok', t('act.init'));
    }
    window.addEventListener('hashchange', render);
    document.addEventListener('keydown', (ev) => {
      const meta = ev.metaKey || ev.ctrlKey;
      if (meta && (ev.key === 'k' || ev.key === 'K')) {
        ev.preventDefault();
        const el = $('#nx-palette');
        if (el && !el.hidden) closePalette(); else openPalette();
        return;
      }
      if (ev.key === 'Escape') {
        closePalette();
        closeKeys();
        closeDrawer();
        return;
      }
      if (ev.key === '?' && !isTypingTarget(ev.target)) {
        ev.preventDefault();
        openKeys();
        return;
      }
      if (!meta && !ev.altKey && !ev.shiftKey && /^[1-9]$/.test(ev.key) && !isTypingTarget(ev.target)) {
        const pal = $('#nx-palette');
        const keys = $('#nx-keys');
        if ((pal && !pal.hidden) || (keys && !keys.hidden)) return;
        // On the dashboard the two hero actions own 1 and 2.
        const hero = $('[data-hero="' + ev.key + '"]');
        if (hero) {
          ev.preventDefault();
          hero.click();
          return;
        }
        const target = NAV[Number(ev.key) - 1];
        if (target) {
          ev.preventDefault();
          navigate(target.id);
        }
      }
    });
    window.addEventListener('scroll', onScrollProgress, { passive: true });
    window.addEventListener('resize', onScrollProgress);
    window.addEventListener('resize', positionTabIndicator);
    render();
    checkBadges();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return { version: '1.0.0', navigate, getState: () => state };
})();

if (typeof window !== 'undefined') {
  window.NEUROX = APP;
}
