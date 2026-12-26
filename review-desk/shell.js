/* 共享 App Shell：侧边栏 + 顶栏。每页只需 <div id="nav-mount"></div>
   与 <div id="topbar-mount"></div>，在页面脚本之前同步注入一次。 */
(function () {
  'use strict';

  if (document.querySelector('.app-nav')) return;

  var page = document.body.dataset.page || 'home';
  var title = document.body.dataset.title || '概览';
  var counts = Store.counts();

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
          navItem('orders', 'notebook-text', '订单记录', 'orders.html', counts.orders) +
          navItem('reviews', 'calendar-check', '每日复盘', 'reviews.html') +
          navItem('glossary', 'book-open', '术语管理', 'glossary.html', counts.terms) +
        '</nav>' +
        '<p class="nav-label">数据</p>' +
        '<nav class="nav">' +
          navItem('export', 'download', '导出订单 xlsx', 'orders.html?export=1') +
        '</nav>' +
        '<div class="nav-foot">' +
          '<div class="acct">' +
            '<span class="acct__dot" aria-hidden="true"></span>' +
            '<div><strong>' + MOCK.account.name + '</strong><span>初始资金 $' + MOCK.account.initial.toLocaleString('en-US') + '</span></div>' +
          '</div>' +
          '<p class="nav-meta"><span class="i" data-icon="hard-drive"></span> 本地离线存储 · 自动保存</p>' +
        '</div>' +
      '</aside>';
  }

  var d = new Date(MOCK.today + 'T09:00:00');
  var week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  var todayText = d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 · ' + week[d.getDay()];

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
})();
