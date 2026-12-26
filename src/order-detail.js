/* 订单详情：价格旅程、截图大图、30 列导出字段、关联复盘、删除。
   数据来自 get_order（含 linkedReview 与截图元数据）、get_export_schema、get_screenshot_data。 */
(function () {
  'use strict';

  UI.mountIcons(document);

  var params = new URLSearchParams(location.search);
  var id = params.get('id');
  var root = document.getElementById('detailRoot');
  var STANDARD_CHECKS = ['趋势方向已确认', '信号 K 线收盘', '止损在信号 K 线外', '目标位 ≥ 2R', '仓位符合计划', '截图已归档'];

  function p(o, v) {
    if (v == null || v === '') return '0';
    return Number(v).toFixed(Number(o.decimals) || 2);
  }
  function kv(k, v, cls) {
    return '<div class="kv"><div class="kv__k">' + UI.esc(k) + '</div><div class="kv__v ' + (cls || '') + '">' + UI.esc(v == null || v === '' ? '—' : v) + '</div></div>';
  }

  function loadShotItems(shots) {
    return Promise.all((shots || []).map(function (s, idx) {
      return UI.loadShotUrl(s.id).then(function (url) {
        return { src: url, title: UI.shotName(s), note: s.fileName, ok: true, idx: idx };
      }).catch(function () {
        return { src: '', title: UI.shotName(s), note: s.fileName, ok: false, idx: idx };
      });
    }));
  }

  function render(o, detail, schema, shotItems) {
    var review = detail.linkedReview || null;
    var shots = shotItems || [];

    var galleryHTML = shots.length ? '<div class="gallery">' + shots.map(function (s, idx) {
      if (!s.ok) {
        return '<div class="gallery__item" aria-label="截图文件缺失">' +
          '<div class="empty__icon" style="margin:auto">' + UI.icon('alert-triangle') + '</div>' +
          '<span class="gallery__cap">' + UI.esc(s.title) + '（文件缺失）</span>' +
        '</div>';
      }
      return '<button type="button" class="gallery__item" data-shot="' + idx + '" aria-label="查看截图大图">' +
        '<img src="' + UI.esc(s.src) + '" alt="' + UI.esc(s.title) + '" loading="lazy">' +
        '<span class="gallery__cap">' + UI.esc(s.title) + '</span>' +
      '</button>';
    }).join('') + '</div>' : UI.emptyState('image', '这笔订单还没有截图', '把外部软件里画好的 K 线图附在这里，复盘时可以直接对照入场与离场位置。',
      '<a class="btn btn--secondary btn--sm" href="order-edit.html?id=' + o.id + '">' + UI.i('upload') + '去添加截图</a>');

    var checkItems = STANDARD_CHECKS.concat((o.checklist || []).filter(function (c) { return STANDARD_CHECKS.indexOf(c) < 0; }));
    var done = o.checklist || [];

    var rows = (schema || []).map(function (f, idx) {
      var v = UI.exportValue(o, f.key);
      return '<tr>' +
        '<td class="note">' + (idx + 1) + '</td>' +
        '<td class="key">' + UI.esc(f.key) + '</td>' +
        '<td class="note">' + UI.esc(f.label) + '</td>' +
        '<td class="val">' + (v === '' ? '<span class="muted">空字符串</span>' : UI.esc(v)) + '</td>' +
      '</tr>';
    }).join('');

    root.innerHTML =
      '<div class="detail-grid">' +
        '<div class="detail-main">' +

          '<section class="card detail-hero reveal">' +
            '<div class="detail-hero__top">' +
              '<div>' +
                '<div class="detail-symbol">' + UI.esc(o.symbol) + ' ' + UI.sideBadge(o.type) + '</div>' +
                '<div class="detail-meta">' +
                  '<span class="mono">#' + o.id + '</span><span>·</span>' +
                  '<span>' + UI.esc(o.openTime) + ' 开仓</span>' +
                  '<span>·</span><span>' + o.lots + ' × ' + o.lotSize + ' · ' + UI.esc(o.displayUnitLabel) + '</span>' +
                  '<span>·</span>' + UI.statusBadge(o.orderStatus) +
                '</div>' +
                '<div class="tag-row" style="margin-top:10px">' +
                  ((o.tags || []).length ? o.tags.map(function (t) { return '<span class="tag">' + UI.esc(t) + '</span>'; }).join('') : '<span class="muted" style="font-size:11px">未加标签</span>') +
                  '<span class="pill-note">' + UI.i('tag') + '信心 ' + UI.esc({ High: '高', Medium: '中', Low: '低', NotSet: '未设置' }[o.confidenceLevel] || '未设置') + '</span>' +
                '</div>' +
              '</div>' +
              '<div class="detail-pnl">' +
                '<div class="big ' + UI.pnlClass(o.profit) + '">' + UI.money(o.profit) + '</div>' +
                '<div class="small">' + UI.points(o.points) + ' 点 · 佣金 ' + UI.money(o.commision, false) + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="journey">' +
              '<div class="journey__cell"><div class="journey__label">OPEN</div><div class="journey__value">' + p(o, o.openPrice) + '</div><div class="journey__sub">' + UI.esc((o.openTime || '').slice(11)) + '</div></div>' +
              '<span class="journey__arrow">' + UI.icon('arrow-right') + '</span>' +
              '<div class="journey__cell"><div class="journey__label">POINTS</div><div class="journey__value ' + UI.pnlClass(o.points) + '">' + UI.points(o.points) + '</div><div class="journey__sub">SL ' + (Number(o.sl) ? p(o, o.sl) : '0') + ' · TP ' + (Number(o.tp) ? p(o, o.tp) : '0') + '</div></div>' +
              '<span class="journey__arrow">' + UI.icon('arrow-right') + '</span>' +
              '<div class="journey__cell"><div class="journey__label">CLOSE</div><div class="journey__value">' + p(o, o.closePrice) + '</div><div class="journey__sub">' + UI.esc((o.closeTime || '').slice(11) || '—') + '</div></div>' +
            '</div>' +
            (o.comment ? '<div class="side-note" style="margin-top:12px"><strong>备注：</strong>' + UI.esc(o.comment) + '</div>' : '') +
          '</section>' +

          '<section class="card reveal" style="--d:60ms">' +
            '<div class="card__head"><div><h2 class="card-title">关键字段</h2><p class="card-sub">30 列模板中的主字段</p></div>' +
              '<span class="pill-note">' + UI.i('notebook-text') + '主字段优先</span></div>' +
            '<div class="card__body"><div class="kv-grid">' +
              kv('开仓时间', o.openTime, 'mono') +
              kv('平仓时间', o.closeTime || '—', 'mono') +
              kv('开仓价', p(o, o.openPrice), 'mono') +
              kv('平仓价', p(o, o.closePrice), 'mono') +
              kv('止损 sl', Number(o.sl) ? p(o, o.sl) : '0（未设置）', 'mono') +
              kv('止盈 tp', Number(o.tp) ? p(o, o.tp) : '0（未设置）', 'mono') +
              kv('点数 points', UI.points(o.points), 'mono ' + UI.pnlClass(o.points)) +
              kv('盈亏 profit', UI.money(o.profit), 'mono ' + UI.pnlClass(o.profit)) +
              kv('佣金 commision', UI.money(o.commision, false), 'mono') +
              kv('库存费 swap', UI.money(o.swap, false), 'mono') +
              kv('手数 / 乘数', o.lots + ' × ' + o.lotSize, 'mono') +
              kv('平仓市价', p(o, o.marketPrice), 'mono') +
            '</div></div>' +
          '</section>' +

          '<section class="card reveal" style="--d:100ms">' +
            '<div class="card__head"><div><h2 class="card-title">截图 <span class="count">' + shots.length + ' 张</span></h2>' +
              '<p class="card-sub">外部软件画好的 K 线图 · 点击查看大图</p></div>' +
              '<a class="section-link" href="order-edit.html?id=' + o.id + '">' + UI.icon('pencil') + '管理截图</a></div>' +
            '<div class="card__body">' + galleryHTML + '</div>' +
          '</section>' +

          '<section class="card reveal" style="--d:140ms">' +
            '<div class="card__head"><div><h2 class="card-title">全部导出字段 <span class="count">30 列</span></h2>' +
              '<p class="card-sub">表头、顺序与「复盘大师 Online」模板一致</p></div></div>' +
            '<div class="card__body" style="padding-top:14px">' +
              '<div class="field-scroll"><table class="field-table">' +
                '<thead><tr><th>#</th><th>列名</th><th>中文</th><th>导出值</th></tr></thead>' +
                '<tbody>' + rows + '</tbody>' +
              '</table></div>' +
            '</div>' +
          '</section>' +

        '</div>' +

        '<aside class="detail-side">' +
          '<section class="card reveal" style="--d:80ms">' +
            '<div class="card__head"><div><h2 class="card-title">检查清单</h2><p class="card-sub">' + done.length + ' / ' + checkItems.length + ' 项已确认</p></div></div>' +
            '<div class="card__body"><div class="check-list">' +
              checkItems.map(function (c) {
                var on = done.indexOf(c) >= 0;
                return '<div class="check-item ' + (on ? 'is-done' : '') + '">' +
                  '<span class="i" style="color:' + (on ? 'var(--pine)' : 'var(--ink-4)') + '">' + UI.icon(on ? 'check-circle' : 'minus') + '</span>' +
                  '<span>' + UI.esc(c) + '</span></div>';
              }).join('') +
            '</div></div>' +
          '</section>' +

          '<section class="card reveal" style="--d:120ms">' +
            '<div class="card__head"><div><h2 class="card-title">关联复盘</h2><p class="card-sub">按订单编号与日期关联</p></div></div>' +
            '<div class="card__body">' +
              (review ?
                '<div class="side-note"><strong>' + UI.esc(UI.fmtDateCN(review.date)) + '</strong> ' + UI.stars(review.score) +
                '<br><a class="section-link" href="review-detail.html?id=' + encodeURIComponent(review.id) + '">' + UI.esc(review.title) + '</a></div>' :
                '<div class="side-note">当天还没有复盘。<a class="section-link" href="review-edit.html?new=1&date=' + String(o.openTime).slice(0, 10) + '">写 ' + UI.esc(UI.fmtShortCN(String(o.openTime).slice(0, 10))) + ' 复盘</a></div>') +
            '</div>' +
          '</section>' +

          '<section class="card reveal" style="--d:160ms">' +
            '<div class="card__head"><div><h2 class="card-title">高级字段</h2><p class="card-sub">导出模板中的次要列</p></div></div>' +
            '<div class="card__body"><div class="kv-grid" style="grid-template-columns:1fr 1fr">' +
              kv('magicNumber', o.magicNumber, 'mono') +
              kv('decimals', o.decimals, 'mono') +
              kv('minDistance', o.minDistanceToPrice, 'mono') +
              kv('displayUnit', o.displayUnitLabel, 'mono') +
              kv('openedByEA', o.openedByEA ? 'true' : 'false', 'mono') +
              kv('isGhost', o.isGhost ? 'true' : 'false', 'mono') +
              kv('backadjustment', o.backadjustment ? 'true' : 'false', 'mono') +
              kv('ea', o.ea || '空字符串', 'mono') +
            '</div></div>' +
          '</section>' +
        '</aside>' +
      '</div>';

    UI.mountIcons(root);
    document.getElementById('detailActions').innerHTML =
      '<a class="btn btn--secondary" href="orders.html">' + UI.i('arrow-left') + '返回列表</a>' +
      '<button type="button" class="btn btn--secondary" id="exportOne">' + UI.i('download') + '导出此笔</button>' +
      '<a class="btn btn--secondary" href="order-edit.html?id=' + o.id + '">' + UI.i('pencil') + '编辑</a>' +
      '<button type="button" class="btn btn--danger" id="deleteOne">' + UI.i('trash-2') + '删除</button>';
    UI.mountIcons(document.getElementById('detailActions'));

    document.getElementById('exportOne').addEventListener('click', function () {
      UI.exportModal({
        currentLabel: '订单 #' + o.id,
        currentCount: 1,
        requestCurrent: { ids: [o.id] },
        example: o
      });
    });

    document.getElementById('deleteOne').addEventListener('click', function () {
      UI.confirm({
        title: '删除订单 #' + o.id + '？',
        message: '将删除 <strong>' + UI.esc(o.symbol + ' ' + o.type + ' · ' + o.openTime) + '</strong> 及其截图文件与复盘关联。该操作不可撤销。',
        confirmText: '删除订单'
      }).then(function (ok) {
        if (!ok) return;
        Api.deleteOrder(o.id).then(function () {
          UI.toast('订单 #' + o.id + ' 已删除');
          setTimeout(function () { location.href = 'orders.html'; }, 320);
        }).catch(function (err) {
          UI.toast(UI.errText(err), 'error');
        });
      });
    });

    root.addEventListener('click', function (e) {
      var item = e.target.closest('[data-shot]');
      if (!item) return;
      var idx = Number(item.getAttribute('data-shot'));
      var okItems = shots.filter(function (s) { return s.ok; }).map(function (s) {
        return { src: s.src, title: s.title, note: s.note };
      });
      var target = shots[idx];
      var okIdx = shots.slice(0, idx).filter(function (s) { return s.ok; }).length;
      if (target && target.ok) UI.lightbox(okItems, okIdx);
    });

    if (params.get('saved') === '1') UI.toast('订单 #' + o.id + ' 已保存');
  }

  function showNotFound() {
    root.innerHTML = UI.emptyState('inbox', '没有找到这笔订单', '它可能已被删除，或链接里的编号不正确。',
      '<a class="btn btn--secondary btn--sm" href="orders.html">返回订单列表</a>');
    document.getElementById('detailTitle').textContent = '订单不存在';
    document.getElementById('detailSub').textContent = '请返回订单列表重新选择。';
    UI.mountIcons(root);
  }

  if (!id || !/^\d+$/.test(id)) {
    showNotFound();
    return;
  }

  Promise.all([Api.getOrder(id), Api.getExportSchema()]).then(function (res) {
    var detail = res[0];
    var schema = res[1] || [];
    var o = detail;
    document.getElementById('detailCrumb').textContent = '订单 #' + o.id;
    document.getElementById('detailTitle').innerHTML = UI.esc(o.symbol) + ' · ' + UI.esc(o.type) + ' · ' + o.lots + ' 手';
    document.getElementById('detailSub').textContent = '#' + o.id + ' · ' + o.openTime + ' 开仓' + (o.closeTime ? ' · ' + o.closeTime.slice(11) + ' 平仓' : '');
    document.title = '订单 #' + o.id + ' ' + o.symbol + ' · 复盘 Review Desk';
    return loadShotItems(o.screenshots).then(function (shotItems) {
      render(o, detail, schema, shotItems);
    });
  }).catch(function (err) {
    var msg = UI.errText(err);
    if (msg.indexOf('不存在') >= 0) {
      showNotFound();
      return;
    }
    root.innerHTML = UI.emptyState('alert-triangle', '订单加载失败', msg);
    UI.mountIcons(root);
  });
})();
