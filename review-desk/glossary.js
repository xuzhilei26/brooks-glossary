/* 术语管理：156 条词库、主题/字母视图、搜索、新增、删除、逐条字体颜色 */
(function () {
  'use strict';

  UI.mountIcons(document);

  var params = new URLSearchParams(location.search);
  var terms = [];
  var catMap = {};
  var state = { q: '', cat: 'all', view: 'theme', selectedId: params.get('term') || null };
  var SWATCHES = ['#1c5d4a', '#b0532a', '#2f5d7c', '#c8451c', '#8a6a1f', '#7a2e3a', '#5a4a7a', '#3b6e6a', '#221e17'];

  var catNav = document.getElementById('catNav');
  var listEl = document.getElementById('termList');
  var detailEl = document.getElementById('termDetail');
  var searchEl = document.getElementById('termSearch');
  var countEl = document.getElementById('termCount');

  function match(t) {
    var q = state.q.trim().toLowerCase();
    if (!q) return true;
    return [t.abbr, t.zh, t.en].join(' ').toLowerCase().indexOf(q) >= 0;
  }
  function filtered() {
    return terms.filter(function (t) {
      return (state.cat === 'all' || t.cat === state.cat) && match(t);
    });
  }
  function hl(text) {
    var safe = UI.esc(text);
    var q = state.q.trim();
    if (!q) return safe;
    var re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
    return safe.replace(re, '<mark>$1</mark>');
  }
  function selected() {
    return terms.find(function (t) { return t.id === state.selectedId; }) || null;
  }

  function renderCats() {
    var allCount = terms.filter(match).length;
    var html = '<button type="button" class="cat-btn ' + (state.cat === 'all' ? 'is-active' : '') + '" data-cat="all">' +
      '<span class="dot" style="background:var(--rust)"></span><span class="cat-name">全部术语</span><span class="cat-n">' + allCount + '</span></button>' +
      '<hr>';
    html += MOCK.categories.map(function (c) {
      var n = terms.filter(function (t) { return t.cat === c.id && match(t); }).length;
      return '<button type="button" class="cat-btn ' + (state.cat === c.id ? 'is-active' : '') + '" data-cat="' + c.id + '">' +
        '<span class="dot" style="background:' + c.color + '"></span>' +
        '<span class="cat-name">' + UI.esc(c.zh) + '</span><span class="cat-n">' + n + '</span>' +
      '</button>';
    }).join('');
    catNav.innerHTML = html;
  }

  function renderList() {
    var rows = filtered();
    countEl.textContent = rows.length + ' / ' + terms.length + ' 条';

    if (!rows.length) {
      listEl.innerHTML = UI.emptyState('search', '没有找到匹配的术语', '换个关键词，或清除主题筛选。',
        '<button type="button" class="btn btn--secondary btn--sm" data-clear>清除筛选</button>');
      UI.mountIcons(listEl);
      return;
    }

    var html = '';
    if (state.view === 'theme') {
      MOCK.categories.forEach(function (c, ci) {
        if (state.cat !== 'all' && state.cat !== c.id) return;
        var group = rows.filter(function (t) { return t.cat === c.id; });
        if (!group.length) return;
        html += '<section>' +
          '<div class="term-group-head"><span class="num">' + String(ci + 1).padStart(2, '0') + '</span>' +
            '<h3>' + UI.esc(c.zh) + '</h3><span class="n">' + group.length + ' 条</span></div>' +
          group.map(function (t) {
            return '<button type="button" class="term-row ' + (t.id === state.selectedId ? 'is-selected' : '') + '" data-id="' + UI.esc(t.id) + '">' +
              '<span class="term-abbr" style="color:' + UI.esc(t.color) + '">' + hl(t.abbr) + '</span>' +
              '<span class="term-zh">' + hl(t.zh) + '</span>' +
              '<span class="term-cat"><span class="dot" style="background:' + c.color + '"></span>' + UI.esc(c.zh) + '</span>' +
            '</button>';
          }).join('') +
        '</section>';
      });
    } else {
      MOCK.sections.forEach(function (name, si) {
        var group = rows.filter(function (t) { return t.sec === si; });
        if (!group.length) return;
        html += '<section>' +
          '<div class="term-group-head"><span class="num">' + String(si + 1).padStart(2, '0') + '</span>' +
            '<h3>' + UI.esc(name) + '</h3><span class="n">' + group.length + ' 条 · 原页面分组</span></div>' +
          group.map(function (t) {
            var c = catMap[t.cat];
            return '<button type="button" class="term-row ' + (t.id === state.selectedId ? 'is-selected' : '') + '" data-id="' + UI.esc(t.id) + '">' +
              '<span class="term-abbr" style="color:' + UI.esc(t.color) + '">' + hl(t.abbr) + '</span>' +
              '<span class="term-zh">' + hl(t.zh) + '</span>' +
              '<span class="term-cat"><span class="dot" style="background:' + c.color + '"></span>' + UI.esc(c.zh) + '</span>' +
            '</button>';
          }).join('') +
        '</section>';
      });
    }
    listEl.innerHTML = html || UI.emptyState('search', '没有找到匹配的术语', '换个关键词试试。');
  }

  function renderDetail() {
    var t = selected();
    if (!t) {
      detailEl.innerHTML = '<div class="term-detail__empty">' +
        '<div class="empty__icon" style="margin-bottom:12px">' + UI.icon('book-open') + '</div>' +
        '<p class="empty__title">选择一条术语</p>' +
        '<p class="empty__text">左侧点击任意术语，可查看中英文释义、所属主题，并单独调整字体颜色。</p>' +
      '</div>';
      return;
    }
    var c = catMap[t.cat];
    detailEl.innerHTML =
      '<div class="term-detail__body">' +
        '<div class="term-detail__cat"><span class="dot" style="background:' + c.color + '"></span>' + UI.esc(c.zh) + ' · ' + UI.esc(c.en) + '</div>' +
        '<div class="term-detail__abbr" style="color:' + UI.esc(t.color) + '">' + UI.esc(t.abbr) + '</div>' +
        '<div class="term-detail__zh">' + UI.esc(t.zh) + '</div>' +
        '<div class="term-detail__en" lang="en">' + UI.esc(t.en) + '</div>' +
        '<div class="term-detail__meta">' +
          '<div>主题<b>' + UI.esc(c.zh) + '</b></div>' +
          '<div>字母分组<b>' + UI.esc(MOCK.sections[t.sec] || '—') + '</b></div>' +
          '<div>来源<b>' + (t.custom ? '手动新增' : '内置词库') + '</b></div>' +
        '</div>' +
        '<div class="color-block">' +
          '<div class="color-block__head"><span>' + UI.icon('palette') + ' 字体颜色</span><code class="term-detail__color-code">' + UI.esc(t.color) + '</code></div>' +
          '<div class="swatches">' +
            SWATCHES.map(function (color) {
              return '<button type="button" class="swatch ' + (color.toLowerCase() === String(t.color).toLowerCase() ? 'is-on' : '') + '" data-color="' + color + '" style="background:' + color + '" aria-label="设为 ' + color + '"></button>';
            }).join('') +
            '<input class="input" type="color" id="termColorInput" value="' + UI.esc(t.color) + '" aria-label="自定义颜色">' +
          '</div>' +
          '<div class="hstack" style="margin-top:8px">' +
            '<span class="hint">修改后列表与详情实时显示</span>' +
            '<button type="button" class="color-reset" id="resetColor" style="margin-left:auto">恢复主题色</button>' +
          '</div>' +
        '</div>' +
        '<div class="term-detail__actions">' +
          '<button type="button" class="btn btn--danger btn--sm" id="deleteTerm">' + UI.i('trash-2') + '删除术语</button>' +
        '</div>' +
      '</div>';

    UI.mountIcons(detailEl);
    document.getElementById('termColorInput').addEventListener('input', function (e) {
      applyColor(e.target.value, false);
    });
    document.getElementById('termColorInput').addEventListener('change', function (e) {
      applyColor(e.target.value, true);
    });
    detailEl.querySelectorAll('.swatch').forEach(function (b) {
      b.addEventListener('click', function () { applyColor(b.getAttribute('data-color'), true); });
    });
    document.getElementById('resetColor').addEventListener('click', function () {
      applyColor(c.color, true);
      UI.toast('已恢复主题色');
    });
    document.getElementById('deleteTerm').addEventListener('click', function () {
      deleteTerm(t);
    });
  }

  function applyColor(color, persist) {
    var t = selected();
    if (!t || !/^#[0-9a-fA-F]{6}$/.test(color)) return;
    t.color = color;
    var abbr = detailEl.querySelector('.term-detail__abbr');
    if (abbr) abbr.style.color = color;
    var code = detailEl.querySelector('.term-detail__color-code');
    if (code) code.textContent = color;
    detailEl.querySelectorAll('.swatch').forEach(function (b) {
      b.classList.toggle('is-on', b.getAttribute('data-color').toLowerCase() === color.toLowerCase());
    });
    var input = document.getElementById('termColorInput');
    if (input && input.value.toLowerCase() !== color.toLowerCase()) input.value = color;
    var row = listEl.querySelector('.term-row[data-id="' + t.id + '"] .term-abbr');
    if (row) row.style.color = color;
    if (persist) Api.saveTerm(t).catch(function () { UI.toast('颜色保存失败', 'error'); });
  }

  function deleteTerm(t) {
    UI.confirm({
      title: '删除术语「' + t.abbr + '」？',
      message: '将从词库中移除 <strong>' + UI.esc(t.abbr + ' · ' + t.zh.slice(0, 24)) + '</strong>。删除后不可撤销，引用该术语的复盘文字不会改变。',
      confirmText: '删除术语'
    }).then(function (ok) {
      if (!ok) return;
      Api.deleteTerm(t.id).then(function () {
        terms = terms.filter(function (x) { return x.id !== t.id; });
        var next = filtered()[0];
        state.selectedId = next ? next.id : null;
        document.getElementById('glossaryEyebrow').textContent = 'GLOSSARY · ' + terms.length + ' 条';
        var badge = document.querySelector('[data-count="glossary"]');
        if (badge) badge.textContent = terms.length;
        renderCats();
        renderList();
        renderDetail();
        UI.toast('已删除「' + t.abbr + '」');
      });
    });
  }

  function openAddModal() {
    var defaultCat = state.cat !== 'all' ? state.cat : 'trend';
    var defaultColor = catMap[defaultCat] ? catMap[defaultCat].color : '#1c5d4a';
    var body =
      '<div class="form-grid">' +
        '<div class="field"><label for="ntAbbr">缩写 <span class="req">*</span></label>' +
          '<input class="input" id="ntAbbr" placeholder="如 H2" autocomplete="off"></div>' +
        '<div class="field"><label for="ntColor">字体颜色</label>' +
          '<div class="hstack"><input class="input" type="color" id="ntColor" value="' + defaultColor + '">' +
          '<code class="mono" id="ntColorHex" style="font-size:11px;color:var(--ink-3)">' + defaultColor + '</code></div></div>' +
        '<div class="field span-2"><label for="ntZh">中文释义 <span class="req">*</span></label>' +
          '<textarea class="textarea" id="ntZh" placeholder="用一句话说明这个术语在价格行为中的含义" style="min-height:76px"></textarea></div>' +
        '<div class="field span-2"><label for="ntEn">英文原文</label>' +
          '<textarea class="textarea" id="ntEn" placeholder="English definition" style="min-height:64px"></textarea></div>' +
        '<div class="field"><label for="ntCat">主题</label><select class="select" id="ntCat">' +
          MOCK.categories.map(function (c) { return '<option value="' + c.id + '" ' + (c.id === defaultCat ? 'selected' : '') + '>' + UI.esc(c.zh) + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="field"><label for="ntSec">字母分组</label><select class="select" id="ntSec">' +
          MOCK.sections.map(function (s, i) { return '<option value="' + i + '">' + UI.esc(s) + '</option>'; }).join('') +
        '</select></div>' +
      '</div>' +
      '<div class="side-note" style="margin-top:14px">预览：<span id="ntPreview" style="color:' + defaultColor + ';font-family:var(--font-mono);font-size:26px;font-weight:700;margin-left:6px">NEW</span>' +
      '<div id="ntZhPreview" class="muted" style="margin-top:4px;font-size:11px">中文释义会显示在这里</div></div>';

    var m = UI.openModal({
      title: '新增术语',
      sub: '新增后立即出现在列表与搜索中，颜色可随时调整',
      size: 'md',
      body: body,
      footer: '<span class="foot-note">词库当前 ' + terms.length + ' 条</span>' +
        '<div class="foot-actions"><button type="button" class="btn btn--ghost" data-cancel>取消</button>' +
        '<button type="button" class="btn btn--primary" data-save>保存术语</button></div>'
    });

    var abbr = m.el.querySelector('#ntAbbr');
    var zh = m.el.querySelector('#ntZh');
    var en = m.el.querySelector('#ntEn');
    var color = m.el.querySelector('#ntColor');
    var hex = m.el.querySelector('#ntColorHex');
    var cat = m.el.querySelector('#ntCat');
    var sec = m.el.querySelector('#ntSec');
    var preview = m.el.querySelector('#ntPreview');
    var zhPreview = m.el.querySelector('#ntZhPreview');

    function syncColor() {
      hex.textContent = color.value;
      preview.style.color = color.value;
    }
    color.addEventListener('input', syncColor);
    cat.addEventListener('change', function () {
      var c = catMap[cat.value];
      if (c) { color.value = c.color; syncColor(); }
    });
    abbr.addEventListener('input', function () { preview.textContent = abbr.value.trim() || 'NEW'; });
    zh.addEventListener('input', function () { zhPreview.textContent = zh.value.trim() || '中文释义会显示在这里'; });
    m.el.querySelector('[data-cancel]').addEventListener('click', m.close);
    m.el.querySelector('[data-save]').addEventListener('click', function () {
      var a = abbr.value.trim();
      var z = zh.value.trim();
      if (!a) { abbr.classList.add('input--error'); abbr.focus(); UI.toast('请填写缩写', 'error'); return; }
      if (!z) { zh.classList.add('input--error'); zh.focus(); UI.toast('请填写中文释义', 'error'); return; }
      if (terms.some(function (t) { return t.abbr.toLowerCase() === a.toLowerCase(); })) {
        abbr.classList.add('input--error');
        abbr.focus();
        UI.toast('缩写「' + a + '」已存在', 'error');
        return;
      }
      var term = {
        id: 't-' + Date.now().toString(36),
        abbr: a,
        en: en.value.trim(),
        zh: z,
        cat: cat.value,
        sec: Number(sec.value),
        color: color.value,
        custom: true
      };
      Api.saveTerm(term).then(function (saved) {
        terms.unshift(saved);
        state.q = '';
        state.cat = 'all';
        state.selectedId = saved.id;
        searchEl.value = '';
        document.getElementById('glossaryEyebrow').textContent = 'GLOSSARY · ' + terms.length + ' 条';
        var badge = document.querySelector('[data-count="glossary"]');
        if (badge) badge.textContent = terms.length;
        renderCats();
        renderList();
        renderDetail();
        m.close();
        UI.toast('已新增术语「' + saved.abbr + '」');
      });
    });

    setTimeout(function () { abbr.focus(); }, 60);
  }

  catNav.addEventListener('click', function (e) {
    var btn = e.target.closest('.cat-btn');
    if (!btn) return;
    state.cat = btn.getAttribute('data-cat');
    renderCats();
    renderList();
  });

  searchEl.addEventListener('input', UI.debounce(function (e) {
    state.q = e.target.value;
    renderCats();
    renderList();
  }, 140));

  document.querySelectorAll('.view-toggle button').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.getAttribute('data-view');
      if (v === state.view) return;
      state.view = v;
      document.querySelectorAll('.view-toggle button').forEach(function (x) {
        x.classList.toggle('is-active', x === b);
      });
      renderList();
    });
  });

  listEl.addEventListener('click', function (e) {
    var clear = e.target.closest('[data-clear]');
    if (clear) {
      state.q = '';
      state.cat = 'all';
      searchEl.value = '';
      renderCats();
      renderList();
      searchEl.focus();
      return;
    }
    var row = e.target.closest('.term-row');
    if (!row) return;
    state.selectedId = row.getAttribute('data-id');
    var scroll = listEl.scrollTop;
    renderList();
    listEl.scrollTop = scroll;
    renderDetail();
  });

  document.getElementById('addTermBtn').addEventListener('click', openAddModal);

  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea';
    if (e.key === '/' && !typing) {
      e.preventDefault();
      searchEl.focus();
      searchEl.select();
    } else if (e.key === 'Escape' && e.target === searchEl && searchEl.value) {
      searchEl.value = '';
      state.q = '';
      renderCats();
      renderList();
    }
  });

  Api.listTerms().then(function (list) {
    terms = list;
    MOCK.categories.forEach(function (c) { catMap[c.id] = c; });
    document.getElementById('glossaryEyebrow').textContent = 'GLOSSARY · ' + terms.length + ' 条';
    var badge = document.querySelector('[data-count="glossary"]');
    if (badge) badge.textContent = terms.length;
    if (!state.selectedId || !terms.some(function (t) { return t.id === state.selectedId; })) {
      state.selectedId = terms[0] ? terms[0].id : null;
    }
    renderCats();
    renderList();
    renderDetail();
  }).catch(function () {
    listEl.innerHTML = UI.emptyState('alert-triangle', '词库加载失败', '请刷新页面重试。');
    UI.mountIcons(listEl);
  });
})();
