/* 法研 · 应用入口：外壳、路由、全局搜索、首次设置与配色切换 */
(function () {
  const F = (window.FAYAN = window.FAYAN || {});
  const S = F.store;
  const U = F.ui;
  const D = F.DATA;

  const NAV = [
    { id: 'home', label: '学习总览', short: '总览', group: '学习', icon: 'home', href: '#/home' },
    { id: 'graph', label: '知识图谱', short: '图谱', group: '学习', icon: 'graph', href: '#/graph' },
    { id: 'topics', label: '考点精讲', short: '考点', group: '学习', icon: 'book', href: '#/topics' },
    { id: 'practice', label: '刷题演练', short: '刷题', group: '训练', icon: 'quiz', href: '#/practice' },
    { id: 'review', label: '背诵计划', short: '背诵', group: '训练', icon: 'cards', href: '#/review' },
    { id: 'plan', label: '备考规划', short: '规划', group: '规划', icon: 'plan', href: '#/plan' }
  ];
  const PAGE_META = {
    home: { group: '学习', label: '学习总览' },
    graph: { group: '学习', label: '知识图谱' },
    topics: { group: '学习', label: '考点精讲' },
    practice: { group: '训练', label: '刷题演练' },
    review: { group: '训练', label: '背诵计划' },
    plan: { group: '规划', label: '备考规划' }
  };
  const ROUTES = Object.keys(PAGE_META);

  let currentRoute = 'home';
  let paletteOpen = false;
  let onboardingScheduled = false;
  const SYNC_PREFIX = 'FAYAN-SYNC1:';

  /* ────────── 同步码（跨设备手动搬家；不含激活码） ────────── */
  function encodeSyncCode() {
    if (!window.LZString) return '';
    try {
      const json = S.exportJSON();
      return SYNC_PREFIX + window.LZString.compressToEncodedURIComponent(json);
    } catch (e) {
      return '';
    }
  }
  function decodeSyncCode(raw) {
    const text = String(raw || '').trim();
    if (!text) return { ok: false, error: '请先粘贴同步码。' };
    let json = '';
    try {
      if (text.startsWith(SYNC_PREFIX)) {
        json = window.LZString ? window.LZString.decompressFromEncodedURIComponent(text.slice(SYNC_PREFIX.length)) : '';
      } else if (text.startsWith('{')) {
        json = text;
      } else if (window.LZString) {
        json = window.LZString.decompressFromEncodedURIComponent(text);
      }
    } catch (e) {
      json = '';
    }
    if (!json) return { ok: false, error: '同步码无法识别，请确认整段复制（以 FAYAN-SYNC1: 开头），不要漏掉字符或换行。' };
    try { JSON.parse(json); } catch (e) { return { ok: false, error: '同步码内容损坏，请重新复制一次。' }; }
    return { ok: true, json };
  }
  function copyByText(text, okMsg) {
    if (F.access && F.access.copyText) { F.access.copyText(text, okMsg); return; }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(() => U.toast(okMsg || '已复制')); return; }
    } catch (e) {}
    U.toast('复制失败，请手动长按/选中复制', 'err');
  }
  function openSyncModal(mode = 'copy') {
    if (!U.openModal) return null;
    const isCopy = mode !== 'import';
    let code = isCopy ? encodeSyncCode() : '';
    const modal = U.openModal({
      label: '跨设备同步码',
      className: 'modal-sync',
      html: `<div class="modal-head">
          <div><h2>跨设备同步码</h2><p>把学习进度从这台设备搬到另一台（手机 ↔ 电脑）；不需要账号和服务器，不包含激活码。</p></div>
          <button type="button" class="modal-close" data-close aria-label="关闭">${U.icon('x')}</button>
        </div>
        <div class="modal-body sync-body">
          <div class="license-tabs" role="tablist" aria-label="同步码">
            <button type="button" class="license-tab ${isCopy ? 'is-active' : ''}" data-sync-tab="copy" role="tab" aria-selected="${isCopy}">复制同步码</button>
            <button type="button" class="license-tab ${!isCopy ? 'is-active' : ''}" data-sync-tab="import" role="tab" aria-selected="${!isCopy}">粘贴同步码</button>
          </div>
          <div class="sync-pane" data-sync-pane="copy" ${isCopy ? '' : 'hidden'}>
            <label class="field-label" for="syncCodeOut">当前设备的同步码</label>
            <textarea id="syncCodeOut" class="textarea sync-code" rows="5" readonly spellcheck="false" placeholder="正在生成…"></textarea>
            <div class="sync-actions">
              <button type="button" class="btn btn-primary" data-sync-copy>${U.icon('copy')} 复制同步码</button>
              <button type="button" class="btn btn-secondary" data-sync-refresh>${U.icon('refresh')} 刷新同步码</button>
            </div>
            <div class="sync-steps">
              <div><b>01</b> 在这台设备复制同步码，发到微信「文件传输助手」或自己的聊天</div>
              <div><b>02</b> 在另一台设备打开同一网址，右上角设置 → 粘贴同步码</div>
              <div><b>03</b> 粘贴后点“导入并覆盖”，学习进度与自定义内容即搬过去</div>
            </div>
            <p class="license-hint">${U.icon('info')} 同步码包含学习进度、错题、收藏、自定义知识点与设置；<b>不包含激活码</b>。导入不会自动同步，之后两边各自保存；涉及个人学习记录，请只发给自己。</p>
          </div>
          <div class="sync-pane" data-sync-pane="import" ${isCopy ? 'hidden' : ''}>
            <label class="field-label" for="syncCodeIn">粘贴另一台设备的同步码</label>
            <textarea id="syncCodeIn" class="textarea sync-code" rows="5" placeholder="粘贴以 FAYAN-SYNC1: 开头的同步码；也可以直接粘贴导出的 JSON 备份" spellcheck="false"></textarea>
            <div class="license-error" data-sync-error hidden></div>
            <div class="sync-actions">
              <button type="button" class="btn btn-primary" data-sync-import-run>${U.icon('download')} 导入并覆盖</button>
            </div>
            <p class="license-hint">${U.icon('info')} 导入会用同步码中的数据覆盖当前设备的学习进度与设置；<b>不会改变本机激活状态</b>（激活码不在同步码里）。导入前建议先复制一份当前设备的同步码备份。</p>
          </div>
        </div>
        <div class="modal-foot is-split">
          <span class="onb-foot-note">${U.icon('info')} 单机版 · 手动搬家，不自动同步</span>
          <div class="onb-actions"><button type="button" class="btn btn-secondary" data-close>关闭</button></div>
        </div>`,
      initialFocus: isCopy ? '[data-sync-copy]' : '#syncCodeIn',
      onMount(el, close) {
        el.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => close()));
        const out = el.querySelector('#syncCodeOut');
        const inEl = el.querySelector('#syncCodeIn');
        const err = el.querySelector('[data-sync-error]');
        const showErr = (msg) => { if (err) { err.textContent = msg; err.hidden = false; } else U.toast(msg, 'err'); };
        if (out) out.value = code;
        el.querySelectorAll('[data-sync-tab]').forEach((b) => {
          b.addEventListener('click', () => {
            const tab = b.dataset.syncTab;
            el.querySelectorAll('[data-sync-tab]').forEach((x) => {
              if (x.classList.contains('license-tab')) {
                const on = x.dataset.syncTab === tab;
                x.classList.toggle('is-active', on);
                x.setAttribute('aria-selected', String(on));
              }
            });
            el.querySelectorAll('[data-sync-pane]').forEach((p) => { p.hidden = p.dataset.syncPane !== tab; });
            if (tab === 'import') inEl?.focus();
            if (tab === 'copy' && out && !out.value) out.value = encodeSyncCode();
          });
        });
        el.querySelector('[data-sync-copy]')?.addEventListener('click', () => {
          if (!out) return;
          if (!out.value) out.value = encodeSyncCode();
          if (!out.value) { U.toast('同步码生成失败，请重试', 'err'); return; }
          out.focus(); out.select();
          copyByText(out.value, '同步码已复制，去另一台设备粘贴');
        });
        el.querySelector('[data-sync-refresh]')?.addEventListener('click', () => {
          if (out) { out.value = encodeSyncCode(); out.focus(); out.select(); U.toast('已按当前进度刷新同步码'); }
        });
        el.querySelector('[data-sync-import-run]')?.addEventListener('click', () => {
          const raw = inEl?.value || '';
          const res = decodeSyncCode(raw);
          if (!res.ok) { showErr(res.error); return; }
          U.confirm({
            title: '导入同步码并覆盖当前数据？',
            message: '将用同步码中的学习进度、收藏与设置覆盖当前设备；本机激活状态不变。建议先复制一份当前设备的同步码备份。',
            confirmText: '导入并覆盖',
            danger: true,
            onConfirm() {
              const r = S.importJSON(res.json);
              if (!r.ok) { showErr(r.error || '导入失败，请检查同步码'); return; }
              close();
              updateSideTarget();
              route();
              U.toast('同步码已导入，学习进度已更新');
            }
          });
        });
        inEl?.addEventListener('input', () => { if (err) err.hidden = true; });
        if (!isCopy && inEl) inEl.focus();
      }
    });
    return modal;
  }

  /* ────────── 外壳 ────────── */
  function shellHTML() {
    return {
      sidebar: `
        <div class="side-brand">
          <a class="brand" href="#/home" aria-label="法研 · 返回学习总览">
            <span class="seal brand-seal" aria-hidden="true">法</span>
            <span class="brand-text">
              <span class="brand-name">法研</span>
              <span class="brand-sub">法学考研 · 知识体系</span>
            </span>
          </a>
        </div>
        <nav class="side-nav" aria-label="主导航">
          <div class="nav-group">
            <div class="nav-label">学习</div>
            ${NAV.filter((n) => n.group === '学习').map(navLink).join('')}
          </div>
          <div class="nav-group">
            <div class="nav-label">训练</div>
            ${NAV.filter((n) => n.group === '训练').map(navLink).join('')}
          </div>
          <div class="nav-group">
            <div class="nav-label">规划</div>
            ${NAV.filter((n) => n.group === '规划').map(navLink).join('')}
          </div>
        </nav>
        <div class="side-spacer"></div>
        <div id="sideTarget"></div>
        <div id="sideLicense" class="side-license-wrap"></div>
        <div class="side-foot-note">法理昭昭，行则将至。</div>
      `,
      topbar: `
        <a class="topbar-brand" href="#/home" aria-label="法研首页">
          <span class="seal seal-sm" aria-hidden="true">法</span><span>法研</span>
        </a>
        <div class="topbar-context" aria-hidden="true">
          <span class="topbar-group" id="topGroup">学习</span>
          <span class="topbar-sep">/</span>
          <span class="topbar-page" id="topPage">学习总览</span>
        </div>
        <div class="topbar-actions">
          <button type="button" class="search-trigger" data-action="open-search" aria-label="搜索考点、法条、口诀">
            ${U.icon('search')}<span class="search-label">搜索考点、法条、口诀</span><kbd>Ctrl K</kbd>
          </button>
          <button type="button" class="icon-btn" data-action="toggle-palette" aria-label="切换配色" title="切换配色" aria-expanded="false">${U.icon('palette')}</button>
          <button type="button" class="icon-btn" data-action="open-settings" aria-label="备考设置" title="备考设置">${U.icon('settings')}</button>
        </div>
      `,
      bottom: NAV.map((n) => `<a class="bottom-link" data-nav="${n.id}" href="${n.href}">${U.icon(n.icon)}<span>${n.short}</span></a>`).join('')
    };
  }

  function navLink(n) {
    const badge = n.id === 'topics' ? `<span class="nav-count">${D.topics.length}</span>` : '';
    return `<a class="nav-link" data-nav="${n.id}" href="${n.href}">${U.icon(n.icon)}<span>${n.label}</span>${badge}</a>`;
  }

  function renderShell() {
    const html = shellHTML();
    document.getElementById('sidebar').innerHTML = html.sidebar;
    document.getElementById('topbar').innerHTML = html.topbar;
    document.getElementById('bottomNav').innerHTML = html.bottom;
    updateSideTarget();
    updateLicenseUI();
    bindGlobalActions();
  }

  function updateLicenseUI() {
    const A = F.access;
    if (!A) return;
    const licensed = A.isLicensed();
    const info = A.licenseInfo();
    const bar = document.getElementById('trialBar');
    const side = document.getElementById('sideLicense');
    const wm = document.getElementById('buyerWatermark');
    if (bar) {
      bar.hidden = licensed;
      bar.innerHTML = licensed ? '' : A.trialBarHTML();
    }
    if (side) {
      side.innerHTML = licensed
        ? `<button type="button" class="side-license is-licensed" data-action="open-license">${U.icon('check')} 已授权 · ${U.esc(info.n)}</button>`
        : `<button type="button" class="side-license" data-action="open-license">${U.icon('lock')} 试看版 · 激活完整版</button>`;
    }
    if (wm) {
      wm.hidden = !licensed;
      wm.textContent = licensed ? `授权给 ${info.n} · 仅供本人使用` : '';
    }
    document.documentElement.dataset.license = licensed ? 'full' : 'trial';
  }

  function updateSideTarget() {
    const el = document.getElementById('sideTarget');
    if (!el) return;
    const info = S.targetInfo();
    const track = U.trackInfo(S.state.track);
    const school = S.state.targetSchool ? U.esc(S.state.targetSchool) : '目标院校待定';
    const count = info.passed
      ? `<b class="is-passed">已过</b><span class="side-target-date">调整目标日</span>`
      : `<b>${info.daysLeft}</b><span>天</span><span class="side-target-date">至 ${U.esc(info.dateDot)}</span>`;
    el.innerHTML = `<div class="side-target">
      <div class="side-target-top">
        <span class="eyebrow">备考坐标</span>
        <button type="button" class="side-target-edit" data-action="open-settings">调整 ${U.icon('chevron-right')}</button>
      </div>
      <div class="side-target-title">${U.esc(info.label)}</div>
      <div class="side-target-track">${U.esc(track.name)}</div>
      <div class="side-target-school">${school}</div>
      <div class="side-target-count">${count}</div>
    </div>`;
  }

  function setPage({ group, label }) {
    const g = document.getElementById('topGroup');
    const p = document.getElementById('topPage');
    if (g) g.textContent = group || '学习';
    if (p) p.textContent = label || '学习总览';
    document.title = `${label || '法研'} · 法研`;
  }

  function setActiveNav(route) {
    const active = ROUTES.includes(route) ? route : 'home';
    document.querySelectorAll('[data-nav]').forEach((el) => {
      const on = el.dataset.nav === active;
      el.classList.toggle('is-active', on);
      if (on) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });
  }

  /* ────────── 路由 ────────── */
  function parseHash() {
    let raw = location.hash || '#/home';
    raw = raw.replace(/^#\/?/, '');
    const [pathPart, queryPart = ''] = raw.split('?');
    const first = pathPart.split('/').filter(Boolean)[0] || 'home';
    const query = {};
    new URLSearchParams(queryPart).forEach((v, k) => { query[k] = v; });
    return { route: ROUTES.includes(first) ? first : 'home', query };
  }

  function route() {
    const { route: r, query } = parseHash();
    currentRoute = r;
    setActiveNav(r);
    setPage(PAGE_META[r] || PAGE_META.home);
    const view = document.getElementById('view');
    if (!view) return;
    // 试看版：刷题与背诵为完整版功能，先进入授权说明页
    if (F.access && !F.access.isLicensed() && (r === 'practice' || r === 'review')) {
      view.innerHTML = F.access.lockedPageHTML(r);
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      updateLicenseUI();
      return;
    }
    const v = F.views && F.views[r];
    if (!v || typeof v.render !== 'function') {
      view.innerHTML = `<div class="card card-pad">${U.emptyState({ icon: 'info', title: '页面暂时无法打开', desc: '请刷新页面重试。', action: `<a class="btn btn-primary" href="#/home">回到总览</a>` })}</div>`;
      return;
    }
    try {
      view.innerHTML = '';
      v.render(view, { query });
    } catch (err) {
      console.error('[fayan] render error:', err);
      view.innerHTML = `<div class="card card-pad">${U.emptyState({ icon: 'info', title: '这一页加载出了点问题', desc: '数据文件可能尚未完整加载。你可以刷新页面，或先回到学习总览。', action: `<a class="btn btn-primary" href="#/home">回到总览</a>` })}</div>`;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }

  /* ────────── 配色切换 ────────── */
  function closePalette() {
    if (!paletteOpen) return;
    paletteOpen = false;
    const root = document.getElementById('popover-root');
    if (root) root.innerHTML = '';
    const btn = document.querySelector('[data-action="toggle-palette"]');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function palettePopHTML() {
    return `<div class="palette-pop" role="dialog" aria-label="切换配色">
      <div class="palette-pop-head">
        <span class="palette-pop-title">选择配色</span>
        <span class="eyebrow">两套方案 · 随时切换</span>
      </div>
      ${U.PALETTES.map((p) => U.paletteCard(p, p.id === S.state.theme)).join('')}
      <div class="palette-pop-note">两套配色只改变气质，不改变内容与功能；切换后会自动记住你的选择。</div>
    </div>`;
  }

  function bindPaletteCards() {
    const root = document.getElementById('popover-root');
    if (!root) return;
    root.querySelectorAll('[data-palette]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.palette;
        if (id === S.state.theme) return;
        S.setTheme(id);
        root.innerHTML = palettePopHTML();
        bindPaletteCards();
        U.toast(`已切换为「${U.PALETTES.find((p) => p.id === id)?.name || id}」`);
      });
    });
  }

  function openPalette() {
    closePalette();
    const root = document.getElementById('popover-root');
    if (!root) return;
    paletteOpen = true;
    root.innerHTML = palettePopHTML();
    const btn = document.querySelector('[data-action="toggle-palette"]');
    if (btn) btn.setAttribute('aria-expanded', 'true');
    bindPaletteCards();
  }

  function togglePalette() {
    if (paletteOpen) closePalette();
    else openPalette();
  }

  /* ────────── 全局搜索 ────────── */
  function escapeRegExp(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  function highlightHTML(text, q) {
    const tokens = String(q || '').trim().split(/\s+/).filter(Boolean).map(escapeRegExp);
    if (!tokens.length) return U.esc(text);
    const re = new RegExp(`(${tokens.join('|')})`, 'gi');
    return String(text || '').split(re).map((part, i) => (i % 2 ? `<mark>${U.esc(part)}</mark>` : U.esc(part))).join('');
  }
  function snippet(text, q, max = 74) {
    const raw = String(text || '').replace(/\s+/g, ' ').trim();
    const tokens = String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    let idx = -1;
    for (const t of tokens) { idx = raw.toLowerCase().indexOf(t); if (idx >= 0) break; }
    if (idx < 0 || raw.length <= max) return raw.length > max ? `${raw.slice(0, max)}…` : raw;
    const start = Math.max(0, idx - 18);
    const end = Math.min(raw.length, start + max);
    return `${start > 0 ? '…' : ''}${raw.slice(start, end)}${end < raw.length ? '…' : ''}`;
  }
  function searchAll(q) {
    const query = q.trim();
    if (!query) return { topics: [], laws: [], cases: [] };
    const ql = query.toLowerCase();
    const tokens = ql.split(/\s+/).filter(Boolean);
    const hit = (text) => tokens.every((t) => String(text || '').toLowerCase().includes(t));
    const rank = (title, text) => (title.toLowerCase().includes(ql) ? 2 : 0) + (hit(title) ? 1 : 0);
    const topics = D.topics
      .filter((t) => hit(t.searchText))
      .sort((a, b) => rank(b.title, b.searchText) - rank(a.title, a.searchText) || a.order - b.order)
      .slice(0, 6);
    const laws = D.laws
      .filter((l) => hit([l.code, l.article, l.title, l.text, l.note].join(' ')))
      .sort((a, b) => rank(b.title, b.text) - rank(a.title, a.text))
      .slice(0, 4);
    const cases = D.cases
      .filter((c) => hit([c.title, c.source, c.tags?.join(' '), c.facts, c.issue, c.holding, c.analysis].join(' ')))
      .sort((a, b) => rank(b.title, b.facts) - rank(a.title, a.facts))
      .slice(0, 4);
    return { topics, laws, cases };
  }
  function searchResultHTML(kind, item, q) {
    if (kind === 'topic') {
      return `<button type="button" class="search-result" data-href="#/topics?id=${encodeURIComponent(item.id)}">
        <span class="sr-subj subj-${U.esc(item.subject)}">${U.esc(item.subjectChar)}</span>
        <span class="sr-main">
          <span class="sr-title">${highlightHTML(item.title, q)}</span>
          <span class="sr-sub">${U.esc(item.subjectName)} · ${U.esc(item.chapter)} · ${U.esc(item.frequency)}</span>
          <span class="sr-snippet">${highlightHTML(snippet(item.summary, q), q)}</span>
        </span>
        ${U.icon('arrow-right')}
      </button>`;
    }
    if (kind === 'law') {
      return `<button type="button" class="search-result" data-href="#/topics?tab=laws&id=${encodeURIComponent(item.id)}">
        <span class="sr-badge">法条</span>
        <span class="sr-main">
          <span class="sr-title">${highlightHTML(`${item.code} · ${item.article} ${item.title}`, q)}</span>
          <span class="sr-sub">${U.esc(item.code)} · 点击查看原文与适用提示</span>
          <span class="sr-snippet">${highlightHTML(snippet(item.text, q), q)}</span>
        </span>
        ${U.icon('arrow-right')}
      </button>`;
    }
    return `<button type="button" class="search-result" data-href="#/topics?tab=cases&id=${encodeURIComponent(item.id)}">
      <span class="sr-badge">案例</span>
      <span class="sr-main">
        <span class="sr-title">${highlightHTML(item.title, q)}</span>
        <span class="sr-sub">${U.esc(item.type)} · ${U.esc(item.source)} · ${U.esc(item.year)}</span>
        <span class="sr-snippet">${highlightHTML(snippet(item.facts, q), q)}</span>
      </span>
      ${U.icon('arrow-right')}
    </button>`;
  }
  function renderSearchResults(el, q, activeIndex = 0) {
    const query = q.trim();
    const body = el.querySelector('#searchResults');
    if (!body) return 0;
    let html = '';
    let items = [];
    if (!query) {
      html += `<div class="search-group"><div class="search-group-title">快捷入口</div><div class="search-quick">
        <button type="button" class="search-quick-item" data-href="#/graph">${U.icon('graph')}<span><b>知识图谱</b><small>按学科—章节—考点浏览</small></span></button>
        <button type="button" class="search-quick-item" data-href="#/topics?tab=laws">${U.icon('book')}<span><b>法条库</b><small>高频法条原文与适用提示</small></span></button>
        <button type="button" class="search-quick-item" data-href="#/topics?tab=cases">${U.icon('scales')}<span><b>案例研习</b><small>指导案例与典型案件</small></span></button>
        <button type="button" class="search-quick-item" data-href="#/topics?tab=templates">${U.icon('edit')}<span><b>答题模板</b><small>简答 / 论述 / 案例框架</small></span></button>
        <button type="button" class="search-quick-item" data-href="#/review">${U.icon('cards')}<span><b>背诵抽背</b><small>今日待背与记忆节奏</small></span></button>
        <button type="button" class="search-quick-item" data-href="#/plan?tab=schools">${U.icon('map-pin')}<span><b>择校参考</b><small>梯队、五院四系与选校维度</small></span></button>
      </div></div>`;
      const rec = D.topics.filter((t) => t.frequency === '高频').slice(0, 4);
      if (rec.length) {
        html += `<div class="search-group"><div class="search-group-title">高频考点 · 从这里开始</div>${rec.map((t) => searchResultHTML('topic', t, '')).join('')}</div>`;
      }
      body.innerHTML = html;
      items = Array.from(body.querySelectorAll('.search-result, .search-quick-item'));
    } else {
      const res = searchAll(query);
      const groups = [
        { title: `考点 · ${res.topics.length}`, items: res.topics, kind: 'topic' },
        { title: `法条 · ${res.laws.length}`, items: res.laws, kind: 'law' },
        { title: `案例 · ${res.cases.length}`, items: res.cases, kind: 'case' }
      ];
      let total = 0;
      groups.forEach((g) => {
        if (!g.items.length) return;
        total += g.items.length;
        html += `<div class="search-group"><div class="search-group-title">${g.title}</div>${g.items.map((it) => searchResultHTML(g.kind, it, query)).join('')}</div>`;
      });
      if (!total) {
        html = `<div class="search-empty">${U.icon('search')}<b>没有找到「${U.esc(query)}」</b><p>试试更短的关键词，例如「正当防卫」「善意取得」「宪法监督」或「善意」。</p></div>`;
      }
      body.innerHTML = html;
      items = Array.from(body.querySelectorAll('.search-result'));
    }
    items.forEach((item, i) => {
      item.classList.toggle('is-active', i === activeIndex);
      item.addEventListener('mouseenter', () => {
        items.forEach((x) => x.classList.remove('is-active'));
        item.classList.add('is-active');
      });
    });
    return items.length;
  }

  function openSearch() {
    if (document.querySelector('.modal-onboarding')) return;
    closePalette();
    let currentIndex = 0;
    let items = [];
    const modal = U.openModal({
      className: 'modal-search',
      label: '全局搜索',
      html: `<div class="search-head">
          ${U.icon('search')}
          <input id="globalSearch" class="search-input" type="search" autocomplete="off" spellcheck="false" placeholder="搜索考点、法条、案例、口诀…" aria-label="搜索考点、法条、案例、口诀" />
          <kbd>Esc</kbd>
        </div>
        <div class="search-results" id="searchResults"></div>
        <div class="search-foot"><span>↑ ↓ 选择</span><span>Enter 打开</span><span>Esc 关闭</span><span class="spacer"></span><span>${D.topics.length} 个考点 · ${D.laws.length} 条法条 · ${D.cases.length} 个案例</span></div>`,
      initialFocus: '#globalSearch',
      onMount(el, close) {
        const input = el.querySelector('#globalSearch');
        const body = el.querySelector('#searchResults');
        const go = (href) => {
          if (!href) return;
          close();
          U.go(href);
        };
        const sync = (nextIndex = 0) => {
          items = Array.from(body.querySelectorAll('.search-result, .search-quick-item'));
          currentIndex = Math.max(0, Math.min(nextIndex, Math.max(0, items.length - 1)));
          items.forEach((x, i) => x.classList.toggle('is-active', i === currentIndex));
        };
        const bindItems = () => {
          items.forEach((item) => {
            item.addEventListener('click', () => go(item.dataset.href));
            item.addEventListener('mouseenter', () => {
              items.forEach((x) => x.classList.remove('is-active'));
              item.classList.add('is-active');
              currentIndex = items.indexOf(item);
            });
          });
        };
        const render = (q) => {
          renderSearchResults(el, q, 0);
          items = Array.from(body.querySelectorAll('.search-result, .search-quick-item'));
          bindItems();
          currentIndex = 0;
          if (items[0]) items[0].classList.add('is-active');
        };
        render('');
        let timer = null;
        input.addEventListener('input', () => {
          clearTimeout(timer);
          timer = setTimeout(() => render(input.value), 70);
        });
        input.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!items.length) return;
            currentIndex = (currentIndex + 1) % items.length;
            items.forEach((x, i) => x.classList.toggle('is-active', i === currentIndex));
            items[currentIndex].scrollIntoView({ block: 'nearest' });
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (!items.length) return;
            currentIndex = (currentIndex - 1 + items.length) % items.length;
            items.forEach((x, i) => x.classList.toggle('is-active', i === currentIndex));
            items[currentIndex].scrollIntoView({ block: 'nearest' });
          } else if (e.key === 'Enter') {
            e.preventDefault();
            const active = body.querySelector('.search-result.is-active, .search-quick-item.is-active') || items[currentIndex];
            if (active) go(active.dataset.href);
          }
        });
      }
    });
    return modal;
  }

  /* ────────── 设置 / 首次引导 表单 ────────── */
  function trackOptions() {
    const fallback = [
      { id: 'law', name: '法硕（法学）', desc: '法学本科 · 397 / 497' },
      { id: 'illegal', name: '法硕（非法学）', desc: '跨考 · 398 / 498' },
      { id: 'academic', name: '法学学硕', desc: '院校自命题 · 方向自选' }
    ];
    if (!D.tracks.length) return fallback;
    return D.tracks.map((t) => ({
      id: t.id,
      name: t.name,
      desc: t.id === 'law' ? '法学本科 · 397 / 497' : t.id === 'illegal' ? '跨考 · 398 / 498' : '院校自命题 · 方向自选'
    }));
  }
  function presetDateList() {
    const years = S.presetYears();
    return years.map((year) => ({ year, label: `${year} 考研`, date: S.examDateForYear(year) }));
  }
  function setupFormHTML(mode, temp) {
    const presets = presetDateList();
    const matched = presets.some((p) => p.date === temp.targetDate);
    const customMode = temp.customMode || !matched;
    const trackOpts = trackOptions();
    const schools = D.schools.map((s) => s.name);
    return `
      ${mode === 'onboarding' ? `<div class="onb-head">
        <h2>先把备考坐标定下来</h2>
        <p>只花十秒：选方向、定目标、挑一套喜欢的配色。之后可以随时在右上角调整。</p>
      </div>` : ''}
      <div class="onb-form">
        <div>
          <div class="onb-group-label"><span>备考方向</span><small>决定考情与分值展示</small></div>
          <div class="option-cards" role="radiogroup" aria-label="备考方向">
            ${trackOpts.map((t) => `<button type="button" class="option-card ${t.id === temp.track ? 'is-active' : ''}" data-track="${U.esc(t.id)}" role="radio" aria-checked="${t.id === temp.track}">
              <b>${U.esc(t.name)}</b><span>${U.esc(t.desc)}</span><i class="opt-check">${U.icon('check')}</i>
            </button>`).join('')}
          </div>
        </div>
        <div>
          <div class="onb-group-label"><span>目标届别</span><small>初试日期为预估，可自定义</small></div>
          <div class="preset-row" role="radiogroup" aria-label="目标届别">
            ${presets.map((p) => `<button type="button" class="preset-chip ${!customMode && temp.targetDate === p.date ? 'is-active' : ''}" data-preset="${p.date}" data-year="${p.year}">${U.esc(p.label)} <small>${U.esc(S.formatDateDot(p.date))}</small></button>`).join('')}
            <button type="button" class="preset-chip ${customMode ? 'is-active' : ''}" data-preset="custom">自定义日期</button>
          </div>
          <div class="custom-date-row" data-custom-row ${customMode ? '' : 'hidden'}>
            <input type="date" class="input" data-custom-date value="${U.esc(temp.customDate || temp.targetDate)}" aria-label="自定义考试日期" />
            <span class="field-hint">以官方公告为准，可随时修改</span>
          </div>
        </div>
        <div>
          <div class="onb-group-label"><span>目标院校 <small>选填</small></span><small>用于择校参考与首页展示</small></div>
          <input type="text" class="input" data-target-school list="schoolList" maxlength="40" placeholder="如：中国政法大学" value="${U.esc(temp.targetSchool || '')}" />
          <datalist id="schoolList">${schools.map((n) => `<option value="${U.esc(n)}"></option>`).join('')}</datalist>
        </div>
        <div>
          <div class="onb-group-label"><span>配色气质</span><small>两套方案 · 随时切换</small></div>
          <div class="onb-palette-row">
            ${U.PALETTES.map((p) => `<button type="button" class="onb-palette ${p.id === temp.theme ? 'is-active' : ''}" data-onb-palette="${U.esc(p.id)}" aria-pressed="${p.id === temp.theme}">
              <span class="palette-preview palette-preview-${U.esc(p.id)}"><span class="pp-side"></span><span class="pp-main"><i></i><i></i><i></i></span></span>
              <span><span class="onb-palette-name">${U.esc(p.name)}</span><br><span class="onb-palette-desc">${U.esc(p.desc)}</span></span>
            </button>`).join('')}
          </div>
        </div>
      </div>`;
  }

  function bindSetupForm(el, temp, opts = {}) {
    const get = (sel) => el.querySelector(sel);
    // 方向
    el.querySelectorAll('[data-track]').forEach((btn) => {
      btn.addEventListener('click', () => {
        temp.track = btn.dataset.track;
        el.querySelectorAll('[data-track]').forEach((b) => {
          const on = b.dataset.track === temp.track;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-checked', String(on));
        });
      });
    });
    // 届别
    const customRow = get('[data-custom-row]');
    const customInput = get('[data-custom-date]');
    el.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.preset;
        el.querySelectorAll('[data-preset]').forEach((b) => b.classList.toggle('is-active', b === btn));
        if (val === 'custom') {
          temp.customMode = true;
          if (customRow) customRow.hidden = false;
          if (customInput) { if (!customInput.value) customInput.value = temp.customDate || temp.targetDate; customInput.focus(); }
        } else {
          temp.customMode = false;
          if (customRow) customRow.hidden = true;
          temp.targetDate = val;
          temp.customDate = val;
          if (customInput) customInput.value = val;
        }
      });
    });
    if (customInput) {
      customInput.addEventListener('change', () => {
        if (customInput.value) { temp.customDate = customInput.value; temp.customMode = true; }
      });
    }
    // 院校
    const schoolInput = get('[data-target-school]');
    if (schoolInput) {
      schoolInput.addEventListener('input', () => { temp.targetSchool = schoolInput.value.trim(); });
    }
    // 配色（实时预览）
    el.querySelectorAll('[data-onb-palette]').forEach((btn) => {
      btn.addEventListener('click', () => {
        temp.theme = btn.dataset.onbPalette;
        el.querySelectorAll('[data-onb-palette]').forEach((b) => {
          const on = b.dataset.onbPalette === temp.theme;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', String(on));
        });
        S.applyTheme(temp.theme);
      });
    });
  }

  function collectSetup(el, temp) {
    const customMode = temp.customMode;
    const customInput = el.querySelector('[data-custom-date]');
    const activePreset = el.querySelector('[data-preset].is-active');
    let targetDate = temp.targetDate;
    if (customMode) {
      const v = customInput ? customInput.value : '';
      if (!v || !S.parseDate(v)) return { ok: false, error: '请选择一个有效的目标考试日期' };
      targetDate = v;
    } else if (activePreset && activePreset.dataset.preset !== 'custom') {
      targetDate = activePreset.dataset.preset;
    }
    const schoolInput = el.querySelector('[data-target-school]');
    const targetSchool = schoolInput ? schoolInput.value.trim().slice(0, 40) : temp.targetSchool || '';
    return { ok: true, value: { track: temp.track, targetDate, targetSchool, theme: temp.theme } };
  }

  function openOnboarding() {
    if (document.querySelector('.modal-onboarding')) return;
    closePalette();
    const presets = presetDateList();
    const matched = presets.some((p) => p.date === S.state.targetDate);
    const temp = {
      track: S.state.track,
      targetDate: S.state.targetDate,
      customMode: !matched,
      customDate: S.state.targetDate,
      targetSchool: S.state.targetSchool,
      theme: S.state.theme
    };
    let saved = false;
    const totalChapters = D.subjects.reduce((n, s) => n + (s.chapters?.length || 0), 0);
    const onb = U.openModal({
      label: '开始使用法研',
      className: 'modal-onboarding',
      dismissible: false,
      initialFocus: '[data-track].is-active',
      html: `<div class="onb-aside">
          <a class="brand" href="#/home" aria-label="法研">
            <span class="seal" aria-hidden="true">法</span>
            <span class="brand-text"><span class="brand-name">法研</span><span class="brand-sub">法学考研 · 知识体系</span></span>
          </a>
          <div class="onb-quote-wrap">
            <div class="onb-quote">法理昭昭，<br><em>行则将至。</em></div>
            <p class="onb-quote-sub">把五科知识连成一张网，把“今天学什么”变成一件不用纠结的事。</p>
          </div>
          <div class="onb-points">
            <div class="onb-point">${U.icon('book')} ${D.topics.length} 个核心考点 · ${totalChapters} 个章节</div>
            <div class="onb-point">${U.icon('graph')} 分层知识图谱，不再是一团毛线</div>
            <div class="onb-point">${U.icon('target')} 先定坐标，再开始每一天</div>
          </div>
        </div>
        <div class="onb-main">
          ${setupFormHTML('onboarding', temp)}
          <div class="onb-foot">
            <span class="onb-foot-note">${U.icon('info')} 设置只保存在本机浏览器，不上传服务器</span>
            <div class="onb-actions">
              <button type="button" class="link-btn" data-onb-skip>先随便看看</button>
              <button type="button" class="btn btn-primary" data-onb-save>进入法研 ${U.icon('arrow-right', 'icon-right')}</button>
            </div>
          </div>
        </div>`,
      onMount(el, close) {
        bindSetupForm(el, temp, { mode: 'onboarding' });
        const finish = (skip) => {
          if (skip) {
            saved = true;
            S.setOnboarded();
            S.applyTheme(S.state.theme);
            close();
            updateSideTarget();
            U.toast('已进入法研，可随时在右上角设置目标与配色', 'info');
            return;
          }
          const res = collectSetup(el, temp);
          if (!res.ok) { U.toast(res.error, 'err'); return; }
          saved = true;
          S.setSettings(Object.assign({}, res.value, { onboarded: true }));
          close();
          updateSideTarget();
          route();
          U.toast('备考坐标已设定，今天就从第一步开始');
        };
        el.querySelector('[data-onb-skip]')?.addEventListener('click', () => finish(true));
        el.querySelector('[data-onb-save]')?.addEventListener('click', () => finish(false));
        el.querySelectorAll('[data-preset]').forEach((btn) => {
          btn.addEventListener('keydown', (e) => { if (e.key === 'Enter') btn.click(); });
        });
      },
      onClose() {
        if (!saved) S.applyTheme(S.state.theme);
      }
    });
    return onb;
  }

  function openSettings() {
    closePalette();
    if (document.querySelector('.modal-onboarding')) return;
    const presets = presetDateList();
    const matched = presets.some((p) => p.date === S.state.targetDate);
    const temp = {
      track: S.state.track,
      targetDate: S.state.targetDate,
      customMode: !matched,
      customDate: S.state.targetDate,
      targetSchool: S.state.targetSchool,
      theme: S.state.theme
    };
    let saved = false;
    const modal = U.openModal({
      label: '备考设置',
      className: 'modal-settings',
      html: `<div class="modal-head">
          <div><h2>备考设置</h2><p>方向、目标日、目标院校与配色，都保存在本机浏览器里。</p></div>
          <button type="button" class="modal-close" data-close aria-label="关闭">${U.icon('x')}</button>
        </div>
        <div class="modal-body settings-body">
          ${setupFormHTML('settings', temp)}
          <div class="settings-section">
            <div class="settings-section-title">${U.icon('lock')} 完整版授权</div>
            <div class="settings-license-row">
              <span data-settings-license>${F.access?.isLicensed() ? `已授权给 ${U.esc(F.access.licenseInfo().n)}` : '当前为试看版（已开放 6 个考点）'}</span>
              <button type="button" class="btn btn-secondary btn-sm" data-license-open>${F.access?.isLicensed() ? '查看授权' : '激活 / 购买完整版'}</button>
            </div>
            <div class="data-note">授权信息与学习进度分开保存；清空学习进度不会解除授权。单机买断版的数据只保存在当前浏览器。</div>
          </div>
          <div class="settings-section">
            <div class="settings-section-title">${U.icon('download')} 学习数据</div>
            <div class="settings-actions-row">
              <button type="button" class="btn btn-secondary btn-sm" data-export>${U.icon('download')} 导出备份</button>
              <button type="button" class="btn btn-secondary btn-sm" data-import>${U.icon('upload')} 导入备份</button>
              <button type="button" class="btn btn-ghost btn-sm" data-reset>${U.icon('trash')} 清空学习进度</button>
              <input type="file" accept="application/json,.json" data-file hidden />
            </div>
            <div class="data-note">所有进度只保存在当前浏览器。换设备或清理浏览器前，可以先导出备份；导入备份会覆盖当前学习进度与设置。</div>
            <div class="sync-box">
              <div class="sync-box-copy">
                <b>跨设备同步码</b>
                <span>手机 ↔ 电脑手动搬家：复制一段同步码，在另一台设备粘贴导入；不包含激活码，也不会自动同步。</span>
              </div>
              <div class="sync-box-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-sync-copy>${U.icon('copy')} 复制同步码</button>
                <button type="button" class="btn btn-secondary btn-sm" data-sync-import>${U.icon('upload')} 粘贴同步码</button>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-foot is-split">
          <span class="onb-foot-note">${U.icon('info')} 目标日期为预估，请以官方公告为准</span>
          <div class="onb-actions">
            <button type="button" class="btn btn-ghost" data-cancel>取消</button>
            <button type="button" class="btn btn-primary" data-save>保存设置</button>
          </div>
        </div>`,
      initialFocus: '[data-save]',
      onClose() {
        if (!saved) S.applyTheme(S.state.theme);
      },
      onMount(el, close) {
        bindSetupForm(el, temp, { mode: 'settings' });
        el.querySelector('[data-close]')?.addEventListener('click', () => close());
        el.querySelector('[data-cancel]')?.addEventListener('click', () => close());
        el.querySelector('[data-license-open]')?.addEventListener('click', () => {
          close();
          setTimeout(() => F.access?.openLicenseModal(), 120);
        });
        el.querySelector('[data-sync-copy]')?.addEventListener('click', () => {
          close();
          setTimeout(() => openSyncModal('copy'), 120);
        });
        el.querySelector('[data-sync-import]')?.addEventListener('click', () => {
          close();
          setTimeout(() => openSyncModal('import'), 120);
        });
        el.querySelector('[data-save]')?.addEventListener('click', () => {
          const res = collectSetup(el, temp);
          if (!res.ok) { U.toast(res.error, 'err'); return; }
          saved = true;
          S.setSettings(res.value);
          close();
          updateSideTarget();
          route();
          U.toast('设置已保存');
        });
        el.querySelector('[data-export]')?.addEventListener('click', () => {
          try {
            const blob = new Blob([S.exportJSON()], { type: 'application/json;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `fayan-backup-${S.todayStr().replace(/-/g, '')}.json`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            U.toast('学习数据已导出');
          } catch (e) { U.toast('导出失败，请重试', 'err'); }
        });
        const fileInput = el.querySelector('[data-file]');
        el.querySelector('[data-import]')?.addEventListener('click', () => fileInput?.click());
        fileInput?.addEventListener('change', () => {
          const file = fileInput.files && fileInput.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            const text = String(reader.result || '');
            let parsed = null;
            try { parsed = JSON.parse(text); } catch (e) { U.toast('无法解析文件，请确认是法研导出的 JSON 备份', 'err'); fileInput.value = ''; return; }
            U.confirm({
              title: '导入学习备份？',
              message: '导入后会覆盖当前的学习进度、收藏与设置。建议先导出当前备份。',
              confirmText: '导入并覆盖',
              danger: true,
              onConfirm() {
                const res = S.importJSON(text);
                if (!res.ok) { U.toast(res.error || '导入失败', 'err'); return; }
                saved = true;
                S.applyTheme(S.state.theme);
                close();
                updateSideTarget();
                route();
                U.toast('备份已导入');
              }
            });
            fileInput.value = '';
          };
          reader.readAsText(file, 'utf-8');
        });
        el.querySelector('[data-reset]')?.addEventListener('click', () => {
          U.confirm({
            title: '清空学习进度？',
            message: '将清空掌握度、背诵记录、刷题与错题、每日任务、打卡和阶段勾选；备考方向、目标日、配色、收藏与自定义知识点会保留。此操作不可撤销。',
            confirmText: '清空学习进度',
            danger: true,
            onConfirm() {
              S.resetLearning();
              saved = true;
              close();
              updateSideTarget();
              route();
              U.toast('学习进度已清空', 'info');
            }
          });
        });
      }
    });
    return modal;
  }

  /* ────────── 全局事件 ────────── */
  function bindGlobalActions() {
    document.addEventListener('click', (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (actionEl) {
        const action = actionEl.dataset.action;
        if (action === 'open-search') { e.preventDefault(); openSearch(); return; }
        if (action === 'open-settings') { e.preventDefault(); openSettings(); return; }
        if (action === 'open-license') { e.preventDefault(); F.access?.openLicenseModal({ buy: actionEl.dataset.buy === '1' }); return; }
        if (action === 'toggle-palette') { e.preventDefault(); togglePalette(); return; }
      }
      if (paletteOpen && !e.target.closest('.palette-pop') && !e.target.closest('[data-action="toggle-palette"]')) closePalette();
    });
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (document.querySelector('.modal-onboarding')) return;
        openSearch();
        return;
      }
      if (e.key === 'Escape' && paletteOpen) closePalette();
    });
    window.addEventListener('hashchange', () => {
      closePalette();
      route();
    });
    window.addEventListener('fayan:license', () => {
      updateLicenseUI();
      route();
    });
    window.addEventListener('resize', () => { if (paletteOpen && window.innerWidth < 700) closePalette(); });
  }

  F.app = {
    route,
    rerender: route,
    setPage,
    refreshChrome: () => {
      updateSideTarget();
      updateLicenseUI();
      const navCount = document.querySelector('.nav-link[data-nav="topics"] .nav-count');
      if (navCount) navCount.textContent = String(D.topics.length);
    },
    updateLicenseUI,
    openSearch,
    openSettings,
    openOnboarding,
    openSyncModal
  };
  F.sync = { encode: encodeSyncCode, decode: decodeSyncCode, prefix: SYNC_PREFIX };

  function boot() {
    S.applyTheme(S.state.theme);
    renderShell();
    route();
    if (!S.state.onboarded && !onboardingScheduled) {
      onboardingScheduled = true;
      setTimeout(() => { if (!S.state.onboarded) openOnboarding(); }, 360);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
