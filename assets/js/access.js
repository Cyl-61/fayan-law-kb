/* 法研 · 单机买断授权与试看
 * 离线校验 Ed25519 激活码（公钥内置；私钥只在卖家本机 .seller-secret，绝不进仓库）。
 * 试看范围：6 个考点全文 + 知识图谱/大纲 + 法条库/案例库/答题模板 + 备考规划；
 * 完整版解锁：其余 107 个考点、刷题演练、错题本、模考、背诵计划、自定义知识点。
 */
(function () {
  const F = (window.FAYAN = window.FAYAN || {});
  const U = F.ui || {};
  const SELLER = F.SELLER || {};
  const D = () => F.DATA || { topics: [], topicsById: {}, subjects: [] };
  const LICENSE_KEY = 'fayan-license-v1';
  const PUBLIC_KEY_HEX = '49e01be38380ae1c931c79a55004fa8c8aa8794fb94807db59db4f73f3221fd2';
  const FREE_TOPICS = ['crim-07', 'civ-10', 'civ-29', 'juri-09', 'const-11', 'hist-07'];
  let license = null;

  function b64urlToBytes(str) {
    let s = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
    return out;
  }
  function hexToBytes(hex) {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i += 1) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return out;
  }
  function verifyCode(raw) {
    try {
      const code = String(raw || '').trim();
      const parts = code.split('.');
      if (parts.length !== 3 || parts[0] !== 'FY1') return null;
      const payloadB64 = parts[1];
      const sig = b64urlToBytes(parts[2]);
      if (sig.length !== 64) return null;
      if (!window.nacl || !window.nacl.sign || !window.nacl.sign.detached || !window.nacl.sign.detached.verify) return null;
      const msg = new TextEncoder().encode(payloadB64);
      const pub = hexToBytes(PUBLIC_KEY_HEX);
      if (!window.nacl.sign.detached.verify(msg, sig, pub)) return null;
      const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(payloadB64)));
      if (!payload || payload.v !== 1 || payload.p !== 'buyout') return null;
      if (typeof payload.n !== 'string' || !payload.n.trim()) return null;
      if (payload.x && Date.parse(payload.x) < Date.now()) return null;
      return payload;
    } catch (e) {
      return null;
    }
  }
  function readLicense() {
    try {
      const raw = localStorage.getItem(LICENSE_KEY);
      if (!raw) return null;
      return verifyCode(raw);
    } catch (e) {
      return null;
    }
  }
  function emit() {
    try { window.dispatchEvent(new CustomEvent('fayan:license', { detail: { licensed: !!license } })); } catch (e) {}
  }
  function refresh() {
    license = readLicense();
    return license;
  }
  function isLicensed() {
    return !!license;
  }
  function licenseInfo() {
    return license ? Object.assign({}, license) : null;
  }
  function isFreeTopic(id) {
    return FREE_TOPICS.includes(id);
  }
  function canReadTopic(id) {
    if (license) return true;
    return isFreeTopic(id);
  }
  function freeTopics() {
    const d = D();
    const ids = FREE_TOPICS;
    return ids.map((id) => (d.topicsById || {})[id]).filter(Boolean);
  }
  function nextFreeTopic() {
    const S = F.store;
    const list = freeTopics();
    const unmastered = list.find((t) => !S || S.state.mastery[t.id] !== 'mastered');
    return unmastered || list[0] || null;
  }
  function activate(raw) {
    const code = String(raw || '').replace(/\s+/g, '');
    if (!code) return { ok: false, error: '请先粘贴激活码。' };
    const decoded = verifyCode(code);
    if (!decoded) return { ok: false, error: '激活码无效、不完整或已被修改。请确认整段复制（以 FY1. 开头），或联系卖家重新获取。' };
    try { localStorage.setItem(LICENSE_KEY, code); } catch (e) { return { ok: false, error: '浏览器无法保存授权，请检查是否禁用了本地存储。' }; }
    license = decoded;
    emit();
    return { ok: true, license: decoded };
  }
  function removeLicense() {
    try { localStorage.removeItem(LICENSE_KEY); } catch (e) {}
    license = null;
    emit();
  }
  function copyText(text, okMsg) {
    const done = () => U.toast && U.toast(okMsg || '已复制');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
        return;
      }
    } catch (e) {}
    fallbackCopy(text, done);
  }
  function fallbackCopy(text, done) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      done();
    } catch (e) { U.toast && U.toast('复制失败，请手动选择复制', 'err'); }
  }

  /* ────────── 试看提示条 / 水印 ────────── */
  function trialBarHTML() {
    const d = D();
    return `<div class="trial-bar-inner">
      <span class="trial-tag">${U.icon ? U.icon('lock') : ''} 试看版</span>
      <span class="trial-text">已开放 ${FREE_TOPICS.length} / ${d.topics.length} 个考点；刷题、模考、错题本与抽背需激活完整版。</span>
      <span class="trial-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-action="open-license">输入激活码</button>
        <button type="button" class="btn btn-primary btn-sm" data-action="open-license" data-buy="1">购买完整版</button>
      </span>
    </div>`;
  }

  /* ────────── 付费墙面板 ────────── */
  function paywallPanelHTML(opts = {}) {
    const compact = !!opts.compact;
    return `<div class="paywall-panel ${compact ? 'is-compact' : ''}">
      <div class="paywall-icon">${U.icon ? U.icon('lock') : ''}</div>
      <div class="paywall-copy">
        <div class="paywall-eyebrow">${U.esc ? U.esc(opts.eyebrow || '完整版内容') : (opts.eyebrow || '完整版内容')}</div>
        <h2 class="paywall-title">${U.esc ? U.esc(opts.title || '这个内容属于完整版') : (opts.title || '这个内容属于完整版')}</h2>
        <p class="paywall-desc">${U.esc ? U.esc(opts.desc || '试看版开放 6 个考点全文、知识图谱、法条库/案例库/答题模板与备考规划。激活完整版后解锁全部 113 个考点、题库、模考与抽背。') : (opts.desc || '')}</p>
        ${compact ? '' : `<ul class="paywall-points">
          <li>全部 ${D().topics.length} 个考点：核心要点、口诀、易混、答题框架与案例</li>
          <li>60 道客观 + 12 道主观，3 套模考卷，错题本与分科掌握度统计</li>
          <li>每日 8 张抽背卡、间隔复习与口诀墙；支持添加自己的知识点</li>
        </ul>`}
        <div class="paywall-actions">
          <button type="button" class="btn btn-primary" data-action="open-license" data-buy="1">购买完整版 ${U.icon ? U.icon('arrow-right', 'icon-right') : ''}</button>
          <button type="button" class="btn btn-secondary" data-action="open-license">已购买？输入激活码</button>
        </div>
        <div class="paywall-note">${U.icon ? U.icon('info') : ''} 每个买家的学习数据只保存在自己浏览器，互不影响；关闭重开不会清零。</div>
      </div>
    </div>`;
  }

  const LOCKED_META = {
    practice: {
      eyebrow: '训练 · 完整版',
      title: '刷题演练',
      desc: '3 套仿真模拟卷、60 道客观题 + 12 道主观题、错题本与分科掌握度统计。',
      points: ['模考套卷 A / B / C：答完自动统计正确率、分科表现与错题清单', '自由刷题：自选学科、题型与题量，做完即时看解析', '错题本：答对自动移出，也可在掌握后手动移出；支持重练', '分科掌握度 = 考点掌握 65% + 刷题正确率 35%']
    },
    review: {
      eyebrow: '训练 · 完整版',
      title: '背诵计划',
      desc: '每日 8 张抽背卡、三档自评与间隔复习，把高频考点真正留在脑子里。',
      points: ['每天 8 张抽背卡，按重要度与到期时间自动安排', '生疏 / 模糊 / 记住三档自评，对应 1 / 3 / 7 天以上复习间隔', '待背分布、复习进度与口诀速记墙', '背诵记录同步进入学习总览与今日进度']
    }
  };
  function lockedPageHTML(route) {
    const m = LOCKED_META[route] || LOCKED_META.practice;
    const d = D();
    return `<div class="page locked-page">
      ${U.pageHead({ eyebrow: m.eyebrow, title: m.title, desc: m.desc })}
      ${paywallPanelHTML({ eyebrow: '完整版功能', title: '解锁完整版', desc: m.desc })}
      <section class="locked-feature-card card">
        <div class="card-head"><div><h2 class="card-title">完整版包含</h2><p class="card-sub">试看版已开放 ${FREE_TOPICS.length} 个考点全文、知识图谱、法条库、案例库、答题模板与备考规划。</p></div></div>
        <ul class="locked-points">${m.points.map((p) => `<li>${U.icon('check')} ${U.esc(p)}</li>`).join('')}</ul>
        <div class="locked-free-links">
          <span class="eyebrow">继续试看</span>
          <a class="inline-ref" href="#/topics">去免费考点 ${U.icon('arrow-right')}</a>
          <a class="inline-ref" href="#/graph">看五科知识地图 ${U.icon('arrow-right')}</a>
          <a class="inline-ref" href="#/plan">看考情与备考规划 ${U.icon('arrow-right')}</a>
        </div>
      </section>
      <footer class="home-foot"><span>${U.icon('info')} 法研 · 单机买断版</span><span>一次买断，长期使用；学习数据保存在本机浏览器。</span></footer>
    </div>`;
  }

  /* ────────── 授权 / 购买弹层 ────────── */
  function sellerBlockHTML() {
    const S = SELLER;
    const contact = S.contact || '';
    const buyUrl = S.buyUrl || '';
    const channel = S.channel || '';
    return `<div class="buy-info">
      <div class="buy-product">${U.esc(S.product || '法研 · 法学考研知识体系（单机买断版）')}</div>
      <div class="buy-price"><b>${U.esc(S.price || '价格待填写')}</b><span>${U.esc(S.priceNote || '')}</span></div>
      <div class="buy-steps">
        <div><b>01</b> 通过下方方式付款购买</div>
        <div><b>02</b> 把称呼/昵称发给卖家，获取专属激活码</div>
        <div><b>03</b> 回到这里输入激活码，立即解锁完整版</div>
      </div>
      <div class="buy-channel">
        <div class="buy-row"><span>购买渠道</span><b>${U.esc(channel || '待填写')}</b></div>
        <div class="buy-row"><span>联系方式</span><b data-buy-contact>${U.esc(contact || '待填写')}</b></div>
      </div>
      <div class="buy-actions">
        ${buyUrl ? `<a class="btn btn-primary" href="${U.esc(buyUrl)}" target="_blank" rel="noopener">打开购买页面 ${U.icon('external')}</a>` : ''}
        <button type="button" class="btn ${buyUrl ? 'btn-secondary' : 'btn-primary'}" data-license-copy-contact>${U.icon('copy') || ''} 复制联系方式</button>
      </div>
      <p class="buy-note">${U.icon('info')} ${U.esc(S.note || '')}</p>
      <p class="buy-note">${U.esc(S.support || '')}</p>
    </div>`;
  }
  function licenseInfoHTML(l) {
    return `<div class="license-info">
      <div class="license-ok">${U.icon('check')} 已激活 · 单机买断版</div>
      <div class="license-grid">
        <div><span>授权给</span><b>${U.esc(l.n)}</b></div>
        ${l.c ? `<div><span>联系方式</span><b>${U.esc(l.c)}</b></div>` : ''}
        ${l.o ? `<div><span>订单号</span><b>${U.esc(l.o)}</b></div>` : ''}
        <div><span>签发日期</span><b>${U.esc(l.i || '—')}</b></div>
        <div><span>授权类型</span><b>单机买断 · 长期使用</b></div>
      </div>
      <p class="license-hint">学习数据与授权信息都保存在当前浏览器；清理浏览器数据前请先导出学习备份，并妥善保存激活码以便重新激活。</p>
    </div>`;
  }
  function openLicenseModal(opts = {}) {
    if (!U.openModal) return null;
    const l = license;
    const buyFirst = opts.tab === 'buy' || opts.buy;
    const seller = SELLER;
    const modal = U.openModal({
      label: '授权与购买',
      className: 'modal-license',
      html: `<div class="modal-head">
          <div><h2>${l ? '我的授权' : '完整版授权'}</h2><p>${l ? '感谢支持法研；以下是本机的授权信息。' : '单机买断版 · 一次激活，长期使用；每个买家的数据独立保存在自己浏览器。'}</p></div>
          <button type="button" class="modal-close" data-close aria-label="关闭">${U.icon('x')}</button>
        </div>
        <div class="modal-body license-body">
          ${l ? licenseInfoHTML(l) : `
            <div class="license-tabs" role="tablist" aria-label="授权方式">
              <button type="button" class="license-tab ${buyFirst ? '' : 'is-active'}" data-license-tab="activate" role="tab" aria-selected="${!buyFirst}">输入激活码</button>
              <button type="button" class="license-tab ${buyFirst ? 'is-active' : ''}" data-license-tab="buy" role="tab" aria-selected="${buyFirst}">购买完整版</button>
            </div>
            <div class="license-pane" data-license-pane="activate" ${buyFirst ? 'hidden' : ''}>
              <label class="field-label" for="licenseCode">激活码</label>
              <textarea id="licenseCode" class="textarea license-input" rows="4" placeholder="粘贴购买后收到的激活码（以 FY1. 开头）" spellcheck="false"></textarea>
              <div class="license-error" data-license-error hidden></div>
              <div class="license-actions">
                <button type="button" class="btn btn-primary" data-license-submit>激活完整版 ${U.icon('arrow-right', 'icon-right')}</button>
                <button type="button" class="btn btn-ghost" data-license-tab="buy">还没购买？查看购买方式</button>
              </div>
              <p class="license-hint">${U.icon('info')} 激活码与购买人绑定，激活后页面会显示授权水印。请整段复制（含 FY1. 开头），不要多删字符。</p>
            </div>
            <div class="license-pane" data-license-pane="buy" ${buyFirst ? '' : 'hidden'}>
              ${sellerBlockHTML()}
            </div>
          `}
          ${l ? `<div class="license-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-license-copy-code>${U.icon('copy') || ''} 复制激活码</button>
            <button type="button" class="btn btn-ghost btn-sm" data-license-remove>解除本机授权</button>
          </div>` : ''}
        </div>
        <div class="modal-foot is-split">
          <span class="onb-foot-note">${U.icon('info')} 单机买断版 · 学习数据与授权均保存在本机浏览器</span>
          <div class="onb-actions"><button type="button" class="btn btn-secondary" data-close>关闭</button></div>
        </div>`,
      initialFocus: l ? '[data-close]' : (buyFirst ? '[data-close]' : '#licenseCode'),
      onMount(el, close) {
        el.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => close()));
        el.querySelectorAll('[data-license-tab]').forEach((b) => {
          b.addEventListener('click', () => {
            const tab = b.dataset.licenseTab;
            el.querySelectorAll('[data-license-tab]').forEach((x) => {
              if (x.classList.contains('license-tab')) {
                const on = x.dataset.licenseTab === tab;
                x.classList.toggle('is-active', on);
                x.setAttribute('aria-selected', String(on));
              }
            });
            el.querySelectorAll('[data-license-pane]').forEach((p) => { p.hidden = p.dataset.licensePane !== tab; });
            if (tab === 'activate') el.querySelector('#licenseCode')?.focus();
          });
        });
        const errorEl = el.querySelector('[data-license-error]');
        const showError = (msg) => {
          if (!errorEl) { U.toast(msg, 'err'); return; }
          errorEl.textContent = msg; errorEl.hidden = false;
        };
        el.querySelector('[data-license-submit]')?.addEventListener('click', () => {
          const code = el.querySelector('#licenseCode')?.value || '';
          const res = activate(code);
          if (!res.ok) { showError(res.error); return; }
          close();
          U.toast(`已激活完整版 · 授权给 ${res.license.n}`, 'info');
        });
        el.querySelector('#licenseCode')?.addEventListener('input', () => { if (errorEl) errorEl.hidden = true; });
        el.querySelector('[data-license-copy-contact]')?.addEventListener('click', () => {
          const text = [SELLER.channel ? `购买渠道：${SELLER.channel}` : '', SELLER.contact ? `联系方式：${SELLER.contact}` : '', SELLER.buyUrl ? `购买链接：${SELLER.buyUrl}` : ''].filter(Boolean).join('\n') || '购买方式待卖家填写';
          copyText(text, '购买方式已复制');
        });
        el.querySelector('[data-license-copy-code]')?.addEventListener('click', () => {
          try { copyText(localStorage.getItem(LICENSE_KEY) || '', '激活码已复制'); } catch (e) { U.toast('复制失败', 'err'); }
        });
        el.querySelector('[data-license-remove]')?.addEventListener('click', () => {
          U.confirm({
            title: '解除本机授权？',
            message: '解除后本机回到试看版；学习数据仍会保留。请先确认你已保存激活码，之后可随时重新激活。',
            confirmText: '解除授权',
            danger: true,
            onConfirm() {
              close();
              removeLicense();
              U.toast('已解除本机授权，回到试看版', 'info');
            }
          });
        });
      }
    });
    return modal;
  }

  license = readLicense();
  F.access = {
    FREE_TOPICS,
    isLicensed,
    isTrial: () => !isLicensed(),
    licenseInfo,
    canReadTopic,
    isFreeTopic,
    freeTopics,
    nextFreeTopic,
    activate,
    removeLicense,
    refresh,
    trialBarHTML,
    paywallPanelHTML,
    lockedPageHTML,
    openLicenseModal,
    seller: SELLER,
    copyText
  };
})();
