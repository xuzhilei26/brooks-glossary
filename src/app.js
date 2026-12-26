(function () {
  'use strict';

  // 页面脚本：词库来自 Rust 端（Tauri 命令 get_glossary），
  // 这里负责分类导航、搜索高亮、按主题 / 按原字母两种视图的渲染与交互。

  // 词条数据（启动时由后端下发后填充）：
  // a = 缩写，d = 英文原文，z = 中文释义，c = 主题分类 id，s = 原字母分组索引（0–4）
  var DATA = [];
  // 主题分类（由后端下发：id、中文名、英文名、颜色、说明、词条数）
  var CATS = [];
  // 原页面的 5 个字母分组，顺序与原页面一致
  var SECTIONS = [];
  var TOTAL = DATA.length;


  var CAT_BY_ID = {};
  CATS.forEach(function (c) { CAT_BY_ID[c.id] = c; });

  // 页面状态：q 为搜索词；cat 为当前主题（'all' 表示全部）；view 为视图（theme 按主题 / alpha 按原字母）
  var state = { q: '', cat: 'all', view: 'theme' };
  var listEl = document.getElementById('list');
  var navEl = document.getElementById('catnav');
  var statusEl = document.getElementById('status');
  var qEl = document.getElementById('q');

  // HTML 转义：缩写与释义拼接进页面之前统一处理特殊字符
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // 转义正则元字符，供搜索高亮构造正则表达式使用
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  // 高亮命中：先整体转义，再把匹配到的搜索词包裹为 <mark>，避免特殊字符破坏结构
  function hi(text, q) {
    var safe = esc(text);
    if (!q) return safe;
    var re = new RegExp('(' + escRe(esc(q)) + ')', 'gi');
    return safe.replace(re, '<mark>$1</mark>');
  }

  // 匹配规则：缩写、中文释义或英文原文包含搜索词（忽略大小写）
  function match(e, q) {
    if (!q) return true;
    var n = q.toLowerCase();
    return e.a.toLowerCase().indexOf(n) > -1 ||
      e.z.toLowerCase().indexOf(n) > -1 ||
      e.d.toLowerCase().indexOf(n) > -1;
  }

  /* ---------- 侧边栏导航：生成分类按钮并同步各分类命中数量 ---------- */
  // 依据后端下发的分类生成侧边栏按钮（“全部术语” + 各主题）
  function buildNav() {
    navEl.innerHTML =
      '<button type="button" class="catbtn is-active" data-cat="all">' +
      '<span class="dot dot--all" aria-hidden="true"></span>' +
      '<span class="catbtn__name">全部术语</span><span class="catbtn__n">' + TOTAL + '</span></button>' +
      CATS.map(function (c) {
        return '<button type="button" class="catbtn" data-cat="' + c.id + '">' +
          '<span class="dot" style="--c:' + c.color + '" aria-hidden="true"></span>' +
          '<span class="catbtn__name">' + esc(c.zh) + '</span>' +
          '<span class="catbtn__n">' + c.count + '</span></button>';
      }).join('');
  }

  // 根据当前搜索词重新统计每个分类按钮的命中条数，并标记选中态
  function updateNav() {
    var q = state.q.trim();
    var btns = navEl.querySelectorAll('.catbtn');
    for (var i = 0; i < btns.length; i++) {
      var btn = btns[i];
      var cat = btn.getAttribute('data-cat');
      var isOn = cat === state.cat;
      btn.classList.toggle('is-active', isOn);
      btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
      var n = 0;
      for (var j = 0; j < DATA.length; j++) {
        var e = DATA[j];
        if ((cat === 'all' || e.c === cat) && match(e, q)) n++;
      }
      btn.querySelector('.catbtn__n').textContent = n;
    }
  }

  /* ---------- 列表渲染：按主题或按原字母分组输出词条 ---------- */
  // 生成单条词条的 HTML：中文释义为主，英文原文默认收起；idx 控制入场动画的递增延迟
  function entryHTML(e, q, idx, tagText, color) {
    var delay = Math.min(idx, 14) * 24;
    return '<article class="entry" style="--c:' + color + ';--d:' + delay + 'ms">' +
      '<span class="abbr">' + hi(e.a, q) + '</span>' +
      '<div class="desc-wrap">' +
        '<p class="desc">' + hi(e.z, q) + '</p>' +
        '<p class="desc desc-en" lang="en">' + hi(e.d, q) + '</p>' +
      '</div>' +
      '<span class="tag">' + esc(tagText) + '</span>' +
      '</article>';
  }

  // 按当前状态（搜索词 / 主题 / 视图）重绘词条列表与状态栏
  function render() {
    var q = state.q.trim();
    // 搜索时临时展开英文原文，方便确认命中原因
    document.body.classList.toggle('is-searching', !!q);
    var filtered = DATA.filter(function (e) {
      return (state.cat === 'all' || e.c === state.cat) && match(e, q);
    });

    var html = '';
    var groupCount = 0;

    // 主题视图：遍历 11 个主题，无命中的分组直接跳过
    if (state.view === 'theme') {
      CATS.forEach(function (c, ci) {
        if (state.cat !== 'all' && state.cat !== c.id) return;
        var rows = filtered.filter(function (e) { return e.c === c.id; });
        if (!rows.length) return;
        groupCount++;
        html += '<section class="group" style="--c:' + c.color + '">' +
          '<header class="gh">' +
          '<span class="gh__num">' + (ci + 1 < 10 ? '0' : '') + (ci + 1) + '</span>' +
          '<h2 class="gh__title">' + esc(c.zh) + ' <span class="en">' + esc(c.en) + '</span>' +
          '<span class="cnt">' + rows.length + ' 个</span></h2>' +
          '<p class="gh__desc">' + esc(c.desc) + '</p>' +
          '</header>' +
          rows.map(function (e, i) {
            return entryHTML(e, q, i, SECTIONS[e.s], c.color);
          }).join('') +
          '</section>';
      });
    } else {
      // 原字母视图：沿用原页面的 5 个分组与顺序，词条标签改为所属主题
      SECTIONS.forEach(function (name, si) {
        var rows = filtered.filter(function (e) { return e.s === si; });
        if (!rows.length) return;
        groupCount++;
        html += '<section class="group" style="--c:#c3441b">' +
          '<header class="gh">' +
          '<span class="gh__num">' + (si + 1 < 10 ? '0' : '') + (si + 1) + '</span>' +
          '<h2 class="gh__title">' + esc(name) + ' <span class="en">原页面分组</span>' +
          '<span class="cnt">' + rows.length + ' 个</span></h2>' +
          '<p class="gh__desc">原页面按字母顺序划分的第 ' + (si + 1) + ' 个分组，此处保持原分组与原始顺序。</p>' +
          '</header>' +
          rows.map(function (e, i) {
            return entryHTML(e, q, i, CAT_BY_ID[e.c].zh, CAT_BY_ID[e.c].color);
          }).join('') +
          '</section>';
      });
    }

    // 无命中时展示空状态与“清除搜索与筛选”按钮
    if (!filtered.length) {
      html = '<div class="empty">' +
        '<div class="empty__glyph" aria-hidden="true">∅</div>' +
        '<h2 class="empty__title">没有找到匹配的缩写</h2>' +
        '<p class="empty__text">没有与 “' + esc(q) + '” 相符的词条，换个关键词，或清除当前筛选。</p>' +
        '<button type="button" class="empty__btn" id="resetBtn">清除搜索与筛选</button>' +
        '</div>';
    }

    listEl.innerHTML = html;

    // 状态栏文案：搜索命中 / 主题筛选 / 全部词条三种情况
    var n = filtered.length;
    var label;
    if (q) label = '搜索 “' + esc(q) + '” · 命中 <b>' + n + '</b> / ' + TOTAL + ' 条';
    else if (state.cat !== 'all') label = '主题：' + esc(CAT_BY_ID[state.cat].zh) + ' · <b>' + n + '</b> 条';
    else label = '共 <b>' + TOTAL + '</b> 条缩写 · ' + (state.view === 'theme' ? CATS.length + ' 个主题' : SECTIONS.length + ' 个字母分组');
    statusEl.innerHTML = label + ' · 当前显示 ' + groupCount + ' 个分组';

    // 空状态里的重置按钮：清空搜索词与主题筛选，并重新聚焦搜索框
    var reset = document.getElementById('resetBtn');
    if (reset) reset.addEventListener('click', function () {
      state.q = '';
      qEl.value = '';
      state.cat = 'all';
      updateNav();
      render();
      qEl.focus();
    });
  }

  /* ---------- 事件绑定：搜索、视图切换、分类点击与快捷键 ---------- */
  // 搜索框输入：实时更新导航计数与词条列表
  qEl.addEventListener('input', function () {
    state.q = qEl.value;
    updateNav();
    render();
  });

  // 英文原文开关：切换后显示 / 隐藏每条词条下方的英文原释义
  var enBtn = document.getElementById('enToggle');
  if (enBtn) enBtn.addEventListener('click', function () {
    var on = document.body.classList.toggle('show-en');
    enBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });

  // 视图切换按钮：同步选中态后重新渲染
  document.querySelectorAll('.viewtoggle__btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var v = btn.getAttribute('data-view');
      if (v === state.view) return;
      state.view = v;
      document.querySelectorAll('.viewtoggle__btn').forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      render();
    });
  });

  // 分类点击：事件委托到侧边栏容器，切换当前主题
  navEl.addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('.catbtn') : null;
    if (!btn) return;
    state.cat = btn.getAttribute('data-cat');
    updateNav();
    render();
  });

  // 全局快捷键：按 / 聚焦搜索框；在搜索框内按 Esc 清空，再按一次失焦
  document.addEventListener('keydown', function (ev) {
    var tag = (ev.target && ev.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea';
    if (ev.key === '/' && !typing) {
      ev.preventDefault();
      qEl.focus();
      qEl.select();
    } else if (ev.key === 'Escape' && ev.target === qEl) {
      if (qEl.value) {
        qEl.value = '';
        state.q = '';
        updateNav();
        render();
      } else {
        qEl.blur();
      }
    }
  });

  // 启动：通过 Tauri 命令向 Rust 端读取完整词库，成功后生成导航并首次渲染
  async function boot() {
    try {
      if (!window.__TAURI__ || !window.__TAURI__.core) {
        throw new Error('未检测到 Tauri 运行环境，请在桌面应用内打开本页面。');
      }
      var res = await window.__TAURI__.core.invoke('get_glossary');
      // 把后端字段映射为页面内部使用的短字段
      DATA = res.entries.map(function (e) {
        return { a: e.abbr, d: e.en, z: e.zh, c: e.cat, s: e.sec };
      });
      CATS = res.categories;
      SECTIONS = res.sections;
      TOTAL = DATA.length;
      CAT_BY_ID = {};
      CATS.forEach(function (c) { CAT_BY_ID[c.id] = c; });
    } catch (err) {
      // 加载失败：保留错误信息，方便排查后端数据或权限问题
      var msg = err && err.message ? err.message : String(err);
      statusEl.textContent = '词库加载失败';
      listEl.innerHTML = '<div class="empty">' +
        '<div class="empty__glyph" aria-hidden="true">!</div>' +
        '<h2 class="empty__title">词库加载失败</h2>' +
        '<p class="empty__text">' + esc(msg) + '</p>' +
        '</div>';
      return;
    }
    buildNav();
    updateNav();
    render();
  }

  boot();
})();
