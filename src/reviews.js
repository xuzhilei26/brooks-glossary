/* 每日复盘列表：统计（全量口径）、今日待写提示、搜索、评分筛选、排序。
   列表数据来自 list_reviews（服务端筛选）；统计与「今日待写」由后端实时返回。 */
(function () {
  'use strict';

  UI.mountIcons(document);

  var today = UI.todayStr();
  var state = { q: '', score: '', sort: 'date-desc' };
  var pageData = null;
  var todayHasReview = false;
  var todaySummary = null;
  var loadSeq = 0;
  var listEl = document.getElementById('reviewList');

  document.getElementById('writeTodayBtn').href = 'review-edit.html?new=1&date=' + today;

  function preview(r) {
    var sec = (r.sections || [])[0];
    return sec ? sec.body : '';
  }

  function renderStats() {
    if (!pageData) return;
    var s = pageData.summary;
    document.getElementById('rsCount').innerHTML = s.total + '<small>篇</small>';
    document.getElementById('rsCountMeta').innerHTML = '涉及 <b>' + s.linkedOrderCount + '</b> 笔订单 · <b>' + s.screenshotCount + '</b> 张截图';

    document.getElementById('rsAvg').innerHTML = s.avgScore != null ? s.avgScore.toFixed(1) + '<small>/ 5</small>' : '—';
    document.getElementById('rsAvgMeta').textContent = s.total ? '基于 ' + s.total + ' 篇复盘' : '还没有评分';

    document.getElementById('rsTopTag').textContent = s.topErrorTag || '暂无';
    document.getElementById('rsTopTagMeta').textContent = s.topErrorTag ? '出现 ' + s.topErrorTagCount + ' 次 · 需要重点修正' : '写复盘时勾选错误标签';

    document.getElementById('rsStreak').innerHTML = s.streakDays + '<small>天</small>';
    document.getElementById('rsStreakMeta').textContent = todayHasReview ? '今天已完成，继续保持' : '今天还没写，别断';
  }

  function renderMissing() {
    var box = document.getElementById('missingReview');
    if (todayHasReview) { box.innerHTML = ''; return; }
    var sum = todaySummary || { count: 0, netProfit: 0 };
    box.innerHTML =
      '<div class="missing-review">' +
        '<div class="missing-review__text"><strong>今天还没有复盘</strong>' +
        '<p>' + sum.count + ' 笔订单 · 净盈亏 ' + UI.money(sum.netProfit) + ' · 用 4 个固定小节留下判断依据</p></div>' +
        '<a class="btn btn--primary btn--sm" href="review-edit.html?new=1&date=' + today + '">' + UI.i('pencil') + '写今日复盘</a>' +
      '</div>';
    UI.mountIcons(box);
  }

  function renderList() {
    if (!pageData) return;
    var s = pageData.summary;
    var list = pageData.items || [];
    document.getElementById('rvSummary').innerHTML =
      '共 <b>' + s.total + '</b> 篇' +
      '<span class="dot"></span>当前显示 <b>' + list.length + '</b> 篇' +
      '<span class="dot"></span>平均 <b>' + (s.avgScore != null ? s.avgScore.toFixed(1) : '0') + '</b> 星';

    if (!list.length) {
      listEl.innerHTML = UI.emptyState('calendar', s.total ? '没有匹配的复盘' : '还没有复盘', s.total ? '调整关键词或评分筛选，或清除全部筛选。' : '从今天开始，用 4 个固定小节记录每一笔交易。',
        '<button type="button" class="btn btn--secondary btn--sm" data-reset>清除筛选</button>');
      UI.mountIcons(listEl);
      return;
    }

    listEl.innerHTML = list.map(function (r) {
      var shots = r.screenshots || [];
      var linked = (r.orderIds || []).length;
      var thumbs = shots.slice(0, 2).map(function (s) {
        return '<img data-shot-id="' + s.id + '" alt="' + UI.esc(UI.shotName(s)) + '" loading="lazy">';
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
    UI.hydrateShots(listEl);
  }

  /* 下拉框 value（date-desc / date-asc / score-desc）→ 后端 ReviewQuery.sort 枚举 */
  function sortParam(v) {
    if (v === 'date-asc') return 'dateAsc';
    if (v === 'score-desc') return 'scoreDesc';
    return 'dateDesc';
  }

  function buildQuery() {
    return {
      q: state.q.trim(),
      score: state.score ? Number(state.score) : null,
      sort: sortParam(state.sort)
    };
  }

  function load() {
    var seq = ++loadSeq;
    return Api.listReviews(buildQuery()).then(function (res) {
      if (seq !== loadSeq) return;
      pageData = res;
      renderStats();
      renderList();
    }).catch(function (err) {
      if (seq !== loadSeq) return;
      listEl.innerHTML = UI.emptyState('alert-triangle', '复盘加载失败', UI.errText(err));
      UI.mountIcons(listEl);
    });
  }

  function loadToday() {
    return Promise.all([
      Api.getReviewByDate(today),
      Api.listOrders({ dateFrom: today, dateTo: today, page: 1, pageSize: 1 })
    ]).then(function (res) {
      todayHasReview = !!res[0];
      todaySummary = res[1].summary;
      renderMissing();
      renderStats();
    }).catch(function () {
      renderMissing();
    });
  }

  function reset() {
    state = { q: '', score: '', sort: 'date-desc' };
    document.getElementById('rvSearch').value = '';
    document.getElementById('rvScore').value = '';
    document.getElementById('rvSort').value = 'date-desc';
    load();
  }

  document.getElementById('rvSearch').addEventListener('input', UI.debounce(function (e) {
    state.q = e.target.value;
    load();
  }, 160));
  document.getElementById('rvScore').addEventListener('change', function (e) { state.score = e.target.value; load(); });
  document.getElementById('rvSort').addEventListener('change', function (e) { state.sort = e.target.value; load(); });
  document.getElementById('rvReset').addEventListener('click', reset);
  listEl.addEventListener('click', function (e) {
    if (e.target.closest('[data-reset]')) { e.preventDefault(); reset(); }
  });

  Promise.all([load(), loadToday()]);
})();
