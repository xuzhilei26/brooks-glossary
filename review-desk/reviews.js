/* 每日复盘列表：统计、今日待写提示、搜索、评分筛选 */
(function () {
  'use strict';

  UI.mountIcons(document);

  var allReviews = [];
  var allOrders = [];
  var state = { q: '', score: '', sort: 'date-desc' };
  var listEl = document.getElementById('reviewList');
  var today = MOCK.today;

  function sum(list, key) { return list.reduce(function (s, o) { return s + Number(o[key] || 0); }, 0); }
  function preview(r) {
    var sec = (r.sections || [])[0];
    return sec ? sec.body : '';
  }

  function renderStats() {
    var count = allReviews.length;
    var avg = count ? allReviews.reduce(function (s, r) { return s + Number(r.score || 0); }, 0) / count : 0;
    document.getElementById('rsCount').innerHTML = count + '<small>篇</small>';
    document.getElementById('rsCountMeta').innerHTML = '涉及 <b>' + uniqueOrderIds().length + '</b> 笔订单 · <b>' + allReviews.reduce(function (s, r) { return s + (r.screenshots || []).length; }, 0) + '</b> 张截图';

    document.getElementById('rsAvg').innerHTML = avg ? avg.toFixed(1) + '<small>/ 5</small>' : '—';
    document.getElementById('rsAvgMeta').textContent = count ? '基于 ' + count + ' 篇复盘' : '还没有评分';

    var positive = ['按计划', '耐心', '空仓', 'H2'];
    var counts = {};
    allReviews.forEach(function (r) {
      (r.tags || []).forEach(function (t) {
        if (positive.indexOf(t) >= 0) return;
        counts[t] = (counts[t] || 0) + 1;
      });
    });
    var top = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0];
    document.getElementById('rsTopTag').textContent = top || '暂无';
    document.getElementById('rsTopTagMeta').textContent = top ? '出现 ' + counts[top] + ' 次 · 需要重点修正' : '写复盘时勾选错误标签';

    // 连续复盘：从今天（未写则从昨天）向前数
    var dates = {};
    allReviews.forEach(function (r) { dates[r.date] = true; });
    var d = new Date(today + 'T09:00:00');
    if (!dates[today]) d.setDate(d.getDate() - 1);
    var streak = 0;
    for (;;) {
      var key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (!dates[key]) break;
      streak++;
      d.setDate(d.getDate() - 1);
    }
    document.getElementById('rsStreak').innerHTML = streak + '<small>天</small>';
    document.getElementById('rsStreakMeta').textContent = dates[today] ? '今天已完成，继续保持' : '今天还没写，别断';
  }

  function uniqueOrderIds() {
    var seen = {};
    allReviews.forEach(function (r) { (r.orderIds || []).forEach(function (id) { seen[id] = true; }); });
    return Object.keys(seen);
  }

  function renderMissing() {
    var box = document.getElementById('missingReview');
    var rev = allReviews.find(function (r) { return r.date === today; });
    if (rev) { box.innerHTML = ''; return; }
    var todayOrders = allOrders.filter(function (o) { return String(o.openTime).slice(0, 10) === today; });
    var pnl = sum(todayOrders, 'profit');
    box.innerHTML =
      '<div class="missing-review">' +
        '<div class="missing-review__text"><strong>今天还没有复盘</strong>' +
        '<p>' + todayOrders.length + ' 笔订单 · 净盈亏 ' + UI.money(pnl) + ' · 用 4 个固定小节留下判断依据</p></div>' +
        '<a class="btn btn--primary btn--sm" href="review-edit.html?new=1&date=' + today + '">' + UI.i('pencil') + '写今日复盘</a>' +
      '</div>';
    UI.mountIcons(box);
  }

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var list = allReviews.filter(function (r) {
      if (state.score && String(r.score) !== state.score) return false;
      if (!q) return true;
      var hay = [r.title, (r.tags || []).join(' '), (r.sections || []).map(function (s) { return s.body; }).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
    if (state.sort === 'date-asc') list.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    else if (state.sort === 'score-desc') list.sort(function (a, b) { return b.score - a.score || (a.date < b.date ? 1 : -1); });
    else list.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    return list;
  }

  function renderList() {
    var list = filtered();
    document.getElementById('rvSummary').innerHTML =
      '共 <b>' + allReviews.length + '</b> 篇' +
      '<span class="dot"></span>当前显示 <b>' + list.length + '</b> 篇' +
      '<span class="dot"></span>平均 <b>' + (allReviews.length ? (allReviews.reduce(function (s, r) { return s + Number(r.score); }, 0) / allReviews.length).toFixed(1) : '0') + '</b> 星';

    if (!list.length) {
      listEl.innerHTML = UI.emptyState('calendar', '没有匹配的复盘', '调整关键词或评分筛选，或清除全部筛选。',
        '<button type="button" class="btn btn--secondary btn--sm" data-reset>清除筛选</button>');
      UI.mountIcons(listEl);
      return;
    }

    listEl.innerHTML = list.map(function (r) {
      var shots = r.screenshots || [];
      var linked = (r.orderIds || []).length;
      var thumbs = shots.slice(0, 2).map(function (s) {
        return '<img src="' + UI.esc(s) + '" alt="复盘截图" loading="lazy">';
      }).join('');
      return '<a class="card review-card" href="review-detail.html?id=' + encodeURIComponent(r.id) + '">' +
        '<div class="review-date"><strong>' + Number(r.date.slice(8, 10)) + '</strong><span>' + Number(r.date.slice(5, 7)) + '月 · ' + UI.weekday(r.date) + '</span></div>' +
        '<div class="review-main">' +
          '<div class="review-meta">' + UI.stars(r.score) +
            '<span class="sep"></span><span>' + linked + ' 笔订单</span>' +
            '<span class="sep"></span><span>' + shots.length + ' 张截图</span>' +
            (r.updatedAt ? '<span class="sep"></span><span>更新 ' + UI.esc(r.updatedAt.slice(11, 16)) + '</span>' : '') +
          '</div>' +
          '<h2 class="review-title">' + UI.esc(r.title) + '</h2>' +
          '<p class="review-excerpt">' + UI.esc(preview(r)) + '</p>' +
          '<div class="tag-row review-tags">' + (r.tags || []).map(function (t) { return '<span class="tag">' + UI.esc(t) + '</span>'; }).join('') + '</div>' +
        '</div>' +
        '<div class="review-side">' +
          (thumbs ? '<div class="review-shots">' + thumbs + '</div>' : '') +
          '<span class="i review-arrow">' + UI.icon('chevron-right') + '</span>' +
        '</div>' +
      '</a>';
    }).join('');
    UI.mountIcons(listEl);
  }

  function reset() {
    state = { q: '', score: '', sort: 'date-desc' };
    document.getElementById('rvSearch').value = '';
    document.getElementById('rvScore').value = '';
    document.getElementById('rvSort').value = 'date-desc';
    renderList();
  }

  document.getElementById('rvSearch').addEventListener('input', UI.debounce(function (e) {
    state.q = e.target.value;
    renderList();
  }, 160));
  document.getElementById('rvScore').addEventListener('change', function (e) { state.score = e.target.value; renderList(); });
  document.getElementById('rvSort').addEventListener('change', function (e) { state.sort = e.target.value; renderList(); });
  document.getElementById('rvReset').addEventListener('click', reset);
  listEl.addEventListener('click', function (e) {
    if (e.target.closest('[data-reset]')) { e.preventDefault(); reset(); }
  });

  Promise.all([Api.listReviews(), Api.listOrders()]).then(function (res) {
    allReviews = res[0];
    allOrders = res[1];
    renderStats();
    renderMissing();
    renderList();
  }).catch(function () {
    listEl.innerHTML = UI.emptyState('alert-triangle', '复盘加载失败', '请刷新页面重试。');
    UI.mountIcons(listEl);
  });
})();
