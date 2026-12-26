/* 前端唯一后端入口：全部改为 Tauri invoke（命令名与 src-tauri/src/commands.rs 一一对应）。
   演示层 mock.js / store.js 已移除；页面只通过 window.Api 取数。 */
(function () {
  'use strict';

  function invoke(cmd, args) {
    var core = window.__TAURI__ && window.__TAURI__.core;
    if (!core || typeof core.invoke !== 'function') {
      return Promise.reject(new Error('未检测到 Tauri 运行环境：请在桌面应用中打开（浏览器仅用于静态预览）'));
    }
    return core.invoke(cmd, args || {});
  }

  var Api = {
    // 术语
    getGlossary: function () { return invoke('get_glossary'); },
    addTerm: function (input) { return invoke('add_term', { input: input }); },
    updateTermColor: function (id, color) { return invoke('update_term_color', { id: id, color: color }); },
    deleteTerm: function (id) { return invoke('delete_term', { id: id }); },

    // 订单
    listOrders: function (query) { return invoke('list_orders', { query: query || {} }); },
    getOrder: function (id) { return invoke('get_order', { id: Number(id) }); },
    saveOrder: function (input) { return invoke('save_order', { input: input }); },
    deleteOrder: function (id) { return invoke('delete_order', { id: Number(id) }); },

    // 复盘
    listReviews: function (query) { return invoke('list_reviews', { query: query || {} }); },
    getReview: function (id) { return invoke('get_review', { id: String(id) }); },
    getReviewByDate: function (date) { return invoke('get_review_by_date', { date: String(date) }); },
    saveReview: function (input) { return invoke('save_review', { input: input }); },
    deleteReview: function (id) { return invoke('delete_review', { id: String(id) }); },

    // 截图 / 设置 / 导出
    getScreenshotData: function (id) { return invoke('get_screenshot_data', { id: Number(id) }); },
    getSettings: function () { return invoke('get_settings'); },
    updateSettings: function (input) { return invoke('update_settings', { input: input }); },
    getExportSchema: function () { return invoke('get_export_schema'); },
    exportOrders: function (request) { return invoke('export_orders', { request: request || {} }); }
  };

  window.Api = Api;
})();
