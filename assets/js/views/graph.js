/* 法研 · 知识图谱：分层星图 + 学科展开 + 大纲视图 */
(function () {
  const F = (window.FAYAN = window.FAYAN || {});
  const S = F.store;
  const U = F.ui;
  const D = F.DATA;
  F.views = F.views || {};
  const esc = U.esc;

  const CENTER = { x: 470, y: 350 };
  const HUB_POS = {
    jurisprudence: { x: 470, y: 145 },
    constitution: { x: 665, y: 287 },
    'legal-history': { x: 590, y: 516 },
    criminal: { x: 350, y: 516 },
    civil: { x: 275, y: 287 }
  };
  const RING_R = 118;

  let gs = null; // 当前页面状态
  let rootEl = null;

  function topicsOfSubject(sid) {
    return D.topics.filter((t) => t.subject === sid);
  }
  function topicsOfChapter(sid, chapter) {
    return D.topics.filter((t) => t.subject === sid && t.chapter === chapter);
  }
  function truncate(str, n) {
    const arr = [...String(str)];
    if (arr.length <= n) return String(str);
    let cut = arr.slice(0, n).join('').replace(/[、，,：:·（(【\s]+$/, '');
    return `${cut}…`;
  }
  function chapterWidth(label) {
    return Math.max(56, Math.min(126, [...String(label)].length * 12.0 + 20));
  }
  function buildHash() {
    if (gs.mode === 'outline') return '#/graph?view=outline';
    const q = [];
    if (gs.topic) q.push(`topic=${encodeURIComponent(gs.topic)}`);
    else if (gs.subject && gs.chapter) {
      q.push(`subject=${encodeURIComponent(gs.subject)}`);
      q.push(`chapter=${encodeURIComponent(gs.chapter)}`);
    } else if (gs.subject) q.push(`subject=${encodeURIComponent(gs.subject)}`);
    if (gs.showBridges && !gs.subject) q.push('bridges=1');
    return `#/graph${q.length ? `?${q.join('&')}` : ''}`;
  }
  function syncURL() {
    U.replaceHash(buildHash());
  }

  /* ────────── 概览星图 ────────── */
  function overviewSVG() {
    const edges = [];
    const nodes = [];
    const centers = Object.values(HUB_POS);
    const subjIds = D.subjects.map((s) => s.id);
    const centerLabel = { main: '法', sub: `五科 · ${D.topics.length} 考点` };

    // 中心 → 学科
    subjIds.forEach((sid) => {
      const p = HUB_POS[sid];
      if (!p) return;
      edges.push(`<line class="g-edge" x1="${CENTER.x}" y1="${CENTER.y}" x2="${p.x}" y2="${p.y}" />`);
    });

    // 学科 → 章节
    D.subjects.forEach((s) => {
      const hub = HUB_POS[s.id];
      if (!hub) return;
      const baseAngle = Math.atan2(hub.y - CENTER.y, hub.x - CENTER.x);
      const chapterCount = (s.chapters || []).length;
      const spread = chapterCount >= 5 ? 68 : 60;
      (s.chapters || []).forEach((ch, i) => {
        const off = chapterCount <= 1 ? 0 : -spread + ((2 * spread) / (chapterCount - 1)) * i;
        const a = baseAngle + (off * Math.PI) / 180;
        const cx = hub.x + Math.cos(a) * RING_R;
        const cy = hub.y + Math.sin(a) * RING_R;
        ch._gx = cx;
        ch._gy = cy;
        edges.push(`<line class="g-edge g-edge-soft subj-${esc(s.id)}" x1="${hub.x}" y1="${hub.y}" x2="${cx.toFixed(1)}" y2="${cy.toFixed(1)}" />`);
      });
    });

    // 跨科关联（可选）
    if (gs.showBridges && D.bridges.length) {
      const seen = new Set();
      D.bridges.forEach((b) => {
        const a = HUB_POS[b.from];
        const c = HUB_POS[b.to];
        if (!a || !c) return;
        const key = [b.from, b.to].sort().join('|');
        if (seen.has(key)) return;
        seen.add(key);
        const dx = c.x - a.x;
        const dy = c.y - a.y;
        const mx = (a.x + c.x) / 2;
        const my = (a.y + c.y) / 2;
        const len = Math.hypot(dx, dy) || 1;
        let ox = -dy / len;
        let oy = dx / len;
        if ((mx - CENTER.x) * ox + (my - CENTER.y) * oy < 0) { ox = -ox; oy = -oy; }
        const ctrl = { x: mx + ox * 78, y: my + oy * 78 };
        const lx = 0.25 * a.x + 0.5 * ctrl.x + 0.25 * c.x;
        const ly = 0.25 * a.y + 0.5 * ctrl.y + 0.25 * c.y;
        const w = [...String(b.label || '关联')].length * 11.5 + 16;
        edges.push(`<path class="g-bridge" d="M ${a.x} ${a.y} Q ${ctrl.x.toFixed(1)} ${ctrl.y.toFixed(1)} ${c.x} ${c.y}" />`);
        edges.push(`<g class="g-bridge-label"><rect x="${(lx - w / 2).toFixed(1)}" y="${(ly - 10).toFixed(1)}" width="${w}" height="20" rx="10" /><text x="${lx.toFixed(1)}" y="${(ly + 3.6).toFixed(1)}" text-anchor="middle">${esc(b.label || '关联')}</text></g>`);
      });
    }

    // 学科节点
    D.subjects.forEach((s) => {
      const p = HUB_POS[s.id];
      if (!p) return;
      const count = topicsOfSubject(s.id).length;
      nodes.push(`<g class="g-node g-hub subj-${esc(s.id)}" data-kind="subject" data-id="${esc(s.id)}" tabindex="0" role="button" aria-label="${esc(s.name)}，${count} 个考点">
        <title>${esc(s.name)} · ${count} 个考点 · 点击展开</title>
        <circle class="g-hub-halo" cx="${p.x}" cy="${p.y}" r="44" />
        <circle class="g-hub-disc" cx="${p.x}" cy="${p.y}" r="32" />
        <text class="g-hub-char" x="${p.x}" y="${p.y + 7}" text-anchor="middle">${esc(s.char)}</text>
        <text class="g-hub-name" x="${p.x}" y="${p.y + 55}" text-anchor="middle">${esc(s.name)}</text>
      </g>`);
    });

    // 章节节点
    D.subjects.forEach((s) => {
      (s.chapters || []).forEach((ch) => {
        if (ch._gx === undefined) return;
        const w = chapterWidth(ch.short || ch.name);
        const x = ch._gx - w / 2;
        const y = ch._gy - 14;
        nodes.push(`<g class="g-node g-chapter subj-${esc(s.id)}" data-kind="chapter" data-subject="${esc(s.id)}" data-chapter="${esc(ch.name)}" tabindex="0" role="button" aria-label="${esc(ch.name)}，${topicsOfChapter(s.id, ch.name).length} 个考点">
          <title>${esc(ch.name)} · ${esc(ch.desc || '')}</title>
          <rect class="g-pill" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w}" height="28" rx="14" />
          <text class="g-pill-text" x="${ch._gx.toFixed(1)}" y="${(ch._gy + 4.2).toFixed(1)}" text-anchor="middle">${esc(ch.short || ch.name)}</text>
        </g>`);
      });
    });

    const centerNode = `<g class="g-center" aria-hidden="true">
      <circle class="g-center-ring" cx="${CENTER.x}" cy="${CENTER.y}" r="62" />
      <circle class="g-center-disc" cx="${CENTER.x}" cy="${CENTER.y}" r="44" />
      <text class="g-center-char" x="${CENTER.x}" y="${CENTER.y + 11}" text-anchor="middle">${centerLabel.main}</text>
      <text class="g-center-sub" x="${CENTER.x}" y="${CENTER.y + 84}" text-anchor="middle">${esc(centerLabel.sub)}</text>
    </g>`;

    return `<svg class="graph-svg graph-overview" viewBox="0 0 940 660" role="img" aria-label="法学考研五科知识星图：法理学、宪法学、中国法制史、刑法学、民法学，点击学科展开">
      <defs>
        <radialGradient id="gGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="var(--gold)" stop-opacity=".13" />
          <stop offset="100%" stop-color="var(--gold)" stop-opacity="0" />
        </radialGradient>
      </defs>
      <circle cx="${CENTER.x}" cy="${CENTER.y}" r="260" fill="url(#gGlow)" />
      <g class="g-edges">${edges.join('')}</g>
      ${centerNode}
      <g class="g-nodes">${nodes.join('')}</g>
    </svg>`;
  }

  /* ────────── 学科聚焦图 ────────── */
  function focusSVG(subject, selectedTopic, selectedChapter) {
    const chapters = subject.chapters || [];
    const n = chapters.length || 1;
    const wide = n >= 5;
    const nodeW = wide ? 186 : 212;
    const chapterW = wide ? 170 : 186;
    const xs = [];
    if (n === 1) xs.push(490);
    else if (n === 4) xs.push(112, 364, 616, 868);
    else if (n === 5) xs.push(100, 295, 490, 685, 880);
    else {
      const start = 112;
      const end = 868;
      for (let i = 0; i < n; i += 1) xs.push(start + ((end - start) * i) / (n - 1));
    }
    const perChapter = chapters.map((ch) => topicsOfChapter(subject.id, ch.name));
    const maxN = Math.max(1, ...perChapter.map((a) => a.length));
    const topY = 290;
    const gap = 46;
    const height = Math.max(640, topY + (maxN - 1) * gap + 64);
    const positions = {};
    chapters.forEach((ch, ci) => {
      perChapter[ci].forEach((t, ti) => {
        positions[t.id] = { x: xs[ci], y: topY + ti * gap, chapter: ch.name, index: ti };
      });
    });

    const relatedSet = new Set();
    if (selectedTopic) {
      (D.relatedOut[selectedTopic.id] || []).forEach((id) => relatedSet.add(id));
      (D.relatedIn[selectedTopic.id] || []).forEach((id) => relatedSet.add(id));
      relatedSet.delete(selectedTopic.id);
    }

    const edges = [];
    // 学科 → 章节
    chapters.forEach((ch, ci) => {
      const x = xs[ci];
      const y = 166;
      edges.push(`<path class="g-edge g-edge-strong subj-${esc(subject.id)}" d="M 490 88 C 490 128, ${x} 126, ${x} ${y}" />`);
      // 章节 → 考点（竖向主干）
      const list = perChapter[ci];
      if (list.length) {
        const lastY = topY + (list.length - 1) * gap;
        edges.push(`<line class="g-edge g-spine subj-${esc(subject.id)}" x1="${x}" y1="211" x2="${x}" y2="${lastY}" />`);
      }
    });

    // 关联曲线：只画当前学科内可见的关联
    if (selectedTopic && positions[selectedTopic.id]) {
      const p1 = positions[selectedTopic.id];
      [...relatedSet].forEach((rid) => {
        const p2 = positions[rid];
        if (!p2) return;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const bow = dx === 0 ? 44 : 24;
        const c1x = p1.x + dx * 0.42;
        const c1y = p1.y + (dy < 0 ? -bow : bow) * 0.6;
        const c2x = p2.x - dx * 0.42;
        const c2y = p2.y + (dy < 0 ? bow : -bow) * 0.6;
        edges.push(`<path class="g-related-edge" d="M ${p1.x} ${p1.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}" />`);
      });
    }

    // 学科 hub
    const hub = `<g class="g-node g-focus-hub subj-${esc(subject.id)}" data-kind="subject" data-id="${esc(subject.id)}" tabindex="0" role="button" aria-label="${esc(subject.name)}，点击返回学科概览">
      <title>${esc(subject.name)} · 点击回到学科概览</title>
      <rect x="382" y="36" width="216" height="48" rx="24" />
      <circle cx="413" cy="60" r="15" />
      <text class="g-focus-char" x="413" y="65.5" text-anchor="middle">${esc(subject.char)}</text>
      <text class="g-focus-name" x="438" y="65.5">${esc(subject.name)}</text>
    </g>`;

    // 章节节点
    const chapterNodes = chapters.map((ch, ci) => {
      const x = xs[ci];
      const active = selectedChapter === ch.name || (selectedTopic && selectedTopic.chapter === ch.name);
      return `<g class="g-node g-focus-chapter ${active ? 'is-active' : ''} subj-${esc(subject.id)}" data-kind="chapter" data-subject="${esc(subject.id)}" data-chapter="${esc(ch.name)}" tabindex="0" role="button" aria-label="${esc(ch.name)}，${topicsOfChapter(subject.id, ch.name).length} 个考点">
        <title>${esc(ch.name)} · ${esc(ch.desc || '')}</title>
        <rect class="g-pill" x="${(x - chapterW / 2).toFixed(1)}" y="167" width="${chapterW}" height="42" rx="14" />
        <text class="g-pill-text g-chapter-label" x="${x.toFixed(1)}" y="193.5" text-anchor="middle">${esc(ch.short || ch.name)}</text>
      </g>`;
    });

    // 考点节点
    const topicNodes = [];
    chapters.forEach((ch, ci) => {
      perChapter[ci].forEach((t) => {
        const p = positions[t.id];
        const x = p.x;
        const y = p.y;
        const isSelected = selectedTopic && selectedTopic.id === t.id;
        const isRelated = relatedSet.has(t.id);
        const high = t.frequency === '高频';
        const mastered = S.state.mastery[t.id] === 'mastered';
        const learning = S.state.mastery[t.id] === 'learning';
        const markX = x + nodeW / 2 - 16;
        const textX = x - nodeW / 2 + (high ? 21 : 11);
        const masteryMark = mastered
          ? `<g class="g-mastery is-mastered"><circle cx="${markX}" cy="${y}" r="7" /><path d="m ${markX - 3.5} ${y} l 2.4 2.5 l 4 -4.7" /></g>`
          : learning
            ? `<circle class="g-mastery is-learning" cx="${markX}" cy="${y}" r="3.6" />`
            : '';
        topicNodes.push(`<g class="g-node g-topic ${isSelected ? 'is-selected' : ''} ${isRelated ? 'is-related' : ''} subj-${esc(subject.id)}" data-kind="topic" data-id="${esc(t.id)}" tabindex="0" role="button" aria-label="${esc(t.title)}，${esc(t.frequency)}，${esc(t.chapter)}">
          <title>${esc(t.title)} · ${esc(t.frequency)}${mastered ? ' · 已掌握' : learning ? ' · 学习中' : ''}</title>
          <rect class="g-topic-pill" x="${(x - nodeW / 2).toFixed(1)}" y="${(y - 19).toFixed(1)}" width="${nodeW}" height="38" rx="12" />
          ${high ? `<circle class="g-freq-dot" cx="${(x - nodeW / 2 + 12).toFixed(1)}" cy="${y}" r="2.7" />` : ''}
          <text class="g-topic-text" x="${textX.toFixed(1)}" y="${(y + 4.3).toFixed(1)}">${esc(truncate(t.title, wide ? (high ? 10 : 11) : (high ? 12 : 13)))}</text>
          ${masteryMark}
        </g>`);
      });
    });

    const selectedName = selectedTopic ? selectedTopic.title : '';
    return `<svg class="graph-svg graph-focus" viewBox="0 0 980 ${height}" role="img" aria-label="${esc(subject.name)}知识图谱：${chapters.map((c) => esc(c.name)).join('、')}${selectedName ? `；当前选中 ${esc(selectedName)}` : ''}">
      <g class="g-edges">${edges.join('')}</g>
      ${hub}
      <g class="g-nodes">${chapterNodes.join('')}${topicNodes.join('')}</g>
    </svg>`;
  }

  /* ────────── 侧栏 ────────── */
  function sideOverviewHTML() {
    return `<div class="graph-side-inner">
      <div class="graph-side-eyebrow">图谱导览</div>
      <h2 class="graph-side-title">按学科逐层查看</h2>
      <p class="graph-side-desc">先选一个学科，再沿着章节找到考点。选中考点时，关联关系会自动显示，不需要一次看完所有连线。</p>
      <div class="graph-guide">
        <span><b>01</b> 点击学科</span><span><b>02</b> 选择章节 / 考点</span><span><b>03</b> 查看要点</span>
      </div>
      <div class="graph-subject-list">
        ${D.subjects.map((s) => {
          const p = S.subjectProgress(s.id);
          return `<button type="button" class="graph-subject-row subj-${esc(s.id)}" data-graph-subject="${esc(s.id)}">
            <span class="subject-badge">${esc(s.char)}</span>
            <span class="gsr-main">
              <span class="gsr-line"><b>${esc(s.name)}</b><span>${p.mastered}/${p.total} 已掌握</span></span>
              <span class="progress"><span style="width:${p.percent}%;--c:var(${esc(s.colorVar)})"></span></span>
            </span>
            <span class="gsr-count">${s.chapters.length} 章</span>
            ${U.icon('chevron-right')}
          </button>`;
        }).join('')}
      </div>
      <div class="graph-side-tip">${U.icon('info')} 图谱只展示“学科—章节—考点”的骨架；完整要点、法条与口诀在考点精讲里。</div>
    </div>`;
  }

  function sideSubjectHTML(subject, selectedChapter) {
    const progress = S.subjectProgress(subject.id);
    if (selectedChapter) {
      const ch = subject.chapters.find((c) => c.name === selectedChapter);
      const list = topicsOfChapter(subject.id, selectedChapter);
      return `<div class="graph-side-inner">
        <button type="button" class="graph-side-back" data-graph-overview>${U.icon('arrow-left')} ${esc(subject.name)}</button>
        <div class="graph-side-eyebrow">章节 · ${esc(subject.name)}</div>
        <h2 class="graph-side-title">${esc(ch?.short || selectedChapter)}</h2>
        <p class="graph-side-desc">${esc(ch?.desc || '')}</p>
        <div class="graph-side-stats"><span><b>${list.length}</b> 个考点</span><span><b>${list.filter((t) => S.state.mastery[t.id] === 'mastered').length}</b> 已掌握</span></div>
        <div class="side-topic-list">
          ${list.map((t) => `<button type="button" class="side-topic ${S.state.mastery[t.id] === 'mastered' ? 'is-done' : ''}" data-graph-topic="${esc(t.id)}">
            <span class="side-topic-main"><b>${esc(t.title)}</b><small>${esc(t.frequency)} · ${esc(t.questionTypes.slice(0, 2).join(' / '))}</small></span>
            ${U.masteryMark(t.id)}
          </button>`).join('')}
        </div>
        <a class="btn btn-secondary btn-sm graph-side-cta" href="#/topics?subject=${encodeURIComponent(subject.id)}">进入考点精讲 ${U.icon('arrow-right')}</a>
      </div>`;
    }
    return `<div class="graph-side-inner">
      <div class="graph-side-eyebrow">${esc(subject.part)} · ${subject.weight} 分</div>
      <div class="subject-pill subj-${esc(subject.id)} side-subject-pill"><span class="subject-char">${esc(subject.char)}</span>${esc(subject.name)}</div>
      <h2 class="graph-side-title">${esc(subject.name)}</h2>
      <p class="graph-side-desc">${esc(subject.intro)}</p>
      <div class="graph-side-stats"><span><b>${progress.mastered}</b> / ${progress.total} 已掌握</span><span><b>${subject.chapters.length}</b> 个章节</span></div>
      <div class="progress is-thick"><span style="width:${progress.percent}%;--c:var(${esc(subject.colorVar)})"></span></div>
      <div class="side-chapter-list">
        ${subject.chapters.map((ch, i) => {
          const list = topicsOfChapter(subject.id, ch.name);
          const done = list.filter((t) => S.state.mastery[t.id] === 'mastered').length;
          return `<button type="button" class="side-chapter" data-graph-chapter="${esc(ch.name)}" data-subject="${esc(subject.id)}">
            <span class="side-chapter-num">${String(i + 1).padStart(2, '0')}</span>
            <span class="side-chapter-main"><b>${esc(ch.name)}</b><small>${esc(ch.desc || '')}</small></span>
            <span class="side-chapter-count">${done}/${list.length}</span>
            ${U.icon('chevron-right')}
          </button>`;
        }).join('')}
      </div>
      <a class="btn btn-secondary btn-sm graph-side-cta" href="#/topics?subject=${encodeURIComponent(subject.id)}">进入考点精讲 ${U.icon('arrow-right')}</a>
    </div>`;
  }

  function sideTopicHTML(topic) {
    const subject = D.subjectById[topic.subject];
    const relatedIds = Array.from(new Set([...(D.relatedOut[topic.id] || []), ...(D.relatedIn[topic.id] || [])])).filter((id) => id !== topic.id);
    const mastered = S.state.mastery[topic.id] === 'mastered';
    const locked = F.access && !F.access.canReadTopic(topic.id);
    const body = locked
      ? F.access.paywallPanelHTML({
          compact: true,
          eyebrow: '试看结束',
          title: '该考点的完整内容属于完整版',
          desc: `试看版可查看知识图谱结构、考点概要与 6 个免费考点全文。激活后解锁「${topic.title}」的要点、口诀、易混、答题框架与关联，以及全部 ${D.topics.length} 个考点。`
        })
      : `${topic.keyPoints?.length ? `<div class="side-keypoints"><div class="side-label">一句话要点</div><ul>${topic.keyPoints.slice(0, 3).map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>` : ''}
      ${relatedIds.length ? `<div class="side-related"><div class="side-label">关联考点 <span>${relatedIds.length}</span></div>
        <div class="side-related-list">${relatedIds.map((rid) => {
          const r = D.topicsById[rid];
          if (!r) return '';
          const cross = r.subject !== topic.subject;
          return `<button type="button" class="side-related-item ${cross ? 'is-cross' : ''}" data-graph-topic="${esc(r.id)}">
            <span class="mini-char subj-${esc(r.subject)}">${esc(r.subjectChar)}</span>
            <span class="sri-title">${esc(r.title)}</span>
            ${cross ? `<span class="sri-cross">跨科</span>` : ''}
            ${U.icon('chevron-right')}
          </button>`;
        }).join('')}</div>
      </div>` : ''}
      <div class="graph-side-actions">
        <a class="btn btn-primary btn-sm" href="#/topics?id=${encodeURIComponent(topic.id)}">查看完整精讲 ${U.icon('arrow-right')}</a>
        <button type="button" class="btn btn-secondary btn-sm" data-graph-mastery="${esc(topic.id)}">${mastered ? '取消已掌握' : '标记已掌握'}</button>
      </div>`;
    return `<div class="graph-side-inner">
      <button type="button" class="graph-side-back" data-graph-back>${U.icon('arrow-left')} ${esc(subject.name)}</button>
      <div class="graph-side-eyebrow">${esc(subject.name)} · ${esc(topic.chapter)}</div>
      <div class="side-topic-tags">${U.freqTag(topic)}${topic.importance >= 3 ? '<span class="tag is-gold">核心考点</span>' : ''}${locked ? '<span class="tag is-gold">完整版</span>' : mastered ? '<span class="tag is-green">已掌握</span>' : ''}</div>
      <h2 class="graph-side-title is-topic">${esc(topic.title)}</h2>
      <p class="graph-side-desc">${esc(topic.summary)}</p>
      ${body}
    </div>`;
  }

  function sideHTML() {
    if (!gs.subject) return sideOverviewHTML();
    const subject = D.subjectById[gs.subject];
    if (!subject) return sideOverviewHTML();
    if (gs.topic) {
      const t = D.topicsById[gs.topic];
      if (t) return sideTopicHTML(t);
    }
    return sideSubjectHTML(subject, gs.chapter);
  }

  /* ────────── 工具栏 / 图例 ────────── */
  function crumbHTML() {
    if (!gs.subject) return `<span class="graph-crumb-current">${gs.mode === 'outline' ? '全部学科 · 大纲' : '全部学科'}</span>`;
    const subject = D.subjectById[gs.subject];
    const topic = gs.topic ? D.topicsById[gs.topic] : null;
    return `<button type="button" class="graph-crumb-back" data-graph-back>${U.icon('arrow-left')} 全部学科</button>
      <span class="crumb-sep">/</span>
      <button type="button" class="graph-crumb-link" data-graph-subject="${esc(subject.id)}">${esc(subject.name)}</button>
      ${gs.chapter || topic ? `<span class="crumb-sep">/</span><span class="graph-crumb-current">${esc(topic ? topic.chapterShort || topic.chapter : gs.chapter)}</span>` : ''}
      ${topic ? `<span class="crumb-sep">/</span><span class="graph-crumb-current is-topic">${esc(topic.title)}</span>` : ''}`;
  }

  function toolbarHTML() {
    const mapBtn = `<button type="button" class="seg-btn ${gs.mode === 'map' ? 'is-active' : ''}" data-graph-mode="map" aria-pressed="${gs.mode === 'map'}">${U.icon('graph')} 图谱</button>`;
    const outBtn = `<button type="button" class="seg-btn ${gs.mode === 'outline' ? 'is-active' : ''}" data-graph-mode="outline" aria-pressed="${gs.mode === 'outline'}">${U.icon('list')} 大纲</button>`;
    const bridgeBtn = gs.mode === 'map' && !gs.subject
      ? `<button type="button" class="btn btn-ghost btn-sm graph-bridge-toggle ${gs.showBridges ? 'is-on' : ''}" data-graph-bridges aria-pressed="${gs.showBridges}">${U.icon('sparkle')} ${gs.showBridges ? '隐藏学科关联' : '显示学科关联'}</button>`
      : '';
    return `<div class="graph-toolbar">
      <div class="graph-crumb">${gs.mode === 'outline' ? `<span class="graph-crumb-current">全部学科 · 大纲</span>` : crumbHTML()}</div>
      <div class="graph-tools">
        ${bridgeBtn}
        <div class="seg-control" role="group" aria-label="视图模式">${mapBtn}${outBtn}</div>
      </div>
    </div>`;
  }

  function legendHTML() {
    if (gs.mode === 'outline') return '';
    return `<div class="graph-legend">
      <span class="legend-item"><i class="lg-dot"></i>学科</span>
      <span class="legend-item"><i class="lg-pill"></i>章节</span>
      <span class="legend-item"><i class="lg-line"></i>层级</span>
      ${gs.subject ? `<span class="legend-item"><i class="lg-dash"></i>关联（选中考点后）</span>` : gs.showBridges ? `<span class="legend-item"><i class="lg-dash"></i>跨科关联</span>` : ''}
      <span class="legend-hint">${U.icon('info')} ${gs.subject ? '点击章节或考点 · 选中考点显示关联' : '点击学科展开 · 移动端可左右滑动'}</span>
    </div>`;
  }

  /* ────────── 大纲视图 ────────── */
  function outlineHTML() {
    const open = gs.outlineOpen || gs.subject || D.subjects[0]?.id;
    return `<div class="graph-outline card">
      <div class="outline-top">
        <div>
          <div class="graph-side-eyebrow">大纲视图</div>
          <h2 class="outline-title">按学科—章节—考点，逐层展开</h2>
          <p class="outline-desc">大纲视图不画连线，适合快速定位和通读；点击考点可直接进入精讲。想看图谱关系，切回“图谱”即可。</p>
        </div>
        <div class="outline-total"><b>${D.topics.length}</b><span>个考点</span></div>
      </div>
      <div class="outline-subjects">
        ${D.subjects.map((s) => {
          const isOpen = open === s.id;
          const p = S.subjectProgress(s.id);
          return `<section class="outline-subject subj-${esc(s.id)} ${isOpen ? 'is-open' : ''}">
            <button type="button" class="outline-subject-head" data-outline-subject="${esc(s.id)}" aria-expanded="${isOpen}">
              <span class="subject-badge">${esc(s.char)}</span>
              <span class="outline-subject-copy"><b>${esc(s.name)}</b><small>${s.chapters.length} 章 · ${p.total} 个考点 · ${esc(s.part)} ${s.weight} 分</small></span>
              <span class="outline-subject-pct">${p.percent}%</span>
              <span class="outline-expand">${U.icon('chevron-down')}</span>
            </button>
            <div class="outline-body" ${isOpen ? '' : 'hidden'}>
              <p class="outline-intro">${esc(s.intro)}</p>
              ${s.chapters.map((ch) => {
                const list = topicsOfChapter(s.id, ch.name);
                return `<div class="outline-chapter">
                  <div class="outline-chapter-head"><span class="outline-chapter-name">${esc(ch.name)}</span><span class="outline-chapter-desc">${esc(ch.desc || '')}</span><span class="outline-chapter-count">${list.length}</span></div>
                  <div class="outline-topic-grid">
                    ${list.map((t) => `<a class="outline-topic" href="#/topics?id=${encodeURIComponent(t.id)}">
                      <span class="outline-topic-main"><b>${esc(t.title)}</b><small>${esc(t.frequency)} · ${esc(t.questionTypes.slice(0, 2).join(' / '))}</small></span>
                      ${U.masteryMark(t.id)}
                    </a>`).join('')}
                  </div>
                </div>`;
              }).join('')}
            </div>
          </section>`;
        }).join('')}
      </div>
    </div>`;
  }

  /* ────────── 绘制与交互 ────────── */
  function draw() {
    if (!rootEl) return;
    const mapHTML = gs.mode === 'map'
      ? `<div class="graph-layout">
          <div class="graph-main card">
            ${toolbarHTML()}
            <div class="graph-scroll" id="graphScroll">
              ${gs.subject ? focusSVG(D.subjectById[gs.subject], gs.topic ? D.topicsById[gs.topic] : null, gs.chapter) : overviewSVG()}
            </div>
            ${legendHTML()}
          </div>
          <aside class="graph-side card" aria-label="图谱信息">${sideHTML()}</aside>
        </div>`
      : `<div class="graph-outline-layout">
          <div class="graph-outline-toolbar">${toolbarHTML()}</div>
          ${outlineHTML()}
        </div>`;
    rootEl.innerHTML = mapHTML;
    syncURL();
    bindGraphEvents();
  }

  function setState(patch, opts = {}) {
    Object.assign(gs, patch);
    draw();
    if (opts.scrollTop) {
      const sc = document.getElementById('graphScroll');
      if (sc) sc.scrollTop = 0;
    }
  }

  function bindGraphEvents() {
    if (!rootEl) return;
    rootEl.querySelectorAll('.g-node').forEach((node) => {
      const activate = () => {
        const kind = node.dataset.kind;
        if (kind === 'subject') {
          const id = node.dataset.id;
          if (gs.subject === id) setState({ chapter: null, topic: null });
          else setState({ subject: id, chapter: null, topic: null, mode: 'map' });
        } else if (kind === 'chapter') {
          setState({ subject: node.dataset.subject, chapter: node.dataset.chapter, topic: null, mode: 'map' });
        } else if (kind === 'topic') {
          const t = D.topicsById[node.dataset.id];
          if (t) setState({ subject: t.subject, chapter: t.chapter, topic: t.id, mode: 'map' });
        }
      };
      node.addEventListener('click', activate);
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); }
      });
    });
    rootEl.querySelectorAll('[data-graph-back]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (gs.topic || gs.chapter) setState({ topic: null, chapter: null });
        else setState({ subject: null, chapter: null, topic: null });
      });
    });
    rootEl.querySelectorAll('[data-graph-subject]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.graphSubject;
        setState({ subject: id, chapter: null, topic: null, mode: 'map' });
      });
    });
    rootEl.querySelectorAll('[data-graph-chapter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = D.topicsById[gs.topic];
        const sid = btn.dataset.subject || gs.subject || (t && t.subject);
        if (!sid) return;
        setState({ subject: sid, chapter: btn.dataset.graphChapter, topic: null, mode: 'map' });
      });
    });
    rootEl.querySelectorAll('[data-graph-topic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = D.topicsById[btn.dataset.graphTopic];
        if (!t) return;
        setState({ subject: t.subject, chapter: t.chapter, topic: t.id, mode: 'map' });
      });
    });
    rootEl.querySelectorAll('[data-graph-overview]').forEach((btn) => {
      btn.addEventListener('click', () => setState({ chapter: null, topic: null }));
    });
    rootEl.querySelectorAll('[data-graph-mastery]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.graphMastery;
        const cur = S.state.mastery[id] === 'mastered';
        S.setMastery(id, cur ? null : 'mastered');
        U.toast(cur ? '已取消掌握标记' : '已标记为掌握');
        draw();
      });
    });
    rootEl.querySelectorAll('[data-graph-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.graphMode;
        if (mode === gs.mode) return;
        if (mode === 'outline') {
          gs.mode = 'outline';
          gs.outlineOpen = gs.outlineOpen || gs.subject || D.subjects[0]?.id;
        } else {
          gs.mode = 'map';
        }
        draw();
      });
    });
    rootEl.querySelectorAll('[data-graph-bridges]').forEach((btn) => {
      btn.addEventListener('click', () => { gs.showBridges = !gs.showBridges; draw(); });
    });
    rootEl.querySelectorAll('[data-outline-subject]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.outlineSubject;
        gs.outlineOpen = gs.outlineOpen === id ? null : id;
        draw();
      });
    });
  }

  function initialFromQuery(query) {
    const narrow = window.matchMedia('(max-width: 1023px)').matches;
    const topic = query.topic && D.topicsById[query.topic] ? D.topicsById[query.topic] : null;
    let subjectId = query.subject && D.subjectById[query.subject] ? query.subject : null;
    if (topic) subjectId = topic.subject;
    let chapter = query.chapter && subjectId ? query.chapter : null;
    if (chapter && !(D.subjectById[subjectId]?.chapters || []).some((c) => c.name === chapter)) chapter = null;
    if (topic) chapter = topic.chapter;
    const explicitView = query.view === 'outline' || query.view === 'map' ? query.view : null;
    let mode = explicitView || (topic ? 'map' : narrow ? 'outline' : 'map');
    return {
      mode,
      subject: subjectId,
      chapter,
      topic: topic ? topic.id : null,
      showBridges: query.bridges === '1',
      outlineOpen: subjectId || D.subjects[0]?.id || null
    };
  }

  function render(container, ctx) {
    gs = initialFromQuery(ctx.query || {});
    const totalChapters = D.subjects.reduce((n, s) => n + (s.chapters?.length || 0), 0);
    container.innerHTML = `<div class="page graph-page">
      ${U.pageHead({
        eyebrow: '知识图谱',
        title: '五科知识地图',
        desc: `按“学科—章节—考点”查看五大学科、${totalChapters} 个章节、${D.topics.length} 个考点的结构与关联。选中考点后再展开要点，不必一次看完所有信息。`
      })}
      <div id="graphRoot"></div>
      <footer class="home-foot">
        <span>${U.icon('graph')} 图谱是地图，不是全部</span>
        <span>点击任意考点可进入完整精讲；关联关系用于串联记忆，不必逐条背诵。</span>
      </footer>
    </div>`;
    rootEl = container.querySelector('#graphRoot');
    draw();
    if (F.app && F.app.setPage) F.app.setPage({ group: '学习', label: '知识图谱' });
  }

  F.views.graph = { render };
})(window);
