/* 法研 · 刷题演练与错题本 */
(function () {
  const F = (window.FAYAN = window.FAYAN || {});
  const S = F.store;
  const U = F.ui;
  const D = F.DATA;
  F.views = F.views || {};
  const esc = U.esc;

  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
  const SUBJECT_ORDER = ['criminal', 'civil', 'jurisprudence', 'constitution', 'legal-history'];
  const TPL_MAP = { 简答: 'brief', 论述: 'essay', 案例分析: 'case', 法条分析: 'article', 材料分析: 'material' };

  /* 模考套卷：用现有仿真题库按学科、题型配比组成固定套卷 */
  const MOCK_PAPERS = [
    {
      id: 'mock-a', code: 'A', name: '专业基础模拟卷', subtitle: '刑法学 + 民法学',
      minutes: 50, desc: '覆盖刑法与民法核心考点，客观题 20 道 + 主观题 4 道，适合阶段性检测专业基础。',
      plan: [
        { subject: 'criminal', single: 7, multi: 3, subjective: 2 },
        { subject: 'civil', single: 8, multi: 2, subjective: 2 }
      ]
    },
    {
      id: 'mock-b', code: 'B', name: '综合课模拟卷', subtitle: '法理学 + 宪法学 + 中国法制史',
      minutes: 50, desc: '覆盖综合课三科，客观题 20 道 + 主观题 6 道，训练法理、宪法与法制史的综合表达。',
      plan: [
        { subject: 'jurisprudence', single: 6, multi: 2, subjective: 2 },
        { subject: 'constitution', single: 5, multi: 2, subjective: 2 },
        { subject: 'legal-history', single: 4, multi: 1, subjective: 2 }
      ]
    },
    {
      id: 'mock-c', code: 'C', name: '全科综合模拟卷', subtitle: '五科综合 · 整套自测',
      minutes: 75, desc: '五科混编，客观题 30 道 + 主观题 6 道，适合考前整套限时自测与查漏补缺。',
      plan: [
        { subject: 'criminal', single: 6, multi: 2, subjective: 2 },
        { subject: 'civil', single: 8, multi: 2, subjective: 1 },
        { subject: 'jurisprudence', single: 4, multi: 2, subjective: 1 },
        { subject: 'constitution', single: 3, multi: 1, subjective: 1 },
        { subject: 'legal-history', single: 1, multi: 1, subjective: 1 }
      ]
    }
  ];

  function paperItemIds(paper) {
    const ids = [];
    (paper.plan || []).forEach((p) => {
      const objs = D.objective.filter((q) => q.subject === p.subject);
      const singles = objs.filter((q) => q.type === 'single').slice(0, p.single || 0);
      const multis = objs.filter((q) => q.type === 'multi').slice(0, p.multi || 0);
      const subs = D.subjective.filter((q) => q.subject === p.subject).slice(0, p.subjective || 0);
      ids.push(...singles.map((q) => q.id), ...multis.map((q) => q.id), ...subs.map((q) => q.id));
    });
    return ids;
  }
  function paperStats(paper) {
    const ids = paperItemIds(paper);
    const obj = ids.filter((id) => D.questionsById[id]?.type !== 'subjective').length;
    return { total: ids.length, objective: obj, subjective: ids.length - obj };
  }

  let rootEl = null;
  let pv = {
    tab: 'mock',
    subject: 'all',
    qtype: 'mixed',
    count: 10,
    session: null,
    current: null,
    wrongFilter: 'all',
    expandedWrong: null
  };

  /* ────────── 工具 ────────── */
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function formatTime(sec) {
    const s = Math.max(0, Math.round(sec || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  function typeLabel(q) {
    if (!q) return '';
    if (q.type === 'single') return '单项选择';
    if (q.type === 'multi') return '多项选择';
    return q.subtype || '主观题';
  }
  function qtypeLabel(t) {
    return t === 'objective' ? '客观题' : t === 'subjective' ? '主观题' : '混合';
  }
  function subjectName(id) {
    return id === 'all' ? '全部学科' : D.subjectById[id]?.name || id;
  }
  function counts(subject, qtype) {
    const objs = D.objective.filter((q) => subject === 'all' || q.subject === subject);
    const subs = D.subjective.filter((q) => subject === 'all' || q.subject === subject);
    return {
      objective: objs.length,
      subjective: subs.length,
      mixed: objs.length + subs.length
    };
  }
  function poolCount(subject, qtype) {
    return counts(subject, qtype)[qtype] || 0;
  }
  function blankCurrent() {
    return { selected: [], submitted: false, correct: false, revealed: false, text: '' };
  }
  function currentQuestion() {
    if (!pv.session) return null;
    return D.questionsById[pv.session.items[pv.session.index]] || null;
  }
  function wrongItemsFor(kind = 'all') {
    const items = S.wrongItems();
    return items.filter((it) => kind === 'all' || (kind === 'objective' ? it.kind === 'objective' : it.kind === 'subjective'));
  }
  function wrongCounts() {
    const all = S.wrongItems();
    return { all: all.length, objective: all.filter((x) => x.kind === 'objective').length, subjective: all.filter((x) => x.kind === 'subjective').length };
  }
  function recordBefore(qid) {
    return S.state.objective.records[qid]?.lastCorrect;
  }

  /* ────────── 组卷 ────────── */
  function buildItems(config) {
    const { subject, qtype, count } = config;
    const objs = shuffle(D.objective.filter((q) => subject === 'all' || q.subject === subject));
    const subs = shuffle(D.subjective.filter((q) => subject === 'all' || q.subject === subject));
    const poolTotal = objs.length + subs.length;
    if (!poolTotal) return [];
    let n;
    if (count === 'all') n = poolTotal;
    else n = Math.min(Number(count) || 10, poolTotal);
    let objSel = [];
    let subSel = [];
    if (qtype === 'objective') objSel = objs.slice(0, n);
    else if (qtype === 'subjective') subSel = subs.slice(0, n);
    else if (count === 'all') { objSel = objs; subSel = subs; }
    else {
      let wantSub = Math.min(subs.length, Math.max(1, Math.round(n * 0.25)), n);
      if (!subs.length) wantSub = 0;
      let wantObj = n - wantSub;
      if (wantObj > objs.length) { wantObj = objs.length; wantSub = Math.min(subs.length, n - wantObj); }
      objSel = objs.slice(0, wantObj);
      subSel = subs.slice(0, wantSub);
    }
    return [...objSel.map((q) => q.id), ...subSel.map((q) => q.id)];
  }
  function createSession(config) {
    const items = buildItems(config);
    if (!items.length) return null;
    return {
      items,
      index: 0,
      results: {},
      startedAt: Date.now(),
      finished: false,
      finishedAt: null,
      timeSec: 0,
      config: { subject: config.subject, qtype: config.qtype, count: config.count }
    };
  }
  function createMockSession(paper) {
    if (!paper) return null;
    const items = paperItemIds(paper);
    if (!items.length) return null;
    return {
      items,
      index: 0,
      results: {},
      startedAt: Date.now(),
      finished: false,
      finishedAt: null,
      timeSec: 0,
      mode: 'mock',
      paper: { id: paper.id, code: paper.code, name: paper.name, subtitle: paper.subtitle, minutes: paper.minutes },
      config: { paperId: paper.id, subject: 'all', qtype: 'mixed', count: items.length }
    };
  }
  function createSessionFromIds(ids, config) {
    const list = ids.filter((id) => D.questionsById[id]);
    if (!list.length) return null;
    return {
      items: list,
      index: 0,
      results: {},
      startedAt: Date.now(),
      finished: false,
      finishedAt: null,
      timeSec: 0,
      config: config || { subject: 'all', qtype: 'mixed', count: Math.min(10, list.length) }
    };
  }
  function beginSession(session) {
    pv.session = session;
    pv.current = blankCurrent();
    pv.tab = session.mode === 'mock' ? 'mock' : 'practice';
    U.replaceHash('#/practice');
    renderBody();
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }
  function startFromBuilder() {
    const session = createSession({ subject: pv.subject, qtype: pv.qtype, count: pv.count });
    if (!session) { U.toast('当前条件下没有题目，换个范围试试', 'err'); return; }
    beginSession(session);
  }

  /* ────────── 页面骨架与通用标签 ────────── */
  function tabsHTML() {
    const n = S.practiceStats().wrongTotal;
    const items = [
      ['mock', '模考题库', 'target'],
      ['practice', '自由刷题', 'quiz'],
      ['wrong', '错题本', 'bookmark']
    ];
    return `<div class="tabs" role="tablist" aria-label="模考、刷题与错题">
      ${items.map(([id, label, icon]) => `<button type="button" class="tab ${pv.tab === id ? 'is-active' : ''}" data-practice-tab="${id}" role="tab" aria-selected="${pv.tab === id}">${U.icon(icon)}${label}${id === 'wrong' && n ? `<span class="tab-badge is-warn">${n}</span>` : ''}</button>`).join('')}
    </div>`;
  }
  function bindTabs() {
    rootEl.querySelectorAll('[data-practice-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (pv.session) return;
        switchTab(btn.dataset.practiceTab);
      });
    });
  }
  function tabHash(tab) {
    if (tab === 'wrong') return '#/practice?tab=wrong';
    if (tab === 'practice') return '#/practice?tab=practice';
    return '#/practice';
  }
  function switchTab(tab) {
    pv.tab = tab === 'wrong' ? 'wrong' : tab === 'practice' ? 'practice' : 'mock';
    pv.expandedWrong = null;
    U.replaceHash(tabHash(pv.tab));
    renderBody();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  /* ────────── 模考题库（默认页） ────────── */
  function recordDate(at) {
    const d = new Date(at || Date.now());
    return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
  }
  function masteryRowsHTML() {
    return D.subjects.map((s) => {
      const m = S.subjectMastery(s.id);
      const p = m.progress;
      const accText = m.accuracy === null ? '尚未刷题' : `正确率 ${m.accuracy}%`;
      return `<div class="mastery-row subj-${esc(s.id)}">
        <span class="subject-badge">${esc(s.char)}</span>
        <div class="mastery-main">
          <div class="mastery-line"><b>${esc(s.name)}</b><span class="mastery-tag ${m.cls}">${esc(m.level)}</span><span class="mastery-acc">${esc(accText)} · 作答 ${m.attempts} 题</span></div>
          <div class="progress"><span style="width:${m.score}%;--c:var(${esc(s.colorVar)})"></span></div>
          <div class="mastery-meta"><span>考点掌握 ${p.mastered}/${p.total}</span><span>学习中 ${p.learning}</span><span>掌握度 ${m.score}</span></div>
        </div>
        <a class="mastery-practice" href="#/practice?tab=practice&subject=${encodeURIComponent(s.id)}">练这一科 ${U.icon('arrow-right')}</a>
      </div>`;
    }).join('');
  }
  function mockHTML() {
    const stats = S.practiceStats();
    return `<div class="practice-landing mock-landing">
      ${U.pageHead({
        eyebrow: '模考题库', title: '模考套卷与掌握度统计',
        desc: '三套仿真模拟卷：专业基础、综合课与全科综合。直接开始作答，完成后统计正确率、分科表现与掌握程度；题目为法硕联考风格仿真题，非官方真题。'
      })}
      ${tabsHTML()}
      <div class="practice-overview card">
        <div class="metric">
          <span class="metric-label">累计作答</span>
          <div class="metric-value"><b>${stats.attempts}</b><span class="metric-unit">题</span></div>
          <div class="metric-sub">覆盖 ${stats.unique} 道客观题${stats.subjectiveDone ? ` · 主观题自评 ${stats.subjectiveDone} 道` : ''}</div>
        </div>
        <div class="metric">
          <span class="metric-label">刷题正确率</span>
          <div class="metric-value">${stats.accuracy === null ? '<b class="is-empty">—</b>' : `<b>${stats.accuracy}</b><span class="metric-unit">%</span>`}</div>
          <div class="metric-sub">${stats.attempts ? `累计答对 ${stats.correct} 题次` : '开始第一套模考就有数据'}</div>
        </div>
        <div class="metric">
          <span class="metric-label">学习总进度</span>
          <div class="metric-value"><b>${S.masteredCount()}</b><span class="metric-unit">/ ${D.topics.length}</span></div>
          <div class="metric-sub">${S.overallProgress().percent}% 考点已掌握</div>
        </div>
        <div class="metric">
          <span class="metric-label">待巩固错题</span>
          <div class="metric-value"><b>${stats.wrongTotal}</b><span class="metric-unit">道</span></div>
          <div class="metric-sub">${stats.wrongTotal ? '答对或自评良好后自动移出' : '错题本目前是空的'}</div>
        </div>
        <div class="practice-overview-action">
          <button type="button" class="btn btn-secondary btn-sm" data-go-wrong>${U.icon('bookmark')} 打开错题本 ${U.icon('arrow-right')}</button>
        </div>
      </div>

      <section class="mock-section">
        <div class="mock-section-head">
          <div>
            <span class="section-label">模考套卷</span>
            <h2 class="card-title">选择一套模拟卷</h2>
            <p class="card-sub">不设硬性倒计时，建议按标注时间完成；完成后显示正确率、分科表现与错题清单。</p>
          </div>
          <span class="mock-count">${MOCK_PAPERS.length} 套 · ${D.objective.length + D.subjective.length} 题题库</span>
        </div>
        <div class="mock-grid">
          ${MOCK_PAPERS.map((paper) => {
            const ps = paperStats(paper);
            const rec = S.latestMockRecord(paper.id);
            return `<article class="mock-card card">
              <div class="mock-card-top"><span class="mock-code">卷 ${esc(paper.code)}</span><span class="mock-time">${U.icon('clock')} 建议 ${paper.minutes} 分钟</span></div>
              <h3 class="mock-name">${esc(paper.name)}</h3>
              <div class="mock-sub">${esc(paper.subtitle)}</div>
              <p class="mock-desc">${esc(paper.desc)}</p>
              <div class="mock-comp"><span>客观 ${ps.objective} 题</span><span>主观 ${ps.subjective} 题</span><span>共 ${ps.total} 题</span></div>
              ${rec ? `<div class="mock-last">上次 · 正确率 <b>${rec.accuracy === null ? '—' : `${rec.accuracy}%`}</b> · 客观 ${rec.objCorrect}/${rec.objTotal}${rec.subjTotal ? ` · 主观 ${rec.subjOk}/${rec.subjTotal}` : ''} · 用时 ${formatTime(rec.timeSec)}<span>${recordDate(rec.at)}</span></div>` : `<div class="mock-last is-empty">还没有做过这套卷</div>`}
              <button type="button" class="btn btn-primary mock-start" data-start-mock="${esc(paper.id)}">${rec ? '再测一次' : '开始模考'} ${U.icon('arrow-right', 'icon-right')}</button>
            </article>`;
          }).join('')}
        </div>
      </section>

      <section class="card mock-mastery-card">
        <div class="card-head">
          <div>
            <h2 class="card-title">分科掌握程度</h2>
            <p class="card-sub">掌握度 = 考点掌握 65% + 刷题正确率 35%；未刷题时按考点掌握计。答得越多，评估越准。</p>
          </div>
          <span class="mastery-legend">${U.icon('info')} 掌握良好 ≥ 75 · 基本掌握 ≥ 50 · 需巩固 &lt; 50</span>
        </div>
        <div class="mastery-list">${masteryRowsHTML()}</div>
      </section>

      <div class="mock-note-row">
        <div class="notice">${U.icon('info')} 模考卷由本系统仿真题库按学科与题型配比组成，用于检测与训练，不替代历年真题。建议做完后回到错题本逐题复盘。</div>
        <button type="button" class="btn btn-ghost btn-sm" data-mock-to-free>想按自己的范围刷？去自由刷题 ${U.icon('arrow-right')}</button>
      </div>
      <footer class="home-foot">
        <span>${U.icon('target')} 法研 · 模考题库</span>
        <span>正确率按客观题作答次数统计；主观题采用对照采分点自评。</span>
        <span>所有记录仅保存在本机浏览器。</span>
      </footer>
    </div>`;
  }
  function bindMock() {
    bindTabs();
    rootEl.querySelectorAll('[data-start-mock]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const paper = MOCK_PAPERS.find((p) => p.id === btn.dataset.startMock);
        const session = createMockSession(paper);
        if (!session) { U.toast('这套卷暂时没有可用题目', 'err'); return; }
        beginSession(session);
      });
    });
    rootEl.querySelectorAll('[data-go-wrong]').forEach((btn) => btn.addEventListener('click', () => switchTab('wrong')));
    rootEl.querySelectorAll('[data-mock-to-free]').forEach((btn) => btn.addEventListener('click', () => switchTab('practice')));
  }

  /* ────────── 自由刷题首页 ────────── */
  function landingHTML() {
    const stats = S.practiceStats();
    const subjCount = counts(pv.subject, pv.qtype);
    const currentPool = subjCount[pv.qtype] || 0;
    const subjectChips = [['all', '全部', counts('all', pv.qtype)[pv.qtype]], ...SUBJECT_ORDER.map((sid) => [sid, D.subjectById[sid]?.name || sid, counts(sid, pv.qtype)[pv.qtype]])];
    return `<div class="practice-landing">
      ${U.pageHead({
        eyebrow: '自由刷题', title: '自由选题练习',
        desc: `${D.objective.length} 道客观仿真题 + ${D.subjective.length} 道主观题。可自选范围、题型与题量；做完立即看解析，错题自动收进错题本，主观题对照采分点自评。`
      })}
      ${tabsHTML()}
      <div class="practice-overview card">
        <div class="metric">
          <span class="metric-label">累计作答</span>
          <div class="metric-value"><b>${stats.attempts}</b><span class="metric-unit">题</span></div>
          <div class="metric-sub">覆盖 ${stats.unique} 道客观题</div>
        </div>
        <div class="metric">
          <span class="metric-label">客观题正确率</span>
          <div class="metric-value">${stats.accuracy === null ? '<b class="is-empty">—</b>' : `<b>${stats.accuracy}</b><span class="metric-unit">%</span>`}</div>
          <div class="metric-sub">${stats.attempts ? `答对 ${stats.correct} 次` : '开始第一组就有数据'}</div>
        </div>
        <div class="metric">
          <span class="metric-label">待巩固错题</span>
          <div class="metric-value"><b>${stats.wrongTotal}</b><span class="metric-unit">道</span></div>
          <div class="metric-sub">${stats.wrongTotal ? '答对或自评良好后自动移出' : '错题本目前是空的'}</div>
        </div>
        <div class="practice-overview-action">
          <button type="button" class="btn btn-secondary btn-sm" data-go-wrong>${U.icon('bookmark')} 打开错题本 ${U.icon('arrow-right')}</button>
        </div>
      </div>

      <div class="practice-main-grid">
        <section class="card builder-card">
          <div class="card-head">
            <div>
              <h2 class="card-title">组一套题</h2>
              <p class="card-sub">范围、题型、题量都由你定。混合模式约按 3:1 抽取客观题与主观题，贴近法学卷的主观题权重。</p>
            </div>
            <span class="builder-pool">${U.icon('sparkle')} 当前题池 <b>${currentPool}</b> 题</span>
          </div>
          <div class="builder-rows">
            <div class="builder-row">
              <div class="builder-label">练习范围</div>
              <div class="builder-chips" role="group" aria-label="练习范围">
                ${subjectChips.map(([id, name, n]) => `<button type="button" class="choice-pill ${pv.subject === id ? 'is-active' : ''}" data-p-subject="${id}" aria-pressed="${pv.subject === id}">${esc(name)} <i>${n}</i></button>`).join('')}
              </div>
            </div>
            <div class="builder-row">
              <div class="builder-label">题型</div>
              <div class="builder-chips" role="group" aria-label="题型">
                ${[['mixed', '混合'], ['objective', '客观题'], ['subjective', '主观题']].map(([id, name]) => `<button type="button" class="choice-pill ${pv.qtype === id ? 'is-active' : ''}" data-p-type="${id}" aria-pressed="${pv.qtype === id}">${name}</button>`).join('')}
              </div>
            </div>
            <div class="builder-row">
              <div class="builder-label">题量</div>
              <div class="builder-chips" role="group" aria-label="题量">
                ${[[10, '10 题'], [20, '20 题'], ['all', '全部']].map(([id, name]) => `<button type="button" class="choice-pill ${pv.count === id ? 'is-active' : ''}" data-p-count="${id}" aria-pressed="${pv.count === id}">${name}</button>`).join('')}
              </div>
            </div>
          </div>
          <div class="builder-foot">
            <div class="builder-note">${U.icon('info')} 练习模式即时给解析；主观题不自动评分，需对照采分点自评。</div>
            <div class="builder-actions">
              ${stats.wrongTotal ? `<button type="button" class="btn btn-secondary" data-go-wrong>${U.icon('bookmark')} 只刷错题</button>` : ''}
              <button type="button" class="btn btn-primary btn-lg" data-start-practice ${currentPool ? '' : 'disabled'}>开始练习 ${U.icon('arrow-right', 'icon-right')}</button>
            </div>
          </div>
        </section>
        <aside class="card practice-tips">
          <div class="graph-side-eyebrow">刷题建议</div>
          <h2 class="card-title">别把刷题当“对答案”</h2>
          <div class="tip-list">
            <div class="tip-item"><span>01</span><div><b>先定考点，再看对错</b><p>每道题都标了对应考点；错题先回到考点精讲，把依据补上。</p></div></div>
            <div class="tip-item"><span>02</span><div><b>主观题一定动笔</b><p>哪怕只列提纲，也比“看一眼觉得会”更接近考场。</p></div></div>
            <div class="tip-item"><span>03</span><div><b>错题重在回访</b><p>答对一次才移出错题本；隔几天再重练，比一次性刷完更有效。</p></div></div>
          </div>
          <div class="notice">${U.icon('info')} 题库为法硕联考风格仿真题，不替代历年真题；正式备考请配合《考试分析》与历年真题使用。</div>
        </aside>
      </div>
      <footer class="home-foot">
        <span>${U.icon('quiz')} 法研 · 刷题演练</span>
        <span>答对或自评良好后，题目会自动移出错题本。</span>
      </footer>
    </div>`;
  }
  function bindLanding() {
    bindTabs();
    rootEl.querySelectorAll('[data-p-subject]').forEach((btn) => {
      btn.addEventListener('click', () => { pv.subject = btn.dataset.pSubject; renderBody(); });
    });
    rootEl.querySelectorAll('[data-p-type]').forEach((btn) => {
      btn.addEventListener('click', () => { pv.qtype = btn.dataset.pType; renderBody(); });
    });
    rootEl.querySelectorAll('[data-p-count]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const v = btn.dataset.pCount;
        pv.count = v === 'all' ? 'all' : Number(v);
        renderBody();
      });
    });
    rootEl.querySelectorAll('[data-start-practice]').forEach((btn) => btn.addEventListener('click', startFromBuilder));
    rootEl.querySelectorAll('[data-go-wrong]').forEach((btn) => btn.addEventListener('click', () => { pv.tab = 'wrong'; pv.expandedWrong = null; U.replaceHash('#/practice?tab=wrong'); renderBody(); window.scrollTo({ top: 0, behavior: 'instant' }); }));
  }

  /* ────────── 答题界面 ────────── */
  function optionHTML(q, i) {
    const cur = pv.current;
    const selected = cur.selected.includes(i);
    const correctSet = q.type === 'single' ? [Number(q.answer)] : (q.answer || []).map(Number);
    const isCorrect = correctSet.includes(i);
    let cls = '';
    if (!cur.submitted) cls = selected ? 'is-selected' : '';
    else {
      if (isCorrect) cls = 'is-correct';
      else if (selected) cls = 'is-wrong';
    }
    const ariaPressed = cur.submitted ? (isCorrect ? 'true' : 'false') : String(selected);
    return `<button type="button" class="option ${cls}" data-option="${i}" aria-pressed="${ariaPressed}" ${cur.submitted ? 'disabled' : ''}>
      <span class="opt-mark">${q.type === 'multi' ? `<span class="opt-box">${selected ? U.icon('check') : ''}</span>` : `<span class="opt-radio"></span>`}</span>
      <span class="opt-letter">${LETTERS[i]}</span>
      <span class="opt-text">${esc(q.options[i])}</span>
      ${cur.submitted && isCorrect ? `<span class="opt-result">${U.icon('check')}</span>` : ''}
    </button>`;
  }
  function playerHTML() {
    const session = pv.session;
    const q = currentQuestion();
    if (!q) return '';
    const cur = pv.current;
    const n = session.items.length;
    const answered = Object.keys(session.results).length;
    const isObj = q.type !== 'subjective';
    const topic = D.topicsById[q.topicId];
    const tplId = q.subtype ? TPL_MAP[q.subtype] : null;
    const progress = Math.round((answered / n) * 100);
    const correctSet = isObj ? (q.type === 'single' ? [Number(q.answer)] : (q.answer || []).map(Number)) : [];
    const answerStr = isObj ? correctSet.map((i) => LETTERS[i]).join('、') : '';

    let body = '';
    if (isObj) {
      body += `<div class="q-options" role="group" aria-label="选项">${q.options.map((_, i) => optionHTML(q, i)).join('')}</div>`;
      if (cur.submitted) {
        body += `<div class="q-feedback ${cur.correct ? 'is-correct' : 'is-wrong'}" role="status">
          <div class="feedback-head">
            <span class="feedback-icon">${U.icon(cur.correct ? 'check' : 'x')}</span>
            <div><b>${cur.correct ? '回答正确' : '回答错误'}</b><small>${cur.correct ? '保持手感，继续下一题。' : `正确答案：${answerStr}${!recordBefore(q.id) ? ' · 已加入错题本' : ''}`}</small></div>
          </div>
          <div class="feedback-body">
            <div class="feedback-row"><span class="feedback-label">解析</span><p>${esc(q.explanation)}</p></div>
            <div class="feedback-row"><span class="feedback-label">依据</span><p>${esc(q.basis)}</p></div>
          </div>
        </div>`;
      }
    } else {
      body += `${q.material ? `<blockquote class="q-material"><span class="q-material-label">材料</span><p>${esc(q.material)}</p></blockquote>` : ''}
        <div class="q-subjective">
          ${!cur.revealed ? `<div class="subjective-write">
            <div class="subjective-hint">${U.icon('edit')} 先自己列个提纲（选填，不评分）：把“结论 + 2–3 个要点”写下来，再对照参考答案。</div>
            <textarea class="textarea" data-subjective-text placeholder="例如：① 结论…… ② 理由…… ③ 例外……" rows="4">${esc(cur.text)}</textarea>
            <div class="subjective-actions">
              <button type="button" class="btn btn-primary" data-reveal>查看参考答案与采分点 ${U.icon('arrow-right')}</button>
              <span class="subjective-note">主观题不自动评分，请对照采分点自评</span>
            </div>
          </div>` : `<div class="reference-block">
            <div class="reference-head"><span class="mini-label">参考答案</span><span class="tag is-gold">${esc(q.subtype)}</span></div>
            ${(q.reference || []).map((p) => `<p>${esc(p)}</p>`).join('')}
            <div class="points-block"><div class="mini-label">采分点</div><ol>${(q.points || []).map((p) => `<li>${esc(p)}</li>`).join('')}</ol></div>
            <div class="reference-basis">${U.icon('scales')} ${esc(q.basis)}</div>
          </div>`}
        </div>`;
    }

    let actions = '';
    if (isObj) {
      if (!cur.submitted) actions = `<button type="button" class="btn btn-primary btn-lg" data-quiz-submit ${cur.selected.length ? '' : 'disabled'}>提交答案</button><span class="quiz-hint">${q.type === 'multi' ? '多选题：选出全部正确选项后再提交' : '选出你认为正确的选项'}</span>`;
      else actions = `<button type="button" class="btn btn-primary btn-lg" data-quiz-next>${session.index === n - 1 ? '查看本组结果' : '下一题'} ${U.icon('arrow-right', 'icon-right')}</button>${!cur.correct ? `<span class="quiz-hint">${U.icon('info')} 错题已自动收进错题本</span>` : `<span class="quiz-hint">${U.icon('check')} 答对了，继续</span>`}`;
    } else {
      if (!cur.revealed) actions = '';
      else actions = `<div class="self-rate">
        <div class="self-rate-copy"><b>对照采分点，你答得怎么样？</b><span>诚实自评，系统会安排后续重练。</span></div>
        <div class="self-rate-btns">
          <button type="button" class="btn btn-secondary" data-self="weak">${U.icon('refresh')} 还需巩固 · ${session.index === n - 1 ? '查看结果' : '下一题'}</button>
          <button type="button" class="btn btn-primary" data-self="ok">${U.icon('check')} 答得不错 · ${session.index === n - 1 ? '查看结果' : '下一题'}</button>
        </div>
      </div>${tplId ? `<div class="quiz-template-link"><a class="text-link small" href="#/topics?tab=templates&id=${tplId}">看「${esc(q.subtype)}」答题模板 ${U.icon('arrow-right')}</a><span class="quiz-hint">模板能帮你把要点排成得分结构</span></div>` : ''}`;
    }

    return `<div class="quiz-shell">
      <div class="quiz-topbar">
        <button type="button" class="btn btn-ghost btn-sm" data-quiz-exit>${U.icon('arrow-left')} 退出${session.mode === 'mock' ? '模考' : '练习'}</button>
        <div class="quiz-top-center"><span class="quiz-index">第 <b>${session.index + 1}</b> / ${n} 题</span><span class="quiz-config">${session.mode === 'mock' && session.paper ? `${esc(session.paper.name)} · 建议 ${session.paper.minutes} 分钟 · 已答 ${answered}/${n}` : `${esc(subjectName(q.subject))} · ${esc(qtypeLabel(session.config.qtype))} · 已答 ${answered}/${n}`}</span></div>
        <div class="quiz-top-right"><span class="quiz-timer">${U.icon('clock')} ${formatTime((Date.now() - session.startedAt) / 1000)}</span></div>
      </div>
      <div class="quiz-progress"><span style="width:${progress}%"></span></div>
      <article class="quiz-card card">
        <div class="q-meta">
          ${U.subjectPill(q.subject)}
          <span class="q-type-tag">${esc(typeLabel(q))}</span>
          <span class="q-diff">${esc(q.difficulty === '基础' ? '基础' : q.difficulty === '拔高' ? '拔高' : '进阶')}</span>
          ${topic ? `<span class="q-topic">${U.icon('target')} ${esc(topic.title)}</span>` : ''}
        </div>
        <h2 class="q-stem">${esc(q.stem)}</h2>
        ${body}
        <div class="q-actions">${actions}</div>
      </article>
      <div class="quiz-footnote">${U.icon('info')} ${session.mode === 'mock' ? '本卷为法硕联考风格仿真模拟卷，非官方真题；不设硬性倒计时，建议按标注时间完成。' : '本页为法硕联考风格仿真题，非官方真题。'} 答题记录会保存在本机浏览器。</div>
    </div>`;
  }
  function syncOptionUI() {
    const q = currentQuestion();
    const cur = pv.current;
    if (!q || q.type === 'subjective') return;
    rootEl.querySelectorAll('[data-option]').forEach((btn) => {
      const i = Number(btn.dataset.option);
      const selected = cur.selected.includes(i);
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-pressed', String(selected));
      const box = btn.querySelector('.opt-box');
      if (box) box.innerHTML = selected ? U.icon('check') : '';
    });
    const submit = rootEl.querySelector('[data-quiz-submit]');
    if (submit) submit.disabled = cur.selected.length === 0;
  }
  function bindPlayer() {
    const q = currentQuestion();
    if (!q) return;
    const cur = pv.current;
    const isObj = q.type !== 'subjective';
    rootEl.querySelectorAll('[data-option]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (cur.submitted) return;
        const i = Number(btn.dataset.option);
        if (q.type === 'single') cur.selected = [i];
        else if (cur.selected.includes(i)) cur.selected = cur.selected.filter((x) => x !== i);
        else cur.selected = [...cur.selected, i].sort((a, b) => a - b);
        syncOptionUI();
      });
    });
    rootEl.querySelector('[data-quiz-submit]')?.addEventListener('click', () => {
      if (cur.submitted || !cur.selected.length) return;
      const selected = q.type === 'single' ? cur.selected[0] : cur.selected.slice();
      const correct = S.recordObjective(q, selected);
      cur.submitted = true;
      cur.correct = correct;
      pv.session.results[q.id] = { kind: 'objective', correct, choice: selected };
      renderBody();
      requestAnimationFrame(() => {
        rootEl.querySelector('.q-feedback')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    });
    rootEl.querySelector('[data-quiz-next]')?.addEventListener('click', advance);
    rootEl.querySelector('[data-quiz-exit]')?.addEventListener('click', exitSession);
    const textarea = rootEl.querySelector('[data-subjective-text]');
    textarea?.addEventListener('input', () => { cur.text = textarea.value; });
    rootEl.querySelector('[data-reveal]')?.addEventListener('click', () => {
      cur.revealed = true;
      renderBody();
      requestAnimationFrame(() => {
        rootEl.querySelector('.reference-block')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    });
    rootEl.querySelectorAll('[data-self]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const result = btn.dataset.self === 'ok' ? 'ok' : 'weak';
        S.recordSubjective(q, result);
        pv.session.results[q.id] = { kind: 'subjective', result };
        advance();
      });
    });
  }
  function advance() {
    const session = pv.session;
    if (!session) return;
    if (session.index < session.items.length - 1) {
      session.index += 1;
      pv.current = blankCurrent();
      renderBody();
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } else {
      finishSession();
    }
  }
  function finishSession() {
    const s = pv.session;
    if (!s) return;
    s.finished = true;
    s.finishedAt = Date.now();
    s.timeSec = Math.max(1, Math.round((s.finishedAt - s.startedAt) / 1000));
    if (s.mode === 'mock' && !s.mockRecorded) {
      const bd = sessionBreakdown(s);
      s.mockRecorded = true;
      S.addMockRecord({
        paperId: s.paper?.id || s.config?.paperId || '',
        title: s.paper?.name || '模拟卷',
        accuracy: bd.objTotal ? Math.round((bd.objCorrect / bd.objTotal) * 100) : null,
        objCorrect: bd.objCorrect,
        objTotal: bd.objTotal,
        subjOk: bd.subjOk,
        subjTotal: bd.subjTotal,
        total: s.items.length,
        timeSec: s.timeSec
      });
    }
    U.replaceHash('#/practice');
    renderBody();
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }
  function exitSession() {
    const answered = pv.session ? Object.keys(pv.session.results).length : 0;
    const mode = pv.session?.mode;
    const doExit = () => {
      pv.session = null;
      pv.current = null;
      pv.tab = mode === 'mock' ? 'mock' : 'practice';
      U.replaceHash(mode === 'mock' ? '#/practice' : '#/practice?tab=practice');
      renderBody();
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    if (answered > 0) {
      U.confirm({ title: mode === 'mock' ? '退出本次模考？' : '退出本次练习？', message: '已作答的题目会保留在练习记录与错题本里；未完成的题目不会保存进度，也不会记入模考记录。', confirmText: '退出', cancelText: '继续答题', onConfirm: doExit });
    } else doExit();
  }

  /* ────────── 练习结果 ────────── */
  function sessionBreakdown(session) {
    let objTotal = 0, objCorrect = 0, subjTotal = 0, subjOk = 0;
    const wrong = [];
    const bySubject = {};
    session.items.forEach((id) => {
      const q = D.questionsById[id];
      const r = session.results[id];
      if (!q || !r) return;
      if (!bySubject[q.subject]) bySubject[q.subject] = { objTotal: 0, objCorrect: 0, subjTotal: 0, subjOk: 0 };
      if (r.kind === 'objective') {
        objTotal += 1;
        bySubject[q.subject].objTotal += 1;
        if (r.correct) { objCorrect += 1; bySubject[q.subject].objCorrect += 1; }
        else wrong.push({ q, kind: 'objective', result: r });
      } else {
        subjTotal += 1;
        bySubject[q.subject].subjTotal += 1;
        if (r.result === 'ok') { subjOk += 1; bySubject[q.subject].subjOk += 1; }
        else wrong.push({ q, kind: 'subjective', result: r });
      }
    });
    return { objTotal, objCorrect, subjTotal, subjOk, wrong, bySubject };
  }
  function resultMasteryHTML(bd) {
    const sids = SUBJECT_ORDER.filter((sid) => bd.bySubject[sid]);
    if (!sids.length) return '';
    return `<div class="result-section">
      <h2 class="result-section-title">分科表现与掌握程度 <span>${sids.length} 科</span></h2>
      <div class="result-mastery-list">
        ${sids.map((sid) => {
          const s = D.subjectById[sid];
          const sb = bd.bySubject[sid];
          const acc = sb.objTotal ? Math.round((sb.objCorrect / sb.objTotal) * 100) : null;
          const m = S.subjectMastery(sid);
          return `<div class="result-mastery-row subj-${esc(sid)}">
            <div class="rmr-head">${U.subjectPill(sid)}<span class="mastery-tag ${m.cls}">${esc(m.level)}</span><span class="rmr-score">当前掌握度 <b>${m.score}</b></span></div>
            <div class="rmr-stats">
              ${sb.objTotal ? `<span>本次客观题正确率 <b>${acc}%</b>（${sb.objCorrect}/${sb.objTotal}）</span>` : ''}
              ${sb.subjTotal ? `<span>主观题自评 <b>${sb.subjOk}/${sb.subjTotal}</b></span>` : ''}
              <span>已掌握考点 <b>${m.progress.mastered}/${m.progress.total}</b></span>
            </div>
            <div class="progress is-thin"><span style="width:${m.score}%;--c:var(${esc(s.colorVar)})"></span></div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  }
  function resultHTML() {
    const session = pv.session;
    const isMock = session.mode === 'mock';
    const bd = sessionBreakdown(session);
    const total = session.items.length;
    const accuracy = bd.objTotal ? Math.round((bd.objCorrect / bd.objTotal) * 100) : null;
    const headline = isMock ? '本卷模考结果' : '本组练习结果';
    const resultRemark = !bd.wrong.length
      ? '本组题目全部过关，没有新增错题。'
      : accuracy !== null && accuracy >= 80
        ? '客观题正确率较高；错题已收入错题本，可回看解析并重练。'
        : bd.objTotal === 0
          ? '主观题已完成自评；建议对照采分点与答题模板补充遗漏要点。'
          : '错题已收入错题本；建议先看解析，再回到对应考点补齐依据。';
    const metrics = [];
    if (bd.objTotal) metrics.push({ label: '客观题正确率', value: `${accuracy}%`, sub: `答对 ${bd.objCorrect} / ${bd.objTotal} 题` });
    if (bd.subjTotal) metrics.push({ label: '主观题自评', value: `${bd.subjOk}/${bd.subjTotal}`, sub: '自评“答得不错”' });
    metrics.push({ label: isMock ? '本卷用时' : '本组用时', value: formatTime(session.timeSec), sub: `共 ${total} 题` });
    metrics.push({ label: '待巩固', value: `${bd.wrong.length}`, sub: bd.wrong.length ? '已留在错题本' : '本组全部过关' });

    const wrongList = bd.wrong.length ? `<div class="result-wrong-list">
      ${bd.wrong.map((item) => {
        const q = item.q;
        const topic = D.topicsById[q.topicId];
        if (item.kind === 'objective') {
          const ans = q.type === 'single' ? [Number(q.answer)] : (q.answer || []).map(Number);
          return `<div class="result-wrong-item">
            <div class="rwi-meta">${U.subjectPill(q.subject)}<span class="tag">${esc(typeLabel(q))}</span>${topic ? `<a class="rwi-topic" href="#/topics?id=${encodeURIComponent(topic.id)}">${esc(topic.title)}</a>` : ''}</div>
            <p class="rwi-stem">${esc(q.stem)}</p>
            <div class="rwi-answer"><span>正确答案：<b>${ans.map((i) => LETTERS[i]).join('、')}</b></span><span>你的作答：<b>${(Array.isArray(item.result.choice) ? item.result.choice : [item.result.choice]).map((i) => LETTERS[i]).join('、')}</b></span></div>
            <p class="rwi-explain">${esc(q.explanation)}</p>
          </div>`;
        }
        return `<div class="result-wrong-item">
          <div class="rwi-meta">${U.subjectPill(q.subject)}<span class="tag is-gold">${esc(q.subtype || '主观题')}</span>${topic ? `<a class="rwi-topic" href="#/topics?id=${encodeURIComponent(topic.id)}">${esc(topic.title)}</a>` : ''}</div>
          <p class="rwi-stem">${esc(q.stem)}</p>
          <div class="rwi-answer"><span>自评：<b>还需巩固</b></span>${q.subtype && TPL_MAP[q.subtype] ? `<a class="text-link small" href="#/topics?tab=templates&id=${TPL_MAP[q.subtype]}">对照答题模板 ${U.icon('arrow-right')}</a>` : ''}</div>
          <p class="rwi-explain">建议回看参考答案与采分点，再在错题本里重练一次。</p>
        </div>`;
      }).join('')}
    </div>` : '';

    return `<div class="quiz-shell result-shell">
      <div class="result-card card">
        <div class="result-head">
          <span class="result-seal">${U.icon(bd.wrong.length ? 'scales' : 'check')}</span>
          <div class="result-kicker">${isMock && session.paper ? `模拟卷完成 · 卷 ${esc(session.paper.code)} · ${esc(session.paper.name)}` : `练习完成 · ${esc(subjectName(session.config.subject))} · ${esc(qtypeLabel(session.config.qtype))}`}</div>
          <h1 class="result-title">${headline}</h1>
          <p class="result-desc">${resultRemark}${isMock ? ' 本次结果已记入模考记录；分科掌握度结合本次正确率与当前考点掌握情况。' : ''}</p>
        </div>
        <div class="result-metrics">${metrics.map((m) => `<div class="result-metric"><span class="rm-label">${m.label}</span><b class="rm-value">${m.value}</b><span class="rm-sub">${m.sub}</span></div>`).join('')}</div>
        ${resultMasteryHTML(bd)}
        ${bd.wrong.length ? `<div class="result-section"><h2 class="result-section-title">本组需要回看的题 <span>${bd.wrong.length}</span></h2>${wrongList}</div>` : ''}
        <div class="result-actions">
          <button type="button" class="btn btn-primary" data-replay>${U.icon('refresh')} ${isMock ? '重做本卷' : '再练一组'}</button>
          ${bd.wrong.length ? `<button type="button" class="btn btn-secondary" data-retry-wrong>${U.icon('target')} 重做本组错题</button>` : ''}
          <button type="button" class="btn btn-ghost" data-result-home>${isMock ? '返回模考首页' : '返回练习首页'}</button>
          <button type="button" class="btn btn-ghost" data-result-wrongbook>${U.icon('bookmark')} 错题本</button>
        </div>
      </div>
    </div>`;
  }
  function bindResult() {
    const session = pv.session;
    const bd = sessionBreakdown(session);
    const isMock = session.mode === 'mock';
    rootEl.querySelector('[data-replay]')?.addEventListener('click', () => {
      if (isMock && session.paper) {
        const paper = MOCK_PAPERS.find((p) => p.id === session.paper.id);
        const nextMock = createMockSession(paper);
        if (nextMock) { beginSession(nextMock); return; }
      }
      const cfg = { subject: 'all', qtype: session.config.qtype === 'subjective' ? 'subjective' : session.config.qtype === 'objective' ? 'objective' : 'mixed', count: Math.min(10, Number.isFinite(session.config.count) ? session.config.count : 10) };
      const next = createSession(cfg);
      if (!next) { U.toast('暂时没有可用的题目', 'err'); return; }
      beginSession(next);
    });
    rootEl.querySelector('[data-retry-wrong]')?.addEventListener('click', () => {
      const ids = bd.wrong.map((x) => x.q.id);
      const next = createSessionFromIds(ids, { subject: 'all', qtype: 'mixed', count: Math.min(10, ids.length) });
      if (!next) return;
      beginSession(next);
    });
    rootEl.querySelector('[data-result-home]')?.addEventListener('click', () => {
      pv.session = null;
      pv.current = null;
      pv.tab = isMock ? 'mock' : 'practice';
      U.replaceHash(isMock ? '#/practice' : '#/practice?tab=practice');
      renderBody();
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
    rootEl.querySelector('[data-result-wrongbook]')?.addEventListener('click', () => {
      pv.session = null;
      pv.current = null;
      pv.tab = 'wrong';
      pv.expandedWrong = null;
      U.replaceHash('#/practice?tab=wrong');
      renderBody();
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
  }

  /* ────────── 错题本 ────────── */
  function wrongAnswerText(q, choice) {
    if (choice === undefined || choice === null) return '未作答';
    const arr = Array.isArray(choice) ? choice : [choice];
    return arr.map((i) => LETTERS[i]).join('、');
  }
  function wrongCardHTML(item, open) {
    const q = item.q;
    const topic = D.topicsById[q.topicId];
    const meta = `<div class="wrong-meta">${U.subjectPill(q.subject)}<span class="tag ${item.kind === 'subjective' ? 'is-gold' : ''}">${esc(typeLabel(q))}</span><span class="tag is-plain">${esc(q.difficulty || '进阶')}</span>${topic ? `<a class="wrong-topic-link" href="#/topics?id=${encodeURIComponent(topic.id)}">${esc(topic.title)} ${U.icon('arrow-right')}</a>` : ''}</div>`;
    let body = '';
    if (item.kind === 'objective') {
      const rec = S.state.objective.records[q.id] || {};
      const correctSet = q.type === 'single' ? [Number(q.answer)] : (q.answer || []).map(Number);
      const choiceSet = Array.isArray(rec.lastChoice) ? rec.lastChoice.map(Number) : [Number(rec.lastChoice)];
      body = `<div class="wrong-options">${q.options.map((o, i) => {
        const isC = correctSet.includes(i);
        const isMine = choiceSet.includes(i);
        return `<div class="wrong-opt ${isC ? 'is-correct' : ''} ${isMine && !isC ? 'is-wrong' : ''}"><span class="wo-letter">${LETTERS[i]}</span><span>${esc(o)}</span>${isC ? `<em>${U.icon('check')} 正确</em>` : isMine ? `<em>你的选择</em>` : ''}</div>`;
      }).join('')}</div>
      <div class="wrong-answer-row"><span>你的作答：<b>${wrongAnswerText(q, rec.lastChoice)}</b></span><span>正确答案：<b>${correctSet.map((i) => LETTERS[i]).join('、')}</b></span></div>
      <div class="wrong-explain"><div class="mini-label">解析</div><p>${esc(q.explanation)}</p><div class="wrong-basis">${U.icon('scales')} ${esc(q.basis)}</div></div>`;
    } else {
      body = `${q.material ? `<blockquote class="q-material"><span class="q-material-label">材料</span><p>${esc(q.material)}</p></blockquote>` : ''}
        <div class="wrong-reference"><div class="mini-label">参考答案</div>${(q.reference || []).map((p) => `<p>${esc(p)}</p>`).join('')}</div>
        <div class="wrong-points"><div class="mini-label">采分点</div><ol>${(q.points || []).map((p) => `<li>${esc(p)}</li>`).join('')}</ol></div>
        <div class="wrong-basis">${U.icon('scales')} ${esc(q.basis)}</div>`;
    }
    const actions = `<div class="wrong-actions">
      ${item.kind === 'subjective' && q.subtype && TPL_MAP[q.subtype] ? `<a class="btn btn-sm btn-secondary" href="#/topics?tab=templates&id=${TPL_MAP[q.subtype]}">${U.icon('edit')} 看答题模板</a>` : ''}
      ${topic ? `<a class="btn btn-sm btn-secondary" href="#/topics?id=${encodeURIComponent(topic.id)}">${U.icon('book')} 回到考点</a>` : ''}
      <button type="button" class="btn btn-sm btn-ghost wrong-master-btn" data-wrong-remove="${esc(q.id)}">${U.icon('check')} 已掌握，移出错题本</button>
    </div>`;
    return `<article class="wrong-card card ${open ? 'is-open' : ''}">
      ${meta}
      <div class="wrong-head-row">
        <h3 class="wrong-stem">${esc(q.stem)}</h3>
        <button type="button" class="wrong-toggle" data-wrong-toggle="${esc(q.id)}" aria-expanded="${open}">${open ? '收起' : '查看解析'} ${U.icon('chevron-down')}</button>
      </div>
      ${open ? `<div class="wrong-body">${body}${actions}</div>` : ''}
    </article>`;
  }
  function wrongPageHTML() {
    const all = wrongItemsFor('all');
    const list = wrongItemsFor(pv.wrongFilter);
    const countsW = wrongCounts();
    const filterBtns = [['all', '全部', countsW.all], ['objective', '客观题', countsW.objective], ['subjective', '主观题', countsW.subjective]];
    return `<div class="wrong-page">
      ${U.pageHead({
        eyebrow: '错题本', title: '错题整理与重练',
        desc: '答错或自评“还需巩固”的题会自动收进来；答对、自评良好或点击“已掌握，移出错题本”后移出。重练时建议先遮住解析自己再做一遍。'
      })}
      ${tabsHTML()}
      ${all.length ? `<div class="wrong-toolbar">
        <div class="wrong-filters">
          ${filterBtns.map(([id, name, n]) => `<button type="button" class="choice-pill ${pv.wrongFilter === id ? 'is-active' : ''}" data-wrong-filter="${id}" aria-pressed="${pv.wrongFilter === id}">${name} <i>${n}</i></button>`).join('')}
        </div>
        <button type="button" class="btn btn-primary" data-wrong-retry>${U.icon('refresh')} 重练${pv.wrongFilter === 'all' ? '全部' : pv.wrongFilter === 'objective' ? '客观' : '主观'}错题 ${U.icon('arrow-right')}</button>
      </div>
      <div class="wrong-list">
        ${list.length ? list.map((it) => wrongCardHTML(it, pv.expandedWrong === it.q.id)).join('') : U.emptyState({ icon: 'check', title: '这一类暂时没有错题', desc: '换个筛选看看，或者去刷一组新题。', action: `<button type="button" class="btn btn-secondary btn-sm" data-wrong-show-all>查看全部错题</button>` })}
      </div>` : U.emptyState({
        icon: 'bookmark', title: '错题本还是空的',
        desc: '去模考或自由刷题吧。答错的客观题和自评“还需巩固”的主观题，会自动出现在这里；掌握后可以一键移出。',
        action: `<div class="flex gap-8 wrap"><button type="button" class="btn btn-primary" data-go-mock>去模考</button><button type="button" class="btn btn-secondary" data-go-practice>自由刷题</button><a class="btn btn-ghost" href="#/topics">回考点库</a></div>`
      })}
      <footer class="home-foot">
        <span>${U.icon('bookmark')} 法研 · 错题本</span>
        <span>题目的作答记录和错题都会保存在本机浏览器。</span>
      </footer>
    </div>`;
  }
  function bindWrong() {
    bindTabs();
    rootEl.querySelectorAll('[data-wrong-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pv.wrongFilter = btn.dataset.wrongFilter;
        pv.expandedWrong = null;
        renderBody();
      });
    });
    rootEl.querySelectorAll('[data-wrong-show-all]').forEach((btn) => btn.addEventListener('click', () => { pv.wrongFilter = 'all'; renderBody(); }));
    rootEl.querySelectorAll('[data-go-practice]').forEach((btn) => btn.addEventListener('click', () => switchTab('practice')));
    rootEl.querySelectorAll('[data-go-mock]').forEach((btn) => btn.addEventListener('click', () => switchTab('mock')));
    rootEl.querySelector('[data-wrong-retry]')?.addEventListener('click', () => {
      const list = wrongItemsFor(pv.wrongFilter);
      if (!list.length) return;
      const next = createSessionFromIds(list.map((x) => x.q.id), { subject: 'all', qtype: 'mixed', count: Math.min(10, list.length) });
      if (next) beginSession(next);
    });
    rootEl.querySelectorAll('[data-wrong-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.wrongToggle;
        pv.expandedWrong = pv.expandedWrong === id ? null : id;
        renderBody();
        if (pv.expandedWrong) {
          requestAnimationFrame(() => {
            const card = rootEl.querySelector(`.wrong-card [data-wrong-toggle="${CSS.escape(id)}"]`)?.closest('.wrong-card');
            card?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          });
        }
      });
    });
    rootEl.querySelectorAll('[data-wrong-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.wrongRemove;
        S.removeWrong(id);
        if (pv.expandedWrong === id) pv.expandedWrong = null;
        U.toast('已移出错题本');
        renderBody();
      });
    });
  }

  /* ────────── 绘制 / 入口 ────────── */
  function setPageLabel() {
    let label;
    if (pv.session) label = pv.session.mode === 'mock' ? (pv.session.finished ? '模考结果' : '模考进行中') : (pv.session.finished ? '练习结果' : '自由刷题');
    else label = pv.tab === 'wrong' ? '错题本' : pv.tab === 'practice' ? '自由刷题' : '模考题库';
    if (F.app && F.app.setPage) F.app.setPage({ group: '训练', label });
  }
  function renderBody() {
    const body = rootEl?.querySelector('#practiceBody');
    if (!body) return;
    if (pv.session && !pv.session.finished) {
      body.innerHTML = playerHTML();
      bindPlayer();
    } else if (pv.session && pv.session.finished) {
      body.innerHTML = resultHTML();
      bindResult();
    } else if (pv.tab === 'wrong') {
      body.innerHTML = wrongPageHTML();
      bindWrong();
    } else if (pv.tab === 'practice') {
      body.innerHTML = landingHTML();
      bindLanding();
    } else {
      body.innerHTML = mockHTML();
      bindMock();
    }
    setPageLabel();
  }
  function draw() {
    rootEl.innerHTML = `<div class="page practice-page"><div id="practiceBody"></div></div>`;
    renderBody();
  }

  function render(container, ctx) {
    rootEl = container;
    const q = ctx.query || {};
    if (q.start === 'quick10') {
      pv.session = null;
      pv.tab = 'practice';
      pv.subject = 'all';
      pv.qtype = 'mixed';
      pv.count = 10;
      const s = createSession({ subject: 'all', qtype: 'mixed', count: 10 });
      if (s) {
        pv.session = s;
        pv.current = blankCurrent();
        U.replaceHash('#/practice');
      }
      draw();
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    if (q.tab === 'wrong') {
      pv.session = null;
      pv.current = null;
      pv.tab = 'wrong';
      pv.wrongFilter = 'all';
      pv.expandedWrong = null;
      draw();
      return;
    }
    if (!pv.session) {
      pv.tab = q.tab === 'practice' ? 'practice' : 'mock';
      if (D.subjectById[q.subject]) pv.subject = q.subject;
      if (['objective', 'subjective', 'mixed'].includes(q.type)) pv.qtype = q.type;
    }
    draw();
  }

  F.views.practice = { render };
})(window);
