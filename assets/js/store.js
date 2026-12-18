/* 法研 · 数据聚合与本地状态
 * 所有学习进度仅保存在浏览器 localStorage（key: fayan-kb-v1），不上传服务器。
 */
(function () {
  const F = (window.FAYAN = window.FAYAN || {});
  const STORAGE_KEY = 'fayan-kb-v1';
  const DAILY_GOAL = 8;

  /* ────────── 日期工具（全部使用本地日历日） ────────── */
  const pad2 = (n) => String(n).padStart(2, '0');
  const dateStr = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const parseDate = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]) ? d : null;
  };
  const addDays = (s, n) => {
    const d = parseDate(s) || new Date();
    d.setDate(d.getDate() + n);
    return dateStr(d);
  };
  const diffDays = (a, b) => {
    const da = parseDate(a);
    const db = parseDate(b);
    if (!da || !db) return 0;
    return Math.round((Date.UTC(db.getFullYear(), db.getMonth(), db.getDate()) - Date.UTC(da.getFullYear(), da.getMonth(), da.getDate())) / 86400000);
  };
  const todayStr = () => dateStr();
  const formatDateCN = (s) => {
    const d = parseDate(s);
    return d ? `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日` : '待设置';
  };
  const formatDateDot = (s) => {
    const d = parseDate(s);
    return d ? `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())}` : '待设置';
  };
  const weekdayShort = (s) => {
    const d = parseDate(s);
    return d ? '日一二三四五六'[d.getDay()] : '';
  };

  /* 初试通常在 12 月倒数第二个周末；这里按“12 月倒数第二个周六”估算，仅作默认目标日，可随时修改 */
  function examDateForYear(admissionYear) {
    const y = Number(admissionYear) - 1;
    const d = new Date(y, 11, 31);
    while (d.getDay() !== 6) d.setDate(d.getDate() - 1);
    d.setDate(d.getDate() - 7);
    return dateStr(d);
  }
  function defaultAdmissionYear(now = new Date()) {
    return now.getMonth() >= 8 ? now.getFullYear() + 2 : now.getFullYear() + 1;
  }
  function defaultTargetDate() {
    return examDateForYear(defaultAdmissionYear());
  }
  function presetYears() {
    const base = defaultAdmissionYear();
    const today = todayStr();
    const years = [base - 1, base, base + 1, base + 2, base + 3].filter((y) => diffDays(today, examDateForYear(y)) >= 0);
    return years.slice(0, 4);
  }
  function admissionYearFor(targetDate) {
    const d = parseDate(targetDate);
    if (!d) return defaultAdmissionYear();
    return d.getMonth() >= 5 ? d.getFullYear() + 1 : d.getFullYear();
  }

  /* ────────── 数据聚合 ────────── */
  const subjects = Array.isArray(F.SUBJECTS) ? F.SUBJECTS : [];
  const subjectById = {};
  subjects.forEach((s, i) => {
    s.order = i;
    s.chapters = s.chapters || [];
    s.chapters.forEach((c, ci) => {
      c.order = ci;
      c.short = c.short || c.name;
    });
    subjectById[s.id] = s;
  });

  function deriveQuestionTypes(t) {
    if (t.importance >= 3) {
      if (['criminal', 'civil'].includes(t.subject)) return ['单选', '多选', '简答', '法条分析', '案例分析'];
      if (['jurisprudence', 'constitution'].includes(t.subject)) return ['单选', '多选', '简答', '论述', '材料分析'];
      return ['单选', '多选', '简答', '论述'];
    }
    if (t.importance === 2 || t.frequency === '高频') return ['单选', '多选', '简答'];
    return ['单选', '多选'];
  }

  const content = F.CONTENT || {};
  const baseTopics = (Array.isArray(F.TOPIC_META) ? F.TOPIC_META : []).map((meta, idx) => {
    const c = content[meta.id] || {};
    const subj = subjectById[meta.subject];
    const ch = subj ? subj.chapters.find((x) => x.name === meta.chapter) : null;
    const t = Object.assign({}, meta, c);
    t.order = idx;
    t.subjectName = subj ? subj.name : meta.subject;
    t.subjectChar = subj ? subj.char : '法';
    t.colorVar = subj ? subj.colorVar : '--accent';
    t.chapterShort = ch ? (ch.short || ch.name) : meta.chapter;
    t.importanceLabel = (F.IMPORTANCE_LABEL && F.IMPORTANCE_LABEL[meta.importance]) || '';
    t.questionTypes = deriveQuestionTypes(t);
    t.keyPoints = Array.isArray(t.keyPoints) ? t.keyPoints : [];
    t.pitfalls = Array.isArray(t.pitfalls) ? t.pitfalls : [];
    t.related = Array.isArray(t.related) ? t.related.filter((id) => id !== t.id) : [];
    t.searchText = [
      t.title, t.chapter, t.subjectName, t.summary, t.mnemonic, t.basis,
      ...(t.keyPoints || []), ...(t.pitfalls || []).map((p) => `${p.title || ''} ${p.detail || ''}`)
    ].filter(Boolean).join(' ').toLowerCase();
    return t;
  });

  function buildTopicIndex(list) {
    const byId = {};
    const order = {};
    list.forEach((t, i) => { byId[t.id] = t; order[t.id] = i; });
    const out = {};
    const inc = {};
    list.forEach((t) => { out[t.id] = (t.related || []).filter((id) => byId[id]); inc[t.id] = []; });
    list.forEach((t) => { (out[t.id] || []).forEach((rid) => { if (inc[rid]) inc[rid].push(t.id); }); });
    return { byId, order, out, inc };
  }

  // 运行期可能加入“我的知识点”，因此 topics / 索引都使用可变绑定
  let topics = baseTopics.slice();
  let idx0 = buildTopicIndex(topics);
  let topicsById = idx0.byId;
  let topicOrder = idx0.order;
  let relatedOut = idx0.out;
  let relatedIn = idx0.inc;
  const baseTopicCount = baseTopics.length;

  const objective = Array.isArray(F.QUESTIONS_OBJECTIVE) ? F.QUESTIONS_OBJECTIVE : [];
  const subjective = Array.isArray(F.QUESTIONS_SUBJECTIVE) ? F.QUESTIONS_SUBJECTIVE : [];
  const questionsById = {};
  [...objective, ...subjective].forEach((q) => { questionsById[q.id] = q; });

  const laws = Array.isArray(F.LAWS) ? F.LAWS : [];
  const cases = Array.isArray(F.CASES) ? F.CASES : [];
  const templates = Array.isArray(F.TEMPLATES) ? F.TEMPLATES : [];
  const answerPrinciples = Array.isArray(F.ANSWER_PRINCIPLES) ? F.ANSWER_PRINCIPLES : [];
  const tracks = Array.isArray(F.EXAM_TRACKS) ? F.EXAM_TRACKS : [];
  const timeline = Array.isArray(F.EXAM_TIMELINE) ? F.EXAM_TIMELINE : [];
  const phases = Array.isArray(F.PHASES) ? F.PHASES : [];
  const weeklyRhythm = Array.isArray(F.WEEKLY_RHYTHM) ? F.WEEKLY_RHYTHM : [];
  const schools = Array.isArray(F.SCHOOLS) ? F.SCHOOLS : [];
  const schoolBoards = Array.isArray(F.SCHOOL_BOARDS) ? F.SCHOOL_BOARDS : [];
  const schoolCriteria = Array.isArray(F.SCHOOL_CRITERIA) ? F.SCHOOL_CRITERIA : [];
  const planNotes = Array.isArray(F.PLAN_NOTES) ? F.PLAN_NOTES : [];

  F.DATA = {
    subjects, subjectById, topics, topicsById, topicOrder,
    relatedOut, relatedIn,
    objective, subjective, questionsById,
    laws, cases, templates, answerPrinciples,
    tracks, timeline, phases, weeklyRhythm, schools, schoolBoards, schoolCriteria, planNotes,
    bridges: Array.isArray(F.SUBJECT_BRIDGES) ? F.SUBJECT_BRIDGES : []
  };

  /* ────────── 初始状态 ────────── */
  const DEFAULT_STATE = {
    version: 1,
    onboarded: false,
    theme: 'paper',
    track: 'law',
    targetDate: defaultTargetDate(),
    targetSchool: '',
    favorites: [],
    mastery: {},
    reviews: {},
    subjective: {},
    objective: { records: {}, wrong: [] },
    activity: {},
    dailyTasks: {},
    planChecks: {},
    checkins: {},
    customTopics: [],
    mockRecords: []
  };

  const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const uniqStrings = (arr, max = 500) => Array.from(new Set((Array.isArray(arr) ? arr : []).filter((x) => typeof x === 'string'))).slice(0, max);
  const clampText = (v, max = 500) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);

  /* 清洗用户新增的知识点（仅保留可序列化字段） */
  function cleanCustomTopic(raw, idx = 0) {
    if (!isObj(raw)) return null;
    const subject = subjectById[raw.subject] ? raw.subject : null;
    const title = clampText(raw.title, 50);
    if (!subject || title.length < 2) return null;
    const id = typeof raw.id === 'string' && /^custom-[A-Za-z0-9_-]{4,64}$/.test(raw.id)
      ? raw.id
      : `custom-${Date.now().toString(36)}-${idx}`;
    const importance = [1, 2, 3].includes(Number(raw.importance)) ? Number(raw.importance) : 2;
    const keyPoints = (Array.isArray(raw.keyPoints) ? raw.keyPoints : [])
      .map((p) => clampText(p, 160)).filter(Boolean).slice(0, 8);
    const pitfalls = (Array.isArray(raw.pitfalls) ? raw.pitfalls : [])
      .map((p) => (isObj(p) ? { title: clampText(p.title, 30), detail: clampText(p.detail, 160) } : null))
      .filter((p) => p && (p.title || p.detail)).slice(0, 4);
    const framework = (Array.isArray(raw.framework) ? raw.framework : [])
      .map((p) => clampText(p, 120)).filter(Boolean).slice(0, 5);
    return {
      id,
      title,
      subject,
      chapter: clampText(raw.chapter, 20) || '我的补充',
      importance,
      summary: clampText(raw.summary, 220),
      keyPoints,
      basis: clampText(raw.basis, 160),
      basisNote: clampText(raw.basisNote, 120),
      mnemonic: clampText(raw.mnemonic, 80),
      pitfalls,
      examTips: clampText(raw.examTips, 200),
      framework,
      example: clampText(raw.example, 220),
      related: [],
      createdAt: Number(raw.createdAt) || Date.now(),
      updatedAt: Number(raw.updatedAt) || Date.now()
    };
  }

  function normalizeCustomTopic(c, i) {
    const subj = subjectById[c.subject];
    const t = Object.assign({}, c);
    t.order = baseTopicCount + i;
    t.custom = true;
    t.subjectName = subj ? subj.name : c.subject;
    t.subjectChar = subj ? subj.char : '法';
    t.colorVar = subj ? subj.colorVar : '--accent';
    t.chapterShort = c.chapter || '我的补充';
    t.importance = [1, 2, 3].includes(c.importance) ? c.importance : 2;
    t.frequency = t.importance === 3 ? '高频' : t.importance === 2 ? '中频' : '低频';
    t.importanceLabel = (F.IMPORTANCE_LABEL && F.IMPORTANCE_LABEL[t.importance]) || '';
    t.questionTypes = ['背诵', '简答', '论述'];
    t.keyPoints = Array.isArray(c.keyPoints) ? c.keyPoints : [];
    t.pitfalls = Array.isArray(c.pitfalls) ? c.pitfalls : [];
    t.related = [];
    t.framework = Array.isArray(c.framework) ? c.framework : [];
    t.examTips = c.examTips || '';
    t.basis = c.basis || '自拟知识点';
    t.summary = c.summary || '我添加的知识点，点击编辑可继续补充。';
    t.mnemonic = c.mnemonic || '';
    t.searchText = [
      t.title, t.chapter, t.subjectName, t.summary, t.mnemonic, t.basis,
      ...(t.keyPoints || []), ...(t.pitfalls || []).map((p) => `${p.title || ''} ${p.detail || ''}`)
    ].filter(Boolean).join(' ').toLowerCase();
    return t;
  }

  function sanitize(raw) {
    const base = JSON.parse(JSON.stringify(DEFAULT_STATE));
    const r = isObj(raw) ? raw : {};
    const s = Object.assign(base, r);
    s.onboarded = !!r.onboarded;
    s.theme = ['paper', 'navy'].includes(r.theme) ? r.theme : 'paper';
    const trackIds = tracks.map((t) => t.id);
    s.track = trackIds.length ? (trackIds.includes(r.track) ? r.track : trackIds[0]) : (r.track || 'law');
    s.targetDate = parseDate(r.targetDate) ? r.targetDate : defaultTargetDate();
    s.targetSchool = typeof r.targetSchool === 'string' ? r.targetSchool.slice(0, 40) : '';

    // 自定义知识点先清洗，后续收藏 / 掌握 / 复习记录需要识别这些 id
    s.customTopics = [];
    const customIds = new Set();
    if (Array.isArray(r.customTopics)) {
      r.customTopics.slice(0, 200).forEach((rawTopic, i) => {
        const c = cleanCustomTopic(rawTopic, i);
        if (!c) return;
        if (customIds.has(c.id) || topicsById[c.id]) c.id = `custom-${Date.now().toString(36)}-${i}`;
        if (customIds.has(c.id)) return;
        customIds.add(c.id);
        s.customTopics.push(c);
      });
    }
    const knownTopic = (id) => !!topicsById[id] || customIds.has(id);
    s.favorites = uniqStrings(r.favorites).filter((id) => knownTopic(id));
    s.mastery = {};
    if (isObj(r.mastery)) {
      Object.keys(r.mastery).forEach((id) => {
        if (knownTopic(id) && ['learning', 'mastered'].includes(r.mastery[id])) s.mastery[id] = r.mastery[id];
      });
    }
    s.reviews = {};
    if (isObj(r.reviews)) {
      Object.keys(r.reviews).forEach((id) => {
        const v = r.reviews[id];
        if (knownTopic(id) && isObj(v) && parseDate(v.due)) {
          s.reviews[id] = {
            due: v.due,
            stage: Number.isFinite(v.stage) ? Math.max(0, Math.min(4, Math.round(v.stage))) : 0,
            last: parseDate(v.last) ? v.last : '',
            rating: [0, 1, 2].includes(v.rating) ? v.rating : undefined
          };
        }
      });
    }
    s.subjective = {};
    if (isObj(r.subjective)) {
      Object.keys(r.subjective).forEach((id) => {
        if (questionsById[id] && ['ok', 'weak'].includes(r.subjective[id])) s.subjective[id] = r.subjective[id];
      });
    }
    s.objective = { records: {}, wrong: [] };
    if (isObj(r.objective)) {
      if (isObj(r.objective.records)) {
        Object.keys(r.objective.records).forEach((id) => {
          const v = r.objective.records[id];
          if (!questionsById[id] || !isObj(v)) return;
          s.objective.records[id] = {
            attempts: Math.max(0, Math.round(Number(v.attempts) || 0)),
            correct: Math.max(0, Math.round(Number(v.correct) || 0)),
            lastChoice: v.lastChoice,
            lastCorrect: !!v.lastCorrect,
            at: Number(v.at) || 0
          };
        });
      }
      s.objective.wrong = uniqStrings(r.objective.wrong).filter((id) => questionsById[id]);
    }
    s.activity = {};
    if (isObj(r.activity)) {
      Object.keys(r.activity).forEach((d) => {
        if (!parseDate(d) || !isObj(r.activity[d])) return;
        const a = r.activity[d];
        s.activity[d] = {
          reviews: Math.max(0, Number(a.reviews) || 0),
          quizzes: Math.max(0, Number(a.quizzes) || 0),
          topics: Math.max(0, Number(a.topics) || 0),
          tasks: Math.max(0, Number(a.tasks) || 0)
        };
      });
    }
    s.dailyTasks = {};
    if (isObj(r.dailyTasks)) {
      Object.keys(r.dailyTasks).forEach((d) => {
        if (!parseDate(d)) return;
        const arr = Array.isArray(r.dailyTasks[d]) ? r.dailyTasks[d].filter((x) => ['learn', 'review', 'quiz'].includes(x)) : [];
        if (arr.length) s.dailyTasks[d] = Array.from(new Set(arr));
      });
    }
    s.planChecks = {};
    if (isObj(r.planChecks)) {
      Object.keys(r.planChecks).forEach((id) => { if (r.planChecks[id]) s.planChecks[id] = true; });
    }
    s.checkins = {};
    if (isObj(r.checkins)) {
      Object.keys(r.checkins).forEach((d) => { if (parseDate(d) && r.checkins[d]) s.checkins[d] = true; });
    }
    s.mockRecords = [];
    if (Array.isArray(r.mockRecords)) {
      s.mockRecords = r.mockRecords.slice(0, 20).map((m) => {
        if (!isObj(m) || !inRangeStr(m.title, 2, 40)) return null;
        return {
          paperId: m.paperId || '',
          title: clampText(m.title, 40),
          accuracy: m.accuracy === null ? null : Math.max(0, Math.min(100, Math.round(Number(m.accuracy) || 0))),
          objCorrect: Math.max(0, Math.round(Number(m.objCorrect) || 0)),
          objTotal: Math.max(0, Math.round(Number(m.objTotal) || 0)),
          subjOk: Math.max(0, Math.round(Number(m.subjOk) || 0)),
          subjTotal: Math.max(0, Math.round(Number(m.subjTotal) || 0)),
          total: Math.max(0, Math.round(Number(m.total) || 0)),
          timeSec: Math.max(0, Math.round(Number(m.timeSec) || 0)),
          at: Number(m.at) || 0
        };
      }).filter(Boolean);
    }
    return s;
  }

  function inRangeStr(v, min, max) {
    return typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return sanitize(raw ? JSON.parse(raw) : {});
    } catch (e) {
      return sanitize({});
    }
  }

  const state = load();

  /* 将内置考点与“我的知识点”合并为运行期列表，视图与统计都读取这一份 */
  function rebuildTopics() {
    const custom = (state.customTopics || []).map(normalizeCustomTopic);
    topics = [...baseTopics, ...custom];
    const idx = buildTopicIndex(topics);
    topicsById = idx.byId;
    topicOrder = idx.order;
    relatedOut = idx.out;
    relatedIn = idx.inc;
    if (F.DATA) {
      F.DATA.topics = topics;
      F.DATA.topicsById = topicsById;
      F.DATA.topicOrder = topicOrder;
      F.DATA.relatedOut = relatedOut;
      F.DATA.relatedIn = relatedIn;
    }
    // 清理已不存在考点的残留记录
    const known = (id) => !!topicsById[id];
    if (Array.isArray(state.favorites)) state.favorites = state.favorites.filter(known);
    if (isObj(state.mastery)) Object.keys(state.mastery).forEach((id) => { if (!known(id)) delete state.mastery[id]; });
    if (isObj(state.reviews)) Object.keys(state.reviews).forEach((id) => { if (!known(id)) delete state.reviews[id]; });
  }
  rebuildTopics();

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* 无痕模式下忽略 */ }
  }
  function update(fn) {
    if (typeof fn === 'function') fn(state);
    save();
    return state;
  }

  /* ────────── 主题与设置 ────────── */
  function applyTheme(theme = state.theme) {
    document.documentElement.dataset.theme = theme === 'navy' ? 'navy' : 'paper';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'navy' ? '#172B42' : '#F4EFE5');
  }
  function setTheme(theme) {
    if (!['paper', 'navy'].includes(theme)) return;
    state.theme = theme;
    applyTheme();
    save();
  }
  function setSettings(patch) {
    if (!patch || typeof patch !== 'object') return;
    if (patch.track && (!tracks.length || tracks.some((t) => t.id === patch.track))) state.track = patch.track;
    if (patch.targetDate && parseDate(patch.targetDate)) state.targetDate = patch.targetDate;
    if (typeof patch.targetSchool === 'string') state.targetSchool = patch.targetSchool.trim().slice(0, 40);
    if (patch.theme && ['paper', 'navy'].includes(patch.theme)) { state.theme = patch.theme; applyTheme(); }
    if (patch.onboarded !== undefined) state.onboarded = !!patch.onboarded;
    save();
  }
  function setTargetSchool(name) {
    state.targetSchool = String(name || '').trim().slice(0, 40);
    save();
  }

  /* ────────── 目标日与阶段 ────────── */
  function targetInfo() {
    const admissionYear = admissionYearFor(state.targetDate);
    const daysLeft = diffDays(todayStr(), state.targetDate);
    return {
      date: state.targetDate,
      dateCN: formatDateCN(state.targetDate),
      dateDot: formatDateDot(state.targetDate),
      admissionYear,
      label: `${admissionYear} 考研`,
      daysLeft,
      passed: daysLeft < 0
    };
  }
  function currentPhase() {
    const days = targetInfo().daysLeft;
    const keyword = days > 270 ? '基础' : days > 150 ? '强化' : days > 60 ? '真题' : '冲刺';
    let idx = phases.findIndex((p) => (p.name || '').includes(keyword));
    if (idx < 0) {
      idx = { 基础: 0, 强化: 1, 真题: 2, 冲刺: 3 }[keyword] || 0;
      idx = Math.min(idx, Math.max(0, phases.length - 1));
    }
    return { phase: phases[idx] || null, index: idx, keyword, daysLeft: days };
  }
  function phaseProgress(phase) {
    if (!phase || !Array.isArray(phase.tasks)) return { done: 0, total: 0, percent: 0 };
    const done = phase.tasks.filter((t) => state.planChecks[t.id]).length;
    const total = phase.tasks.length;
    return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
  }
  function togglePlanTask(id) {
    if (!id) return false;
    if (state.planChecks[id]) delete state.planChecks[id];
    else { state.planChecks[id] = true; bumpActivity('tasks'); }
    save();
    return !!state.planChecks[id];
  }

  /* ────────── 进度 / 掌握度 ────────── */
  const today = () => todayStr();
  function bumpActivity(kind) {
    const d = today();
    const a = state.activity[d] || (state.activity[d] = { reviews: 0, quizzes: 0, topics: 0, tasks: 0 });
    if (kind && kind in a) a[kind] += 1;
    save();
  }
  function activityOn(d) {
    const a = state.activity[d];
    return !!a && ((a.reviews || 0) + (a.quizzes || 0) + (a.topics || 0) + (a.tasks || 0) > 0);
  }
  function streak() {
    let d = today();
    if (!activityOn(d)) d = addDays(d, -1);
    let n = 0;
    let guard = 0;
    while (activityOn(d) && guard < 3700) { n += 1; d = addDays(d, -1); guard += 1; }
    return n;
  }
  function weekActivity() {
    const out = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = addDays(today(), -i);
      out.push({ date: d, weekday: weekdayShort(d), active: activityOn(d), isToday: i === 0 });
    }
    return out;
  }
  function masteredCount() {
    return topics.filter((t) => state.mastery[t.id] === 'mastered').length;
  }
  function learningCount() {
    return topics.filter((t) => state.mastery[t.id] === 'learning').length;
  }
  function subjectProgress(subjectId) {
    const list = topics.filter((t) => t.subject === subjectId);
    const mastered = list.filter((t) => state.mastery[t.id] === 'mastered').length;
    const learning = list.filter((t) => state.mastery[t.id] === 'learning').length;
    return { total: list.length, mastered, learning, percent: list.length ? Math.round((mastered / list.length) * 100) : 0 };
  }
  function overallProgress() {
    const total = topics.length;
    const mastered = masteredCount();
    return { total, mastered, learning: learningCount(), percent: total ? Math.round((mastered / total) * 100) : 0 };
  }
  function nextTopic() {
    const unmastered = topics.find((t) => state.mastery[t.id] !== 'mastered');
    if (unmastered) return unmastered;
    return topics.find((t) => t.frequency === '高频') || topics[0] || null;
  }
  function setMastery(id, value) {
    const t = topicsById[id];
    if (!t) return null;
    if (value === 'mastered') {
      state.mastery[id] = 'mastered';
      if (!state.reviews[id]) state.reviews[id] = { due: addDays(today(), 7), stage: 1, last: today(), rating: 2 };
    } else if (value === 'learning') {
      state.mastery[id] = 'learning';
      if (!state.reviews[id]) state.reviews[id] = { due: today(), stage: 0, last: today() };
      else { state.reviews[id].due = today(); state.reviews[id].stage = 0; }
    } else {
      delete state.mastery[id];
      delete state.reviews[id];
    }
    bumpActivity('topics');
    save();
    return state.mastery[id] || null;
  }
  function toggleFavorite(id) {
    if (!topicsById[id]) return false;
    if (state.favorites.includes(id)) state.favorites = state.favorites.filter((x) => x !== id);
    else state.favorites.push(id);
    save();
    return state.favorites.includes(id);
  }
  function isFavorite(id) {
    return state.favorites.includes(id);
  }

  /* ────────── 背诵节奏 ────────── */
  function isDue(t) {
    if (!t) return false;
    const r = state.reviews[t.id];
    if (r) return r.due <= today();
    if (state.mastery[t.id] === 'mastered') return false;
    return true;
  }
  function topicPriority(t) {
    const r = state.reviews[t.id];
    if (r && r.due < today()) return 0;
    if (r && r.due === today()) return 1;
    if (!r && state.mastery[t.id] === 'learning') return 2;
    return 3;
  }
  function dueTopics(subjectId) {
    const list = topics.filter((t) => (!subjectId || subjectId === 'all' || t.subject === subjectId) && isDue(t));
    return list.sort((a, b) => {
      const pa = topicPriority(a);
      const pb = topicPriority(b);
      if (pa !== pb) return pa - pb;
      const da = state.reviews[a.id]?.due || '';
      const db = state.reviews[b.id]?.due || '';
      if (da !== db && pa <= 1) return da < db ? -1 : 1;
      if (b.importance !== a.importance) return b.importance - a.importance;
      return a.order - b.order;
    });
  }
  function dailyGoal() { return DAILY_GOAL; }
  function todayReviewCount() { return state.activity[today()]?.reviews || 0; }
  function remainingQueue(subjectId) {
    const remainingGoal = Math.max(0, DAILY_GOAL - todayReviewCount());
    if (!remainingGoal) return [];
    return dueTopics(subjectId).slice(0, remainingGoal);
  }
  function remainingGoal() { return Math.max(0, DAILY_GOAL - todayReviewCount()); }
  function dueBySubject() {
    const counts = {};
    subjects.forEach((s) => { counts[s.id] = 0; });
    dueTopics().forEach((t) => { if (counts[t.subject] !== undefined) counts[t.subject] += 1; });
    return counts;
  }
  function nextIntervalDays(id, rating) {
    if (rating === 0) return 1;
    if (rating === 1) return 3;
    const prev = state.reviews[id] || {};
    const stage = Math.min((prev.stage || 0) + 1, 4);
    return [7, 14, 30, 30][Math.min(stage - 1, 3)];
  }
  function rateReview(id, rating) {
    const t = topicsById[id];
    if (!t || ![0, 1, 2].includes(rating)) return null;
    const prev = state.reviews[id] || {};
    let stage;
    let due;
    if (rating === 2) {
      stage = Math.min((prev.stage || 0) + 1, 4);
      due = addDays(today(), [7, 14, 30, 30][Math.min(stage - 1, 3)]);
    } else if (rating === 1) {
      stage = 0;
      due = addDays(today(), 3);
    } else {
      stage = 0;
      due = addDays(today(), 1);
    }
    state.reviews[id] = { due, stage, last: today(), rating };
    state.mastery[id] = rating === 2 ? 'mastered' : 'learning';
    bumpActivity('reviews');
    save();
    return { due, days: diffDays(today(), due), stage };
  }
  function pickExtraTopic(subjectId, excludeId) {
    const pool = dueTopics(subjectId).filter((t) => t.id !== excludeId);
    if (pool.length) return pool[0];
    const high = topics.filter((t) => (!subjectId || subjectId === 'all' || t.subject === subjectId) && t.frequency === '高频' && t.id !== excludeId);
    const fallback = high.length ? high : topics.filter((t) => t.id !== excludeId);
    if (!fallback.length) return null;
    return fallback[Math.floor(Math.random() * fallback.length)];
  }

  /* ────────── 刷题与错题 ────────── */
  function sameSet(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    const sa = [...a].map(Number).sort((x, y) => x - y);
    const sb = [...b].map(Number).sort((x, y) => x - y);
    return sa.every((v, i) => v === sb[i]);
  }
  function recordObjective(q, selected) {
    if (!q || q.type === 'subjective') return null;
    const correct = q.type === 'single' ? Number(selected) === Number(q.answer) : sameSet(selected, q.answer);
    const rec = state.objective.records[q.id] || { attempts: 0, correct: 0 };
    rec.attempts += 1;
    if (correct) rec.correct += 1;
    rec.lastChoice = selected;
    rec.lastCorrect = correct;
    rec.at = Date.now();
    state.objective.records[q.id] = rec;
    if (correct) state.objective.wrong = state.objective.wrong.filter((id) => id !== q.id);
    else if (!state.objective.wrong.includes(q.id)) state.objective.wrong.push(q.id);
    bumpActivity('quizzes');
    save();
    return correct;
  }
  function recordSubjective(q, result) {
    if (!q || q.type !== 'subjective' || !['ok', 'weak'].includes(result)) return null;
    state.subjective[q.id] = result;
    bumpActivity('quizzes');
    save();
    return result;
  }
  function removeWrong(qid) {
    state.objective.wrong = state.objective.wrong.filter((id) => id !== qid);
    if (state.subjective[qid] === 'weak') delete state.subjective[qid];
    save();
  }
  function wrongItems() {
    const out = [];
    state.objective.wrong.forEach((id) => {
      const q = questionsById[id];
      if (q && q.type !== 'subjective') out.push({ q, kind: 'objective', at: state.objective.records[id]?.at || 0 });
    });
    Object.keys(state.subjective).forEach((id) => {
      if (state.subjective[id] === 'weak') {
        const q = questionsById[id];
        if (q && q.type === 'subjective') out.push({ q, kind: 'subjective', at: 0 });
      }
    });
    return out;
  }
  function practiceStats() {
    const records = state.objective.records || {};
    let attempts = 0;
    let correct = 0;
    let unique = 0;
    Object.keys(records).forEach((id) => {
      attempts += records[id].attempts || 0;
      correct += records[id].correct || 0;
      unique += 1;
    });
    return {
      attempts,
      correct,
      unique,
      accuracy: attempts ? Math.round((correct / attempts) * 100) : null,
      objectiveWrong: state.objective.wrong.length,
      subjectiveWeak: Object.keys(state.subjective).filter((id) => state.subjective[id] === 'weak').length,
      subjectiveDone: Object.keys(state.subjective).length,
      wrongTotal: wrongItems().length
    };
  }
  function subjectAccuracy(subjectId) {
    let attempts = 0;
    let correct = 0;
    Object.keys(state.objective.records).forEach((id) => {
      const q = questionsById[id];
      if (!q || q.subject !== subjectId) return;
      const r = state.objective.records[id];
      attempts += r.attempts || 0;
      correct += r.correct || 0;
    });
    return attempts ? Math.round((correct / attempts) * 100) : null;
  }
  function subjectAttempts(subjectId) {
    let attempts = 0;
    Object.keys(state.objective.records).forEach((id) => {
      const q = questionsById[id];
      if (!q || q.subject !== subjectId) return;
      attempts += state.objective.records[id].attempts || 0;
    });
    return attempts;
  }
  function subjectMastery(subjectId) {
    const p = subjectProgress(subjectId);
    const acc = subjectAccuracy(subjectId);
    const attempts = subjectAttempts(subjectId);
    const started = p.mastered + p.learning > 0 || attempts > 0;
    if (!started) return { level: '未开始', cls: 'is-empty', score: 0, accuracy: null, attempts: 0, progress: p };
    const score = acc === null ? p.percent : Math.round(p.percent * 0.65 + acc * 0.35);
    const level = score >= 75 ? '掌握良好' : score >= 50 ? '基本掌握' : '需巩固';
    const cls = score >= 75 ? 'is-good' : score >= 50 ? 'is-mid' : 'is-weak';
    return { level, cls, score, accuracy: acc, attempts, progress: p };
  }
  function addMockRecord(rec) {
    if (!isObj(rec)) return null;
    const clean = {
      paperId: clampText(rec.paperId, 30),
      title: clampText(rec.title, 40),
      accuracy: rec.accuracy === null || rec.accuracy === undefined ? null : Math.max(0, Math.min(100, Math.round(Number(rec.accuracy) || 0))),
      objCorrect: Math.max(0, Math.round(Number(rec.objCorrect) || 0)),
      objTotal: Math.max(0, Math.round(Number(rec.objTotal) || 0)),
      subjOk: Math.max(0, Math.round(Number(rec.subjOk) || 0)),
      subjTotal: Math.max(0, Math.round(Number(rec.subjTotal) || 0)),
      total: Math.max(0, Math.round(Number(rec.total) || 0)),
      timeSec: Math.max(0, Math.round(Number(rec.timeSec) || 0)),
      at: Date.now()
    };
    state.mockRecords.unshift(clean);
    state.mockRecords = state.mockRecords.slice(0, 20);
    save();
    return clean;
  }
  function latestMockRecord(paperId) {
    return (state.mockRecords || []).find((m) => m.paperId === paperId) || null;
  }

  /* ────────── 我的知识点 ────────── */
  function addCustomTopic(data) {
    if (!isObj(data)) return null;
    const raw = Object.assign({}, data);
    raw.id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    raw.createdAt = Date.now();
    raw.updatedAt = raw.createdAt;
    const c = cleanCustomTopic(raw, state.customTopics.length);
    if (!c) return null;
    if (topicsById[c.id]) c.id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    state.customTopics.push(c);
    rebuildTopics();
    save();
    return topicsById[c.id] || null;
  }
  function updateCustomTopic(id, data) {
    const i = state.customTopics.findIndex((c) => c.id === id);
    if (i < 0 || !isObj(data)) return null;
    const raw = Object.assign({}, state.customTopics[i], data, { id, createdAt: state.customTopics[i].createdAt, updatedAt: Date.now() });
    const c = cleanCustomTopic(raw, i);
    if (!c) return null;
    c.id = id;
    state.customTopics[i] = c;
    rebuildTopics();
    save();
    return topicsById[id] || null;
  }
  function deleteCustomTopic(id) {
    const i = state.customTopics.findIndex((c) => c.id === id);
    if (i < 0) return false;
    state.customTopics.splice(i, 1);
    state.favorites = state.favorites.filter((x) => x !== id);
    delete state.mastery[id];
    delete state.reviews[id];
    rebuildTopics();
    save();
    return true;
  }
  function getCustomTopic(id) {
    return state.customTopics.find((c) => c.id === id) || null;
  }

  /* ────────── 每日三件事 ────────── */
  function dailyTasks() {
    const done = state.dailyTasks[today()] || [];
    const next = nextTopic();
    const due = remainingQueue('all');
    const wrongCount = wrongItems().length;
    return [
      {
        id: 'learn',
        icon: 'book',
        title: '精读 1 个核心考点',
        desc: next ? `${next.subjectName} · ${next.title}` : '从考点库开始',
        cta: '开始',
        href: next ? `#/topics?id=${encodeURIComponent(next.id)}` : '#/topics',
        done: done.includes('learn')
      },
      {
        id: 'review',
        icon: 'cards',
        title: '完成今日抽背',
        desc: due.length ? `待背 ${due.length} 张 · 约 6 分钟` : '今日抽背已完成，可加练',
        cta: due.length ? '去抽背' : '继续巩固',
        href: '#/review',
        done: done.includes('review')
      },
      {
        id: 'quiz',
        icon: 'quiz',
        title: '刷 10 道仿真题',
        desc: wrongCount ? `错题本待巩固 ${wrongCount} 题` : '客观 + 主观混合 · 即时解析',
        cta: '去刷题',
        href: '#/practice?start=quick10',
        done: done.includes('quiz')
      }
    ];
  }
  function toggleTask(id) {
    if (!['learn', 'review', 'quiz'].includes(id)) return false;
    const d = today();
    const arr = state.dailyTasks[d] || (state.dailyTasks[d] = []);
    const i = arr.indexOf(id);
    if (i >= 0) arr.splice(i, 1);
    else { arr.push(id); bumpActivity('tasks'); }
    if (!arr.length) delete state.dailyTasks[d];
    save();
    return arr.includes(id);
  }
  function taskDone(id) {
    return (state.dailyTasks[today()] || []).includes(id);
  }
  function isCheckedIn(date = today()) {
    return !!state.checkins[date];
  }
  function checkInToday() {
    if (state.checkins[today()]) return false;
    state.checkins[today()] = true;
    bumpActivity('tasks');
    save();
    return true;
  }
  function dailyProgress() {
    const tasks = dailyTasks();
    const tasksDone = tasks.filter((t) => t.done).length;
    const reviewsRaw = todayReviewCount();
    const reviewsDone = Math.min(reviewsRaw, DAILY_GOAL);
    const quizRaw = state.activity[today()]?.quizzes || 0;
    const quizDone = Math.min(quizRaw, 10);
    const itemsDone = tasksDone + reviewsDone + quizDone;
    const itemsTotal = 3 + DAILY_GOAL + 10;
    return {
      tasksDone, tasksGoal: 3,
      reviewsDone, reviewsGoal: DAILY_GOAL, reviewsRaw,
      quizDone, quizGoal: 10, quizRaw,
      percent: Math.round((itemsDone / itemsTotal) * 100),
      checkedIn: isCheckedIn()
    };
  }

  /* ────────── 法条 / 案例关联 ────────── */
  function lawsForTopic(topicId) {
    return laws.filter((l) => Array.isArray(l.topicIds) && l.topicIds.includes(topicId));
  }
  function casesForTopic(topicId) {
    return cases.filter((c) => Array.isArray(c.topicIds) && c.topicIds.includes(topicId));
  }
  function topicLabel(id) {
    return topicsById[id] ? topicsById[id].title : id;
  }

  /* ────────── 数据管理 ────────── */
  function exportJSON() {
    return JSON.stringify({ app: 'fayan', version: 1, exportedAt: new Date().toISOString(), data: state }, null, 2);
  }
  function importJSON(text) {
    try {
      const parsed = JSON.parse(text);
      const raw = parsed && parsed.data ? parsed.data : parsed;
      if (!isObj(raw)) return { ok: false, error: '文件格式不正确' };
      const next = sanitize(raw);
      Object.keys(state).forEach((k) => { delete state[k]; });
      Object.assign(state, next);
      rebuildTopics();
      applyTheme();
      save();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: '无法解析文件，请确认是法研导出的 JSON 备份' };
    }
  }
  function resetLearning() {
    const keep = {
      onboarded: state.onboarded,
      theme: state.theme,
      track: state.track,
      targetDate: state.targetDate,
      targetSchool: state.targetSchool,
      // 自定义知识点与收藏属于用户内容，清空学习进度时保留
      customTopics: JSON.parse(JSON.stringify(state.customTopics || [])),
      favorites: (state.favorites || []).slice()
    };
    Object.assign(state, JSON.parse(JSON.stringify(DEFAULT_STATE)), keep);
    rebuildTopics();
    save();
  }
  function setOnboarded() {
    state.onboarded = true;
    save();
  }

  F.store = {
    KEY: STORAGE_KEY,
    state,
    save,
    update,
    // 日期
    todayStr, parseDate, addDays, diffDays, formatDateCN, formatDateDot, weekdayShort,
    examDateForYear, defaultAdmissionYear, defaultTargetDate, presetYears, admissionYearFor,
    // 设置
    applyTheme, setTheme, setSettings, setTargetSchool, setOnboarded, targetInfo, setOnboarded,
    // 阶段
    currentPhase, phaseProgress, togglePlanTask,
    // 进度
    bumpActivity, activityOn, streak, weekActivity,
    masteredCount, learningCount, subjectProgress, overallProgress, nextTopic,
    setMastery, toggleFavorite, isFavorite,
    // 背诵
    DAILY_GOAL, isDue, dueTopics, dueBySubject, dailyGoal, todayReviewCount, remainingQueue, remainingGoal,
    nextIntervalDays, rateReview, pickExtraTopic,
    // 刷题
    recordObjective, recordSubjective, removeWrong, wrongItems, practiceStats, subjectAccuracy, subjectAttempts, subjectMastery,
    addMockRecord, latestMockRecord,
    // 每日任务
    dailyTasks, toggleTask, taskDone, isCheckedIn, checkInToday, dailyProgress,
    // 我的知识点
    addCustomTopic, updateCustomTopic, deleteCustomTopic, getCustomTopic,
    // 关联
    lawsForTopic, casesForTopic, topicLabel,
    // 数据管理
    exportJSON, importJSON, resetLearning,
    sanitize, rebuildTopics
  };
})(window);
