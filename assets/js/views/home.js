/* 法研 · 学习总览 */
(function () {
  const F = (window.FAYAN = window.FAYAN || {});
  const S = F.store;
  const U = F.ui;
  const D = F.DATA;
  F.views = F.views || {};

  function taskRow(t) {
    return `<div class="task-row ${t.done ? 'is-done' : ''}" data-task-row="${t.id}">
      <button type="button" class="task-check ${t.done ? 'is-done' : ''}" data-task-toggle="${t.id}" aria-pressed="${t.done}" aria-label="${t.done ? '取消完成' : '标记完成'}：${U.esc(t.title)}">${t.done ? U.icon('check') : ''}</button>
      <span class="task-ico">${U.icon(t.icon)}</span>
      <div class="task-copy">
        <div class="task-title">${U.esc(t.title)}</div>
        <div class="task-desc">${U.esc(t.desc)}</div>
      </div>
      <a class="task-go" href="${U.esc(t.href)}">${U.esc(t.cta)}${U.icon('chevron-right')}</a>
    </div>`;
  }

  function homeHTML() {
    const info = S.targetInfo();
    const track = U.trackInfo(S.state.track);
    const progress = S.overallProgress();
    const A = F.access;
    const trial = !!(A && !A.isLicensed());
    const next = trial ? A.nextFreeTopic() : S.nextTopic();
    const tasks = S.dailyTasks().map((t) => {
      if (!trial) return t;
      if (t.id === 'learn') {
        return Object.assign({}, t, {
          desc: next ? `${next.subjectName} · ${next.title}（试看）` : '从免费考点开始',
          href: next ? `#/topics?id=${encodeURIComponent(next.id)}` : '#/topics'
        });
      }
      return Object.assign({}, t, {
        cta: '解锁',
        desc: t.id === 'review' ? '抽背与间隔复习 · 完整版功能' : '刷题、模考与错题本 · 完整版功能'
      });
    });
    const doneCount = tasks.filter((t) => t.done).length;
    const phaseInfo = S.currentPhase();
    const phase = phaseInfo.phase;
    const phaseProg = phase ? S.phaseProgress(phase) : null;
    const remaining = S.remainingQueue('all').length;
    const stats = S.practiceStats();
    const streak = S.streak();
    const week = S.weekActivity();
    const daily = S.dailyProgress();
    const checkedIn = S.isCheckedIn();
    const school = S.state.targetSchool || '目标院校待定';

    const dayTitle = info.passed
      ? `目标日已过，<br>重新定个坐标吧。`
      : info.daysLeft === 0
        ? `今天，就是<br><span class="hero-days">${U.esc(info.label)}</span>。`
        : `距离 ${U.esc(info.label)}，<br>还有 <span class="hero-days">${info.daysLeft}</span> 天。`;
    const heroLead = next
      ? `今天，从「${U.esc(next.title)}」开始。先读懂一个考点，再把它背下来、练对。`
      : '从考点库挑一个主题，开始今天的学习。';

    const recs = (() => {
      const pool = trial ? A.freeTopics() : D.topics;
      let list = pool.filter((t) => S.state.mastery[t.id] !== 'mastered' && t.frequency === '高频').slice(0, 4);
      if (!list.length) list = pool.filter((t) => S.state.mastery[t.id] !== 'mastered').slice(0, 4);
      if (!list.length) list = pool.filter((t) => t.frequency === '高频').slice(0, 4);
      return list;
    })();

    const subjectRows = D.subjects.map((s) => {
      const p = S.subjectProgress(s.id);
      return `<a class="subject-row subj-${U.esc(s.id)}" href="#/topics?subject=${encodeURIComponent(s.id)}">
        <span class="subject-badge">${U.esc(s.char)}</span>
        <span class="subject-main">
          <span class="subject-line"><b>${U.esc(s.name)}</b><span class="subject-count">${p.mastered} / ${p.total} 已掌握</span></span>
          <span class="progress"><span style="width:${p.percent}%;--c:var(${U.esc(s.colorVar)})"></span></span>
        </span>
        <span class="subject-pct">${p.percent}%</span>
        ${U.icon('chevron-right')}
      </a>`;
    }).join('');

    const recRows = recs.map((t) => `<a class="mini-topic" href="#/topics?id=${encodeURIComponent(t.id)}">
      <span class="mini-char subj-${U.esc(t.subject)}">${U.esc(t.subjectChar)}</span>
      <span class="mini-main">
        <span class="mini-title">${U.esc(t.title)}</span>
        <span class="mini-meta">${U.esc(t.subjectName)} · ${U.esc(t.chapter)} · ${U.esc(t.frequency)}</span>
      </span>
      ${U.masteryMark(t.id)}
      ${U.icon('chevron-right')}
    </a>`).join('');

    const phaseSteps = D.phases.length ? D.phases.map((p, i) => {
      const isCurrent = i === phaseInfo.index;
      const isPast = i < phaseInfo.index;
      const prog = S.phaseProgress(p);
      return `<a class="phase-step ${isCurrent ? 'is-current' : ''} ${isPast ? 'is-past' : ''}" href="#/plan?tab=phases">
        <span class="phase-num">${String(i + 1).padStart(2, '0')}</span>
        <span class="phase-copy"><b>${U.esc(p.name)}</b><small>${U.esc(p.window)} · ${prog.done}/${prog.total} 项</small></span>
        ${isCurrent ? '<em class="phase-now">当前</em>' : isPast ? `<span class="phase-done">${U.icon('check')}</span>` : ''}
      </a>`;
    }).join('') : '';

    return `<div class="page home-page">
      <section class="hero">
        <div class="hero-copy">
          <div class="hero-eyebrow">
            <span class="hero-chip">${U.icon('target')} ${U.esc(info.label)} · ${U.esc(track.name)}</span>
            ${phase ? `<span class="hero-phase">${U.esc(phase.name)}阶段</span>` : ''}
          </div>
          <h1 class="hero-title">${dayTitle}</h1>
          <p class="hero-lead">${heroLead}</p>
          <div class="hero-actions">
            <a class="btn btn-lg btn-hero-primary" href="${next ? `#/topics?id=${encodeURIComponent(next.id)}` : '#/topics'}">开始今日学习 ${U.icon('arrow-right', 'icon-right')}</a>
            <a class="btn btn-lg btn-hero-ghost" href="#/plan?tab=phases">查看备考路线</a>
          </div>
          <div class="hero-meta">
            <span>${U.icon('clock')} 目标日 ${U.esc(info.dateCN)}</span>
            <span class="hero-meta-dot">·</span>
            <span>${U.icon('map-pin')} ${U.esc(school)}</span>
            <button type="button" class="hero-edit" data-action="open-settings">调整 ${U.icon('chevron-right')}</button>
          </div>
        </div>
        <aside class="hero-panel" aria-label="今日任务">
          <div class="hero-panel-head">
            <div>
              <div class="hero-panel-eyebrow">今日学习台</div>
              <h2 class="hero-panel-title">今日任务</h2>
            </div>
            <div class="hero-panel-count"><span data-task-count>${doneCount}</span> / 3</div>
          </div>
          <div class="task-list">
            ${tasks.map(taskRow).join('')}
          </div>
          <div class="hero-panel-foot" data-task-foot>${doneCount === 3 ? `${U.icon('check')} 今日任务已完成，记得打卡。` : '完成今日任务后，记得在下方打卡。'}</div>
        </aside>
      </section>

      <section class="overview-strip card" aria-label="学习数据概览">
        <div class="metric">
          <span class="metric-label">学习总进度</span>
          <div class="metric-value"><b>${progress.mastered}</b><span class="metric-unit">/ ${progress.total}</span></div>
          <div class="progress metric-progress"><span style="width:${progress.percent}%"></span></div>
          <div class="metric-sub">${progress.percent}% 已掌握 · 学习中 ${progress.learning}</div>
        </div>
        <div class="metric">
          <span class="metric-label">今日学习进度</span>
          <div class="metric-value"><b data-daily-pct>${daily.percent}</b><span class="metric-unit">%</span></div>
          <div class="metric-sub" data-daily-sub>任务 ${daily.tasksDone}/3 · 抽背 ${daily.reviewsDone}/8 · 刷题 ${daily.quizDone}/10</div>
        </div>
        <div class="metric">
          <span class="metric-label">刷题量与正确率</span>
          <div class="metric-value">${stats.accuracy === null ? '<b class="is-empty">—</b>' : `<b>${stats.accuracy}</b><span class="metric-unit">%</span>`}</div>
          <div class="metric-sub">${stats.attempts ? `累计作答 ${stats.attempts} 题 · 错题 ${stats.wrongTotal} 道` : '还没有作答记录，先去模考或刷一组'}</div>
        </div>
        <div class="metric metric-checkin">
          <span class="metric-label">连续打卡</span>
          <div class="metric-value"><b data-streak>${streak}</b><span class="metric-unit">天</span></div>
          <div class="metric-sub week-dots" aria-label="最近七天打卡情况">
            <span class="week-dots-row" data-week-dots>${week.map((d) => `<span class="week-dot ${d.active ? 'is-active' : ''} ${d.isToday ? 'is-today' : ''}" title="${U.esc(d.date)} 周${U.esc(d.weekday)}${d.active ? ' · 已学习' : ' · 未学习'}"></span>`).join('')}</span>
            <button type="button" class="checkin-btn ${checkedIn ? 'is-on' : ''}" data-checkin ${checkedIn ? 'disabled' : ''}>${checkedIn ? `${U.icon('check')} 今日已打卡` : `${U.icon('flame')} 今日打卡`}</button>
          </div>
        </div>
      </section>

      <div class="home-grid">
        <section class="card home-card subject-card">
          <div class="card-head">
            <div>
              <h2 class="card-title">五科掌握</h2>
              <p class="card-sub">按学科看进度，点击进入对应考点。</p>
            </div>
            <a class="text-link small" href="#/topics">全部考点 ${U.icon('arrow-right')}</a>
          </div>
          <div class="subject-list">${subjectRows}</div>
        </section>

        <section class="card home-card rec-card">
          <div class="card-head">
            <div>
              <h2 class="card-title">接下来学什么</h2>
              <p class="card-sub">按章节顺序与考频，为你挑出尚未掌握的考点。</p>
            </div>
            <a class="text-link small" href="#/topics?filter=high">高频考点 ${U.icon('arrow-right')}</a>
          </div>
          <div class="mini-list">${recRows || U.emptyState({ icon: 'check', title: '五科已全部掌握', desc: '可以回到考点库挑重点复盘，或去刷题保持手感。', action: `<a class="btn btn-sm btn-secondary" href="#/practice">去刷题</a>` })}</div>
        </section>
      </div>

      ${D.phases.length ? `<section class="card phase-rail-card">
        <div class="card-head">
          <div>
            <h2 class="card-title">备考路线</h2>
            <p class="card-sub">${phase ? `当前在「${U.esc(phase.name)}」阶段 · 已完成 ${phaseProg.done}/${phaseProg.total} 项任务` : '四个阶段，一步步来。'}</p>
          </div>
          <a class="text-link small" href="#/plan?tab=phases">阶段计划 ${U.icon('arrow-right')}</a>
        </div>
        <div class="phase-rail">${phaseSteps}</div>
      </section>` : ''}

      <footer class="home-foot">
        <span>${U.icon('scales')} 法研 · 法学考研知识体系</span>
        <span>内容以法硕联考考试分析口径为主，具体以当年大纲与官方公告为准。</span>
        <span>学习进度仅保存在本机浏览器。</span>
      </footer>
    </div>`;
  }

  function render(container) {
    container.innerHTML = homeHTML();
    container.querySelectorAll('[data-task-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.taskToggle;
        if (F.access && !F.access.isLicensed() && id !== 'learn') {
          F.access.openLicenseModal({ buy: true });
          return;
        }
        const done = S.toggleTask(id);
        const row = btn.closest('.task-row');
        if (row) row.classList.toggle('is-done', done);
        btn.classList.toggle('is-done', done);
        btn.setAttribute('aria-pressed', String(done));
        btn.setAttribute('aria-label', `${done ? '取消完成' : '标记完成'}：${row?.querySelector('.task-title')?.textContent || ''}`);
        btn.innerHTML = done ? U.icon('check') : '';
        const doneCount = S.dailyTasks().filter((t) => t.done).length;
        const countEl = container.querySelector('[data-task-count]');
        if (countEl) countEl.textContent = String(doneCount);
        const foot = container.querySelector('[data-task-foot]');
        if (foot) foot.innerHTML = doneCount === 3 ? `${U.icon('check')} 今日任务已完成，记得打卡。` : '完成今日任务后，记得在下方打卡。';
        const streakEl = container.querySelector('[data-streak]');
        if (streakEl) streakEl.textContent = String(S.streak());
        const dp = S.dailyProgress();
        const pctEl = container.querySelector('[data-daily-pct]');
        if (pctEl) pctEl.textContent = String(dp.percent);
        const subEl = container.querySelector('[data-daily-sub]');
        if (subEl) subEl.textContent = `任务 ${dp.tasksDone}/3 · 抽背 ${dp.reviewsDone}/8 · 刷题 ${dp.quizDone}/10`;
        if (done) U.toast(doneCount === 3 ? '今日任务已全部完成，记得打卡' : '已标记完成，继续按自己的节奏来');
      });
    });
    const checkBtn = container.querySelector('[data-checkin]');
    checkBtn?.addEventListener('click', () => {
      if (S.isCheckedIn()) { U.toast('今天已经打过卡了', 'info'); return; }
      S.checkInToday();
      const weekNow = S.weekActivity();
      checkBtn.classList.add('is-on');
      checkBtn.disabled = true;
      checkBtn.innerHTML = `${U.icon('check')} 今日已打卡`;
      const streakEl = container.querySelector('[data-streak]');
      if (streakEl) streakEl.textContent = String(S.streak());
      const dotsEl = container.querySelector('[data-week-dots]');
      if (dotsEl) dotsEl.innerHTML = weekNow.map((d) => `<span class="week-dot ${d.active ? 'is-active' : ''} ${d.isToday ? 'is-today' : ''}" title="${U.esc(d.date)} 周${U.esc(d.weekday)}${d.active ? ' · 已学习' : ' · 未学习'}"></span>`).join('');
      U.toast(`打卡成功 · 连续学习 ${S.streak()} 天`);
    });
    if (F.app && F.app.setPage) F.app.setPage({ group: '学习', label: '学习总览' });
  }

  F.views.home = { render };
})(window);
