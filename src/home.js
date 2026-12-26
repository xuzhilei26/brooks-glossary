/* 概览：今日指标、今日复盘入口、本周节奏、错误标签、最近订单、术语速查。
   数据来自 list_orders（今日 / 本周 / 最近）、list_reviews（全量）、get_glossary。 */
(function () {
  'use strict';

  UI.mountIcons(document);

  var today = UI.todayStr();
  var todayDate = new Date(today + 'T09:00:00');

  function iso(d) {
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function addDays(str, n) {
    var d = new Date(str + 'T09:00:00');
    d.setDate(d.getDate() + n);
    return iso(d);
  }
  function isoWeek(d) {
    var date = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var dayNum = date.getDay() || 7;
    date.setDate(date.getDate() + 4 - dayNum);
    var yearStart = new Date(date.getFullYear(), 0, 1);
    return Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
  }

  document.getElementById('homeEyebrow').textContent =
    todayDate.getFullYear() + '年' + (todayDate.getMonth() + 1) + '月' + todayDate.getDate() + '日 · ' +
    UI.weekday(today) + ' · 第 ' + isoWeek(todayDate) + ' 周';

  var monday = addDays(today, -((todayDate.getDay() + 6) % 7));
  var sunday = addDays(monday, 6);
  var weekDays = [];
  for (var k = 0; k < 7; k++) weekDays.push(addDays(monday, k));
  document.getElementById('weekRangeSub').textContent =
    Number(monday.slice(5, 7)) + '月' + Number(monday.slice(8, 10)) + '日 – ' +
    Number(sunday.slice(5, 7)) + '月' + Number(sunday.slice(8, 10)) + '日';

  Promise.all([
    Api.listOrders({ page: 1, pageSize: 6, sortBy: 'openTime', sortDir: 'desc' }),
    Api.listOrders({ dateFrom: today, dateTo: today, page: 1, pageSize: 1 }),
    Api.listOrders({ dateFrom: monday, dateTo: sunday, page: 1, pageSize: 200, sortBy: 'openTime', sortDir: 'asc' }),
    Api.listReviews({ sort: 'dateDesc' }),
    Api.getGlossary()
  ]).then(function (res) {
    var recentOrders = res[0].items || [];
    var todaySummary = res[1].summary;
    var weekOrders = res[2].items || [];
    var reviews = res[3].items || [];
    var glossary = res[4];
    var terms = glossary.entries || [];

    var todayReview = reviews.find(function (r) { return r.date === today; }) || null;
    var latestReview = reviews.filter(function (r) { return r.date < today; })[0] || reviews[0] || null;

    document.getElementById('homeSub').textContent =
      todaySummary.count + ' 笔订单 · ' + (todayReview ? '今日复盘已完成' : '1 篇复盘待写') + ' · ' + glossary.total + ' 条术语随时可查';

    // metrics（今日口径：净盈亏 = 全状态 profit 之和；总点数 = 仅 Filled）
    document.getElementById('mTodayOrders').innerHTML = todaySummary.count + '<small>笔</small>';
    document.getElementById('mTodayOrdersMeta').innerHTML = '已成交 <b>' + todaySummary.filled + '</b> · 已取消 <b>' + todaySummary.cancelled + '</b>';
    document.getElementById('mTodayPnl').innerHTML = '<span class="' + UI.pnlClass(todaySummary.netProfit) + '">' + UI.money(todaySummary.netProfit) + '</span>';
    document.getElementById('mTodayPnlMeta').innerHTML = '点数 <b class="' + UI.pnlClass(todaySummary.totalPoints) + '">' + UI.points(todaySummary.totalPoints) + '</b> · 按模板记录';

    var weekReviews = reviews.filter(function (r) { return weekDays.indexOf(r.date) >= 0; });
    document.getElementById('mWeekReviews').innerHTML = weekReviews.length + '<small>天</small>';
    document.getElementById('mWeekReviewsMeta').innerHTML = todayReview ? '今日已写 · 继续记录' : '今日待写 · 已连续 ' + res[3].summary.streakDays + ' 天';
    document.getElementById('mTerms').innerHTML = glossary.total + '<small>条</small>';
    document.getElementById('mTermsMeta').innerHTML = glossary.categories.length + ' 个主题 · ' + glossary.sections.length + ' 个字母分组';

    // today review card
    var badge = document.getElementById('todayBadge');
    var body = document.getElementById('todayBody');
    document.getElementById('todayCardSub').textContent = UI.fmtDateCN(today);
    if (todayReview) {
      badge.className = 'badge badge--filled';
      badge.textContent = '已写';
      body.innerHTML =
        '<div class="today-head"><div>' + UI.stars(todayReview.score, 'stars--lg') +
          '<p class="review-title" style="margin-top:6px">' + UI.esc(todayReview.title) + '</p></div>' +
          '<span class="pill-note">' + UI.i('clock') + '更新于 ' + UI.esc((todayReview.updatedAt || '').slice(11, 16)) + '</span>' +
        '</div>' +
        '<p class="review-excerpt" style="font-size:12.5px;-webkit-line-clamp:3">' + UI.esc(((todayReview.sections || [])[0] || {}).body || '') + '</p>' +
        '<div class="tag-row">' + (todayReview.tags || []).map(function (t) { return '<span class="tag">' + UI.esc(t) + '</span>'; }).join('') + '</div>' +
        '<div class="today-actions">' +
          '<a class="btn btn--primary" href="review-edit.html?id=' + encodeURIComponent(todayReview.id) + '">' + UI.i('pencil') + '编辑今日复盘</a>' +
          '<a class="btn btn--ghost" href="review-detail.html?id=' + encodeURIComponent(todayReview.id) + '">查看完整复盘</a>' +
        '</div>';
    } else {
      badge.className = 'badge badge--draft';
      badge.textContent = '待写';
      var quote = latestReview ?
        '<div class="yesterday-quote">' +
          '<div class="qhead">' + UI.i('book-open') + '上一篇 · ' + UI.esc(UI.fmtDateCN(latestReview.date)) + ' ' + UI.stars(latestReview.score) + '</div>' +
          '<strong>' + UI.esc(latestReview.title) + '</strong><br>' +
          UI.esc((((latestReview.sections || [])[0] || {}).body || '').slice(0, 92)) + '…' +
          ' <a class="section-link" href="review-detail.html?id=' + encodeURIComponent(latestReview.id) + '">查看</a>' +
        '</div>' : '';
      body.innerHTML =
        '<div class="today-prompts">' +
          '<div class="prompt"><b>01</b><div><strong>今天最值得记的一笔？</strong> 是计划内的 H2，还是又一次追单？写下入场理由。</div></div>' +
          '<div class="prompt"><b>02</b><div><strong>哪一笔最不该做？</strong> 标出错误标签，并写清楚当时的情绪和触发点。</div></div>' +
          '<div class="prompt"><b>03</b><div><strong>明天只改一件事？</strong> 给下一个交易日留一条可执行的规则。</div></div>' +
        '</div>' +
        quote +
        '<div class="today-actions">' +
          '<a class="btn btn--primary" href="review-edit.html?new=1&amp;date=' + today + '">' + UI.i('pencil') + '写今日复盘</a>' +
          '<a class="btn btn--ghost" href="reviews.html">查看全部复盘</a>' +
          '<span class="muted" style="font-size:10.5px">约 5 分钟 · 4 个固定小节</span>' +
        '</div>';
    }
    UI.mountIcons(body);

    // week rhythm（本周订单按天计数）
    var weekList = document.getElementById('weekList');
    weekList.innerHTML = weekDays.map(function (d) {
      var rev = reviews.find(function (r) { return r.date === d; });
      var cnt = weekOrders.filter(function (o) { return String(o.openTime).slice(0, 10) === d; }).length;
      var isFuture = d > today;
      var isToday = d === today;
      var status, dot;
      if (rev) { status = '已复盘 · ' + rev.score + ' 星'; dot = 'ok'; }
      else if (isToday) { status = '待复盘' + (cnt ? ' · 今日 ' + cnt + ' 笔' : ''); dot = 'todo'; }
      else if (isFuture) { status = '—'; dot = ''; }
      else { status = cnt ? cnt + ' 笔单 · 未复盘' : '未记录'; dot = ''; }
      var href = rev ? 'review-detail.html?id=' + encodeURIComponent(rev.id)
        : (!isFuture ? 'review-edit.html?new=1&date=' + d : '');
      var inner =
        '<span class="week-day"><b>' + Number(d.slice(5, 7)) + '/' + Number(d.slice(8, 10)) + '</b>' + UI.weekday(d) + '</span>' +
        '<span class="week-status"><span class="dot ' + dot + '"></span>' + status + '</span>' +
        (rev ? UI.stars(rev.score) : '') +
        (href ? '<span class="i" style="color:var(--ink-4)">' + UI.icon('arrow-up-right') + '</span>' : '<span style="width:15px"></span>');
      return href ? '<a class="week-row" href="' + href + '" aria-label="' + (rev ? '查看复盘' : '补写复盘') + '">' + inner + '</a>' : '<div class="week-row">' + inner + '</div>';
    }).join('');
    UI.mountIcons(weekList);

    // error tags（排除正向标签）
    var counts = {};
    reviews.forEach(function (r) {
      (r.tags || []).forEach(function (t) {
        if (UI.POSITIVE_TAGS.indexOf(t) >= 0) return;
        counts[t] = (counts[t] || 0) + 1;
      });
    });
    var tagArr = Object.keys(counts).sort(function (a, b) {
      return counts[b] - counts[a] || a.localeCompare(b, 'zh');
    });
    document.getElementById('tagCardSub').textContent = '来自 ' + reviews.length + ' 篇已写复盘';
    document.getElementById('tagCloud').innerHTML = tagArr.length ? tagArr.map(function (t) {
      return '<span class="tag tag--rust">' + UI.esc(t) + ' <b>' + counts[t] + '</b></span>';
    }).join('') : '<span class="muted" style="font-size:11px">还没有错误标签</span>';

    // recent orders（按开仓时间倒序，前 6 笔）
    document.getElementById('recentList').innerHTML = recentOrders.length ? recentOrders.map(function (o) {
      return '<a class="recent-row" href="order-detail.html?id=' + o.id + '">' +
        '<span class="recent-time">' + UI.fmtTime(o.openTime) + '</span>' +
        '<span class="recent-title">' + UI.sideBadge(o.type) + '<strong>' + UI.esc(o.symbol) + '</strong>' +
          '<small>#' + o.id + ' · ' + UI.points(o.points) + ' 点</small></span>' +
        '<span class="recent-pnl ' + UI.pnlClass(o.profit) + '">' + UI.money(o.profit) + '</span>' +
        '<span>' + UI.statusBadge(o.orderStatus) + '</span>' +
        '<span class="i">' + UI.icon('chevron-right') + '</span>' +
      '</a>';
    }).join('') : '<p class="muted" style="font-size:12px;padding:12px 2px">还没有订单。<a class="section-link" href="order-edit.html?new=1">记录第一笔</a></p>';
    UI.mountIcons(document.getElementById('recentList'));

    // term peek
    var pick = ['H2', 'ii', 'BO', 'FT'];
    var chosen = pick.map(function (a) { return terms.find(function (t) { return t.abbr === a; }); }).filter(Boolean);
    if (chosen.length < 4) {
      chosen = chosen.concat(terms.filter(function (t) { return chosen.indexOf(t) < 0; }).slice(0, 4 - chosen.length));
    }
    document.getElementById('termPeekSub').textContent = glossary.total + ' 条 · 颜色为每条术语单独设置';
    document.getElementById('termPeek').innerHTML = chosen.length ? chosen.map(function (t) {
      return '<a class="term-peek-row" href="glossary.html?term=' + encodeURIComponent(t.id) + '">' +
        '<span class="term-peek-abbr" style="color:' + UI.esc(t.color) + '">' + UI.esc(t.abbr) + '</span>' +
        '<span class="term-peek-zh">' + UI.esc(t.zh) + '</span>' +
      '</a>';
    }).join('') : '<p class="muted" style="font-size:12px;padding:12px 2px">词库为空，去<a class="section-link" href="glossary.html">术语管理</a>添加。</p>';
  }).catch(function (err) {
    document.getElementById('homeSub').textContent = '数据加载失败：' + UI.errText(err);
    document.getElementById('todayBody').innerHTML = UI.emptyState('alert-triangle', '加载失败', UI.errText(err));
    UI.mountIcons(document.getElementById('todayBody'));
  });
})();
