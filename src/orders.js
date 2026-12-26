/* 订单列表：服务端筛选、排序、分页与汇总，导出弹窗走真实 xlsx 导出命令。 */
(function () {
  'use strict';

  UI.mountIcons(document);

  var PAGE_SIZE = 12;
  var state = { q: '', type: '', status: '', conf: '', from: '', to: '', sort: 'openTime', dir: 'desc', page: 1 };
  var pageData = null;
  var allCount = 0;
  var loadSeq = 0;

  var rowsEl = document.getElementById('orderRows');
  var pagerEl = document.getElementById('pager');
  var summaryEl = document.getElementById('summaryStrip');
  var eyebrowEl = document.getElementById('orderEyebrow');

  function price(o, v) {
    if (v == null || v === '') return '0';
    return Number(v).toFixed(Number(o.decimals) || 2);
  }

  function buildQuery() {
    return {
      q: state.q.trim(),
      type: state.type,
      status: state.status,
      confidence: state.conf,
      dateFrom: state.from,
      dateTo: state.to,
      sortBy: state.sort,
      sortDir: state.dir,
      page: state.page,
      pageSize: PAGE_SIZE
    };
  }

  function buildFilter() {
    return {
      q: state.q.trim(),
      type: state.type,
      status: state.status,
      confidence: state.conf,
      dateFrom: state.from,
      dateTo: state.to
    };
  }

  function renderSummary(summary) {
    summaryEl.innerHTML =
      '筛选 <b>' + summary.count + '</b> 笔' +
      '<span class="dot"></span>已成交 <b>' + summary.filled + '</b>' +
      '<span class="dot"></span>已取消 <b>' + summary.cancelled + '</b>' +
      '<span class="dot"></span>净盈亏 <b class="' + UI.pnlClass(summary.netProfit) + '">' + UI.money(summary.netProfit) + '</b>' +
      '<span class="dot"></span>总点数 <b class="' + UI.pnlClass(summary.totalPoints) + '">' + UI.points(summary.totalPoints) + '</b>' +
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

  function renderPager(total, page, pageSize, shown) {
    if (!total) {
      pagerEl.innerHTML = '<span>共 0 笔</span>';
      return;
    }
    var pages = Math.max(1, Math.ceil(total / pageSize));
    var start = (page - 1) * pageSize;
    var nums = '';
    for (var p = 1; p <= pages; p++) {
      if (pages > 7 && p > 2 && p < pages - 1 && Math.abs(p - page) > 1) {
        if (p === 3 || p === pages - 2) nums += '<span class="muted" style="padding:0 2px">…</span>';
        continue;
      }
      nums += '<button type="button" class="pager__btn ' + (p === page ? 'is-active' : '') + '" data-page="' + p + '">' + p + '</button>';
    }
    pagerEl.innerHTML =
      '<span>共 <b class="mono">' + total + '</b> 笔 · 显示 ' + (start + 1) + '–' + (start + shown) + '</span>' +
      '<div class="pager__pages">' +
        '<button type="button" class="pager__btn" data-page="' + (page - 1) + '" ' + (page === 1 ? 'disabled' : '') + ' aria-label="上一页">' + UI.icon('chevron-left') + '</button>' +
        nums +
        '<button type="button" class="pager__btn" data-page="' + (page + 1) + '" ' + (page === pages ? 'disabled' : '') + ' aria-label="下一页">' + UI.icon('chevron-right') + '</button>' +
      '</div>';
  }

  function render() {
    if (!pageData) return;
    var res = pageData;
    var rows = res.items || [];
    renderSummary(res.summary);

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
    renderPager(res.total, res.page, res.pageSize || PAGE_SIZE, rows.length);
    renderSortHeaders();
  }

  function load() {
    var seq = ++loadSeq;
    return Api.listOrders(buildQuery()).then(function (res) {
      if (seq !== loadSeq) return;
      var pages = Math.max(1, Math.ceil(res.total / (res.pageSize || PAGE_SIZE)));
      if (res.total > 0 && res.page > pages) {
        state.page = pages;
        return load();
      }
      pageData = res;
      render();
    }).catch(function (err) {
      if (seq !== loadSeq) return;
      summaryEl.innerHTML = '';
      pagerEl.innerHTML = '';
      rowsEl.innerHTML = '<tr><td colspan="8">' + UI.emptyState('alert-triangle', '订单加载失败', UI.errText(err)) + '</td></tr>';
      UI.mountIcons(rowsEl);
    });
  }

  function refreshAllCount() {
    return Api.listOrders({ page: 1, pageSize: 1 }).then(function (p) {
      allCount = p.summary.count;
      eyebrowEl.textContent = 'TRADE LOG · ' + allCount + ' 笔';
      if (window.Shell && Shell.setCount) Shell.setCount('orders', allCount);
      return allCount;
    }).catch(function () { return allCount; });
  }

  function resetFilters() {
    state.q = ''; state.type = ''; state.status = ''; state.conf = ''; state.from = ''; state.to = ''; state.page = 1;
    document.getElementById('fSearch').value = '';
    document.getElementById('fType').value = '';
    document.getElementById('fStatus').value = '';
    document.getElementById('fConf').value = '';
    document.getElementById('fFrom').value = '';
    document.getElementById('fTo').value = '';
    load();
  }

  document.getElementById('fSearch').addEventListener('input', UI.debounce(function (e) {
    state.q = e.target.value; state.page = 1; load();
  }, 160));
  ['fType', 'fStatus', 'fConf', 'fFrom', 'fTo'].forEach(function (id) {
    document.getElementById(id).addEventListener('change', function (e) {
      var key = { fType: 'type', fStatus: 'status', fConf: 'conf', fFrom: 'from', fTo: 'to' }[id];
      state[key] = e.target.value;
      state.page = 1;
      load();
    });
  });
  document.getElementById('fReset').addEventListener('click', resetFilters);

  document.querySelectorAll('.th-sort').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-sort');
      if (state.sort === key) state.dir = state.dir === 'desc' ? 'asc' : 'desc';
      else { state.sort = key; state.dir = 'desc'; }
      state.page = 1;
      load();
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
    load().then(function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  });

  /* 导出：当前筛选 / 全部订单；示例值取当前筛选第一笔（无则取最新一笔） */
  function openExport(allScopeOnly) {
    var filter = buildFilter();
    var currentExample = (pageData && pageData.items && pageData.items[0]) || null;
    Promise.all([
      refreshAllCount(),
      Api.listOrders({
        q: filter.q, type: filter.type, status: filter.status, confidence: filter.confidence,
        dateFrom: filter.dateFrom, dateTo: filter.dateTo, sortBy: state.sort, sortDir: state.dir,
        page: 1, pageSize: PAGE_SIZE
      }),
      currentExample ? Promise.resolve(null) : Api.listOrders({ page: 1, pageSize: 1, sortBy: 'openTime', sortDir: 'desc' })
    ]).then(function (res) {
      var filtered = res[1];
      var example = currentExample ||
        (filtered.items && filtered.items[0]) ||
        (res[2] && res[2].items && res[2].items[0]) || null;
      if (allScopeOnly) {
        UI.exportModal({
          currentLabel: '全部订单',
          currentCount: allCount,
          requestCurrent: {},
          example: example
        });
        return;
      }
      UI.exportModal({
        currentLabel: '当前筛选',
        currentCount: filtered.summary.count,
        requestCurrent: { filter: filter },
        allLabel: '全部订单',
        allCount: allCount,
        requestAll: {},
        example: example
      });
    }).catch(function (err) {
      UI.toast(UI.errText(err), 'error');
    });
  }

  document.getElementById('exportBtn').addEventListener('click', function () { openExport(false); });

  function boot() {
    var params = new URLSearchParams(location.search);
    var exportNow = params.get('export') === '1';
    return Promise.all([load(), refreshAllCount()]).then(function () {
      if (exportNow) {
        openExport(true);
        try { history.replaceState(null, '', 'orders.html'); } catch (err) { /* file:// 下忽略 */ }
      }
    });
  }

  boot();
})();
