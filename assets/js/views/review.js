/* 法研 · 背诵计划：抽背卡、记忆节奏、待背分布与口诀速记 */
(function () {
  const F = (window.FAYAN = window.FAYAN || {});
  const S = F.store;
  const U = F.ui;
  const D = F.DATA;
  F.views = F.views || {};
  const esc = U.esc;

  let rootEl = null;
  let rv = { subject: 'all', revealed: false, overrideId: null, extraId: null, showAllMnemonics: false };

  function currentContext() {
    const goal = S.dailyGoal();
    const doneRaw = S.todayReviewCount();
    const done = Math.min(doneRaw, goal);
    const extraDone = Math.max(0, doneRaw - goal);
    const remainingGoal = Math.max(0, goal - doneRaw);
    const dueAll = S.dueTopics(rv.subject);
    const globalDue = S.dueTopics('all').length;
    const queue = remainingGoal > 0 ? dueAll.slice(0, remainingGoal) : [];
    let card = null;
    let mode = 'queue';
    if (rv.extraId && D.topicsById[rv.extraId]) {
      const t = D.topicsById[rv.extraId];
      if (rv.subject === 'all' || t.subject === rv.subject) { card = t; mode = 'extra'; }
    }
    if (!card && rv.overrideId && D.topicsById[rv.overrideId]) {
      const t = D.topicsById[rv.overrideId];
      if ((rv.subject === 'all' || t.subject === rv.subject) && S.isDue(t)) { card = t; mode = 'extra'; }
    }
    if (!card && queue.length) { card = queue[0]; mode = 'queue'; }
    return { goal, doneRaw, done, extraDone, remainingGoal, dueAll, globalDue, queue, card, mode };
  }

  function progressDots(ctx) {
    let out = '';
    for (let i = 0; i < ctx.goal; i += 1) out += `<span class="goal-dot ${i < ctx.done ? 'is-done' : ''}"></span>`;
    return out;
  }

  function sideHTML(ctx) {
    const dueMap = S.dueBySubject();
    const totalDue = Object.values(dueMap).reduce((a, b) => a + b, 0);
    const rule = [
      ['生疏', '1 天后', '明天再见面'],
      ['模糊', '3 天后', '短期复盘一次'],
      ['掌握', '7 → 14 → 30 天', '逐步拉长间隔']
    ];
    return `<aside class="review-side card" aria-label="今日背诵节奏">
      <div class="rs-section">
        <div class="graph-side-eyebrow">今日节奏</div>
        <div class="rs-progress-head"><span class="rs-progress-title">已背 <b>${ctx.done}</b> / ${ctx.goal} 张</span>${ctx.extraDone ? `<span class="tag is-gold">加练 ${ctx.extraDone} 张</span>` : ''}</div>
        <div class="goal-dots">${progressDots(ctx)}</div>
        <p class="rs-note">${ctx.done >= ctx.goal ? '今日目标已完成。想再巩固，可以加练一张。' : '每日 8 张，按重要度与到期时间自动排期，不用一次背完。'}</p>
      </div>
      <div class="rs-section">
        <div class="rs-title-row"><span class="side-label">待背分布</span><span class="side-count">${totalDue} 张在池中</span></div>
        <div class="due-subjects">
          <button type="button" class="due-subject ${rv.subject === 'all' ? 'is-active' : ''}" data-review-subject="all"><span class="ds-name">全部学科</span><span class="ds-count">${totalDue}</span></button>
          ${D.subjects.map((s) => `<button type="button" class="due-subject subj-${esc(s.id)} ${rv.subject === s.id ? 'is-active' : ''}" data-review-subject="${esc(s.id)}"><span class="ds-dot"></span><span class="ds-name">${esc(s.name)}</span><span class="ds-count">${dueMap[s.id] || 0}</span></button>`).join('')}
        </div>
      </div>
      <div class="rs-section">
        <div class="rs-title-row"><span class="side-label">复习间隔</span><span class="side-count">记得越牢，间隔越长</span></div>
        <div class="interval-list">
          ${rule.map(([name, when, desc]) => `<div class="interval-row"><span class="interval-name">${name}</span><span class="interval-when">${when}</span><span class="interval-desc">${desc}</span></div>`).join('')}
        </div>
        <p class="rs-note">间隔根据你的真实感受动态调整；手动“标记已掌握”的考点，会在 7 天后进入复习。</p>
      </div>
    </aside>`;
  }

  function reviewCardHTML(ctx) {
    const t = ctx.card;
    if (!t) {
      const subjectName = rv.subject === 'all' ? '' : D.subjectById[rv.subject]?.name;
      const goalDone = ctx.done >= ctx.goal;
      let title;
      let desc;
      let actions;
      if (goalDone) {
        title = '今日抽背目标已完成';
        desc = ctx.globalDue
          ? `待背池里还有 ${ctx.globalDue} 张，明天继续；不用一口气背完。`
          : '待背池暂时清空了，可以加练一张，或者去刷题巩固。';
        actions = `<button type="button" class="btn btn-primary" data-review-extra>${U.icon('sparkle')} 再抽一张</button><a class="btn btn-secondary" href="#/topics">回考点库</a><a class="btn btn-ghost" href="#/practice">去刷题</a>`;
      } else if (subjectName && ctx.globalDue > 0) {
        title = `${subjectName}的待背卡清空了。`;
        desc = `今日目标还差 ${ctx.remainingGoal} 张，其他学科还有待背卡。`;
        actions = `<button type="button" class="btn btn-primary" data-review-subject="all">背全部学科</button><button type="button" class="btn btn-secondary" data-review-extra>${U.icon('sparkle')} 再抽一张</button>`;
      } else {
        title = '待背池清空了。';
        desc = '可以加练一张，或去刷题、回看考点。';
        actions = `<button type="button" class="btn btn-primary" data-review-extra>${U.icon('sparkle')} 再抽一张</button><a class="btn btn-secondary" href="#/practice">去刷题</a>`;
      }
      return `<section class="review-main card flashcard is-done" id="reviewCard">
        <div class="fc-done">
          <span class="done-seal">${U.icon(goalDone ? 'check' : 'sparkle')}</span>
          <div class="fc-eyebrow">${goalDone ? '今日抽背' : '背诵计划'}</div>
          <h2 class="fc-title">${esc(title)}</h2>
          <p class="fc-prompt">${esc(desc)}</p>
          <div class="done-actions">${actions}</div>
          <div class="done-meta">今日已背 ${ctx.doneRaw} 张 · 已掌握 ${S.masteredCount()} / ${D.topics.length} 个考点</div>
        </div>
      </section>`;
    }
    const subject = D.subjectById[t.subject];
    const n0 = S.nextIntervalDays(t.id, 0);
    const n1 = S.nextIntervalDays(t.id, 1);
    const n2 = S.nextIntervalDays(t.id, 2);
    const modeLabel = ctx.mode === 'extra' ? '加练' : '今日抽背';
    const dueAllCount = S.dueTopics(rv.subject).length;
    if (!rv.revealed) {
      return `<section class="review-main card flashcard" id="reviewCard">
        <div class="flashcard-top">
          <div class="fc-kicker"><span class="fc-live-dot"></span>${modeLabel} · ${esc(t.subjectName)} · ${esc(t.chapter)}</div>
          <div class="fc-top-tools">
            ${U.freqTag(t)}
            <button type="button" class="btn btn-ghost btn-sm" data-review-switch>${U.icon('shuffle')} 换一张</button>
          </div>
        </div>
        <div class="fc-body">
          <div class="fc-prompt-mark">${U.icon('cards')}</div>
          <h2 class="fc-title">${esc(t.title)}</h2>
          <p class="fc-prompt">合上笔记，先在心里复述这个考点的核心要点：它是什么、包含哪几点、最容易和什么混淆。</p>
          <div class="fc-hint">${U.icon('info')}<span>提示：${esc(t.chapter)} · 常考 ${esc(t.questionTypes.slice(0, 3).join(' / '))}${dueAllCount ? ` · 本学科待背池还有 ${dueAllCount} 张` : ''}</span></div>
          <div class="fc-actions">
            <button type="button" class="btn btn-primary btn-lg" data-review-reveal>${U.icon('book')} 翻看要点</button>
            <a class="btn btn-ghost btn-lg" href="#/topics?id=${encodeURIComponent(t.id)}">先看完整精讲 ${U.icon('arrow-right')}</a>
          </div>
          <div class="fc-tip">想不起来也没关系，先试着说出两点；真实自评比“假装会了”更有用。</div>
        </div>
      </section>`;
    }
    return `<section class="review-main card flashcard is-revealed" id="reviewCard">
      <div class="flashcard-top">
        <div class="fc-kicker"><span class="fc-live-dot"></span>${modeLabel} · ${esc(t.subjectName)} · ${esc(t.chapter)}</div>
        <div class="fc-top-tools">
          ${U.freqTag(t)}
          <button type="button" class="btn btn-ghost btn-sm" data-review-switch>${U.icon('shuffle')} 换一张</button>
        </div>
      </div>
      <div class="fc-body">
        <div class="fc-reveal-head">
          <div>
            <div class="fc-eyebrow">${esc(t.subjectName)} · ${esc(t.chapter)}</div>
            <h2 class="fc-title">${esc(t.title)}</h2>
          </div>
          <a class="text-link small" href="#/topics?id=${encodeURIComponent(t.id)}">查看完整精讲 ${U.icon('arrow-right')}</a>
        </div>
        <p class="fc-summary">${esc(t.summary)}</p>
        <ul class="key-points fc-points">${(t.keyPoints || []).map((p) => `<li><span class="kp-dot"></span><p>${esc(p)}</p></li>`).join('')}</ul>
        ${t.mnemonic ? `<div class="mnemonic-box fc-mnemonic"><div class="mnemonic-label">${U.icon('sparkle')} 记忆口诀</div><p class="mnemonic-text">${esc(t.mnemonic)}</p></div>` : ''}
        <div class="fc-rate">
          <div class="fc-rate-head"><b>这一张，记住了吗？</b><span>按真实感受选，系统会安排下次复习。</span></div>
          <div class="rate-btns" role="group" aria-label="自评记忆程度">
            <button type="button" class="rate-btn rate-weak" data-rate="0"><b>生疏</b><span>${n0} 天后 · 明天再见</span></button>
            <button type="button" class="rate-btn rate-mid" data-rate="1"><b>模糊</b><span>${n1} 天后 · 短期复盘</span></button>
            <button type="button" class="rate-btn rate-good" data-rate="2"><b>记住了</b><span>${n2} 天后 · 逐步拉长</span></button>
          </div>
          <div class="fc-rate-note">${U.icon('info')} 选“记住了”会同时标记为已掌握；选“模糊 / 生疏”会回到学习中。</div>
        </div>
      </div>
    </section>`;
  }

  function mnemonicHTML() {
    let list = D.topics.filter((t) => (rv.subject === 'all' || t.subject === rv.subject) && t.frequency === '高频' && t.mnemonic);
    if (!list.length) list = D.topics.filter((t) => (rv.subject === 'all' || t.subject === rv.subject) && t.mnemonic);
    if (!list.length) return '';
    const total = list.length;
    const shown = rv.showAllMnemonics ? list : list.slice(0, 6);
    return `<section class="mnemonic-wall">
      <div class="card-head">
        <div>
          <div class="section-label">口诀速记</div>
          <h2 class="card-title">高频考点口诀</h2>
          <p class="card-sub">每个高频考点配一句记忆口诀。点击卡片进入完整精讲，查看口诀对应的要点。</p>
        </div>
        ${total > 6 ? `<button type="button" class="btn btn-ghost btn-sm" data-mnemonic-more>${rv.showAllMnemonics ? '收起' : `展开全部 ${total} 条`} ${U.icon(rv.showAllMnemonics ? 'chevron-down' : 'chevron-right')}</button>` : ''}
      </div>
      <div class="mnemonic-grid">
        ${shown.map((t) => `<a class="mnemonic-card subj-${esc(t.subject)}" href="#/topics?id=${encodeURIComponent(t.id)}">
          <span class="mc-top"><span class="mc-subject"><i></i>${esc(t.subjectName)} · ${esc(t.chapterShort)}</span>${U.icon('arrow-right')}</span>
          <b class="mc-title">${esc(t.title)}</b>
          <span class="mc-text">${esc(t.mnemonic)}</span>
        </a>`).join('')}
      </div>
    </section>`;
  }

  function bodyHTML() {
    const ctx = currentContext();
    const subjectChips = [['all', '全部'], ...D.subjects.map((s) => [s.id, s.short])];
    return `<div class="review-page-inner">
      ${U.pageHead({
        eyebrow: '背诵计划', title: '抽背与复习节奏',
        desc: '每天 8 张抽背卡，按“生疏—模糊—掌握”动态安排复习间隔。先翻看要点、再自评掌握程度；也可以按学科筛选待背卡。'
      })}
      <div class="review-toolbar">
        <div class="subject-pills">
          ${subjectChips.map(([id, name]) => `<button type="button" class="subject-pill-btn ${rv.subject === id ? 'is-active' : ''}" data-review-subject="${id}">${esc(id === 'all' ? '全部学科' : D.subjectById[id]?.name || name)}</button>`).join('')}
        </div>
        <div class="review-toolbar-note">${U.icon('clock')} 今日已背 <b>${ctx.doneRaw}</b> 张${ctx.doneRaw >= ctx.goal ? ' · 目标完成' : ` / 目标 ${ctx.goal} 张`}</div>
      </div>
      <div class="review-layout">
        ${reviewCardHTML(ctx)}
        ${sideHTML(ctx)}
      </div>
      ${mnemonicHTML()}
      <footer class="home-foot">
        <span>${U.icon('cards')} 法研 · 背诵计划</span>
        <span>复习间隔为你个人化的记忆节奏，不是硬性任务；按真实感受自评即可。</span>
        <span>所有记录仅保存在本机浏览器。</span>
      </footer>
    </div>`;
  }

  function bindBody() {
    bindSubjects();
    bindReview();
    bindMnemonics();
  }
  function bindSubjects() {
    rootEl.querySelectorAll('[data-review-subject]').forEach((btn) => {
      btn.addEventListener('click', () => {
        rv.subject = btn.dataset.reviewSubject;
        rv.revealed = false;
        rv.overrideId = null;
        rv.extraId = null;
        renderBody();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }
  function bindMnemonics() {
    rootEl.querySelector('[data-mnemonic-more]')?.addEventListener('click', () => {
      rv.showAllMnemonics = !rv.showAllMnemonics;
      renderBody();
    });
  }
  function scrollToCard() {
    requestAnimationFrame(() => {
      const card = rootEl?.querySelector('#reviewCard');
      if (card) {
        const top = card.getBoundingClientRect().top + window.scrollY - 88;
        window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }
    });
  }
  function bindReview() {
    rootEl.querySelectorAll('[data-review-reveal]').forEach((btn) => {
      btn.addEventListener('click', () => { rv.revealed = true; renderBody(); scrollToCard(); });
    });
    rootEl.querySelectorAll('[data-review-switch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ctx = currentContext();
        const next = S.pickExtraTopic(rv.subject, ctx.card?.id);
        if (!next) { U.toast('暂时没有其他卡片了，先背这一张吧', 'info'); return; }
        rv.overrideId = next.id;
        rv.extraId = null;
        rv.revealed = false;
        renderBody();
        scrollToCard();
      });
    });
    rootEl.querySelectorAll('[data-rate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = currentContext().card;
        if (!t) return;
        const rating = Number(btn.dataset.rate);
        const res = S.rateReview(t.id, rating);
        rv.revealed = false;
        rv.overrideId = null;
        rv.extraId = null;
        U.toast(res ? `已记录 · ${res.days} 天后复习` : '已记录');
        renderBody();
        scrollToCard();
      });
    });
    rootEl.querySelectorAll('[data-review-extra]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = S.pickExtraTopic(rv.subject, null);
        if (!next) { U.toast('暂时没有可加练的卡片', 'info'); return; }
        rv.extraId = next.id;
        rv.overrideId = null;
        rv.revealed = false;
        renderBody();
        scrollToCard();
      });
    });
  }
  function renderBody() {
    const body = rootEl?.querySelector('#reviewBody');
    if (!body) return;
    body.innerHTML = bodyHTML();
    bindBody();
  }
  function draw() {
    rootEl.innerHTML = `<div class="page review-page"><div id="reviewBody"></div></div>`;
    renderBody();
    if (F.app && F.app.setPage) F.app.setPage({ group: '训练', label: '背诵计划' });
  }
  function render(container, ctx) {
    rootEl = container;
    rv = { subject: 'all', revealed: false, overrideId: null, extraId: null, showAllMnemonics: false };
    const q = ctx.query || {};
    if (q.subject && D.subjectById[q.subject]) rv.subject = q.subject;
    draw();
  }

  F.views.review = { render };
})(window);
