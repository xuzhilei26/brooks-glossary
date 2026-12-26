/* 共享 App Shell：侧边栏 + 顶栏。每页只需 <div id="nav-mount"></div>
   与 <div id="topbar-mount"></div>，在页面脚本之前同步注入一次；
   账户信息与侧边栏计数随后由后端异步填充（Shell.ready）。 */
(function () {
  'use strict';

  if (document.querySelector('.app-nav')) return;

  var page = document.body.dataset.page || 'home';
  var title = document.body.dataset.title || '概览';
  var settings = null;

  var logo =
    '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
      '<path d="M5 4v3M8 3v5M11 5v4M14 2v6M17 4v4" stroke="#e6a37b" stroke-width="1.6" stroke-linecap="round"/>' +
      '<rect x="4" y="8" width="2.6" height="7" rx=".6" fill="#e6a37b"/>' +
      '<rect x="7" y="7" width="2.6" height="9" rx=".6" fill="#f0d9bd"/>' +
      '<rect x="10" y="9" width="2.6" height="6" rx=".6" fill="#8fbfa9"/>' +
      '<rect x="13" y="6" width="2.6" height="11" rx=".6" fill="#f0d9bd"/>' +
      '<rect x="16" y="8" width="2.6" height="7" rx=".6" fill="#8fbfa9"/>' +
      '<path d="M3 20h18" stroke="#8a7a63" stroke-width="1.2" stroke-linecap="round"/>' +
    '</svg>';

  function navItem(key, icon, label, href, badge) {
    return '<a href="' + href + '" data-nav="' + key + '">' +
      '<span class="i" data-icon="' + icon + '"></span><span>' + label + '</span>' +
      (badge ? '<b class="nav-badge" data-count="' + key + '">' + badge + '</b>' : '') +
      '</a>';
  }

  var navMount = document.getElementById('nav-mount');
  if (navMount) {
    navMount.outerHTML =
      '<aside class="app-nav" aria-label="主导航">' +
        '<a class="brand" href="index.html" aria-label="复盘 Review Desk 首页">' +
          '<span class="brand__mark">' + logo + '</span>' +
          '<span class="brand__text"><strong>复盘</strong><em>REVIEW DESK</em></span>' +
        '</a>' +
        '<p class="nav-label">工作台</p>' +
        '<nav class="nav">' +
          navItem('home', 'layout-dashboard', '概览', 'index.html') +
          navItem('orders', 'notebook-text', '订单记录', 'orders.html', '…') +
          navItem('reviews', 'calendar-check', '每日复盘', 'reviews.html') +
          navItem('glossary', 'book-open', '术语管理', 'glossary.html', '…') +
        '</nav>' +
        '<p class="nav-label">数据</p>' +
        '<nav class="nav">' +
          navItem('export', 'download', '导出订单 xlsx', 'orders.html?export=1') +
        '</nav>' +
        '<div class="nav-foot">' +
          '<div class="acct" id="acctBox" role="button" tabindex="0" title="点击编辑账户名称与初始资金" style="cursor:pointer">' +
            '<span class="acct__dot" aria-hidden="true"></span>' +
            '<div><strong id="acctName">—</strong><span id="acctDeposit">初始资金 —</span></div>' +
            '<span class="i" data-icon="pencil" style="margin-left:auto;opacity:.55"></span>' +
          '</div>' +
          '<p class="nav-meta"><span class="i" data-icon="hard-drive"></span> 本地离线存储 · 自动保存</p>' +
        '</div>' +
      '</aside>';
  }

  var now = new Date();
  var week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  var todayText = now.getFullYear() + '年' + (now.getMonth() + 1) + '月' + now.getDate() + '日 · ' + week[now.getDay()];

  var topMount = document.getElementById('topbar-mount');
  if (topMount) {
    topMount.outerHTML =
      '<header class="topbar">' +
        '<div class="crumb"><span>复盘</span><i>/</i><strong>' + title + '</strong></div>' +
        '<div class="topbar__right">' +
          '<span class="today"><span class="i" data-icon="calendar"></span>' + todayText + '</span>' +
          '<a class="btn btn--primary btn--sm" href="order-edit.html?new=1">' +
            '<span class="i" data-icon="plus"></span>记录一笔</a>' +
        '</div>' +
      '</header>';
  }

  // 唯一 active 规则：data-nav 与 body[data-page] 一致
  document.querySelectorAll('.app-nav a[data-nav]').forEach(function (a) {
    a.classList.toggle('is-active', a.getAttribute('data-nav') === page);
    if (a.getAttribute('data-nav') === page) a.setAttribute('aria-current', 'page');
  });

  UI.mountIcons(document);

  function renderAccount(s) {
    settings = s;
    var nameEl = document.getElementById('acctName');
    var depEl = document.getElementById('acctDeposit');
    if (nameEl) nameEl.textContent = s.accountName || '—';
    if (depEl) {
      var dep = Number(s.initialDeposit) || 0;
      depEl.textContent = '初始资金 $' + dep.toLocaleString('en-US', { maximumFractionDigits: 2 });
    }
  }

  function setCount(key, n) {
    var el = document.querySelector('.nav-badge[data-count="' + key + '"]');
    if (el) el.textContent = String(n);
  }

  /* 账户名称 / 初始资金的最小编辑入口 */
  function openSettings() {
    var s = settings || { accountName: '', initialDeposit: 10000, currency: 'USD' };
    var m = UI.openModal({
      title: '账户信息',
      sub: '账户名称用于导出文件名，初始资金写入导出文件存款行',
      size: 'md',
      body:
        '<div class="form-grid">' +
          '<div class="field">' +
            '<label for="setAcctName">账户名称</label>' +
            '<input class="input" id="setAcctName" type="text" maxlength="40" value="' + UI.esc(s.accountName || '') + '">' +
          '</div>' +
          '<div class="field">' +
            '<label for="setDeposit">初始资金</label>' +
            '<input class="input" id="setDeposit" type="number" step="0.01" min="0" value="' + (Number(s.initialDeposit) || 0) + '">' +
            '<span class="hint">默认 10000；存款行 profit = 初始资金</span>' +
          '</div>' +
        '</div>' +
        '<p class="muted" style="font-size:11px;margin-top:10px">文件名格式：<code>Terminal_&lt;账户名&gt;_DD-MM-YYYY_HH-mm.xlsx</code>；非法文件名字符会替换为 <code>_</code>。</p>',
      footer:
        '<span class="foot-note">仅保存在本地数据库</span>' +
        '<div class="foot-actions">' +
          '<button type="button" class="btn btn--ghost" data-cancel>取消</button>' +
          '<button type="button" class="btn btn--primary" data-save>保存</button>' +
        '</div>'
    });
    var nameInput = m.el.querySelector('#setAcctName');
    var depInput = m.el.querySelector('#setDeposit');
    var saveBtn = m.el.querySelector('[data-save]');
    m.el.querySelector('[data-cancel]').addEventListener('click', m.close);
    function submit() {
      var name = nameInput.value.trim();
      var dep = Number(depInput.value);
      if (!name) { UI.toast('账户名称不能为空', 'error'); nameInput.focus(); return; }
      if (depInput.value.trim() === '' || !isFinite(dep) || dep < 0) { UI.toast('初始资金应为不小于 0 的数字', 'error'); depInput.focus(); return; }
      saveBtn.disabled = true;
      Api.updateSettings({ accountName: name, initialDeposit: dep, currency: s.currency || 'USD' }).then(function (saved) {
        renderAccount(saved);
        m.close();
        UI.toast('账户信息已更新');
      }).catch(function (err) {
        saveBtn.disabled = false;
        UI.toast(UI.errText(err), 'error');
      });
    }
    saveBtn.addEventListener('click', submit);
    m.el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.target === nameInput || e.target === depInput)) {
        e.preventDefault();
        submit();
      }
    });
    nameInput.focus();
  }

  var acctBox = document.getElementById('acctBox');
  if (acctBox) {
    acctBox.addEventListener('click', openSettings);
    acctBox.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSettings(); }
    });
  }

  var ready = Promise.all([
    Api.getSettings().then(renderAccount).catch(function () {}),
    Api.listOrders({ page: 1, pageSize: 1 }).then(function (p) {
      if (p && p.summary) setCount('orders', p.summary.count);
    }).catch(function () {}),
    Api.getGlossary().then(function (g) { setCount('glossary', g.total); }).catch(function () {})
  ]);

  window.Shell = {
    ready: ready,
    setCount: setCount,
    renderAccount: renderAccount,
    openSettings: openSettings,
    settings: function () { return settings; }
  };
})();
