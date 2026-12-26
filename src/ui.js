/* 共享 UI 工具：Lucide 内联图标、格式化、Toast、Modal、确认框、
   图片灯箱、导出弹窗、本地图片压缩读取。无任何外部 CDN 依赖。 */
(function () {
  'use strict';

  var ICONS = {
    'layout-dashboard': '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    'notebook-text': '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h5"/>',
    'calendar-check': '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="m9 16 2 2 4-4"/>',
    'book-open': '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    'download': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    'plus': '<path d="M5 12h14M12 5v14"/>',
    'search': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    'filter': '<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>',
    'x': '<path d="M18 6 6 18M6 6l12 12"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevron-up': '<path d="m18 15-6-6-6 6"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    'arrow-up-right': '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
    'pencil': '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    'trash-2': '<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6M14 11v6"/>',
    'save': '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>',
    'check': '<path d="M20 6 9 17l-5-5"/>',
    'check-circle': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    'alert-triangle': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
    'info': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    'star': '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87L18.18 21 12 17.77 5.82 21 7 14.14 2 9.27l6.91-1.01L12 2z"/>',
    'calendar': '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    'clock': '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    'image': '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    'maximize-2': '<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>',
    'tag': '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
    'hard-drive': '<path d="M22 12H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><path d="M6 16h.01M10 16h.01"/>',
    'upload': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    'palette': '<circle cx="13.5" cy="6.5" r=".6" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".6" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".6" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".6" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
    'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    'eye': '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>',
    'file-spreadsheet': '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M8 13h2M14 13h2M8 17h2M14 17h2"/>',
    'trending-up': '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    'minus': '<path d="M5 12h14"/>',
    'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    'inbox': '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    'external-link': '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    'list-filter': '<path d="M3 6h18M7 12h10M10 18h4"/>',
    'settings': '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.51a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'
  };

  // 正向标签：统计「最常见错误」时排除（与 review-core 保持一致）
  var POSITIVE_TAGS = ['按计划', '耐心', '空仓', 'H2', '趋势恢复'];

  function svgInner(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (ICONS[name] || ICONS.info) + '</svg>';
  }

  function icon(name, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (ICONS[name] || ICONS.info) + '</svg>';
  }

  function i(name, cls) {
    return '<span class="i ' + (cls || '') + '" data-icon="' + name + '"></span>';
  }

  function mountIcons(root) {
    (root || document).querySelectorAll('[data-icon]').forEach(function (el) {
      el.innerHTML = svgInner(el.getAttribute('data-icon'));
    });
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* 后端错误统一为可读文本（Tauri invoke 拒绝时可能是字符串或 Error） */
  function errText(err) {
    if (err == null) return '操作失败，请重试';
    if (typeof err === 'string') return err;
    if (err.message) return err.message;
    return String(err);
  }

  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function todayStr(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function nowStr(d) {
    d = d || new Date();
    return todayStr(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }

  function money(n, sign) {
    n = Number(n) || 0;
    var abs = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (n > 0) return (sign === false ? '' : '+') + '$' + abs;
    if (n < 0) return '-$' + abs;
    return '$0.00';
  }

  function points(n) {
    n = Number(n) || 0;
    var s = Number.isInteger(n) ? String(n) : n.toFixed(2);
    return n > 0 ? '+' + s : s;
  }

  function pnlClass(n) {
    n = Number(n) || 0;
    return n > 0 ? 'pos' : n < 0 ? 'neg' : 'zero';
  }

  function fmtTime(dt) {
    if (!dt) return '—';
    var p = String(dt).split(' ');
    return p[0].slice(5) + ' ' + (p[1] || '').slice(0, 5);
  }

  function fmtFull(dt) { return dt || '—'; }

  function weekday(dateStr) {
    var d = new Date(dateStr + 'T09:00:00');
    return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
  }

  function fmtDateCN(dateStr) {
    var p = String(dateStr).split('-');
    return Number(p[1]) + '月' + Number(p[2]) + '日 · ' + weekday(dateStr);
  }

  function fmtShortCN(dateStr) {
    var p = String(dateStr).split('-');
    return Number(p[1]) + '月' + Number(p[2]) + '日';
  }

  function stars(score, cls) {
    var n = Math.max(0, Math.min(5, Number(score) || 0));
    var html = '<span class="stars ' + (cls || '') + '" aria-label="评分 ' + n + ' / 5">';
    for (var k = 1; k <= 5; k++) {
      html += '<span class="i ' + (k <= n ? '' : 'off') + '">' + icon('star') + '</span>';
    }
    return html + '</span>';
  }

  function statusBadge(status) {
    if (status === 'Filled') return '<span class="badge badge--filled">已成交</span>';
    if (status === 'Cancelled') return '<span class="badge badge--cancelled">已取消</span>';
    if (status === 'None') return '<span class="badge badge--pending">未成交</span>';
    return '<span class="badge badge--cancelled">' + esc(status || '—') + '</span>';
  }

  function sideBadge(type) {
    var t = String(type || '');
    var cls = t.indexOf('BUY') === 0 ? 'side--buy' : t.indexOf('SELL') === 0 ? 'side--sell' : 'side--limit';
    return '<span class="side ' + cls + '">' + esc(t) + '</span>';
  }

  function confLevel(level) {
    var map = { High: 3, Medium: 2, Low: 1, NotSet: 0 };
    var n = map[level] != null ? map[level] : 0;
    var cls = level === 'Low' ? 'conf--low' : level === 'High' ? 'conf--high' : '';
    var label = { High: '高', Medium: '中', Low: '低', NotSet: '未设置' }[level] || '未设置';
    var html = '<span class="conf ' + cls + '" title="信心：' + label + '">';
    for (var k = 1; k <= 3; k++) html += '<i class="' + (k <= n ? 'on' : '') + '"></i>';
    return html + '</span>';
  }

  /* 截图元数据（{id, fileName, originalName, ...}）的展示名 */
  function shotName(s) {
    if (!s) return '截图';
    if (typeof s === 'string') return String(s).split('/').pop();
    return s.originalName || s.fileName || '截图';
  }

  /* 截图数据加载（按 id 缓存 data URL；后端返回 data:image/...;base64,...） */
  var shotUrlCache = {};
  function loadShotUrl(id) {
    var key = String(id);
    if (!shotUrlCache[key]) {
      shotUrlCache[key] = Api.getScreenshotData(Number(id)).then(function (r) { return r.dataUrl; });
    }
    return shotUrlCache[key];
  }

  /* 把 root 内 <img data-shot-id="..."> 的 src 填上；文件缺失时标记 alt */
  function hydrateShots(root) {
    (root || document).querySelectorAll('img[data-shot-id]').forEach(function (img) {
      var id = img.getAttribute('data-shot-id');
      img.removeAttribute('data-shot-id');
      loadShotUrl(id).then(function (url) {
        img.src = url;
        img.classList.add('is-loaded');
      }).catch(function () {
        img.classList.add('is-missing');
        img.setAttribute('alt', '截图文件缺失');
      });
    });
  }

  function exportValue(o, key) {
    o = o || {};
    var v = o[key];
    if (key === 'tags') return (v || []).join(',');
    if (key === 'screenshots') return (v || []).map(function (s) {
      return (s && s.fileName) ? s.fileName : String(s).split('/').pop();
    }).join(',');
    if (key === 'checklist') return (v || []).join('|');
    if (key === 'openedByEA' || key === 'isGhost' || key === 'backadjustment') return v ? 'true' : 'false';
    if (key === 'sl' || key === 'tp') return (v === 0 || v == null || v === '') ? 0 : v;
    if (v == null) return '';
    return v;
  }

  var toastRoot = null;
  function toast(msg, type) {
    if (!toastRoot) {
      toastRoot = document.querySelector('.toast-root');
      if (!toastRoot) {
        toastRoot = document.createElement('div');
        toastRoot.className = 'toast-root';
        document.body.appendChild(toastRoot);
      }
    }
    var el = document.createElement('div');
    el.className = 'toast' + (type === 'error' ? ' toast--error' : '');
    el.innerHTML = i(type === 'error' ? 'alert-triangle' : 'check-circle') + '<span>' + esc(msg) + '</span>';
    toastRoot.appendChild(el);
    mountIcons(el);
    setTimeout(function () {
      el.style.transition = 'opacity .2s ease, transform .2s ease';
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      setTimeout(function () { el.remove(); }, 220);
    }, 3200);
  }

  /* ---------- modal ---------- */
  var escStack = [];
  var lockCount = 0;
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && escStack.length) {
      e.preventDefault();
      escStack[escStack.length - 1]();
    }
  });

  function lockScroll(on) {
    lockCount = Math.max(0, lockCount + (on ? 1 : -1));
    document.body.style.overflow = lockCount ? 'hidden' : '';
  }

  function openModal(opts) {
    opts = opts || {};
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    var size = opts.size === 'lg' ? ' modal--lg' : opts.size === 'md' ? ' modal--md' : '';
    overlay.innerHTML =
      '<div class="modal' + size + '" role="dialog" aria-modal="true" aria-label="' + esc(opts.title || '对话框') + '">' +
        '<div class="modal__head">' +
          '<div><h2 class="modal__title">' + esc(opts.title || '') + '</h2>' +
            (opts.sub ? '<p class="modal__sub">' + esc(opts.sub) + '</p>' : '') +
          '</div>' +
          '<button type="button" class="icon-btn modal__close" data-close aria-label="关闭">' + icon('x') + '</button>' +
        '</div>' +
        '<div class="modal__body"></div>' +
        (opts.footer ? '<div class="modal__foot">' + opts.footer + '</div>' : '') +
      '</div>';
    var body = overlay.querySelector('.modal__body');
    if (typeof opts.body === 'string') body.innerHTML = opts.body;
    else if (opts.body) body.appendChild(opts.body);
    document.body.appendChild(overlay);
    mountIcons(overlay);
    lockScroll(true);

    var closed = false;
    function close() {
      if (closed) return;
      closed = true;
      overlay.remove();
      var idx = escStack.indexOf(close);
      if (idx >= 0) escStack.splice(idx, 1);
      lockScroll(false);
      if (opts.onClose) opts.onClose();
    }
    escStack.push(close);
    overlay.querySelector('[data-close]').addEventListener('click', close);
    overlay.addEventListener('mousedown', function (e) { if (e.target === overlay) close(); });
    return { el: overlay, body: body, close: close };
  }

  function confirm(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var settled = false;
      function finish(v) {
        if (settled) return;
        settled = true;
        resolve(v);
        m.close();
      }
      var m = openModal({
        title: opts.title || '确认操作',
        body: '<p class="confirm-text">' + (opts.message || '') + '</p>',
        footer: '<span class="foot-note">' + esc(opts.note || '此操作不可撤销') + '</span>' +
          '<div class="foot-actions">' +
            '<button type="button" class="btn btn--ghost" data-cancel>取消</button>' +
            '<button type="button" class="btn ' + (opts.danger === false ? 'btn--primary' : 'btn--danger-fill') + '" data-ok>' + esc(opts.confirmText || '确认') + '</button>' +
          '</div>',
        onClose: function () { if (!settled) { settled = true; resolve(false); } }
      });
      m.el.querySelector('[data-cancel]').addEventListener('click', function () { finish(false); });
      m.el.querySelector('[data-ok]').addEventListener('click', function () { finish(true); });
    });
  }

  /* ---------- lightbox（items: [{ src, title, note }]） ---------- */
  function lightbox(items, index) {
    if (!items || !items.length) return;
    items = items.map(function (it) {
      return typeof it === 'string' ? { src: it, title: '截图', note: '' } : it;
    });
    var cur = Math.max(0, Math.min(items.length - 1, index || 0));
    var overlay = document.createElement('div');
    overlay.className = 'lightbox';
    overlay.innerHTML =
      '<div class="lightbox__bar">' +
        '<div class="cap" data-cap></div>' +
        '<button type="button" class="icon-btn lightbox__close" data-close aria-label="关闭大图">' + icon('x') + '</button>' +
      '</div>' +
      '<div class="lightbox__stage">' +
        '<button type="button" class="lightbox__nav prev" data-prev aria-label="上一张">' + icon('chevron-left') + '</button>' +
        '<img alt="K 线截图大图" data-img>' +
        '<button type="button" class="lightbox__nav next" data-next aria-label="下一张">' + icon('chevron-right') + '</button>' +
        '<span class="lightbox__count" data-count></span>' +
      '</div>';
    document.body.appendChild(overlay);
    lockScroll(true);

    var img = overlay.querySelector('[data-img]');
    var cap = overlay.querySelector('[data-cap]');
    var count = overlay.querySelector('[data-count]');
    var prev = overlay.querySelector('[data-prev]');
    var next = overlay.querySelector('[data-next]');

    function render() {
      var it = items[cur];
      img.src = it.src;
      cap.innerHTML = esc(it.title || '截图') +
        (it.note ? '<small>' + esc(it.note) + '</small>' : '');
      count.textContent = items.length > 1 ? (cur + 1) + ' / ' + items.length : '';
      prev.style.display = items.length > 1 ? '' : 'none';
      next.style.display = items.length > 1 ? '' : 'none';
    }
    function close() {
      overlay.remove();
      var idx = escStack.indexOf(close);
      if (idx >= 0) escStack.splice(idx, 1);
      document.removeEventListener('keydown', onKey);
      lockScroll(false);
    }
    function onKey(e) {
      if (e.key === 'ArrowLeft') { cur = (cur - 1 + items.length) % items.length; render(); }
      if (e.key === 'ArrowRight') { cur = (cur + 1) % items.length; render(); }
    }
    prev.addEventListener('click', function () { cur = (cur - 1 + items.length) % items.length; render(); });
    next.addEventListener('click', function () { cur = (cur + 1) % items.length; render(); });
    overlay.querySelector('[data-close]').addEventListener('click', close);
    overlay.addEventListener('mousedown', function (e) { if (e.target === overlay) close(); });
    document.addEventListener('keydown', onKey);
    escStack.push(close);
    render();
    mountIcons(overlay);
  }

  /* ---------- 导出弹窗 ----------
     opts = {
       currentLabel, currentCount, requestCurrent,   // 当前范围（单笔 / 当前筛选）
       allLabel, allCount, requestAll,               // 可选：全部订单
       example,                                      // 用于「示例值」列的一笔订单（可为 null）
       allowExport                                   // false 时仅预览字段（草稿未保存）
     }
     先取 get_export_schema + get_settings，再打开弹窗。 */
  function exportModal(opts) {
    opts = opts || {};
    Promise.all([Api.getExportSchema(), Api.getSettings()]).then(function (res) {
      openExportModal(opts, res[0] || [], res[1] || {});
    }).catch(function (err) {
      toast('导出字段加载失败：' + errText(err), 'error');
    });
  }

  function openExportModal(opts, schema, settings) {
    var currentCount = Number(opts.currentCount || 0);
    var hasAll = !!opts.requestAll;
    var allCount = Number(opts.allCount || 0);
    var hasChoice = hasAll && allCount !== currentCount;
    var scope = currentCount > 0 ? 'current' : (hasAll && allCount > 0 ? 'all' : 'current');
    var accountName = settings.accountName || '账户名';
    var fileTemplate = 'Terminal_' + accountName + '_DD-MM-YYYY_HH-mm.xlsx';
    var example = opts.example || {};
    var allowExport = opts.allowExport !== false;

    var rules = [
      ['表头顺序固定 30 列，不增不减', true],
      ['日期写成文本 <code>YYYY-MM-DD HH:MM:SS</code>', true],
      ['sl / tp 未设置时写 <code>0</code>', true],
      ['布尔值写 <code>true</code> / <code>false</code>', true],
      ['金额与点数保留原始精度', true],
      ['文件名格式 <code>' + esc(fileTemplate) + '</code>', true]
    ];

    var tableRows = schema.map(function (f, idx) {
      return '<tr>' +
        '<td class="col-no">' + (idx + 1) + '</td>' +
        '<td class="col-key">' + esc(f.key) + '</td>' +
        '<td class="col-label">' + esc(f.label) + '</td>' +
        '<td class="col-val">' + esc(exportValue(example, f.key)) + '</td>' +
        '<td class="col-note">' + esc(f.note) + '</td>' +
      '</tr>';
    }).join('');

    var scopeHTML = '';
    if (hasChoice) {
      scopeHTML =
        '<div class="export-scope" role="radiogroup" aria-label="导出范围">' +
          '<label class="scope-option"><input type="radio" name="scope" value="current" ' + (scope === 'current' ? 'checked' : '') + '> ' +
            '<span>' + esc(opts.currentLabel || '当前筛选') + ' <b>' + currentCount + '</b> 笔</span></label>' +
          '<label class="scope-option"><input type="radio" name="scope" value="all" ' + (scope === 'all' ? 'checked' : '') + '> ' +
            '<span>' + esc(opts.allLabel || '全部订单') + ' <b>' + allCount + '</b> 笔</span></label>' +
        '</div>';
    }

    var bodyHTML =
      '<div class="export-file">' + i('file-spreadsheet') +
        '<div><strong>' + esc(fileTemplate) + '</strong>' +
        '<span>' + (hasChoice ? '选择范围后按 30 列模板生成' : '本次导出 ' + (scope === 'all' ? allCount : currentCount) + ' 笔 · 30 列模板') + '</span></div>' +
      '</div>' +
      scopeHTML +
      '<div class="export-rules">' + rules.map(function (r) {
        return '<div class="export-rule">' + i('check') + '<span>' + r[0] + '</span></div>';
      }).join('') + '</div>' +
      '<div class="export-warning">' + i('alert-triangle') +
        '<span><strong>不要改字段名：</strong><code>commision</code> 是模板原始拼写（单 m）；第 7 列是 <code>minDistanceToPrice</code>，不要漏掉。</span>' +
      '</div>' +
      '<div class="export-table-wrap"><table class="export-table">' +
        '<thead><tr><th>#</th><th>列名</th><th>中文</th><th>示例值</th><th>格式说明</th></tr></thead>' +
        '<tbody>' + tableRows + '</tbody>' +
      '</table></div>';

    var m = openModal({
      title: '导出订单 xlsx',
      sub: '表头、顺序、字段格式严格对齐「复盘大师 Online」导出模板',
      size: 'lg',
      body: bodyHTML,
      footer:
        '<span class="foot-note">30 列 · 表头顺序固定 · 同名文件覆盖</span>' +
        '<div class="foot-actions">' +
          '<button type="button" class="btn btn--ghost" data-cancel>取消</button>' +
          '<button type="button" class="btn btn--primary" data-export>' + i('download') + '确认导出</button>' +
        '</div>'
    });
    mountIcons(m.el);

    var exportBtn = m.el.querySelector('[data-export]');
    function activeCount() { return scope === 'all' ? allCount : currentCount; }
    function activeRequest() {
      if (scope === 'all') return opts.requestAll || null;
      return opts.requestCurrent || null;
    }
    function syncLabel() {
      if (!allowExport) {
        exportBtn.disabled = true;
        exportBtn.innerHTML = i('info') + '保存后可导出';
        mountIcons(exportBtn);
        return;
      }
      exportBtn.disabled = activeCount() <= 0;
      exportBtn.innerHTML = i('download') + '确认导出（' + activeCount() + ' 笔）';
      mountIcons(exportBtn);
    }
    m.el.querySelectorAll('input[name="scope"]').forEach(function (r) {
      r.addEventListener('change', function () { scope = r.value; syncLabel(); });
    });
    m.el.querySelector('[data-cancel]').addEventListener('click', m.close);
    syncLabel();

    exportBtn.addEventListener('click', function () {
      var request = activeRequest();
      if (!allowExport || !request) return;
      if (activeCount() <= 0) { toast('没有可导出的订单', 'error'); return; }
      exportBtn.disabled = true;
      exportBtn.innerHTML = '正在生成…';
      Api.exportOrders(request).then(function (res) {
        var warnings = res.warnings || [];
        var warnHTML = warnings.length
          ? '<div class="export-warning" style="margin-top:12px">' + i('alert-triangle') +
              '<span><strong>导出成功，但有 ' + warnings.length + ' 条提醒：</strong><br>' +
              warnings.map(esc).join('<br>') + '</span></div>'
          : '';
        m.body.innerHTML =
          '<div class="export-success">' +
            '<div class="export-success__icon">' + icon('check') + '</div>' +
            '<h3>已生成导出文件</h3>' +
            '<p>' + res.orderCount + ' 笔订单 · 共 ' + res.rowCount + ' 行（含表头与存款行）· 30 列格式校验通过</p>' +
            '<div class="export-file">' + i('file-spreadsheet') +
              '<div><strong>' + esc(res.fileName) + '</strong><span>保存位置：' + esc(res.path) + '</span></div>' +
            '</div>' +
            '<p class="muted" style="font-size:11px">文件已写入系统下载目录（无下载目录时回退到文档目录 / 应用数据目录），同名文件会被覆盖。</p>' +
            warnHTML +
          '</div>';
        var foot = m.el.querySelector('.modal__foot');
        if (foot) {
          foot.innerHTML = '<span class="foot-note">30 列 · 单 sheet Trade History</span>' +
            '<div class="foot-actions"><button type="button" class="btn btn--primary" data-success-close>完成</button></div>';
          foot.querySelector('[data-success-close]').addEventListener('click', m.close);
        }
        mountIcons(m.el);
      }).catch(function (err) {
        exportBtn.disabled = false;
        syncLabel();
        toast(errText(err), 'error');
      });
    });
  }

  /* ---------- 图片读取（压缩到 ≤1400×900 的 JPEG data URL，返回尺寸） ---------- */
  function readImage(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) { reject(new Error('请选择图片文件')); return; }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('图片读取失败')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('图片解析失败')); };
        img.onload = function () {
          var maxW = 1400, maxH = 900;
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          var scale = Math.min(1, maxW / w, maxH / h);
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
          try {
            var c = document.createElement('canvas');
            c.width = w; c.height = h;
            c.getContext('2d').drawImage(img, 0, 0, w, h);
            resolve({ dataUrl: c.toDataURL('image/jpeg', 0.76), width: w, height: h });
          } catch (err) {
            resolve({ dataUrl: reader.result, width: w, height: h });
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function emptyState(iconName, title, text, action) {
    return '<div class="empty">' +
      '<div class="empty__icon">' + icon(iconName) + '</div>' +
      '<p class="empty__title">' + esc(title) + '</p>' +
      '<p class="empty__text">' + esc(text || '') + '</p>' +
      (action || '') +
    '</div>';
  }

  function debounce(fn, ms) {
    var t;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, ms || 180);
    };
  }

  window.UI = {
    ICONS: ICONS,
    POSITIVE_TAGS: POSITIVE_TAGS,
    icon: icon,
    i: i,
    mountIcons: mountIcons,
    esc: esc,
    errText: errText,
    todayStr: todayStr,
    nowStr: nowStr,
    money: money,
    points: points,
    pnlClass: pnlClass,
    fmtTime: fmtTime,
    fmtFull: fmtFull,
    weekday: weekday,
    fmtDateCN: fmtDateCN,
    fmtShortCN: fmtShortCN,
    stars: stars,
    statusBadge: statusBadge,
    sideBadge: sideBadge,
    confLevel: confLevel,
    shotName: shotName,
    loadShotUrl: loadShotUrl,
    hydrateShots: hydrateShots,
    exportValue: exportValue,
    toast: toast,
    openModal: openModal,
    confirm: confirm,
    lightbox: lightbox,
    exportModal: exportModal,
    readImage: readImage,
    emptyState: emptyState,
    debounce: debounce
  };
})();
