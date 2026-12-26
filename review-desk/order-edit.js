/* 订单新增 / 编辑：30 列字段、标签、检查清单、截图上传与本地压缩 */
(function () {
  'use strict';

  UI.mountIcons(document);

  var params = new URLSearchParams(location.search);
  var orderId = params.get('id') ? Number(params.get('id')) : null;
  var isNew = !orderId || params.get('new') === '1';
  var tags = [];
  var shots = [];

  var form = document.getElementById('orderForm');
  var tagBox = document.getElementById('tagChips');
  var tagEntry = document.getElementById('tagEntry');
  var shotGrid = document.getElementById('shotGrid');
  var shotCount = document.getElementById('shotCount');
  var relatedEl = document.getElementById('relatedReview');

  function $(id) { return document.getElementById(id); }
  function val(id) { return $(id).value; }
  function num(id) { var v = $(id).value; return v === '' ? 0 : Number(v); }
  function dtIn(v) { return v ? String(v).replace(' ', 'T') : ''; }
  function dtOut(v) {
    if (!v) return '';
    var s = String(v).replace('T', ' ');
    return s.length === 16 ? s + ':00' : s;
  }

  function clearErrors() {
    form.querySelectorAll('.error-text[data-error]').forEach(function (n) { n.remove(); });
    form.querySelectorAll('.input--error').forEach(function (n) { n.classList.remove('input--error'); });
  }
  function fieldError(el, msg) {
    if (!el) return;
    el.classList.add('input--error');
    var field = el.closest('.field') || el.parentNode;
    if (field.querySelector('.error-text[data-error]')) return;
    var p = document.createElement('span');
    p.className = 'error-text';
    p.setAttribute('data-error', '1');
    p.textContent = msg;
    field.appendChild(p);
  }

  function renderTags() {
    tagBox.querySelectorAll('.chip').forEach(function (n) { n.remove(); });
    tags.forEach(function (t, idx) {
      var chip = document.createElement('span');
      chip.className = 'chip';
      chip.innerHTML = UI.esc(t) +
        '<button type="button" data-tag-remove="' + idx + '" aria-label="移除标签 ' + UI.esc(t) + '">' + UI.icon('x') + '</button>';
      tagBox.insertBefore(chip, tagEntry);
    });
  }

  function addTags(raw) {
    String(raw).split(/[,，]/).forEach(function (t) {
      t = t.trim();
      if (t && tags.indexOf(t) < 0) tags.push(t);
    });
    tagEntry.value = '';
    renderTags();
  }

  function renderShots() {
    shotCount.textContent = shots.length + ' 张';
    if (!shots.length) {
      shotGrid.innerHTML = '<p class="hint" style="grid-column:span 2;padding:8px 2px">还没有截图。上传外部画好的 K 线图，或先添加一张示例。</p>';
      return;
    }
    shotGrid.innerHTML = shots.map(function (s, idx) {
      var name = s.indexOf('data:') === 0 ? '本地图片 ' + (idx + 1) : UI.shotTitle(s);
      return '<div class="upload-thumb">' +
        '<img src="' + UI.esc(s) + '" alt="' + UI.esc(name) + '" data-shot="' + idx + '">' +
        '<div class="upload-thumb__bar"><span>' + UI.esc(name) + '</span>' +
          '<button type="button" data-shot-remove="' + idx + '" aria-label="移除截图">' + UI.icon('x') + '</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function updateRelated() {
    var date = (val('fOpenTime') || '').slice(0, 10);
    if (!date) {
      relatedEl.innerHTML = '填写开仓时间后，会自动关联当天的每日复盘。';
      return;
    }
    var rev = Store.getReviewByDate(date);
    if (rev) {
      relatedEl.innerHTML = '已关联 <strong>' + UI.esc(UI.fmtDateCN(date)) + '</strong> 的复盘：' +
        '<a class="section-link" href="review-detail.html?id=' + encodeURIComponent(rev.id) + '">' + UI.esc(rev.title) + '</a>';
    } else {
      relatedEl.innerHTML = '<strong>' + UI.esc(UI.fmtDateCN(date)) + '</strong> 还没有复盘。' +
        '<a class="section-link" href="review-edit.html?new=1&date=' + date + '">去写当天复盘</a>';
    }
  }

  function collect() {
    return {
      id: orderId || Store.nextOrderId(),
      symbol: val('fSymbol').trim().toUpperCase(),
      type: val('fOrderType'),
      displayUnitLabel: val('fUnit'),
      lots: num('fLots'),
      lotSize: num('fLotSize'),
      minDistanceToPrice: num('fMinDistance'),
      openTime: dtOut(val('fOpenTime')),
      openPrice: num('fOpenPrice'),
      marketPrice: num('fMarketPrice'),
      swap: num('fSwap'),
      commision: num('fCommision'),
      points: num('fPoints'),
      profit: num('fProfit'),
      sl: num('fSl'),
      tp: num('fTp'),
      decimals: num('fDecimals'),
      comment: val('fComment').trim(),
      magicNumber: num('fMagic'),
      closePrice: num('fClosePrice'),
      closeTime: dtOut(val('fCloseTime')),
      orderStatus: val('fStatus'),
      openedByEA: $('fOpenedByEA').checked,
      ea: val('fEa').trim(),
      tags: tags.slice(),
      isGhost: $('fIsGhost').checked,
      confidenceLevel: val('fConfidence'),
      screenshots: shots.slice(),
      backadjustment: $('fBackadj').checked,
      checklist: Array.prototype.slice.call(document.querySelectorAll('#checkList input:checked')).map(function (c) { return c.value; })
    };
  }

  function validate() {
    clearErrors();
    var errs = [];
    if (!val('fSymbol').trim()) errs.push([$('fSymbol'), '请填写品种代码']);
    if (!val('fOpenTime')) errs.push([$('fOpenTime'), '请选择开仓时间']);
    if (!(Number(val('fLots')) > 0)) errs.push([$('fLots'), '手数需要大于 0']);
    if (val('fOpenPrice') === '') errs.push([$('fOpenPrice'), '请填写开仓价']);
    if (val('fClosePrice') !== '' && val('fOpenPrice') !== '' && Number(val('fLots')) > 0 && val('fCloseTime') === '') {
      errs.push([$('fCloseTime'), '有平仓价时请补平仓时间']);
    }
    errs.forEach(function (e) { fieldError(e[0], e[1]); });
    if (errs.length) {
      errs[0][0].focus();
      UI.toast('请补全标红的 ' + errs.length + ' 个字段', 'error');
      return false;
    }
    return true;
  }

  function fill(o) {
    $('fSymbol').value = o.symbol || '';
    $('fOrderType').value = o.type || 'BUY';
    $('fStatus').value = o.orderStatus || 'Filled';
    $('fLots').value = o.lots != null ? o.lots : 1;
    $('fLotSize').value = o.lotSize != null ? o.lotSize : 50;
    $('fUnit').value = o.displayUnitLabel || 'ticks';
    $('fDecimals').value = o.decimals != null ? o.decimals : 2;
    $('fOpenTime').value = dtIn(o.openTime);
    $('fCloseTime').value = dtIn(o.closeTime);
    $('fOpenPrice').value = o.openPrice != null ? o.openPrice : '';
    $('fClosePrice').value = o.closePrice != null ? o.closePrice : '';
    $('fMarketPrice').value = o.marketPrice != null ? o.marketPrice : '';
    $('fSl').value = o.sl != null ? o.sl : 0;
    $('fTp').value = o.tp != null ? o.tp : 0;
    $('fPoints').value = o.points != null ? o.points : 0;
    $('fProfit').value = o.profit != null ? o.profit : 0;
    $('fCommision').value = o.commision != null ? o.commision : 0;
    $('fSwap').value = o.swap != null ? o.swap : 0;
    $('fConfidence').value = o.confidenceLevel || 'Medium';
    $('fComment').value = o.comment || '';
    $('fMinDistance').value = o.minDistanceToPrice != null ? o.minDistanceToPrice : 0;
    $('fMagic').value = o.magicNumber != null ? o.magicNumber : 0;
    $('fEa').value = o.ea || '';
    $('fOpenedByEA').checked = !!o.openedByEA;
    $('fIsGhost').checked = !!o.isGhost;
    $('fBackadj').checked = !!o.backadjustment;
    tags = (o.tags || []).slice();
    shots = (o.screenshots || []).slice();
    var checks = o.checklist || [];
    document.querySelectorAll('#checkList input').forEach(function (c) { c.checked = checks.indexOf(c.value) >= 0; });
    renderTags();
    renderShots();
    updateRelated();
  }

  function defaultOrder() {
    return {
      symbol: 'ES', type: 'BUY', orderStatus: 'Filled', lots: 1, lotSize: 50,
      displayUnitLabel: 'ticks', decimals: 2,
      openTime: MOCK.today + ' 13:40:00', closeTime: '',
      openPrice: '', closePrice: '', marketPrice: '', sl: 0, tp: 0,
      points: 0, profit: 0, swap: 0, commision: 0,
      comment: '', magicNumber: 0, minDistanceToPrice: 0,
      openedByEA: false, ea: '', tags: [], isGhost: false,
      confidenceLevel: 'Medium', screenshots: [], backadjustment: false, checklist: []
    };
  }

  async function boot() {
    if (!isNew) {
      var o = await Api.getOrder(orderId);
      if (!o) {
        UI.toast('订单不存在，已切换为新增', 'error');
        isNew = true;
        orderId = null;
      } else {
        document.getElementById('editTitle').textContent = '编辑订单 #' + o.id;
        document.getElementById('editCrumb').textContent = '订单 #' + o.id;
        document.getElementById('editSub').textContent = o.symbol + ' · ' + o.type + ' · ' + o.lots + ' 手 · ' + o.openTime;
        document.title = '编辑订单 #' + o.id + ' · 复盘 Review Desk';
        fill(o);
        return;
      }
    }
    fill(defaultOrder());
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validate()) return;
    var data = collect();
    var btns = [document.getElementById('saveBtn'), document.getElementById('saveBtnTop')];
    btns.forEach(function (b) { b.disabled = true; });
    document.getElementById('saveBtn').innerHTML = '保存中…';
    Api.saveOrder(data).then(function (saved) {
      UI.toast('订单 #' + saved.id + ' 已保存');
      setTimeout(function () { location.href = 'order-detail.html?id=' + saved.id + '&saved=1'; }, 360);
    }).catch(function () {
      btns.forEach(function (b) { b.disabled = false; });
      document.getElementById('saveBtn').innerHTML = UI.icon('save') + '保存订单';
      UI.toast('保存失败，请重试', 'error');
    });
  });

  form.addEventListener('input', function (e) {
    if (e.target.classList && e.target.classList.contains('input--error')) {
      e.target.classList.remove('input--error');
      var p = e.target.closest('.field');
      if (p) {
        var err = p.querySelector('.error-text[data-error]');
        if (err) err.remove();
      }
    }
  });

  tagEntry.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ',' || e.key === '，') {
      e.preventDefault();
      addTags(tagEntry.value);
    } else if (e.key === 'Backspace' && !tagEntry.value && tags.length) {
      tags.pop();
      renderTags();
    }
  });
  tagBox.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-tag-remove]');
    if (!btn) return;
    tags.splice(Number(btn.getAttribute('data-tag-remove')), 1);
    renderTags();
  });

  shotGrid.addEventListener('click', function (e) {
    var remove = e.target.closest('[data-shot-remove]');
    if (remove) {
      shots.splice(Number(remove.getAttribute('data-shot-remove')), 1);
      renderShots();
      return;
    }
    var img = e.target.closest('[data-shot]');
    if (img) UI.lightbox(shots, Number(img.getAttribute('data-shot')));
  });

  document.getElementById('addSample').addEventListener('click', function () {
    var next = (MOCK.shotMeta || []).find(function (m) { return shots.indexOf(m.path) < 0; });
    if (!next) { UI.toast('示例图表已全部添加', 'error'); return; }
    shots.push(next.path);
    renderShots();
  });

  document.getElementById('shotInput').addEventListener('change', function (e) {
    var files = Array.prototype.slice.call(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    Promise.all(files.map(function (f) { return UI.readImage(f); })).then(function (urls) {
      shots = shots.concat(urls);
      renderShots();
      UI.toast('已添加 ' + urls.length + ' 张截图');
    }).catch(function (err) {
      UI.toast(err && err.message ? err.message : '图片读取失败', 'error');
    });
  });

  document.getElementById('previewFields').addEventListener('click', function () {
    UI.exportModal({ current: [collect()], currentLabel: '当前草稿' });
  });

  $('fOpenTime').addEventListener('change', updateRelated);

  boot().catch(function () {
    UI.toast('订单加载失败，请刷新重试', 'error');
  });
})();
