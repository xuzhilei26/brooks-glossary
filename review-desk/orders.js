/* 订单列表：筛选、排序、分页、导出弹窗 */
(function () {
  'use strict';

  UI.mountIcons(document);

  var PAGE_SIZE = 12;
  var all = [];
  var state = { q: '', type: '', status: '', conf: '', from: '', to: '', sort: 'openTime', dir: 'desc', page: 1 };

  var rowsEl = document.getElementById('orderRows');
  var pagerEl = document.getElementById('pager');
  var summaryEl = document.getElementById('summaryStrip');
  var eyebrowEl = document.getElementById('orderEyebrow');

  function price(o, v) {
    if (v == null || v === '') return '0';
    return Number(v).toFixed(Number(o.decimals) || 2);
  }

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var list = all.filter(function (o) {
      if (state.type && o.type !== state.type) return false;
      if (state.status && o.orderStatus !== state.status) return false;
      if (state.conf && o.confidenceLevel !== state.conf) return false;
      var d = String(o.openTime).slice(0, 10);
      if (state.from && d < state.from) return false;
      if (state.to && d > state.to) return false;
      if (q) {
        var hay = [o.symbol, o.comment, o.type, (o.tags || []).join(' '), '#' + o.id].join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    list.sort(function (a, b) {
      var av = a[state.sort], bv = b[state.sort];
      if (state.sort === 'points' || state.sort === 'profit') { av = Number(av); bv = Number(bv); }
      else { av = String(av); bv = String(bv); }
      if (av === bv) return b.id - a.id;
      return (av > bv ? 1 : -1) * (state.dir === 'asc' ? 1 : -1);
    });
    return list;
  }

  function renderSummary(list) {
    var filled = list.filter(function (o) { return o.orderStatus === 'Filled'; }).length;
    var cancelled = list.filter(function (o) { return o.orderStatus === 'Cancelled'; }).length;
    var net = list.reduce(function (s, o) { return s + Number(o.profit || 0); }, 0);
    var pts = list.filter(function (o) { return o.orderStatus === 'Filled'; })
      .reduce(function (s, o) { return s + Number(o.points || 0); }, 0);
    summaryEl.innerHTML =
      '筛选 <b>' + list.length + '</b> 笔' +
      '<span class="dot"></span>已成交 <b>' + filled + '</b>' +
      '<span class="dot"></span>已取消 <b>' + cancelled + '</b>' +
      '<span class="dot"></span>净盈亏 <b class="' + UI.pnlClass(net) + '">' + UI.money(net) + '</b>' +
      '<span class="dot"></span>总点数 <b class="' + UI.pnlClass(pts) + '">' + UI.points(pts) + '</b>' +
      '<span class="dot"></span><span>按' + (state.sort === 'openTime' ? '开仓时间' : state.sort === 'points' ? '点数' : '盈亏') + (state.dir === 'desc' ? '倒序' : '正序') + '</span>';
  }

  function renderSortHeaders() {
    document.querySelectorAll('.th-sort').forEach(function (btn) {
      var key = btn.getAttribute('data-sort');
      var on = state.sort === key;
      var span = btn.querySelector('.i');
      if (span) {
        span.innerHTML = UI.icon(on && state.dir === 'asc' ? 'chevron-up' : 'chevron-down');
        span.style.opacity = on ? '1' : '.4';
      }
    });
  }

  function renderRows(list) {
    var pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (state.page > pages) state.page = pages;
    var start = (state.page - 1) * PAGE_SIZE;
    var rows = list.slice(start, start + PAGE_SIZE);

    if (!rows.length) {
      rowsEl.innerHTML = '<tr><td colspan="8">' +
        UI.emptyState('inbox', '没有匹配的订单', '调整关键词、类型或日期范围，或清除全部筛选。',
          '<button type="button" class="btn btn--secondary btn--sm" data-reset>清除筛选</button>') +
        '</td></tr>';
    } else {
      rowsEl.innerHTML = rows.map(function (o) {
        var shots = (o.screenshots || []).length;
        return '<tr class="is-clickable" data-id="' + o.id + '">' +
          '<td class="mono">' + UI.fmtTime(o.openTime) + '</td>' +
          '<td><div class="cell-main"><div class="hstack" style="gap:6px"><span class="cell-strong">' + UI.esc(o.symbol) + '</span>' + UI.sideBadge(o.type) + '</div><small>#' + o.id + ' · ' + o.lots + ' × ' + o.lotSize + ' · ' + UI.esc(o.displayUnitLabel) + '</small></div></td>' +
          '<td class="mono">' + price(o, o.openPrice) + ' <span class="muted">→</span> ' + price(o, o.closePrice) + '</td>' +
          '<td class="num ' + UI.pnlClass(o.points) + '">' + UI.points(o.points) + '</td>' +
          '<td class="num ' + UI.pnlClass(o.profit) + '">' + UI.money(o.profit) + '</td>' +
          '<td><div class="cell-main">' + UI.statusBadge(o.orderStatus) + '<small class="hstack" style="margin-top:2px;gap:4px">' + UI.confLevel(o.confidenceLevel) + ' 信心</small></div></td>' +
          '<td><span class="shot-count ' + (shots ? 'has' : '') + '"><span class="i i--sm">' + UI.icon('image') + '</span>' + (shots || '—') + '</span></td>' +
          '<td><div class="row-actions">' +
            '<a class="row-link" href="order-detail.html?id=' + o.id + '" aria-label="查看订单 ' + o.id + '">' + UI.i('eye') + '查看</a>' +
            '<a class="row-link" href="order-edit.html?id=' + o.id + '" aria-label="编辑订单 ' + o.id + '">' + UI.i('pencil') + '</a>' +
          '</div></td>' +
        '</tr>';
      }).join('');
    }
    UI.mountIcons(rowsEl);
    renderPager(list.length, pages, start, rows.length);
    renderSortHeaders();
  }

  function renderPager(total, pages, start, shown) {
    if (!total) {
      pagerEl.innerHTML = '<span>共 0 笔</span>';
      return;
    }
    var nums = '';
    for (var p = 1; p <= pages; p++) {
      if (pages > 7 && p > 2 && p < pages - 1 && Math.abs(p - state.page) > 1) {
        if (p === 3 || p === pages - 2) nums += '<span class="muted" style="padding:0 2px">…</span>';
        continue;
      }
      nums += '<button type="button" class="pager__btn ' + (p === state.page ? 'is-active' : '') + '" data-page="' + p + '">' + p + '</button>';
    }
    pagerEl.innerHTML =
      '<span>共 <b class="mono">' + total + '</b> 笔 · 显示 ' + (start + 1) + '–' + (start + shown) + '</span>' +
      '<div class="pager__pages">' +
        '<button type="button" class="pager__btn" data-page="' + (state.page - 1) + '" ' + (state.page === 1 ? 'disabled' : '') + ' aria-label="上一页">' + UI.icon('chevron-left') + '</button>' +
        nums +
        '<button type="button" class="pager__btn" data-page="' + (state.page + 1) + '" ' + (state.page === pages ? 'disabled' : '') + ' aria-label="下一页">' + UI.icon('chevron-right') + '</button>' +
      '</div>';
  }

  function render() {
    var list = filtered();
    renderSummary(list);
    renderRows(list);
  }

  function resetFilters() {
    state.q = ''; state.type = ''; state.status = ''; state.conf = ''; state.from = ''; state.to = ''; state.page = 1;
    document.getElementById('fSearch').value = '';
    document.getElementById('fType').value = '';
    document.getElementById('fStatus').value = '';
    document.getElementById('fConf').value = '';
    document.getElementById('fFrom').value = '';
    document.getElementById('fTo').value = '';
    render();
  }

  document.getElementById('fSearch').addEventListener('input', UI.debounce(function (e) {
    state.q = e.target.value; state.page = 1; render();
  }, 160));
  ['fType', 'fStatus', 'fConf', 'fFrom', 'fTo'].forEach(function (id) {
    document.getElementById(id).addEventListener('change', function (e) {
      var key = { fType: 'type', fStatus: 'status', fConf: 'conf', fFrom: 'from', fTo: 'to' }[id];
      state[key] = e.target.value;
      state.page = 1;
      render();
    });
  });
  document.getElementById('fReset').addEventListener('click', resetFilters);

  document.querySelectorAll('.th-sort').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-sort');
      if (state.sort === key) state.dir = state.dir === 'desc' ? 'asc' : 'desc';
      else { state.sort = key; state.dir = key === 'openTime' ? 'desc' : 'desc'; }
      state.page = 1;
      render();
    });
  });

  rowsEl.addEventListener('click', function (e) {
    var reset = e.target.closest('[data-reset]');
    if (reset) { resetFilters(); return; }
    var a = e.target.closest('a');
    if (a) return;
    var tr = e.target.closest('tr[data-id]');
    if (tr) location.href = 'order-detail.html?id=' + tr.getAttribute('data-id');
  });

  pagerEl.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-page]');
    if (!btn || btn.disabled) return;
    var p = Number(btn.getAttribute('data-page'));
    if (!p || p < 1) return;
    state.page = p;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.getElementById('exportBtn').addEventListener('click', function () {
    UI.exportModal({
      current: filtered(),
      currentLabel: '当前筛选',
      all: all,
      allLabel: '全部订单'
    });
  });

  async function boot() {
    all = await Api.listOrders();
    eyebrowEl.textContent = 'TRADE LOG · ' + all.length + ' 笔';
    render();
    var params = new URLSearchParams(location.search);
    if (params.get('export') === '1') {
      UI.exportModal({ current: all, currentLabel: '全部订单', all: all, allLabel: '全部订单' });
      try { history.replaceState(null, '', 'orders.html'); } catch (err) { /* file:// 下忽略 */ }
    }
  }

  boot().catch(function () {
    rowsEl.innerHTML = '<tr><td colspan="8">' + UI.emptyState('alert-triangle', '订单加载失败', '请刷新页面重试。') + '</td></tr>';
    UI.mountIcons(rowsEl);
  });
})();
