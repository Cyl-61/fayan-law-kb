/* 法研 · 通用 UI 工具：图标、转义、弹层、提示、基础组件 */
(function () {
  const F = (window.FAYAN = window.FAYAN || {});
  const D = F.DATA;

  const esc = (s) => String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;

  const PALETTES = [
    {
      id: 'paper',
      name: '朱砂宣纸',
      short: '朱砂',
      desc: '暖米白纸感 · 墨色 · 朱砂红',
      swatches: ['#F4EFE5', '#FFFCF6', '#A43F30', '#211F1C', '#B08A4E']
    },
    {
      id: 'navy',
      name: '藏蓝鎏金',
      short: '藏蓝',
      desc: '藏蓝 · 暖金 · 象牙白',
      swatches: ['#162B42', '#F0F0EB', '#B28B52', '#18222D', '#D7B47A']
    }
  ];

  const SUBJECT_NAMES = {};
  (D.subjects || []).forEach((s) => { SUBJECT_NAMES[s.id] = s.name; });

  function trackInfo(id) {
    return (D.tracks || []).find((t) => t.id === id) || { id: id || 'law', name: id === 'academic' ? '法学学硕' : id === 'illegal' ? '法硕（非法学）' : '法硕（法学）', short: id === 'academic' ? '学硕' : id === 'illegal' ? '法硕·非法学' : '法硕·法学' };
  }

  function subjectPill(subjectId, opts = {}) {
    const s = D.subjectById[subjectId];
    if (!s) return '';
    if (opts.dot) return `<span class="subject-pill is-dot subj-${esc(s.id)}"><i class="subj-dot"></i>${esc(opts.short ? s.short : s.name)}</span>`;
    return `<span class="subject-pill subj-${esc(s.id)}"><span class="subject-char">${esc(s.char)}</span>${esc(opts.short ? s.short : s.name)}</span>`;
  }

  function freqTag(topic) {
    const f = topic.frequency || '中频';
    const cls = f === '高频' ? 'is-high' : f === '中频' ? 'is-mid' : 'is-low';
    return `<span class="freq-tag ${cls}"><i class="freq-dot"></i>${esc(f)}</span>`;
  }

  function masteryMark(topicId) {
    const m = F.store.state.mastery[topicId];
    if (m === 'mastered') return `<span class="mastery-mark is-mastered" title="已掌握" aria-label="已掌握">${icon('check')}</span>`;
    if (m === 'learning') return `<span class="mastery-mark is-learning" title="学习中" aria-label="学习中"><i></i></span>`;
    return `<span class="mastery-mark" title="未掌握" aria-label="未掌握"><i></i></span>`;
  }

  function masteryLabel(topicId) {
    const m = F.store.state.mastery[topicId];
    return m === 'mastered' ? '已掌握' : m === 'learning' ? '学习中' : '未掌握';
  }

  function iconButton(action, iconName, label, extra = '') {
    return `<button type="button" class="icon-btn ${extra}" data-action="${esc(action)}" aria-label="${esc(label)}" title="${esc(label)}">${icon(iconName)}</button>`;
  }

  function emptyState({ icon: iconName = 'book', title = '暂无内容', desc = '', action = '' } = {}) {
    return `<div class="empty-state">
      <div class="empty-icon">${icon(iconName)}</div>
      <h3>${esc(title)}</h3>
      ${desc ? `<p>${esc(desc)}</p>` : ''}
      ${action ? `<div class="empty-action">${action}</div>` : ''}
    </div>`;
  }

  function pageHead({ eyebrow = '', title = '', desc = '', actions = '' }) {
    return `<header class="page-head">
      <div class="page-head-copy">
        ${eyebrow ? `<div class="page-eyebrow">${esc(eyebrow)}</div>` : ''}
        <h1 class="page-title">${esc(title)}</h1>
        ${desc ? `<p class="page-desc">${esc(desc)}</p>` : ''}
      </div>
      ${actions ? `<div class="page-head-actions">${actions}</div>` : ''}
    </header>`;
  }

  /* ────────── 提示 ────────── */
  let toastTimer = null;
  function toast(msg, type = 'ok') {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.className = `toast show ${type === 'err' ? 'is-err' : type === 'info' ? 'is-info' : 'is-ok'}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = 'toast'; }, 2400);
  }

  /* ────────── 弹层 ────────── */
  const modalStack = [];
  let keyHandlerBound = false;

  function focusables(root) {
    return Array.from(root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      .filter((el) => el.offsetParent !== null || el === document.activeElement);
  }

  function bindModalKeys() {
    if (keyHandlerBound) return;
    keyHandlerBound = true;
    document.addEventListener('keydown', (e) => {
      if (!modalStack.length) return;
      const top = modalStack[modalStack.length - 1];
      if (e.key === 'Escape') {
        if (top.dismissible) {
          e.preventDefault();
          top.close();
        }
        return;
      }
      if (e.key === 'Tab') {
        const f = focusables(top.el);
        if (!f.length) { e.preventDefault(); top.el.focus(); return; }
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === top.el)) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault(); first.focus();
        }
      }
    });
  }

  function openModal({ html = '', className = '', label = '', dismissible = true, onMount = null, onClose = null, initialFocus = null }) {
    bindModalKeys();
    const root = document.getElementById('overlay-root');
    const wrap = document.createElement('div');
    wrap.className = 'overlay';
    wrap.innerHTML = `<div class="modal ${className}" role="dialog" aria-modal="true" aria-label="${esc(label)}" tabindex="-1">${html}</div>`;
    root.appendChild(wrap);
    const el = wrap.querySelector('.modal');
    const prevFocus = document.activeElement;
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      wrap.remove();
      const i = modalStack.findIndex((m) => m.close === close);
      if (i >= 0) modalStack.splice(i, 1);
      document.documentElement.classList.toggle('has-modal', modalStack.length > 0);
      if (onClose) { try { onClose(); } catch (e) {} }
      if (prevFocus && typeof prevFocus.focus === 'function') { try { prevFocus.focus({ preventScroll: true }); } catch (e) {} }
    };
    const entry = { close, el, dismissible };
    modalStack.push(entry);
    document.documentElement.classList.add('has-modal');
    wrap.addEventListener('mousedown', (e) => {
      if (e.target === wrap && dismissible) close();
    });
    if (onMount) { try { onMount(el, close); } catch (e) { console.error(e); } }
    requestAnimationFrame(() => {
      requestAnimationFrame(() => wrap.classList.add('is-in'));
    });
    setTimeout(() => {
      try {
        if (initialFocus && el.querySelector(initialFocus)) el.querySelector(initialFocus).focus();
        else {
          const f = focusables(el);
          (f[0] || el).focus({ preventScroll: true });
        }
      } catch (e) {}
    }, 40);
    return { close, el, wrap };
  }

  function confirm({ title = '请确认', message = '', confirmText = '确认', cancelText = '取消', danger = false, onConfirm = null } = {}) {
    const actions = [
      `<button type="button" class="btn btn-ghost" data-confirm="cancel">${esc(cancelText)}</button>`,
      `<button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-confirm="ok">${esc(confirmText)}</button>`
    ].join('');
    const m = openModal({
      label: title,
      className: 'modal-sm',
      html: `<div class="confirm-body">
        <div class="confirm-icon ${danger ? 'is-danger' : ''}">${icon(danger ? 'trash' : 'info')}</div>
        <h2>${esc(title)}</h2>
        <p>${esc(message)}</p>
      </div>
      <div class="modal-foot">${actions}</div>`,
      onMount(el, close) {
        el.querySelectorAll('[data-confirm]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const ok = btn.dataset.confirm === 'ok';
            close();
            if (ok && onConfirm) onConfirm();
          });
        });
      }
    });
    return m;
  }

  /* ────────── 通用小组件 ────────── */
  function themeSwatches(palette) {
    return `<span class="palette-swatches">${palette.swatches.map((c) => `<i style="background:${esc(c)}"></i>`).join('')}</span>`;
  }

  function paletteCard(p, active) {
    return `<button type="button" class="palette-card ${active ? 'is-active' : ''}" data-palette="${esc(p.id)}" aria-pressed="${active}">
      <span class="palette-preview palette-preview-${esc(p.id)}">
        <span class="pp-side"></span>
        <span class="pp-main"><i></i><i></i><i></i></span>
      </span>
      <span class="palette-meta">
        <span class="palette-name">${esc(p.name)} ${active ? `<span class="palette-check">${icon('check')}</span>` : ''}</span>
        <span class="palette-desc">${esc(p.desc)}</span>
      </span>
    </button>`;
  }

  function replaceHash(hash) {
    const target = hash.startsWith('#') ? hash : `#${hash}`;
    try { history.replaceState(null, '', location.pathname + location.search + target); } catch (e) { location.hash = target; }
  }
  function go(hash) {
    const target = hash.startsWith('#') ? hash : `#${hash}`;
    if (location.hash === target) {
      if (F.app && F.app.route) F.app.route();
    } else {
      location.hash = target;
    }
  }

  F.ui = {
    esc, icon, PALETTES, SUBJECT_NAMES, trackInfo,
    subjectPill, freqTag, masteryMark, masteryLabel, iconButton,
    emptyState, pageHead, toast, openModal, confirm,
    themeSwatches, paletteCard, replaceHash, go,
    focusables
  };
})(window);
