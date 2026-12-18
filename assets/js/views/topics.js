/* 法研 · 考点精讲 / 法条库 / 案例库 / 答题模板 */
(function () {
  const F = (window.FAYAN = window.FAYAN || {});
  const S = F.store;
  const U = F.ui;
  const D = F.DATA;
  F.views = F.views || {};
  const esc = U.esc;

  const TABS = [
    { id: 'topics', label: '考点精讲', icon: 'book' },
    { id: 'laws', label: '法条库', icon: 'scales' },
    { id: 'cases', label: '案例库', icon: 'bookmark' },
    { id: 'templates', label: '答题模板', icon: 'edit' }
  ];
  const TAB_META = {
    topics: {
      label: '考点精讲', eyebrow: '考点精讲', title: '五科核心考点精讲',
      desc: `五科 ${D.topics.length} 个核心考点，按学科—章节排列。可按学科、考频、掌握状态与收藏筛选；先看要点，再看口诀、易混与答题框架。`
    },
    laws: {
      label: '法条库', eyebrow: '法条库', title: '法条原文与适用提示',
      desc: '按宪法、刑法、民法典等分类收录高频法条。点击任意一条展开原文、适用提示与关联考点。'
    },
    cases: {
      label: '案例库', eyebrow: '案例研习', title: '典型案例与法理分析',
      desc: '按刑事、民事、宪法/行政分类整理案例。先看事实与争点，再展开裁判要点与法理分析。'
    },
    templates: {
      label: '答题模板', eyebrow: '答题模板', title: '主观题答题模板',
      desc: '简答、论述、案例分析、法条分析、材料分析与综合题：每类题型的答题结构、时间分配、示例提纲与常见失分点。'
    }
  };

  const FILTER_NAMES = { criminal: '刑法', civil: '民法', jurisprudence: '法理', constitution: '宪法', 'legal-history': '法制史' };

  let rootEl = null;
  let tv = {
    tab: 'topics',
    // 考点
    subject: 'all',
    status: 'all',
    highOnly: false,
    sort: 'chapter',
    query: '',
    filterOpen: false,
    selectedId: null,
    showDetail: false,
    // 法条
    lawQuery: '',
    lawCode: 'all',
    lawOpenId: null,
    // 案例
    caseQuery: '',
    caseType: 'all',
    caseOpenId: null,
    // 模板
    templateId: 'brief'
  };
  let initialScrollId = null;

  /* ────────── 通用小工具 ────────── */
  function masteryState(id) {
    return S.state.mastery[id] || '';
  }
  function freqRank(f) {
    return f === '高频' ? 0 : f === '中频' ? 1 : 2;
  }
  function subjectCount(sid) {
    return D.topics.filter((t) => t.subject === sid).length;
  }
  function tabCount(id) {
    return { topics: D.topics.length, laws: D.laws.length, cases: D.cases.length, templates: D.templates.length }[id] || 0;
  }
  function tabHash(id, extra = '') {
    if (id === 'topics') return extra ? `#/topics?${extra}` : '#/topics';
    return `#/topics?tab=${id}${extra ? `&${extra}` : ''}`;
  }
  function pageHTML(content) {
    const meta = TAB_META[tv.tab];
    const actions = tv.tab === 'topics'
      ? `<button type="button" class="btn btn-primary btn-sm" data-add-topic>${U.icon('plus')} 添加知识点</button>`
      : '';
    return `<div class="page topics-page ${tv.tab === 'topics' && tv.showDetail ? 'has-detail' : ''}" data-tab="${esc(tv.tab)}">
      ${U.pageHead({ eyebrow: meta.eyebrow, title: meta.title, desc: meta.desc, actions })}
      <div class="tabs" role="tablist" aria-label="学习资料">
        ${TABS.map((t) => `<button type="button" class="tab ${t.id === tv.tab ? 'is-active' : ''}" data-tab-link="${t.id}" role="tab" aria-selected="${t.id === tv.tab}">${U.icon(t.icon)}${esc(t.label)}<span class="tab-badge">${tabCount(t.id)}</span></button>`).join('')}
      </div>
      <div id="tabContent">${content}</div>
      <footer class="home-foot">
        <span>${U.icon('scales')} 法研 · 考点精讲</span>
        <span>内容以法硕联考考试分析口径为主，具体以当年大纲与官方公告为准。</span>
        <span>法条原文以现行有效文本为准。</span>
      </footer>
    </div>`;
  }
  function bindTabs() {
    rootEl.querySelectorAll('[data-tab-link]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tabLink));
    });
  }
  function switchTab(tab) {
    if (!TABS.some((t) => t.id === tab)) return;
    tv.tab = tab;
    tv.showDetail = false;
    tv.filterOpen = false;
    tv.lawOpenId = null;
    tv.caseOpenId = null;
    if (tab === 'topics') {
      tv.subject = 'all';
      tv.status = 'all';
      tv.highOnly = false;
      tv.sort = 'chapter';
      tv.query = '';
      tv.selectedId = null;
    } else if (tab === 'laws') {
      tv.lawQuery = '';
      tv.lawCode = 'all';
    } else if (tab === 'cases') {
      tv.caseQuery = '';
      tv.caseType = 'all';
    } else if (tab === 'templates') {
      tv.templateId = D.templates[0]?.id || 'brief';
    }
    U.replaceHash(tabHash(tab));
    draw();
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (F.app && F.app.setPage) F.app.setPage({ group: '学习', label: TAB_META[tab].label });
  }

  /* ═══════════════════════════════════════════════════════════════════════
     考点精讲
     ═══════════════════════════════════════════════════════════════════════ */
  function filteredTopics() {
    const q = tv.query.trim().toLowerCase();
    let list = D.topics.filter((t) => {
      if (tv.subject !== 'all' && t.subject !== tv.subject) return false;
      if (tv.highOnly && t.frequency !== '高频') return false;
      if (tv.status === 'unmastered' && masteryState(t.id) !== '') return false;
      if (tv.status === 'learning' && masteryState(t.id) !== 'learning') return false;
      if (tv.status === 'mastered' && masteryState(t.id) !== 'mastered') return false;
      if (tv.status === 'favorite' && !S.isFavorite(t.id)) return false;
      if (tv.status === 'mine' && !t.custom) return false;
      if (q && !t.searchText.includes(q)) return false;
      return true;
    });
    if (tv.sort === 'frequency') {
      list = list.slice().sort((a, b) => b.importance - a.importance || freqRank(a.frequency) - freqRank(b.frequency) || a.order - b.order);
    } else if (tv.sort === 'importance') {
      list = list.slice().sort((a, b) => b.importance - a.importance || a.order - b.order);
    } else {
      list = list.slice().sort((a, b) => a.order - b.order);
    }
    return list;
  }
  function groupTopics(list) {
    if (!list.length) return [];
    if (tv.sort !== 'chapter') return [{ title: '', desc: '', items: list }];
    if (tv.subject === 'all') {
      return D.subjects.map((s) => ({ title: s.name, char: s.char, sid: s.id, desc: '', items: list.filter((t) => t.subject === s.id) })).filter((g) => g.items.length);
    }
    const s = D.subjectById[tv.subject];
    const chapters = (s?.chapters || []).map((ch) => ({ name: ch.name, desc: ch.desc || '' }));
    // 自定义知识点可能使用新的章节名，补在学科章节之后
    list.forEach((t) => {
      if (!chapters.some((ch) => ch.name === t.chapter)) chapters.push({ name: t.chapter, desc: '我添加的知识点' });
    });
    return chapters.map((ch) => ({ title: ch.name, desc: ch.desc, items: list.filter((t) => t.chapter === ch.name) })).filter((g) => g.items.length);
  }
  function topicRowHTML(t, idx, activeId, showSubject) {
    const active = t.id === activeId;
    const filled = !F.access || F.access.canReadTopic(t.id);
    const freqCls = t.frequency === '高频' ? 'is-high' : t.frequency === '中频' ? 'is-mid' : 'is-low';
    return `<button type="button" class="topic-row ${active ? 'is-active' : ''} ${filled ? '' : 'is-locked'} subj-${esc(t.subject)}" data-topic-row="${esc(t.id)}" aria-pressed="${active}">
      ${showSubject ? `<span class="tr-char">${esc(t.subjectChar)}</span>` : ''}
      <span class="tr-main">
        <span class="tr-title">${esc(t.title)}${filled ? '' : '<span class="tr-lock-tag">完整版</span>'}</span>
        <span class="tr-meta">${showSubject ? `${esc(t.chapter)} · ` : ''}<span class="tr-freq ${freqCls}"><i></i>${esc(t.frequency)}</span>${t.importance >= 3 ? ' · 核心' : ''}${t.custom ? ' · 我的知识点' : ''}</span>
      </span>
      <span class="tr-side">
        ${filled
          ? `${S.isFavorite(t.id) ? `<span class="tr-fav" title="已收藏">${U.icon('star')}</span>` : ''}${U.masteryMark(t.id)}`
          : `<span class="tr-lock" title="完整版内容，激活后解锁">${U.icon('lock')}</span>`}
      </span>
    </button>`;
  }
  function listBodyHTML(list, activeId) {
    if (!list.length) {
      return U.emptyState({
        icon: 'search', title: '没有找到匹配的考点',
        desc: '换个关键词，或清空筛选条件再看看。比如试试「正当防卫」「善意取得」「宪法监督」。',
        action: `<button type="button" class="btn btn-secondary btn-sm" data-clear-all>清空筛选</button>`
      });
    }
    const groups = groupTopics(list);
    const showSubject = tv.subject === 'all';
    const flat = tv.sort !== 'chapter';
    if (flat) {
      return `<div class="topic-group"><div class="topic-group-head"><span class="tg-title">${tv.sort === 'frequency' ? '按考频与重要度排序' : '按重要度排序'}</span><span class="tg-count">${list.length} 个</span></div><div class="topic-rows">${list.map((t) => topicRowHTML(t, 0, activeId, showSubject)).join('')}</div></div>`;
    }
    return groups.map((g) => `<div class="topic-group">
      <div class="topic-group-head">
        ${g.char ? `<span class="tg-char subj-${g.sid}">${esc(g.char)}</span>` : ''}
        <span class="tg-title">${esc(g.title)}</span>
        <span class="tg-count">${g.items.length} 个</span>
      </div>
      ${g.desc ? `<p class="tg-desc">${esc(g.desc)}</p>` : ''}
      <div class="topic-rows">${g.items.map((t) => topicRowHTML(t, 0, activeId, showSubject)).join('')}</div>
    </div>`).join('');
  }
  function listSummaryHTML(list) {
    const base = tv.subject === 'all' ? '全部学科' : D.subjectById[tv.subject]?.name || '全部学科';
    const total = tv.subject === 'all' ? D.topics.length : subjectCount(tv.subject);
    return `<span class="ls-main">${esc(base)}</span><span class="ls-count">${list.length === total ? `${total} 个考点` : `筛出 ${list.length} / ${total} 个`}</span>`;
  }
  function filterPanelHTML() {
    const statuses = [['all', '全部'], ['mine', '我添加的'], ['unmastered', '未掌握'], ['learning', '学习中'], ['mastered', '已掌握'], ['favorite', '收藏']];
    return `<div class="filter-row"><span class="filter-label">掌握状态</span><div class="filter-chips">${statuses.map(([v, l]) => `<button type="button" class="filter-chip ${tv.status === v ? 'is-active' : ''}" data-status="${v}">${l}</button>`).join('')}</div></div>
      <div class="filter-row"><span class="filter-label">排序方式</span><select class="select filter-select" data-topic-sort aria-label="排序方式">
        <option value="chapter" ${tv.sort === 'chapter' ? 'selected' : ''}>按章节顺序</option>
        <option value="frequency" ${tv.sort === 'frequency' ? 'selected' : ''}>按考频优先</option>
        <option value="importance" ${tv.sort === 'importance' ? 'selected' : ''}>按重要度优先</option>
      </select></div>
      <div class="filter-foot"><button type="button" class="link-btn" data-clear-filters>清除全部筛选</button></div>`;
  }
  function topicsShellHTML() {
    const selected = tv.selectedId ? D.topicsById[tv.selectedId] : null;
    return `<div class="topics-layout ${tv.showDetail ? 'is-detail-open' : ''}">
      <aside class="topic-list-panel card" aria-label="考点列表">
        <div class="list-controls">
          <div class="search-field">
            ${U.icon('search')}
            <input id="topicSearch" class="input" type="search" autocomplete="off" placeholder="搜索考点、法条、口诀…" value="${esc(tv.query)}" aria-label="搜索考点" />
            <button type="button" class="search-clear" data-clear-search aria-label="清空搜索">${U.icon('x')}</button>
          </div>
          <div class="subject-pills" role="group" aria-label="按学科筛选">
            <button type="button" class="subject-pill-btn ${tv.subject === 'all' ? 'is-active' : ''}" data-subject="all">全部 <i>${D.topics.length}</i></button>
            ${D.subjects.map((s) => `<button type="button" class="subject-pill-btn subj-${esc(s.id)} ${tv.subject === s.id ? 'is-active' : ''}" data-subject="${esc(s.id)}">${esc(FILTER_NAMES[s.id] || s.name)} <i>${subjectCount(s.id)}</i></button>`).join('')}
          </div>
          <div class="list-head">
            <div class="list-summary" id="listSummary"></div>
            <div class="list-tools">
              <button type="button" class="chip-toggle chip-fav ${tv.status === 'favorite' ? 'is-on' : ''}" data-fav-toggle aria-pressed="${tv.status === 'favorite'}" title="只看收藏">${U.icon('star')} <i data-fav-count>${S.state.favorites.length}</i></button>
              <button type="button" class="chip-toggle ${tv.highOnly ? 'is-on' : ''}" data-high-toggle aria-pressed="${tv.highOnly}">${U.icon('sparkle')} 高频</button>
              <button type="button" class="chip-toggle ${tv.status !== 'all' || tv.sort !== 'chapter' ? 'is-on' : ''}" data-filter-toggle aria-expanded="${tv.filterOpen}">${U.icon('filter')} 筛选 <i data-filter-count>${tv.status !== 'all' ? '1' : ''}</i></button>
            </div>
          </div>
          <div class="filter-panel" data-filter-panel ${tv.filterOpen ? '' : 'hidden'}>${filterPanelHTML()}</div>
        </div>
        <div class="topic-list-body" id="topicListBody"></div>
      </aside>
      <section class="topic-detail-panel card" id="topicDetailPanel" aria-live="polite">
        ${selected ? detailHTML(selected) : ''}
      </section>
    </div>`;
  }

  function detailSection(num, title, body) {
    return `<section class="detail-section"><h2 class="ds-title"><span class="ds-num">${String(num).padStart(2, '0')}</span>${esc(title)}</h2><div class="ds-body">${body}</div></section>`;
  }
  function lockedDetailHTML(t) {
    const list = filteredTopics();
    const idx = list.findIndex((x) => x.id === t.id);
    const prev = idx > 0 ? list[idx - 1] : null;
    const next = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;
    return `<article class="topic-detail is-locked">
      <div class="detail-topbar">
        <button type="button" class="detail-back" data-detail-back>${U.icon('arrow-left')} 返回列表</button>
        <span class="detail-progress">${idx >= 0 ? `第 ${idx + 1} / ${list.length} 个考点` : '关联考点'}</span>
      </div>
      <header class="detail-head">
        <div class="detail-kicker">
          ${U.subjectPill(t.subject)}
          ${U.freqTag(t)}
          <span class="detail-chapter">${esc(t.chapter)}</span>
          <span class="tag is-gold">${U.icon('lock')} 完整版</span>
        </div>
        <h2 class="detail-title">${esc(t.title)}</h2>
        <p class="detail-summary">${esc(t.summary)}</p>
      </header>
      ${F.access.paywallPanelHTML({ eyebrow: '试看结束', title: '这个考点属于完整版', desc: `试看版已开放 6 个考点全文与知识图谱概览。激活完整版后解锁「${t.title}」的要点、口诀、易混、答题框架、法条与案例，以及全部 ${D.topics.length} 个考点。` })}
      <nav class="detail-nav" aria-label="考点上下翻页">
        ${prev ? `<button type="button" class="detail-nav-btn prev" data-sibling="${esc(prev.id)}"><span class="dn-label">${U.icon('arrow-left')} 上一个</span><b>${esc(prev.title)}</b></button>` : `<span></span>`}
        ${next ? `<button type="button" class="detail-nav-btn next" data-sibling="${esc(next.id)}"><span class="dn-label">下一个 ${U.icon('arrow-right')}</span><b>${esc(next.title)}</b></button>` : ''}
      </nav>
    </article>`;
  }
  function detailHTML(t) {
    if (F.access && !F.access.canReadTopic(t.id)) return lockedDetailHTML(t);
    const fav = S.isFavorite(t.id);
    const st = masteryState(t.id);
    const laws = S.lawsForTopic(t.id);
    const cases = S.casesForTopic(t.id);
    const related = (D.relatedOut[t.id] || []).map((id) => D.topicsById[id]).filter(Boolean);
    const list = filteredTopics();
    const idx = list.findIndex((x) => x.id === t.id);
    const prev = idx > 0 ? list[idx - 1] : null;
    const next = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;

    let n = 1;
    const sections = [];
    sections.push(detailSection(n++, '核心要点', `<ul class="key-points">${t.keyPoints.map((p) => `<li><span class="kp-dot"></span><p>${esc(p)}</p></li>`).join('')}</ul>`));

    const basisBody = `<div class="basis-box">
        <div class="basis-label">${U.icon('scales')} 依据</div>
        <p class="basis-line">${esc(t.basis)}</p>
        ${t.basisNote ? `<p class="basis-note">${esc(t.basisNote)}</p>` : ''}
      </div>
      ${laws.length ? `<div class="ref-block"><div class="mini-label">关联法条</div><div class="ref-list">${laws.slice(0, 3).map((l) => `<a class="inline-ref" href="#/topics?tab=laws&id=${encodeURIComponent(l.id)}"><b>${esc(l.code)} · ${esc(l.article)}</b><span>${esc(l.title)}</span>${U.icon('chevron-right')}</a>`).join('')}</div></div>` : ''}`;
    sections.push(detailSection(n++, '法条与依据', basisBody));

    if (t.mnemonic || t.pitfalls?.length) {
      const mnemonic = t.mnemonic ? `<div class="mnemonic-box"><div class="mnemonic-label">${U.icon('sparkle')} 记忆口诀</div><p class="mnemonic-text">${esc(t.mnemonic)}</p></div>` : '';
      const pitfalls = t.pitfalls?.length ? `<div class="pitfall-list">${t.pitfalls.map((p, i) => `<div class="pitfall"><div class="pitfall-head"><span class="pitfall-idx">易混 ${String(i + 1).padStart(2, '0')}</span><b>${esc(p.title)}</b></div><p>${esc(p.detail)}</p></div>`).join('')}</div>` : '';
      sections.push(detailSection(n++, t.mnemonic && t.pitfalls?.length ? '口诀与易混' : t.mnemonic ? '记忆口诀' : '易混辨析', mnemonic + pitfalls));
    }

    if (Array.isArray(t.framework) && t.framework.length) {
      sections.push(detailSection(n++, '答题框架', `<ol class="framework-list">${t.framework.map((s, i) => `<li><span class="fw-num">${String(i + 1).padStart(2, '0')}</span><p>${esc(s)}</p></li>`).join('')}</ol>`));
    }

    if (t.examTips || t.example) {
      sections.push(detailSection(n++, '考法与案例', `${t.examTips ? `<p class="exam-tips">${esc(t.examTips)}</p>` : ''}${t.example ? `<div class="example-box"><div class="example-label">${U.icon('book')} 小案例 / 场景</div><p>${esc(t.example)}</p></div>` : ''}`));
    }

    if (related.length || cases.length) {
      const ext = `${related.length ? `<div class="ref-block"><div class="mini-label">关联考点</div><div class="related-chips">${related.map((r) => `<button type="button" class="related-chip subj-${esc(r.subject)}" data-related-topic="${esc(r.id)}"><span class="rc-char">${esc(r.subjectChar)}</span><span>${esc(r.title)}</span></button>`).join('')}</div></div>` : ''}
        ${cases.length ? `<div class="ref-block"><div class="mini-label">相关案例</div><div class="ref-list">${cases.slice(0, 3).map((c) => `<a class="inline-ref" href="#/topics?tab=cases&id=${encodeURIComponent(c.id)}"><b>${esc(c.type)}</b><span>${esc(c.title)}</span>${U.icon('chevron-right')}</a>`).join('')}</div></div>` : ''}`;
      sections.push(detailSection(n++, '关联拓展', ext));
    }

    return `<article class="topic-detail">
      <div class="detail-topbar">
        <button type="button" class="detail-back" data-detail-back>${U.icon('arrow-left')} 返回列表</button>
        <span class="detail-progress">${idx >= 0 ? `第 ${idx + 1} / ${list.length} 个考点` : '关联考点'}</span>
      </div>
      <header class="detail-head">
        <div class="detail-kicker">
          ${U.subjectPill(t.subject)}
          ${U.freqTag(t)}
          <span class="detail-chapter">${esc(t.chapter)}</span>
          ${t.custom ? '<span class="tag is-gold">我的知识点</span>' : ''}
          ${st === 'learning' ? '<span class="tag is-gold">学习中</span>' : ''}
        </div>
        <h2 class="detail-title">${esc(t.title)}</h2>
        <p class="detail-summary">${esc(t.summary)}</p>
        <div class="detail-actions">
          <button type="button" class="btn btn-sm ${st === 'mastered' ? 'btn-secondary is-mastered' : 'btn-primary'}" data-mastery-toggle="${esc(t.id)}">${st === 'mastered' ? `${U.icon('check')} 已掌握` : '标记为已掌握'}</button>
          <button type="button" class="btn btn-sm btn-secondary favorite-btn ${fav ? 'is-on' : ''}" data-fav="${esc(t.id)}" aria-pressed="${fav}">${U.icon('star')} ${fav ? '已收藏' : '收藏'}</button>
          ${t.custom
            ? `<button type="button" class="btn btn-sm btn-ghost" data-edit-custom="${esc(t.id)}">${U.icon('edit')} 编辑</button><button type="button" class="btn btn-sm btn-ghost" data-delete-custom="${esc(t.id)}">${U.icon('trash')} 删除</button>`
            : `<a class="btn btn-sm btn-ghost" href="#/graph?topic=${encodeURIComponent(t.id)}">${U.icon('graph')} 在图谱中查看</a>`}
        </div>
        <div class="detail-metas">
          <span class="dm-label">常考题型</span><span>${esc(t.questionTypes.join(' / '))}</span>
          <span class="meta-dot">·</span>
          <span class="dm-label">重要度</span><span>${esc(t.importanceLabel)}</span>
        </div>
      </header>
      <div class="detail-sections">${sections.join('')}</div>
      <nav class="detail-nav" aria-label="考点上下翻页">
        ${prev ? `<button type="button" class="detail-nav-btn prev" data-sibling="${esc(prev.id)}"><span class="dn-label">${U.icon('arrow-left')} 上一个</span><b>${esc(prev.title)}</b></button>` : `<span></span>`}
        ${next ? `<button type="button" class="detail-nav-btn next" data-sibling="${esc(next.id)}"><span class="dn-label">下一个 ${U.icon('arrow-right')}</span><b>${esc(next.title)}</b></button>` : ''}
      </nav>
    </article>`;
  }

  function renderTopicList() {
    const list = filteredTopics();
    const body = rootEl.querySelector('#topicListBody');
    const summary = rootEl.querySelector('#listSummary');
    if (!body) return list;
    body.innerHTML = listBodyHTML(list, tv.selectedId);
    if (summary) summary.innerHTML = listSummaryHTML(list);
    return list;
  }
  function renderTopicDetail(scrollToTop = false) {
    const panel = rootEl.querySelector('#topicDetailPanel');
    if (!panel) return;
    const t = tv.selectedId ? D.topicsById[tv.selectedId] : null;
    panel.innerHTML = t ? detailHTML(t) : '';
    bindDetailEvents();
    if (scrollToTop) {
      const top = panel.getBoundingClientRect().top + window.scrollY - 84;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  }
  function syncListControls() {
    rootEl.querySelectorAll('[data-subject]').forEach((b) => b.classList.toggle('is-active', b.dataset.subject === tv.subject));
    const fav = rootEl.querySelector('[data-fav-toggle]');
    if (fav) {
      fav.classList.toggle('is-on', tv.status === 'favorite');
      fav.setAttribute('aria-pressed', String(tv.status === 'favorite'));
      const fc = fav.querySelector('[data-fav-count]');
      if (fc) fc.textContent = String(S.state.favorites.length);
    }
    const hi = rootEl.querySelector('[data-high-toggle]');
    if (hi) { hi.classList.toggle('is-on', tv.highOnly); hi.setAttribute('aria-pressed', String(tv.highOnly)); }
    const ft = rootEl.querySelector('[data-filter-toggle]');
    if (ft) {
      ft.classList.toggle('is-on', tv.status !== 'all' || tv.sort !== 'chapter');
      ft.setAttribute('aria-expanded', String(tv.filterOpen));
      const badge = ft.querySelector('[data-filter-count]');
      if (badge) badge.textContent = tv.status !== 'all' ? '1' : '';
    }
    const fp = rootEl.querySelector('[data-filter-panel]');
    if (fp) fp.hidden = !tv.filterOpen;
    rootEl.querySelectorAll('[data-status]').forEach((b) => b.classList.toggle('is-active', b.dataset.status === tv.status));
    const sel = rootEl.querySelector('[data-topic-sort]');
    if (sel) sel.value = tv.sort;
    const input = rootEl.querySelector('#topicSearch');
    if (input && input.value !== tv.query) input.value = tv.query;
  }
  function ensureSelection() {
    const list = filteredTopics();
    if (!list.length) return false;
    const trial = F.access && !F.access.isLicensed();
    const inList = tv.selectedId && list.some((t) => t.id === tv.selectedId);
    // 试看版：无选中时优先选中可试看考点；明确打开或搜索到锁定考点时，仍展示该考点与授权说明
    if (trial && (!inList || !tv.selectedId)) {
      const free = list.find((t) => F.access.canReadTopic(t.id));
      const target = free || list[0];
      if (!inList || target.id !== tv.selectedId) {
        tv.selectedId = target.id;
        U.replaceHash(tabHash('topics', `id=${encodeURIComponent(tv.selectedId)}`));
        return true;
      }
      return false;
    }
    if (!inList) {
      tv.selectedId = list[0].id;
      U.replaceHash(tabHash('topics', `id=${encodeURIComponent(tv.selectedId)}`));
      return true;
    }
    return false;
  }
  function repaintTopics({ keepDetail = false } = {}) {
    syncListControls();
    const changed = ensureSelection();
    renderTopicList();
    if (!keepDetail || changed) renderTopicDetail(false);
    else {
      // 只更新选中态，不整块重绘详情
      rootEl.querySelectorAll('[data-topic-row]').forEach((r) => {
        const on = r.dataset.topicRow === tv.selectedId;
        r.classList.toggle('is-active', on);
        r.setAttribute('aria-pressed', String(on));
      });
    }
  }
  function selectTopic(id, opts = {}) {
    const t = D.topicsById[id];
    if (!t) return;
    tv.selectedId = id;
    tv.showDetail = true;
    U.replaceHash(tabHash('topics', `id=${encodeURIComponent(id)}`));
    rootEl.querySelector('.topics-layout')?.classList.add('is-detail-open');
    rootEl.querySelector('.topics-page')?.classList.add('has-detail');
    rootEl.querySelectorAll('[data-topic-row]').forEach((r) => {
      const on = r.dataset.topicRow === id;
      r.classList.toggle('is-active', on);
      r.setAttribute('aria-pressed', String(on));
    });
    renderTopicDetail(false);
    if (window.matchMedia('(max-width: 1023px)').matches) {
      const layout = rootEl.querySelector('.topics-layout');
      if (layout) window.scrollTo({ top: Math.max(0, layout.getBoundingClientRect().top + window.scrollY - 76), behavior: 'smooth' });
    }
  }
  function jumpToTopic(id) {
    const t = D.topicsById[id];
    if (!t) return;
    tv.subject = 'all';
    tv.status = 'all';
    tv.highOnly = false;
    tv.sort = 'chapter';
    tv.query = '';
    tv.filterOpen = false;
    tv.selectedId = id;
    tv.showDetail = true;
    stateRefreshLayout();
    U.replaceHash(tabHash('topics', `id=${encodeURIComponent(id)}`));
    draw();
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }
  function stateRefreshLayout() {}
  function bindDetailEvents() {
    const panel = rootEl.querySelector('#topicDetailPanel');
    if (!panel) return;
    panel.querySelectorAll('[data-detail-back]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tv.showDetail = false;
        rootEl.querySelector('.topics-layout')?.classList.remove('is-detail-open');
        rootEl.querySelector('.topics-page')?.classList.remove('has-detail');
        const q = tv.subject !== 'all' ? `?subject=${encodeURIComponent(tv.subject)}` : '';
        U.replaceHash(`#/topics${q}`);
        renderTopicList();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
    panel.querySelectorAll('[data-fav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.fav;
        const on = S.toggleFavorite(id);
        U.toast(on ? '已加入收藏' : '已取消收藏');
        renderTopicDetail(false);
        renderTopicList();
      });
    });
    panel.querySelectorAll('[data-mastery-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.masteryToggle;
        const was = masteryState(id) === 'mastered';
        S.setMastery(id, was ? null : 'mastered');
        U.toast(was ? '已取消掌握标记' : '已标记为掌握，进入复习节奏');
        const before = tv.selectedId;
        repaintTopics();
        if (tv.selectedId !== before) renderTopicDetail(false);
      });
    });
    panel.querySelectorAll('[data-related-topic]').forEach((btn) => {
      btn.addEventListener('click', () => jumpToTopic(btn.dataset.relatedTopic));
    });
    panel.querySelectorAll('[data-sibling]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectTopic(btn.dataset.sibling);
        const panelNow = rootEl.querySelector('#topicDetailPanel');
        if (panelNow) {
          const top = panelNow.getBoundingClientRect().top + window.scrollY - 84;
          window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        }
      });
    });
    panel.querySelectorAll('[data-edit-custom]').forEach((btn) => {
      btn.addEventListener('click', () => openTopicForm('edit', btn.dataset.editCustom));
    });
    panel.querySelectorAll('[data-delete-custom]').forEach((btn) => {
      btn.addEventListener('click', () => deleteCustom(btn.dataset.deleteCustom));
    });
  }

  /* ────────── 我的知识点：新增 / 编辑 / 删除 ────────── */
  function openTopicForm(mode, id) {
    const editing = mode === 'edit' && id;
    const t = editing ? D.topicsById[id] : null;
    if (editing && !t) { U.toast('这个知识点不存在了', 'err'); return; }
    const subjectOptions = D.subjects.map((s) => `<option value="${esc(s.id)}" ${(t ? t.subject : tv.subject !== 'all' ? tv.subject : 'criminal') === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
    const chapterList = [...new Set(D.topics.filter((x) => !x.custom).map((x) => x.chapter))];
    const initialFav = editing ? S.isFavorite(id) : true;
    const keyPointsText = editing ? (t.keyPoints || []).join('\n') : '';
    const modal = U.openModal({
      label: editing ? '编辑知识点' : '添加知识点',
      className: 'modal-topic-form',
      html: `<div class="modal-head">
          <div><h2>${editing ? '编辑我的知识点' : '添加一个知识点'}</h2><p>${editing ? '修改后会同步更新考点库、收藏与背诵卡片。' : '把老师讲义、真题笔记或自己的总结，收进同一套体系。'}</p></div>
          <button type="button" class="modal-close" data-close aria-label="关闭">${U.icon('x')}</button>
        </div>
        <div class="modal-body topic-form-body">
          <div class="settings-grid">
            <div class="field"><label class="field-label" for="ctSubject">所属学科</label><select id="ctSubject" class="select">${subjectOptions}</select></div>
            <div class="field"><label class="field-label" for="ctChapter">章节 / 专题</label><input id="ctChapter" class="input" type="text" maxlength="20" list="ctChapters" placeholder="我的补充" value="${esc(editing ? t.chapter : '我的补充')}" /><datalist id="ctChapters">${chapterList.map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist></div>
          </div>
          <div class="field"><label class="field-label" for="ctTitle">标题 <em>*</em></label><input id="ctTitle" class="input" type="text" maxlength="50" placeholder="如：好意同乘的归责规则" value="${esc(editing ? t.title : '')}" /></div>
          <div class="field"><label class="field-label" for="ctSummary">一句话概括</label><textarea id="ctSummary" class="textarea" rows="2" maxlength="220" placeholder="用一句话说清它是什么、为什么重要。">${esc(editing ? t.summary : '')}</textarea></div>
          <div class="field"><label class="field-label" for="ctKeyPoints">核心要点 <em>*</em> <small>每行一条，建议 3–5 条</small></label><textarea id="ctKeyPoints" class="textarea" rows="5" placeholder="① 构成要件……&#10;② 法律效果……&#10;③ 例外情形……">${esc(keyPointsText)}</textarea></div>
          <div class="settings-grid">
            <div class="field"><label class="field-label" for="ctMnemonic">记忆口诀</label><input id="ctMnemonic" class="input" type="text" maxlength="80" placeholder="选填，如：先看行为，再看结果" value="${esc(editing ? t.mnemonic : '')}" /></div>
            <div class="field"><label class="field-label" for="ctImportance">重要度</label><select id="ctImportance" class="select">${[[3, '核心 · 重点背诵'], [2, '重点 · 常规掌握'], [1, '基础 · 了解即可']].map(([v, l]) => `<option value="${v}" ${(editing ? t.importance : 2) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          </div>
          <div class="field"><label class="field-label" for="ctBasis">法条 / 依据</label><input id="ctBasis" class="input" type="text" maxlength="160" placeholder="如：《民法典》第 1217 条；或课程讲义" value="${esc(editing ? t.basis : '')}" /></div>
          <div class="field"><label class="field-label" for="ctTips">考法提醒 / 备注</label><textarea id="ctTips" class="textarea" rows="2" maxlength="200" placeholder="选填：容易怎么考、容易错在哪里。">${esc(editing ? t.examTips : '')}</textarea></div>
          <label class="check-line"><input type="checkbox" id="ctFav" ${initialFav ? 'checked' : ''} /><span>${editing ? '保留在收藏中' : '保存后加入收藏'}</span></label>
          <div class="notice">${U.icon('info')} 自定义知识点会进入考点库、收藏与背诵抽背；不会改变原有图谱骨架与章节编号。</div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-cancel>取消</button>
          <button type="button" class="btn btn-primary" data-save-topic>${editing ? '保存修改' : '保存知识点'}</button>
        </div>`,
      initialFocus: '#ctTitle',
      onMount(el, close) {
        el.querySelector('[data-close]')?.addEventListener('click', () => close());
        el.querySelector('[data-cancel]')?.addEventListener('click', () => close());
        el.querySelector('[data-save-topic]')?.addEventListener('click', () => {
          const title = el.querySelector('#ctTitle').value.trim();
          const subject = el.querySelector('#ctSubject').value;
          if (title.length < 2) { U.toast('请先给知识点起个标题（至少 2 个字）', 'err'); el.querySelector('#ctTitle')?.focus(); return; }
          if (!D.subjectById[subject]) { U.toast('请选择所属学科', 'err'); return; }
          const keyPoints = el.querySelector('#ctKeyPoints').value.split(/\n+/).map((s) => s.trim()).filter(Boolean).slice(0, 8);
          if (!keyPoints.length) { U.toast('请至少填写一条核心要点', 'err'); el.querySelector('#ctKeyPoints')?.focus(); return; }
          const summary = el.querySelector('#ctSummary').value.trim() || keyPoints[0].slice(0, 90);
          const payload = {
            title,
            subject,
            chapter: el.querySelector('#ctChapter').value.trim() || '我的补充',
            importance: Number(el.querySelector('#ctImportance').value) || 2,
            summary,
            keyPoints,
            mnemonic: el.querySelector('#ctMnemonic').value.trim(),
            basis: el.querySelector('#ctBasis').value.trim() || '自拟知识点',
            examTips: el.querySelector('#ctTips').value.trim()
          };
          let saved = null;
          if (editing) saved = S.updateCustomTopic(id, payload);
          else saved = S.addCustomTopic(payload);
          if (!saved) { U.toast('保存失败，请检查填写内容', 'err'); return; }
          const wantFav = el.querySelector('#ctFav').checked;
          const isFav = S.isFavorite(saved.id);
          if (wantFav && !isFav) S.toggleFavorite(saved.id);
          if (!wantFav && isFav) S.toggleFavorite(saved.id);
          close();
          if (F.app && F.app.refreshChrome) F.app.refreshChrome();
          tv.subject = saved.subject;
          tv.status = 'all';
          tv.highOnly = false;
          tv.query = '';
          tv.filterOpen = false;
          tv.sort = 'chapter';
          tv.selectedId = saved.id;
          tv.showDetail = true;
          U.replaceHash(tabHash('topics', `id=${encodeURIComponent(saved.id)}`));
          draw();
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
          U.toast(editing ? '知识点已更新' : '知识点已添加，并加入收藏');
        });
      }
    });
    return modal;
  }
  function deleteCustom(id) {
    const t = D.topicsById[id];
    if (!t || !t.custom) return;
    U.confirm({
      title: '删除这个知识点？',
      message: `将删除「${t.title}」及其掌握度、背诵与收藏记录，此操作不可撤销。`,
      confirmText: '删除知识点',
      danger: true,
      onConfirm() {
        S.deleteCustomTopic(id);
        if (F.app && F.app.refreshChrome) F.app.refreshChrome();
        const fallback = filteredTopics().find((x) => x.id !== id) || D.topics.find((x) => x.id !== id);
        tv.selectedId = fallback ? fallback.id : null;
        tv.showDetail = !!fallback;
        if (tv.status === 'mine' && !filteredTopics().length) tv.status = 'all';
        U.replaceHash(fallback ? tabHash('topics', `id=${encodeURIComponent(fallback.id)}`) : '#/topics');
        draw();
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        U.toast('知识点已删除');
      }
    });
  }
  function bindTopics() {
    const layout = rootEl.querySelector('.topics-layout');
    if (!layout) return;
    rootEl.querySelector('[data-add-topic]')?.addEventListener('click', () => {
      if (F.access && !F.access.isLicensed()) { F.access.openLicenseModal({ buy: true }); return; }
      openTopicForm('new');
    });
    rootEl.querySelector('[data-fav-toggle]')?.addEventListener('click', () => {
      tv.status = tv.status === 'favorite' ? 'all' : 'favorite';
      repaintTopics();
    });
    const searchInput = rootEl.querySelector('#topicSearch');
    let searchTimer = null;
    searchInput?.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        tv.query = searchInput.value;
        repaintTopics();
      }, 110);
    });
    const clearSearch = rootEl.querySelector('[data-clear-search]');
    clearSearch?.addEventListener('click', () => {
      tv.query = '';
      if (searchInput) { searchInput.value = ''; searchInput.focus(); }
      repaintTopics();
    });
    rootEl.querySelectorAll('[data-subject]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tv.subject = btn.dataset.subject;
        repaintTopics();
      });
    });
    rootEl.querySelector('[data-high-toggle]')?.addEventListener('click', () => {
      tv.highOnly = !tv.highOnly;
      repaintTopics();
    });
    rootEl.querySelector('[data-filter-toggle]')?.addEventListener('click', () => {
      tv.filterOpen = !tv.filterOpen;
      syncListControls();
    });
    rootEl.querySelectorAll('[data-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tv.status = btn.dataset.status;
        repaintTopics();
      });
    });
    rootEl.querySelector('[data-topic-sort]')?.addEventListener('change', (e) => {
      tv.sort = e.target.value;
      repaintTopics();
    });
    rootEl.querySelectorAll('[data-clear-filters]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tv.subject = 'all';
        tv.status = 'all';
        tv.highOnly = false;
        tv.sort = 'chapter';
        tv.query = '';
        tv.filterOpen = false;
        if (searchInput) searchInput.value = '';
        repaintTopics();
      });
    });
    rootEl.querySelector('[data-clear-all]')?.addEventListener('click', () => {});
    layout.addEventListener('click', (e) => {
      const row = e.target.closest('[data-topic-row]');
      if (row) { selectTopic(row.dataset.topicRow); return; }
      if (e.target.closest('[data-clear-all]')) {
        tv.subject = 'all';
        tv.status = 'all';
        tv.highOnly = false;
        tv.sort = 'chapter';
        tv.query = '';
        tv.filterOpen = false;
        if (searchInput) searchInput.value = '';
        repaintTopics();
      }
    });
    // 初始渲染
    syncListControls();
    ensureSelection();
    renderTopicList();
    renderTopicDetail(false);
  }

  /* ═══════════════════════════════════════════════════════════════════════
     法条库
     ═══════════════════════════════════════════════════════════════════════ */
  function filteredLaws() {
    const q = tv.lawQuery.trim().toLowerCase();
    return D.laws.filter((l) => {
      if (tv.lawCode !== 'all' && l.code !== tv.lawCode) return false;
      if (!q) return true;
      const topicText = (l.topicIds || []).map((id) => D.topicsById[id]?.title || '').join(' ');
      return [l.code, l.article, l.title, l.text, l.note, topicText].join(' ').toLowerCase().includes(q);
    });
  }
  function lawCardHTML(l) {
    const open = tv.lawOpenId === l.id;
    return `<article class="lib-card law-card ${open ? 'is-open' : ''}" data-law-card="${esc(l.id)}">
      <button type="button" class="lib-head" data-law-toggle="${esc(l.id)}" aria-expanded="${open}">
        <span class="law-code tag is-plain">${esc(l.code)}</span>
        <span class="lib-head-main"><span class="law-article">${esc(l.article)}</span><span class="lib-title">${esc(l.title)}</span></span>
        <span class="lib-chevron">${U.icon('chevron-down')}</span>
      </button>
      <div class="lib-body" ${open ? '' : 'hidden'}>
        <blockquote class="law-text">${esc(l.text)}</blockquote>
        <div class="law-note">${U.icon('info')}<span>${esc(l.note)}</span></div>
        <div class="ref-block"><div class="mini-label">关联考点</div><div class="related-chips">${(l.topicIds || []).map((id) => D.topicsById[id]).filter(Boolean).map((t) => `<a class="related-chip subj-${esc(t.subject)}" href="#/topics?id=${encodeURIComponent(t.id)}"><span class="rc-char">${esc(t.subjectChar)}</span><span>${esc(t.title)}</span></a>`).join('')}</div></div>
      </div>
    </article>`;
  }
  function renderLawList() {
    const wrap = rootEl.querySelector('#lawsList');
    if (!wrap) return;
    const list = filteredLaws();
    const summary = rootEl.querySelector('#lawSummary');
    if (summary) summary.textContent = `${list.length} 条 · ${tv.lawCode === 'all' ? '全部类别' : tv.lawCode}`;
    wrap.innerHTML = list.length ? list.map(lawCardHTML).join('') : U.emptyState({ icon: 'scales', title: '没有找到相关法条', desc: '试试搜索「正当防卫」「善意取得」「平等权」，或切换法条类别。', action: `<button type="button" class="btn btn-secondary btn-sm" data-clear-law>清空筛选</button>` });
  }
  function lawsTabHTML() {
    const codes = ['all', '宪法', '刑法', '民法典', '其他', '法制史'];
    return `<div class="lib-page">
      <div class="lib-controls card">
        <div class="search-field">
          ${U.icon('search')}
          <input id="lawSearch" class="input" type="search" autocomplete="off" placeholder="搜索法条、关键词或关联考点…" value="${esc(tv.lawQuery)}" aria-label="搜索法条" />
          <button type="button" class="search-clear" data-clear-law-search aria-label="清空搜索">${U.icon('x')}</button>
        </div>
        <div class="subject-pills">
          ${codes.map((c) => `<button type="button" class="subject-pill-btn ${tv.lawCode === c ? 'is-active' : ''}" data-law-code="${c}">${c === 'all' ? '全部' : c} <i>${c === 'all' ? D.laws.length : D.laws.filter((l) => l.code === c).length}</i></button>`).join('')}
        </div>
      </div>
      <div class="lib-list-head"><span class="list-summary" id="lawSummary"></span><span class="lib-hint">${U.icon('info')} 点击法条展开原文与适用提示</span></div>
      <div class="lib-list" id="lawsList"></div>
    </div>`;
  }
  function bindLaws() {
    const search = rootEl.querySelector('#lawSearch');
    let t = null;
    search?.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => { tv.lawQuery = search.value; renderLawList(); }, 100);
    });
    rootEl.querySelector('[data-clear-law-search]')?.addEventListener('click', () => {
      tv.lawQuery = '';
      if (search) { search.value = ''; search.focus(); }
      renderLawList();
    });
    rootEl.querySelectorAll('[data-law-code]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tv.lawCode = btn.dataset.lawCode;
        rootEl.querySelectorAll('[data-law-code]').forEach((b) => b.classList.toggle('is-active', b === btn));
        renderLawList();
      });
    });
    const list = rootEl.querySelector('#lawsList');
    list?.addEventListener('click', (e) => {
      if (e.target.closest('[data-clear-law]')) {
        tv.lawQuery = '';
        tv.lawCode = 'all';
        if (search) search.value = '';
        rootEl.querySelectorAll('[data-law-code]').forEach((b) => b.classList.toggle('is-active', b.dataset.lawCode === 'all'));
        renderLawList();
        return;
      }
      const btn = e.target.closest('[data-law-toggle]');
      if (btn) {
        const id = btn.dataset.lawToggle;
        tv.lawOpenId = tv.lawOpenId === id ? null : id;
        const card = btn.closest('.lib-card');
        const body = card?.querySelector('.lib-body');
        const open = tv.lawOpenId === id;
        card?.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
        if (body) body.hidden = !open;
        U.replaceHash(tv.lawOpenId ? `#/topics?tab=laws&id=${encodeURIComponent(tv.lawOpenId)}` : '#/topics?tab=laws');
      }
    });
    renderLawList();
    if (tv.lawOpenId) setTimeout(() => { rootEl.querySelector(`[data-law-card="${CSS.escape(tv.lawOpenId)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 80);
  }

  /* ═══════════════════════════════════════════════════════════════════════
     案例库
     ═══════════════════════════════════════════════════════════════════════ */
  function filteredCases() {
    const q = tv.caseQuery.trim().toLowerCase();
    return D.cases.filter((c) => {
      if (tv.caseType !== 'all' && c.type !== tv.caseType) return false;
      if (!q) return true;
      return [c.title, c.source, c.year, c.type, (c.tags || []).join(' '), c.facts, c.issue, c.holding, c.analysis].join(' ').toLowerCase().includes(q);
    });
  }
  function caseCardHTML(c) {
    const open = tv.caseOpenId === c.id;
    return `<article class="lib-card case-card ${open ? 'is-open' : ''}" data-case-card="${esc(c.id)}">
      <button type="button" class="lib-head case-head" data-case-toggle="${esc(c.id)}" aria-expanded="${open}">
        <span class="case-type tag ${c.type === '刑事' ? 'is-accent' : c.type === '民事' ? 'is-green' : 'is-gold'}">${esc(c.type)}</span>
        <span class="lib-head-main">
          <span class="lib-title case-title">${esc(c.title)}</span>
          <span class="case-meta">${esc(c.source)} · ${esc(c.year)}</span>
        </span>
        <span class="lib-chevron">${U.icon('chevron-down')}</span>
      </button>
      <div class="case-preview">
        ${(c.tags || []).map((t) => `<span class="tag is-plain">#${esc(t)}</span>`).join('')}
        <span class="case-issue-preview">${esc(c.issue)}</span>
      </div>
      <div class="lib-body" ${open ? '' : 'hidden'}>
        <div class="case-block"><div class="case-label">事实摘要</div><p>${esc(c.facts)}</p></div>
        <div class="case-block"><div class="case-label">争议焦点</div><p>${esc(c.issue)}</p></div>
        <div class="case-block"><div class="case-label">裁判要点</div><p>${esc(c.holding)}</p></div>
        <div class="case-block is-analysis"><div class="case-label">法理分析</div><p>${esc(c.analysis)}</p></div>
        <div class="ref-block"><div class="mini-label">关联考点</div><div class="related-chips">${(c.topicIds || []).map((id) => D.topicsById[id]).filter(Boolean).map((t) => `<a class="related-chip subj-${esc(t.subject)}" href="#/topics?id=${encodeURIComponent(t.id)}"><span class="rc-char">${esc(t.subjectChar)}</span><span>${esc(t.title)}</span></a>`).join('')}</div></div>
        <div class="law-note">${U.icon('info')}<span>${esc(c.note)}</span></div>
      </div>
    </article>`;
  }
  function renderCaseList() {
    const wrap = rootEl.querySelector('#casesList');
    if (!wrap) return;
    const list = filteredCases();
    const summary = rootEl.querySelector('#caseSummary');
    if (summary) summary.textContent = `${list.length} 个案例 · ${tv.caseType === 'all' ? '全部类型' : tv.caseType}`;
    wrap.innerHTML = list.length ? list.map(caseCardHTML).join('') : U.emptyState({ icon: 'bookmark', title: '没有找到相关案例', desc: '试试搜索「正当防卫」「善意取得」「人格权」，或切换案例类型。', action: `<button type="button" class="btn btn-secondary btn-sm" data-clear-case>清空筛选</button>` });
  }
  function casesTabHTML() {
    const types = ['all', '刑事', '民事', '宪法/行政', '综合'];
    return `<div class="lib-page">
      <div class="lib-controls card">
        <div class="search-field">
          ${U.icon('search')}
          <input id="caseSearch" class="input" type="search" autocomplete="off" placeholder="搜索案例、争点或关键词…" value="${esc(tv.caseQuery)}" aria-label="搜索案例" />
          <button type="button" class="search-clear" data-clear-case-search aria-label="清空搜索">${U.icon('x')}</button>
        </div>
        <div class="subject-pills">
          ${types.map((c) => `<button type="button" class="subject-pill-btn ${tv.caseType === c ? 'is-active' : ''}" data-case-type="${esc(c)}">${c === 'all' ? '全部' : esc(c)} <i>${c === 'all' ? D.cases.length : D.cases.filter((x) => x.type === c).length}</i></button>`).join('')}
        </div>
      </div>
      <div class="lib-list-head"><span class="list-summary" id="caseSummary"></span><span class="lib-hint">${U.icon('info')} 先自己思考争点，再展开裁判要点与法理分析</span></div>
      <div class="lib-list" id="casesList"></div>
    </div>`;
  }
  function bindCases() {
    const search = rootEl.querySelector('#caseSearch');
    let t = null;
    search?.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => { tv.caseQuery = search.value; renderCaseList(); }, 100);
    });
    rootEl.querySelector('[data-clear-case-search]')?.addEventListener('click', () => {
      tv.caseQuery = '';
      if (search) { search.value = ''; search.focus(); }
      renderCaseList();
    });
    rootEl.querySelectorAll('[data-case-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tv.caseType = btn.dataset.caseType;
        rootEl.querySelectorAll('[data-case-type]').forEach((b) => b.classList.toggle('is-active', b === btn));
        renderCaseList();
      });
    });
    const list = rootEl.querySelector('#casesList');
    list?.addEventListener('click', (e) => {
      if (e.target.closest('[data-clear-case]')) {
        tv.caseQuery = '';
        tv.caseType = 'all';
        if (search) search.value = '';
        rootEl.querySelectorAll('[data-case-type]').forEach((b) => b.classList.toggle('is-active', b.dataset.caseType === 'all'));
        renderCaseList();
        return;
      }
      const btn = e.target.closest('[data-case-toggle]');
      if (btn) {
        const id = btn.dataset.caseToggle;
        tv.caseOpenId = tv.caseOpenId === id ? null : id;
        const card = btn.closest('.lib-card');
        const body = card?.querySelector('.lib-body');
        const open = tv.caseOpenId === id;
        card?.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
        if (body) body.hidden = !open;
        U.replaceHash(tv.caseOpenId ? `#/topics?tab=cases&id=${encodeURIComponent(tv.caseOpenId)}` : '#/topics?tab=cases');
      }
    });
    renderCaseList();
    if (tv.caseOpenId) setTimeout(() => { rootEl.querySelector(`[data-case-card="${CSS.escape(tv.caseOpenId)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 80);
  }

  /* ═══════════════════════════════════════════════════════════════════════
     答题模板
     ═══════════════════════════════════════════════════════════════════════ */
  function templateContentHTML(tpl) {
    if (!tpl) return U.emptyState({ icon: 'edit', title: '模板整理中', desc: '稍后再来看看。' });
    return `<div class="tpl-layout">
      <article class="card tpl-card">
        <header class="tpl-head">
          <div class="tpl-kicker"><span class="eyebrow">主观题 · 答题模板</span><span class="tpl-meta">${U.icon('clock')} ${esc(tpl.time)}</span><span class="tpl-meta">${U.icon('target')} ${esc(tpl.score)}</span></div>
          <h2 class="tpl-title">${esc(tpl.name)}</h2>
          <p class="tpl-tagline">${esc(tpl.tagline)}</p>
          <p class="tpl-scenario">${esc(tpl.scenario)}</p>
        </header>
        <section class="tpl-section">
          <h3 class="tpl-section-title"><span class="ds-num">01</span>答题结构</h3>
          <div class="tpl-steps">
            ${(tpl.structure || []).map((st, i) => `<div class="tpl-step">
              <div class="tpl-step-num">${String(i + 1).padStart(2, '0')}</div>
              <div class="tpl-step-body">
                <div class="tpl-step-head"><span class="tpl-step-label">${esc(st.label)}</span><b>${esc(st.title)}</b></div>
                <p>${esc(st.detail)}</p>
                ${st.tips ? `<div class="tpl-tip">${U.icon('sparkle')}${esc(st.tips)}</div>` : ''}
              </div>
            </div>`).join('')}
          </div>
        </section>
        <section class="tpl-section">
          <h3 class="tpl-section-title"><span class="ds-num">02</span>示例提纲</h3>
          <div class="tpl-example">
            <div class="tpl-example-q"><span class="mini-label">题目</span><p>${esc(tpl.example?.question || '')}</p></div>
            <div class="tpl-example-outline"><span class="mini-label">提纲</span><ol>${(tpl.example?.outline || []).map((p) => `<li>${esc(p)}</li>`).join('')}</ol></div>
          </div>
        </section>
        <section class="tpl-section">
          <h3 class="tpl-section-title"><span class="ds-num">03</span>常见失分点</h3>
          <div class="tpl-pitfalls">${(tpl.pitfalls || []).map((p, i) => `<div class="tpl-pitfall"><span>${U.icon('x')}</span><p>${esc(p)}</p></div>`).join('')}</div>
        </section>
      </article>
      ${D.answerPrinciples.length ? `<aside class="card tpl-side">
        <div class="graph-side-eyebrow">阅卷人视角</div>
        <h2 class="tpl-side-title">先拿稳“结构分”</h2>
        <div class="principle-list">
          ${D.answerPrinciples.map((p, i) => `<div class="principle"><span class="principle-num">${String(i + 1).padStart(2, '0')}</span><div><b>${esc(p.title)}</b><p>${esc(p.detail)}</p></div></div>`).join('')}
        </div>
        <div class="notice is-gold tpl-note">${U.icon('info')} 模板是骨架，不是万能句。真正得分靠“设问—原理—材料—结论”的对应，以及准确的法言法语。</div>
      </aside>` : ''}
    </div>`;
  }
  function templatesTabHTML() {
    const tpl = D.templates.find((t) => t.id === tv.templateId) || D.templates[0];
    if (!D.templates.length) return U.emptyState({ icon: 'edit', title: '答题模板整理中', desc: '稍后再来看看。' });
    return `<div class="tpl-page">
      <div class="tpl-picker" role="tablist" aria-label="题型模板">
        ${D.templates.map((t) => `<button type="button" class="tpl-pick ${t.id === tv.templateId ? 'is-active' : ''}" data-template-id="${esc(t.id)}" role="tab" aria-selected="${t.id === tv.templateId}"><b>${esc(t.name)}</b><small>${esc(t.time)}</small></button>`).join('')}
      </div>
      <div id="templateContent">${templateContentHTML(tpl)}</div>
    </div>`;
  }
  function bindTemplates() {
    rootEl.querySelectorAll('[data-template-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tv.templateId = btn.dataset.templateId;
        rootEl.querySelectorAll('[data-template-id]').forEach((b) => {
          const on = b.dataset.templateId === tv.templateId;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', String(on));
        });
        const wrap = rootEl.querySelector('#templateContent');
        if (wrap) wrap.innerHTML = templateContentHTML(D.templates.find((t) => t.id === tv.templateId));
        U.replaceHash(`#/topics?tab=templates&id=${encodeURIComponent(tv.templateId)}`);
        const picker = rootEl.querySelector('.tpl-picker');
        if (picker) window.scrollTo({ top: Math.max(0, picker.getBoundingClientRect().top + window.scrollY - 84), behavior: 'smooth' });
      });
    });
  }

  /* ────────── 初始与总绘制 ────────── */
  function initFromQuery(query) {
    const tab = ['topics', 'laws', 'cases', 'templates'].includes(query.tab) ? query.tab : 'topics';
    tv.tab = tab;
    tv.showDetail = false;
    tv.filterOpen = false;
    tv.lawOpenId = null;
    tv.caseOpenId = null;
    initialScrollId = null;
    if (tab === 'topics') {
      tv.subject = D.subjectById[query.subject] ? query.subject : 'all';
      tv.highOnly = query.filter === 'high';
      tv.status = 'all';
      tv.sort = 'chapter';
      tv.query = '';
      tv.selectedId = D.topicsById[query.id] ? query.id : null;
      if (tv.selectedId) {
        const t = D.topicsById[tv.selectedId];
        if (tv.subject !== 'all' && t.subject !== tv.subject) tv.subject = t.subject;
        tv.showDetail = true;
      } else {
        const list = filteredTopics();
        const trialNow = F.access && !F.access.isLicensed();
        const first = trialNow ? (list.find((t) => F.access.canReadTopic(t.id)) || list[0]) : list[0];
        tv.selectedId = first?.id || D.topics[0]?.id || null;
      }
    } else if (tab === 'laws') {
      tv.lawQuery = '';
      tv.lawCode = 'all';
      tv.lawOpenId = D.laws.some((l) => l.id === query.id) ? query.id : null;
    } else if (tab === 'cases') {
      tv.caseQuery = '';
      tv.caseType = 'all';
      tv.caseOpenId = D.cases.some((c) => c.id === query.id) ? query.id : null;
    } else if (tab === 'templates') {
      tv.templateId = D.templates.some((t) => t.id === query.id) ? query.id : (D.templates[0]?.id || 'brief');
    }
  }
  function draw() {
    if (!rootEl) return;
    let content = '';
    if (tv.tab === 'topics') content = topicsShellHTML();
    else if (tv.tab === 'laws') content = lawsTabHTML();
    else if (tv.tab === 'cases') content = casesTabHTML();
    else content = templatesTabHTML();
    rootEl.innerHTML = pageHTML(content);
    bindTabs();
    if (tv.tab === 'topics') bindTopics();
    else if (tv.tab === 'laws') bindLaws();
    else if (tv.tab === 'cases') bindCases();
    else bindTemplates();
    if (F.app && F.app.setPage) F.app.setPage({ group: '学习', label: TAB_META[tv.tab].label });
  }

  function render(container, ctx) {
    rootEl = container;
    initFromQuery(ctx.query || {});
    draw();
  }

  F.views.topics = { render };
})(window);
