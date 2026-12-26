/* 复盘详情：文章式阅读、评分、截图大图、关联订单、相邻复盘。
   数据来自 get_review（复盘字段 + linkedOrders + prev / next）。 */
(function () {
  'use strict';

  UI.mountIcons(document);

  var params = new URLSearchParams(location.search);
  var id = params.get('id');
  var root = document.getElementById('reviewRoot');
  var scoreText = { 1: '差', 2: '有失误', 3: '一般', 4: '良好', 5: '很好' };

  function loadShotItems(shots) {
    return Promise.all((shots || []).map(function (s) {
      return UI.loadShotUrl(s.id).then(function (url) {
        return { src: url, title: UI.shotName(s), note: s.fileName, ok: true };
      }).catch(function () {
        return { src: '', title: UI.shotName(s), note: s.fileName, ok: false };
      });
    }));
  }

  function render(review, linked, prev, next, shotItems) {
    var net = linked.reduce(function (s, o) { return s + Number(o.profit || 0); }, 0);
    var pts = linked.filter(function (o) { return o.orderStatus === 'Filled'; })
      .reduce(function (s, o) { return s + Number(o.points || 0); }, 0);
    var shots = shotItems || [];

    document.getElementById('rvCrumb').textContent = '复盘 ' + review.date;
    document.getElementById('rvTitle').textContent = UI.fmtShortCN(review.date) + ' · ' + UI.weekday(review.date);
    document.getElementById('rvSub').textContent = review.title;
    document.title = review.date + ' 复盘 · 复盘 Review Desk';

    var sectionsHTML = (review.sections || []).filter(function (s) { return (s.body || '').trim(); }).map(function (s, idx) {
      return '<section class="article-section">' +
        '<h2>' + String(idx + 1).padStart(2, '0') + ' · ' + UI.esc(s.title) + '</h2>' +
        '<p>' + UI.esc(s.body).replace(/\n/g, '<br>') + '</p>' +
      '</section>';
    }).join('');

    var shotsHTML = shots.length ? '<div class="article-section">' +
      '<h2>截图归档 <span class="count">' + shots.length + ' 张</span></h2>' +
      '<div class="gallery gallery--two">' + shots.map(function (s, idx) {
        if (!s.ok) {
          return '<div class="gallery__item">' +
            '<div class="empty__icon" style="margin:auto">' + UI.icon('alert-triangle') + '</div>' +
            '<span class="gallery__cap">' + UI.esc(s.title) + '（文件缺失）</span>' +
          '</div>';
        }
        return '<button type="button" class="gallery__item" data-shot="' + idx + '" aria-label="查看大图">' +
          '<img src="' + UI.esc(s.src) + '" alt="' + UI.esc(s.title) + '" loading="lazy">' +
          '<span class="gallery__cap">' + UI.esc(s.title) + '</span>' +
        '</button>';
      }).join('') + '</div></div>' : '';

    var ordersHTML = linked.length ? '<div class="table-wrap"><table class="data-table">' +
      '<thead><tr><th>时间</th><th>类型</th><th>品种</th><th class="num">点数</th><th class="num">盈亏</th><th>状态</th><th></th></tr></thead>' +
      '<tbody>' + linked.map(function (o) {
        return '<tr class="is-clickable" data-order="' + o.id + '">' +
          '<td class="mono">' + UI.fmtTime(o.openTime) + '</td>' +
          '<td>' + UI.sideBadge(o.type) + '</td>' +
          '<td class="cell-strong">' + UI.esc(o.symbol) + '</td>' +
          '<td class="num ' + UI.pnlClass(o.points) + '">' + UI.points(o.points) + '</td>' +
          '<td class="num ' + UI.pnlClass(o.profit) + '">' + UI.money(o.profit) + '</td>' +
          '<td>' + UI.statusBadge(o.orderStatus) + '</td>' +
          '<td><div class="row-actions"><a class="row-link" href="order-detail.html?id=' + o.id + '">' + UI.i('eye') + '查看</a></div></td>' +
        '</tr>';
      }).join('') + '</tbody></table></div>' :
      UI.emptyState('notebook-text', '这篇复盘还没有关联订单', '在复盘编辑页勾选当天的订单，就能把执行与结果放在一起回看。',
        '<a class="btn btn--secondary btn--sm" href="review-edit.html?id=' + encodeURIComponent(review.id) + '">去关联订单</a>');

    root.innerHTML =
      '<div class="detail-grid">' +
        '<div class="detail-main">' +
          '<article class="card article reveal">' +
            '<div class="article-head">' +
              '<div class="article-date">' + UI.esc(review.date) + ' · ' + UI.weekday(review.date) + ' · DAILY REVIEW</div>' +
              '<h1 class="article-title">' + UI.esc(review.title) + '</h1>' +
              '<div class="article-meta">' + UI.stars(review.score, 'stars--lg') +
                '<strong>' + review.score + ' 星 · ' + UI.esc(scoreText[review.score] || '') + '</strong>' +
                '<span>·</span><span>' + linked.length + ' 笔关联订单</span>' +
                '<span>·</span><span>' + shots.length + ' 张截图</span>' +
                (review.updatedAt ? '<span>·</span><span>更新于 ' + UI.esc(review.updatedAt) + '</span>' : '') +
              '</div>' +
              '<div class="tag-row" style="margin-top:12px">' +
                (review.tags || []).map(function (t) {
                  return '<span class="tag ' + (UI.POSITIVE_TAGS.indexOf(t) >= 0 ? 'tag--pine' : 'tag--rust') + '">' + UI.esc(t) + '</span>';
                }).join('') +
              '</div>' +
            '</div>' +
            '<div class="article-body">' + (sectionsHTML || '<p class="muted">这篇复盘还没有正文。</p>') + shotsHTML + '</div>' +
            '<div class="article-foot">' +
              '<span class="muted" style="font-size:11px">写在 ' + UI.esc(review.date) + ' · 仅本地保存</span>' +
              '<div class="hstack">' +
                '<a class="btn btn--secondary btn--sm" href="review-edit.html?id=' + encodeURIComponent(review.id) + '">' + UI.i('pencil') + '编辑复盘</a>' +
                '<button type="button" class="btn btn--danger btn--sm" id="deleteReview">' + UI.i('trash-2') + '删除</button>' +
              '</div>' +
            '</div>' +
          '</article>' +

          '<section class="card reveal" style="--d:80ms">' +
            '<div class="card__head"><div><h2 class="card-title">关联订单 <span class="count">' + linked.length + ' 笔</span></h2>' +
              '<p class="card-sub">当天的执行结果 · 点击查看订单详情</p></div>' +
              '<a class="section-link" href="orders.html">全部订单' + UI.icon('chevron-right') + '</a></div>' +
            '<div class="card__body" style="padding:0">' + ordersHTML + '</div>' +
          '</section>' +
        '</div>' +

        '<aside class="detail-side">' +
          '<section class="card reveal" style="--d:60ms">' +
            '<div class="card__head"><div><h2 class="card-title">当日数据</h2><p class="card-sub">来自关联订单</p></div></div>' +
            '<div class="card__body"><div class="side-stats">' +
              '<div><div class="side-stat__k">订单数</div><div class="side-stat__v">' + linked.length + ' <small>笔</small></div></div>' +
              '<div><div class="side-stat__k">净盈亏</div><div class="side-stat__v ' + UI.pnlClass(net) + '">' + UI.money(net) + '</div></div>' +
              '<div><div class="side-stat__k">总点数</div><div class="side-stat__v ' + UI.pnlClass(pts) + '">' + UI.points(pts) + '</div></div>' +
              '<div><div class="side-stat__k">截图</div><div class="side-stat__v">' + shots.length + ' <small>张</small></div></div>' +
            '</div></div>' +
          '</section>' +

          '<section class="card reveal" style="--d:100ms">' +
            '<div class="card__head"><div><h2 class="card-title">标签</h2><p class="card-sub">' + (review.tags || []).length + ' 个</p></div></div>' +
            '<div class="card__body"><div class="tag-row">' +
              ((review.tags || []).length ? review.tags.map(function (t) {
                return '<span class="tag ' + (UI.POSITIVE_TAGS.indexOf(t) >= 0 ? 'tag--pine' : 'tag--rust') + '">' + UI.esc(t) + '</span>';
              }).join('') : '<span class="muted" style="font-size:11px">没有标签</span>') +
            '</div></div>' +
          '</section>' +

          '<section class="card reveal" style="--d:140ms">' +
            '<div class="card__head"><div><h2 class="card-title">相邻复盘</h2><p class="card-sub">按日期排列</p></div></div>' +
            '<div class="card__body"><div class="prev-next">' +
              (prev ? '<a href="review-detail.html?id=' + encodeURIComponent(prev.id) + '"><span><small>' + UI.esc(prev.date) + '</small>' + UI.esc(prev.title) + '</span>' + UI.icon('chevron-left') + '</a>' :
                '<div class="muted" style="font-size:11px;padding:8px 0">没有更早的复盘</div>') +
              (next ? '<a href="review-detail.html?id=' + encodeURIComponent(next.id) + '"><span><small>' + UI.esc(next.date) + '</small>' + UI.esc(next.title) + '</span>' + UI.icon('chevron-right') + '</a>' :
                '<div class="muted" style="font-size:11px;padding:8px 0">没有更新的复盘</div>') +
            '</div></div>' +
          '</section>' +
        '</aside>' +
      '</div>';

    UI.mountIcons(root);
    document.getElementById('reviewActions').innerHTML =
      '<a class="btn btn--secondary" href="reviews.html">' + UI.i('arrow-left') + '返回列表</a>' +
      '<a class="btn btn--secondary" href="review-edit.html?id=' + encodeURIComponent(review.id) + '">' + UI.i('pencil') + '编辑</a>' +
      '<button type="button" class="btn btn--danger" id="deleteReviewTop">' + UI.i('trash-2') + '删除</button>';
    UI.mountIcons(document.getElementById('reviewActions'));

    function doDelete() {
      UI.confirm({
        title: '删除这篇复盘？',
        message: '将删除 <strong>' + UI.esc(review.date + ' · ' + review.title) + '</strong> 及其截图文件。关联的订单不会被删除，只解除关联。',
        confirmText: '删除复盘'
      }).then(function (ok) {
        if (!ok) return;
        Api.deleteReview(review.id).then(function () {
          UI.toast('复盘已删除');
          setTimeout(function () { location.href = 'reviews.html'; }, 320);
        }).catch(function (err) {
          UI.toast(UI.errText(err), 'error');
        });
      });
    }
    document.getElementById('deleteReview').addEventListener('click', doDelete);
    document.getElementById('deleteReviewTop').addEventListener('click', doDelete);

    root.addEventListener('click', function (e) {
      var shot = e.target.closest('[data-shot]');
      if (shot) {
        var idx = Number(shot.getAttribute('data-shot'));
        var okItems = shots.filter(function (s) { return s.ok; }).map(function (s) {
          return { src: s.src, title: s.title, note: s.note };
        });
        var okIdx = shots.slice(0, idx).filter(function (s) { return s.ok; }).length;
        if (shots[idx] && shots[idx].ok) UI.lightbox(okItems, okIdx);
        return;
      }
      var row = e.target.closest('tr[data-order]');
      if (row && !e.target.closest('a')) location.href = 'order-detail.html?id=' + row.getAttribute('data-order');
    });

    if (params.get('saved') === '1') UI.toast('复盘已保存');
  }

  function showNotFound() {
    root.innerHTML = UI.emptyState('calendar-check', '没有找到这篇复盘', '它可能已被删除，或链接不正确。',
      '<a class="btn btn--secondary btn--sm" href="reviews.html">返回复盘列表</a>');
    document.getElementById('rvTitle').textContent = '复盘不存在';
    document.getElementById('rvSub').textContent = '请返回复盘列表重新选择。';
    UI.mountIcons(root);
  }

  if (!id) {
    showNotFound();
    return;
  }

  Api.getReview(id).then(function (detail) {
    return loadShotItems(detail.screenshots).then(function (shotItems) {
      render(detail, detail.linkedOrders || [], detail.prev || null, detail.next || null, shotItems);
    });
  }).catch(function (err) {
    var msg = UI.errText(err);
    if (msg.indexOf('不存在') >= 0) {
      showNotFound();
      return;
    }
    root.innerHTML = UI.emptyState('alert-triangle', '复盘加载失败', msg);
    UI.mountIcons(root);
  });
})();
