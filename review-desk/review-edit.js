/* 复盘新增 / 编辑：评分、错误标签、四节正文、关联当天订单、多图 */
(function () {
  'use strict';

  UI.mountIcons(document);

  var params = new URLSearchParams(location.search);
  var reviewId = params.get('id') || null;
  var presetTags = ['追单', '过度交易', '提前止盈', '止损过近', '情绪化', '错过入场', '逆势', '复盘不具体', '空仓', '按计划', '耐心'];
  var scoreText = { 1: '差', 2: '有失误', 3: '一般', 4: '良好', 5: '很好' };
  var sectionMeta = [
    { key: 'market', title: '市场背景', id: 'secMarket' },
    { key: 'execution', title: '今日执行', id: 'secExecution' },
    { key: 'mistakes', title: '主要错误', id: 'secMistakes' },
    { key: 'improve', title: '明日改进', id: 'secImprove' }
  ];

  var allOrders = [];
  var state = { date: MOCK.today, score: 3, tags: [], orderIds: [], shots: [] };
  var form = document.getElementById('reviewForm');
  var tagSelected = document.getElementById('tagSelected');
  var customTag = document.getElementById('customTag');
  var shotGrid = document.getElementById('rvShotGrid');

  function val(id) { return document.getElementById(id).value; }
  function scoreLabel(n) { return scoreText[n] || '一般'; }

  function renderScore() {
    document.querySelectorAll('.score-btn').forEach(function (b) {
      b.classList.toggle('is-on', Number(b.getAttribute('data-score')) <= state.score);
    });
    document.getElementById('scoreLabel').textContent = state.score + ' 星 · ' + scoreLabel(state.score);
  }

  function renderTags() {
    document.querySelectorAll('.tag-pick').forEach(function (b) {
      b.classList.toggle('is-on', state.tags.indexOf(b.getAttribute('data-tag')) >= 0);
    });
    tagSelected.querySelectorAll('.chip').forEach(function (n) { n.remove(); });
    state.tags.filter(function (t) { return presetTags.indexOf(t) < 0; }).forEach(function (t) {
      var chip = document.createElement('span');
      chip.className = 'chip';
      chip.innerHTML = UI.esc(t) + '<button type="button" data-tag-remove="' + UI.esc(t) + '" aria-label="移除标签">' + UI.icon('x') + '</button>';
      tagSelected.insertBefore(chip, customTag);
    });
  }

  function renderShots() {
    document.getElementById('rvShotCount').textContent = state.shots.length + ' 张';
    if (!state.shots.length) {
      shotGrid.innerHTML = '<p class="hint" style="grid-column:span 2;padding:8px 2px">还没有截图。可附当天 K 线、标注图或成交记录。</p>';
      return;
    }
    shotGrid.innerHTML = state.shots.map(function (s, idx) {
      var name = s.indexOf('data:') === 0 ? '本地图片 ' + (idx + 1) : UI.shotTitle(s);
      return '<div class="upload-thumb">' +
        '<img src="' + UI.esc(s) + '" alt="' + UI.esc(name) + '" data-shot="' + idx + '">' +
        '<div class="upload-thumb__bar"><span>' + UI.esc(name) + '</span>' +
          '<button type="button" data-shot-remove="' + idx + '" aria-label="移除截图">' + UI.icon('x') + '</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function updateLinkOrders() {
    var dayOrders = allOrders.filter(function (o) { return String(o.openTime).slice(0, 10) === state.date; });
    var ids = dayOrders.map(function (o) { return o.id; });
    state.orderIds = state.orderIds.filter(function (id) { return ids.indexOf(id) >= 0; });
    document.getElementById('linkSub').textContent = UI.fmtDateCN(state.date) + ' · ' + dayOrders.length + ' 笔';
    document.getElementById('linkCount').textContent = state.orderIds.length + ' 笔';

    if (!dayOrders.length) {
      document.getElementById('linkOrders').innerHTML = '<p class="hint" style="padding:4px 2px">当天没有订单记录。' +
        '<a class="section-link" href="order-edit.html?new=1">去记录一笔</a></p>';
      return;
    }
    document.getElementById('linkOrders').innerHTML = dayOrders.map(function (o) {
      var checked = state.orderIds.indexOf(o.id) >= 0;
      return '<label class="link-order">' +
        '<input type="checkbox" value="' + o.id + '" ' + (checked ? 'checked' : '') + '>' +
        '<span class="lo-time">' + UI.esc(String(o.openTime).slice(11, 16)) + '</span>' +
        '<span class="lo-main">' + UI.sideBadge(o.type) + '<span>' + UI.esc(o.symbol) + '</span>' +
          '<span class="lo-time">#' + o.id + '</span></span>' +
        '<span class="lo-pnl ' + UI.pnlClass(o.profit) + '">' + UI.points(o.points) + '</span>' +
      '</label>';
    }).join('');
    UI.mountIcons(document.getElementById('linkOrders'));
  }

  function updateCounts() {
    document.querySelectorAll('[data-count-for]').forEach(function (el) {
      var id = el.getAttribute('data-count-for');
      var n = val(id).trim().length;
      el.textContent = n + ' 字';
    });
  }

  function fill(r) {
    state.date = r.date;
    state.score = Number(r.score) || 3;
    state.tags = (r.tags || []).slice();
    state.orderIds = (r.orderIds || []).slice();
    state.shots = (r.screenshots || []).slice();
    document.getElementById('rvDate').value = r.date;
    document.getElementById('rvTitleInput').value = r.title || '';
    sectionMeta.forEach(function (s) {
      var sec = (r.sections || []).find(function (x) { return x.key === s.key; });
      document.getElementById(s.id).value = sec ? sec.body : '';
    });
    renderScore();
    renderTags();
    renderShots();
    updateLinkOrders();
    updateCounts();
  }

  function setMode(r) {
    if (r && r.id) {
      reviewId = r.id;
      document.getElementById('rvTitle').textContent = '编辑复盘 · ' + UI.fmtShortCN(r.date);
      document.getElementById('rvCrumb').textContent = '复盘 ' + r.date;
      document.getElementById('rvSub').textContent = r.title;
      document.title = '编辑复盘 ' + r.date + ' · 复盘 Review Desk';
    } else {
      document.getElementById('rvTitle').textContent = '写 ' + UI.fmtShortCN(state.date) + ' 复盘';
      document.getElementById('rvCrumb').textContent = '新建复盘';
      document.getElementById('rvSub').textContent = '按固定四节记录：市场背景、今日执行、主要错误、明日改进。';
      document.title = '新建复盘 · 复盘 Review Desk';
    }
  }

  function collect() {
    return {
      id: reviewId || ('r-' + state.date),
      date: state.date,
      title: val('rvTitleInput').trim(),
      score: state.score,
      tags: state.tags.slice(),
      orderIds: state.orderIds.slice(),
      screenshots: state.shots.slice(),
      sections: sectionMeta.map(function (s) {
        return { key: s.key, title: s.title, body: val(s.id).trim() };
      }),
      updatedAt: MOCK.today + ' ' + new Date().toTimeString().slice(0, 5)
    };
  }

  function validate() {
    var errs = [];
    if (!val('rvDate')) errs.push([document.getElementById('rvDate'), '请选择复盘日期']);
    if (!val('rvTitleInput').trim()) errs.push([document.getElementById('rvTitleInput'), '请写一个标题']);
    var hasBody = sectionMeta.some(function (s) { return val(s.id).trim(); });
    if (!hasBody) errs.push([document.getElementById('secMarket'), '至少填写一节正文']);
    errs.forEach(function (e) {
      e[0].classList.add('input--error');
      var f = e[0].closest('.field');
      if (f && !f.querySelector('.error-text[data-error]')) {
        var p = document.createElement('span');
        p.className = 'error-text';
        p.setAttribute('data-error', '1');
        p.textContent = e[1];
        f.appendChild(p);
      }
    });
    if (errs.length) {
      errs[0][0].focus();
      UI.toast('请补全：' + errs.map(function (e) { return e[1]; }).join('、'), 'error');
      return false;
    }
    return true;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    document.querySelectorAll('.error-text[data-error]').forEach(function (n) { n.remove(); });
    document.querySelectorAll('.input--error').forEach(function (n) { n.classList.remove('input--error'); });
    if (!validate()) return;

    var existing = Store.getReviewByDate(state.date);
    if (existing && existing.id !== reviewId) reviewId = existing.id;

    var data = collect();
    var btn = document.getElementById('rvSave');
    document.getElementById('rvSave').disabled = true;
    document.getElementById('rvSaveTop').disabled = true;
    btn.innerHTML = '保存中…';
    Api.saveReview(data).then(function (saved) {
      UI.toast('复盘已保存');
      setTimeout(function () { location.href = 'review-detail.html?id=' + encodeURIComponent(saved.id) + '&saved=1'; }, 360);
    }).catch(function () {
      document.getElementById('rvSave').disabled = false;
      document.getElementById('rvSaveTop').disabled = false;
      document.getElementById('rvSave').innerHTML = UI.icon('save') + '保存复盘';
      UI.toast('保存失败，请重试', 'error');
    });
  });

  document.querySelectorAll('.score-btn').forEach(function (b) {
    b.innerHTML = UI.icon('star');
    b.addEventListener('click', function () {
      state.score = Number(b.getAttribute('data-score'));
      renderScore();
    });
  });

  document.getElementById('tagPicker').addEventListener('click', function (e) {
    var btn = e.target.closest('.tag-pick');
    if (!btn) return;
    var t = btn.getAttribute('data-tag');
    var idx = state.tags.indexOf(t);
    if (idx >= 0) state.tags.splice(idx, 1); else state.tags.push(t);
    renderTags();
  });

  customTag.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ',' || e.key === '，') {
      e.preventDefault();
      var t = customTag.value.trim();
      if (t && state.tags.indexOf(t) < 0) state.tags.push(t);
      customTag.value = '';
      renderTags();
    }
  });
  tagSelected.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-tag-remove]');
    if (!btn) return;
    var t = btn.getAttribute('data-tag-remove');
    state.tags = state.tags.filter(function (x) { return x !== t; });
    renderTags();
  });

  document.getElementById('linkOrders').addEventListener('change', function (e) {
    var cb = e.target.closest('input[type="checkbox"]');
    if (!cb) return;
    var id = Number(cb.value);
    if (cb.checked) {
      if (state.orderIds.indexOf(id) < 0) state.orderIds.push(id);
    } else {
      state.orderIds = state.orderIds.filter(function (x) { return x !== id; });
    }
    document.getElementById('linkCount').textContent = state.orderIds.length + ' 笔';
  });

  document.getElementById('rvDate').addEventListener('change', function (e) {
    state.date = e.target.value || MOCK.today;
    updateLinkOrders();
    setMode(reviewId ? { id: reviewId, date: state.date, title: val('rvTitleInput') } : null);
  });

  sectionMeta.forEach(function (s) {
    document.getElementById(s.id).addEventListener('input', updateCounts);
  });

  shotGrid.addEventListener('click', function (e) {
    var remove = e.target.closest('[data-shot-remove]');
    if (remove) {
      state.shots.splice(Number(remove.getAttribute('data-shot-remove')), 1);
      renderShots();
      return;
    }
    var img = e.target.closest('[data-shot]');
    if (img) UI.lightbox(state.shots, Number(img.getAttribute('data-shot')));
  });

  document.getElementById('rvAddSample').addEventListener('click', function () {
    var next = (MOCK.shotMeta || []).find(function (m) { return state.shots.indexOf(m.path) < 0; });
    if (!next) { UI.toast('示例图表已全部添加', 'error'); return; }
    state.shots.push(next.path);
    renderShots();
  });

  document.getElementById('rvShotInput').addEventListener('change', function (e) {
    var files = Array.prototype.slice.call(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    Promise.all(files.map(function (f) { return UI.readImage(f); })).then(function (urls) {
      state.shots = state.shots.concat(urls);
      renderShots();
      UI.toast('已添加 ' + urls.length + ' 张截图');
    }).catch(function (err) {
      UI.toast(err && err.message ? err.message : '图片读取失败', 'error');
    });
  });

  Promise.all([Api.listOrders(), reviewId ? Api.getReview(reviewId) : Promise.resolve(null)]).then(function (res) {
    allOrders = res[0];
    var review = res[1];
    if (reviewId && !review) {
      UI.toast('复盘不存在，已切换为新建', 'error');
      reviewId = null;
    }
    if (!review && !reviewId) {
      var day = params.get('date') || MOCK.today;
      var existing = Store.getReviewByDate(day);
      if (existing) {
        review = existing;
        UI.toast('已打开当天的复盘');
      } else {
        state.date = day;
      }
    }
    if (review) {
      fill(review);
      setMode(review);
    } else {
      document.getElementById('rvDate').value = state.date;
      state.tags = [];
      state.orderIds = [];
      state.shots = [];
      renderScore();
      renderTags();
      renderShots();
      updateLinkOrders();
      updateCounts();
      setMode(null);
    }
  }).catch(function () {
    UI.toast('复盘加载失败，请刷新重试', 'error');
  });
})();
