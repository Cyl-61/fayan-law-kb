/* 法研 · 备考规划：考情档案 / 阶段计划 / 择校参考 */
(function () {
  const F = (window.FAYAN = window.FAYAN || {});
  const S = F.store;
  const U = F.ui;
  const D = F.DATA;
  F.views = F.views || {};
  const esc = U.esc;

  const TABS = [
    { id: 'exam', label: '考情档案', icon: 'target' },
    { id: 'phases', label: '阶段计划', icon: 'plan' },
    { id: 'schools', label: '择校参考', icon: 'map-pin' }
  ];
  const TAB_META = {
    exam: {
      label: '考情档案', eyebrow: '考情档案', title: '考试科目与题型分值',
      desc: '查看法硕（法学）、法硕（非法学）与法学学硕的考试科目、题型分值、命题特点与全年关键节点。切换方向后，下方内容同步更新。'
    },
    phases: {
      label: '阶段计划', eyebrow: '阶段计划', title: '四阶段备考计划',
      desc: '基础构建、强化突破、真题演练、冲刺模考。当前阶段按目标日自动定位，任务可逐项勾选；也可展开查看其他阶段。'
    },
    schools: {
      label: '择校参考', eyebrow: '择校参考', title: '法学考研院校参考',
      desc: '按第四轮学科评估梯队、地区与院校特色整理。先看学科实力与地域，再核对目标院校当年招生简章与考试科目。'
    }
  };
  const REGIONS = ['华北', '华东', '华中', '西南', '东北', '西北', '华南'];
  const TIER_ORDER = ['A+', 'A', 'A-', 'B+'];

  let rootEl = null;
  let pv = { tab: 'exam', openPhase: null, region: 'all' };

  function tabsHTML() {
    return `<div class="tabs" role="tablist" aria-label="备考规划">
      ${TABS.map((t) => `<button type="button" class="tab ${t.id === pv.tab ? 'is-active' : ''}" data-plan-tab="${t.id}" role="tab" aria-selected="${t.id === pv.tab}">${U.icon(t.icon)}${esc(t.label)}</button>`).join('')}
    </div>`;
  }
  function switchTab(tab) {
    if (!TABS.some((t) => t.id === tab)) return;
    pv.tab = tab;
    U.replaceHash(tab === 'exam' ? '#/plan' : `#/plan?tab=${tab}`);
    draw();
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (F.app && F.app.setPage) F.app.setPage({ group: '规划', label: TAB_META[tab].label });
  }
  function bindTabs() {
    rootEl.querySelectorAll('[data-plan-tab]').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.planTab)));
  }
  function pageHTML(content) {
    const meta = TAB_META[pv.tab];
    return `<div class="page plan-page">
      ${U.pageHead({ eyebrow: meta.eyebrow, title: meta.title, desc: meta.desc })}
      ${tabsHTML()}
      <div id="planContent">${content}</div>
      <footer class="home-foot">
        <span>${U.icon('plan')} 法研 · 备考规划</span>
        <span>考情、阶段与院校信息仅作备考参考；具体政策、科目与时间以教育部和招生单位最新公告为准。</span>
      </footer>
    </div>`;
  }

  function targetCardHTML() {
    const info = S.targetInfo();
    const track = U.trackInfo(S.state.track);
    const school = S.state.targetSchool || '目标院校待定';
    return `<div class="plan-target card">
      <div class="pt-left">
        <div class="pt-icon">${U.icon('target')}</div>
        <div>
          <div class="eyebrow">备考坐标</div>
          <div class="pt-title">${esc(info.label)} · ${esc(track.name)}</div>
          <div class="pt-meta"><span>${U.icon('map-pin')} ${esc(school)}</span><span>${U.icon('clock')} 目标日 ${esc(info.dateCN)}</span></div>
        </div>
      </div>
      <div class="pt-right">
        <div class="pt-count">${info.passed ? '<b class="is-passed">已过</b><span>目标日</span>' : `<b>${info.daysLeft}</b><span>天</span>`}</div>
        <button type="button" class="btn btn-secondary btn-sm" data-action="open-settings">${U.icon('edit')} 调整目标</button>
      </div>
    </div>`;
  }

  /* ────────── 考情档案 ────────── */
  function paperHTML(p) {
    const parts = (p.parts || []).map((x) => `<span class="paper-part"><b>${esc(x.name)}</b><i>${x.score} 分</i></span>`).join('');
    const rows = (p.types || []).map((t) => `<tr>
        <td><span class="type-name">${esc(t.name)}</span>${t.note ? `<small>${esc(t.note)}</small>` : ''}</td>
        <td>${t.count ? `${t.count} 题` : '—'}</td>
        <td>${t.each ? `${t.each} 分` : '—'}</td>
        <td><b>${t.score} 分</b></td>
      </tr>`).join('');
    return `<div class="paper-card card">
      <div class="paper-head">
        <div class="paper-title-wrap"><span class="paper-code">${esc(p.code)}</span><h3 class="paper-name">${esc(p.name)}</h3></div>
        <div class="paper-meta"><span>满分 ${p.total}</span><span>${p.duration} 分钟</span></div>
      </div>
      <div class="paper-parts">${parts}</div>
      ${rows ? `<div class="table-scroll"><table class="score-table">
        <thead><tr><th>题型</th><th>题量</th><th>每题</th><th>合计</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>` : `<div class="paper-note">${U.icon('info')} 自命题科目，题型与分值以目标院校当年考试大纲 / 招生目录为准。</div>`}
    </div>`;
  }
  function examHTML() {
    if (!D.tracks.length) return U.emptyState({ icon: 'target', title: '考情数据加载中', desc: '请检查 assets/data/plan.js 是否已生成。' });
    const track = D.tracks.find((t) => t.id === S.state.track) || D.tracks[0];
    return `<div class="plan-exam">
      ${targetCardHTML()}
      <div class="track-switch" role="tablist" aria-label="备考方向">
        ${D.tracks.map((t) => `<button type="button" class="track-card ${t.id === track.id ? 'is-active' : ''}" data-track-select="${esc(t.id)}" role="tab" aria-selected="${t.id === track.id}">
          <span class="track-card-top"><b>${esc(t.name)}</b>${t.id === track.id ? `<i class="track-check">${U.icon('check')}</i>` : ''}</span>
          <span class="track-code">${esc(t.code)}</span>
          <span class="track-elig">${esc(t.eligibility)}</span>
        </button>`).join('')}
      </div>
      <section class="card plan-section track-detail">
        <div class="track-detail-head">
          <div>
            <div class="eyebrow">${esc(track.code)} · ${esc(track.short || track.name)}</div>
            <h2 class="card-title">${esc(track.name)}</h2>
            <p class="track-style">${esc(track.style)}</p>
          </div>
          <div class="track-exams">
            ${(track.exams || []).map((e) => `<div class="exam-card"><span>${esc(e.name)}</span><b>${e.score}<i>分</i></b></div>`).join('')}
          </div>
        </div>
        <div class="paper-grid">${(track.papers || []).map(paperHTML).join('')}</div>
        ${track.features?.length ? `<div class="track-features"><span class="mini-label">命题特点</span><div class="feature-list">${track.features.map((f) => `<span class="feature-item">${U.icon('sparkle')} ${esc(f)}</span>`).join('')}</div></div>` : ''}
        ${track.note ? `<div class="notice is-gold">${U.icon('info')}<span>${esc(track.note)}</span></div>` : ''}
      </section>
      <section class="card plan-section">
        <div class="card-head">
          <div><h2 class="card-title">全年关键节点</h2><p class="card-sub">按通用月份呈现；具体日期以教育部、研招网与目标院校当年公告为准。</p></div>
        </div>
        <div class="timeline-grid">
          ${D.timeline.map((x, i) => `<div class="timeline-card">
            <div class="timeline-top"><span class="timeline-month">${esc(x.month)}</span><span class="timeline-idx">${String(i + 1).padStart(2, '0')}</span></div>
            <h3>${esc(x.title)}</h3>
            <p>${esc(x.desc)}</p>
            ${x.tips?.length ? `<ul class="timeline-tips">${x.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
          </div>`).join('')}
        </div>
      </section>
      <div class="notice">${U.icon('info')} 考情数据按法硕联考通用规则整理；各校招生计划、复试线与考试科目请以目标院校研究生院最新公告为准。</div>
    </div>`;
  }
  function bindExam() {
    rootEl.querySelectorAll('[data-track-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.trackSelect;
        if (id === S.state.track) return;
        S.setSettings({ track: id });
        if (F.app && F.app.refreshChrome) F.app.refreshChrome();
        U.toast(`已切换为「${U.trackInfo(id).name}」`);
        draw();
      });
    });
  }

  /* ────────── 阶段计划 ────────── */
  function phaseHTML(phase, index, current) {
    const prog = S.phaseProgress(phase);
    const isCurrent = phase.id === current.phase?.id || (!current.phase?.id && index === current.index);
    const open = pv.openPhase === phase.id;
    return `<section class="phase-card card ${open ? 'is-open' : ''} ${isCurrent ? 'is-current' : ''}">
      <button type="button" class="phase-head" data-phase-toggle="${esc(phase.id)}" aria-expanded="${open}">
        <span class="phase-badge">${String(index + 1).padStart(2, '0')}</span>
        <span class="phase-main">
          <span class="phase-kicker">${isCurrent ? '当前阶段' : `阶段 ${index + 1}`} · ${esc(phase.window)}</span>
          <b class="phase-name">${esc(phase.name)}</b>
          <small class="phase-goal">${esc(phase.goal)}</small>
        </span>
        <span class="phase-prog">
          <span class="phase-prog-text"><b>${prog.done}</b> / ${prog.total}</span>
          <span class="progress is-thin"><span style="width:${prog.percent}%"></span></span>
        </span>
        <span class="phase-chevron">${U.icon('chevron-down')}</span>
      </button>
      <div class="phase-body" ${open ? '' : 'hidden'}>
        <p class="phase-desc">${esc(phase.desc)}</p>
        <div class="phase-focus">${(phase.focus || []).map((f) => `<span class="tag">${esc(f)}</span>`).join('')}</div>
        <div class="phase-tasks">
          ${(phase.tasks || []).map((t) => {
            const done = !!S.state.planChecks[t.id];
            return `<button type="button" class="plan-task ${done ? 'is-done' : ''}" data-plan-task="${esc(t.id)}" data-phase="${esc(phase.id)}" aria-pressed="${done}">
              <span class="plan-check">${done ? U.icon('check') : ''}</span>
              <span class="plan-task-text">${esc(t.text)}</span>
            </button>`;
          }).join('')}
        </div>
        <div class="phase-output">${U.icon('target')} <b>阶段产出</b>：${esc(phase.output)}</div>
      </div>
    </section>`;
  }
  function phasesHTML() {
    if (!D.phases.length) return U.emptyState({ icon: 'plan', title: '阶段计划加载中', desc: '请检查 assets/data/plan.js 是否已生成。' });
    const cur = S.currentPhase();
    if (!pv.openPhase) pv.openPhase = cur.phase?.id || D.phases[0]?.id || null;
    return `<div class="plan-phases">
      ${targetCardHTML()}
      <div class="phase-layout">
        <div class="phase-list">
          <div class="phase-list-head">
            <span class="section-label">四阶段路线</span>
            <span class="phase-auto-note">${U.icon('info')} 当前按目标日自动定位为「${esc(cur.phase?.name || '冲刺模考')}」阶段；其他阶段也可展开查看</span>
          </div>
          ${D.phases.map((p, i) => phaseHTML(p, i, cur)).join('')}
        </div>
        <aside class="phase-aside">
          <section class="card plan-aside-card">
            <div class="card-head"><div><h2 class="card-title">一周节奏</h2><p class="card-sub">不用每天满负荷，关键是稳定复现。</p></div></div>
            <div class="week-list">
              ${D.weeklyRhythm.map((w) => `<div class="week-row"><span class="week-day">${esc(w.day)}</span><div><b>${esc(w.focus)}</b><p>${esc(w.detail)}</p></div></div>`).join('')}
            </div>
          </section>
          <section class="card plan-aside-card">
            <div class="card-head"><div><h2 class="card-title">执行提醒</h2></div></div>
            <div class="plan-notes">
              ${D.planNotes.map((n) => `<div class="plan-note"><b>${esc(n.title)}</b><p>${esc(n.detail)}</p></div>`).join('')}
            </div>
          </section>
        </aside>
      </div>
    </div>`;
  }
  function bindPhases() {
    rootEl.querySelectorAll('[data-phase-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.phaseToggle;
        pv.openPhase = pv.openPhase === id ? null : id;
        rootEl.querySelectorAll('.phase-card').forEach((card) => {
          const head = card.querySelector('[data-phase-toggle]');
          if (!head) return;
          const open = head.dataset.phaseToggle === pv.openPhase;
          card.classList.toggle('is-open', open);
          head.setAttribute('aria-expanded', String(open));
          const body = card.querySelector('.phase-body');
          if (body) body.hidden = !open;
        });
        if (pv.openPhase) {
          requestAnimationFrame(() => {
            const card = rootEl.querySelector(`[data-phase-toggle="${CSS.escape(pv.openPhase)}"]`)?.closest('.phase-card');
            card?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          });
        }
      });
    });
    rootEl.querySelectorAll('[data-plan-task]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.planTask;
        const phaseId = btn.dataset.phase;
        const done = S.togglePlanTask(id);
        btn.classList.toggle('is-done', done);
        btn.setAttribute('aria-pressed', String(done));
        const check = btn.querySelector('.plan-check');
        if (check) check.innerHTML = done ? U.icon('check') : '';
        const phase = D.phases.find((p) => p.id === phaseId);
        if (phase) {
          const prog = S.phaseProgress(phase);
          const card = btn.closest('.phase-card');
          const text = card?.querySelector('.phase-prog-text');
          if (text) text.innerHTML = `<b>${prog.done}</b> / ${prog.total}`;
          const bar = card?.querySelector('.phase-prog .progress > span');
          if (bar) bar.style.width = `${prog.percent}%`;
          if (prog.done === prog.total && prog.total > 0) U.toast(`「${phase.name}」阶段任务已全部完成`);
        }
      });
    });
  }

  /* ────────── 择校参考 ────────── */
  function schoolCardHTML(s) {
    const isTarget = S.state.targetSchool === s.name;
    return `<article class="school-card card ${isTarget ? 'is-target' : ''}">
      <div class="school-head">
        <div class="school-title-wrap">
          <h3 class="school-name">${esc(s.name)}</h3>
          <span class="school-city">${U.icon('map-pin')} ${esc(s.city)} · ${esc(s.region)}</span>
        </div>
        <span class="tier-badge tier-${esc((s.tier || '').replace('+', 'plus').replace('-', 'minus').toLowerCase())}">${esc(s.tier)}</span>
      </div>
      <div class="school-tags">${(s.tags || []).map((t) => `<span class="tag is-plain">${esc(t)}</span>`).join('')}</div>
      <p class="school-strengths">${esc(s.strengths)}</p>
      <div class="school-foot">
        <span class="school-note">${U.icon('info')} ${esc(s.note)}</span>
        <button type="button" class="target-btn ${isTarget ? 'is-on' : ''}" data-set-target="${esc(s.name)}">${isTarget ? `${U.icon('check')} 已设为目标` : '设为目标'}</button>
      </div>
    </article>`;
  }
  function schoolsHTML() {
    if (!D.schools.length) return U.emptyState({ icon: 'map-pin', title: '择校数据加载中', desc: '请检查 assets/data/plan.js 是否已生成。' });
    const list = D.schools.filter((s) => pv.region === 'all' || s.region === pv.region);
    const groups = TIER_ORDER.map((tier) => ({ tier, items: list.filter((s) => s.tier === tier) })).filter((g) => g.items.length);
    const target = S.state.targetSchool;
    return `<div class="plan-schools">
      ${target ? `<div class="target-banner card"><span class="tb-icon">${U.icon('target')}</span><span>当前目标院校：<b>${esc(target)}</b></span><button type="button" class="btn btn-ghost btn-sm" data-action="open-settings">修改 ${U.icon('chevron-right')}</button></div>` : ''}
      ${D.schoolBoards.map((b) => `<section class="card board-card">
        <div class="board-head"><div><h2 class="card-title">${esc(b.title)}</h2><p class="card-sub">${esc(b.desc)}</p></div></div>
        <div class="board-groups">${(b.groups || []).map((g) => `<div class="board-group"><span class="board-label">${esc(g.label)}</span><div class="board-items">${(g.items || []).map((n) => `<span class="board-item">${esc(n)}</span>`).join('')}</div></div>`).join('')}</div>
      </section>`).join('')}
      <section class="card plan-section">
        <div class="card-head"><div><h2 class="card-title">择校看什么</h2><p class="card-sub">先定方向，再比学校。下面六个问题，建议在报考前逐项查证。</p></div></div>
        <div class="criteria-grid">
          ${D.schoolCriteria.map((c, i) => `<div class="criteria-card"><span class="criteria-num">${String(i + 1).padStart(2, '0')}</span><h3>${esc(c.title)}</h3><p class="criteria-q">${esc(c.question)}</p><p class="criteria-d">${esc(c.detail)}</p></div>`).join('')}
        </div>
      </section>
      <section class="schools-section">
        <div class="schools-head">
          <div><h2 class="card-title">院校梯队参考</h2><p class="card-sub">以教育部第四轮法学学科评估（2017 年公布）与公开信息为参考；A+ / A / A- / B+ 仅作梯队示意。</p></div>
          <div class="region-filter" role="group" aria-label="按地区筛选">
            <button type="button" class="choice-pill ${pv.region === 'all' ? 'is-active' : ''}" data-region="all">全部</button>
            ${REGIONS.map((r) => `<button type="button" class="choice-pill ${pv.region === r ? 'is-active' : ''}" data-region="${r}">${r}</button>`).join('')}
          </div>
        </div>
        ${groups.length ? groups.map((g) => `<div class="tier-group">
          <div class="tier-head"><span class="tier-tag tier-${g.tier.replace('+', 'plus').replace('-', 'minus').toLowerCase()}">${esc(g.tier)}</span><span class="tier-name">${esc(g.items[0].tierLabel)}</span><span class="tier-count">${g.items.length} 所</span></div>
          <div class="school-grid">${g.items.map(schoolCardHTML).join('')}</div>
        </div>`).join('') : U.emptyState({ icon: 'map-pin', title: '这个地区暂时没有收录院校', desc: '切换到其他地区看看。', action: `<button type="button" class="btn btn-secondary btn-sm" data-region="all">查看全部</button>` })}
      </section>
      <div class="notice is-gold">${U.icon('info')} 院校信息参考第四轮学科评估与公开资料，仅作择校方向参考，不构成报考建议。招生计划、考试科目、复试线与录取规则请以目标院校研究生院当年发布的招生简章、专业目录和复试细则为准。</div>
    </div>`;
  }
  function bindSchools() {
    rootEl.querySelectorAll('[data-region]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pv.region = btn.dataset.region;
        draw();
      });
    });
    rootEl.querySelectorAll('[data-set-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const name = btn.dataset.setTarget;
        if (S.state.targetSchool === name) { U.toast('这已经是你的目标院校'); return; }
        S.setTargetSchool(name);
        if (F.app && F.app.refreshChrome) F.app.refreshChrome();
        U.toast(`已把「${name}」设为目标院校`);
        draw();
      });
    });
  }

  function currentContent() {
    if (pv.tab === 'exam') return examHTML();
    if (pv.tab === 'phases') return phasesHTML();
    return schoolsHTML();
  }
  function bindCurrent() {
    bindTabs();
    if (pv.tab === 'exam') bindExam();
    else if (pv.tab === 'phases') bindPhases();
    else bindSchools();
  }
  function draw() {
    rootEl.innerHTML = pageHTML(currentContent());
    bindCurrent();
    if (F.app && F.app.setPage) F.app.setPage({ group: '规划', label: TAB_META[pv.tab].label });
  }
  function render(container, ctx) {
    rootEl = container;
    const q = ctx.query || {};
    pv.tab = ['exam', 'phases', 'schools'].includes(q.tab) ? q.tab : 'exam';
    pv.openPhase = null;
    pv.region = 'all';
    draw();
  }

  F.views.plan = { render };
})(window);
