/* 本地状态层：localStorage 持久化，首次进入用 mock.js 播种。
   只负责数据读写，不碰 DOM；页面通过 api.js 的异步桩访问。 */
(function () {
  'use strict';

  var KEY = 'reviewdesk.v1';
  var memory = null;
  var persistent = true;

  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      persistent = false;
      return memory;
    }
  }

  function write(data) {
    memory = data;
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (err) {
      // file:// 或空间不足时退回内存态，页面仍可完整演示
      persistent = false;
    }
  }

  var Store = {
    data: null,
    persistent: true,

    init: function () {
      var stored = read();
      if (!stored || stored.seedVersion !== MOCK.seedVersion) {
        stored = {
          seedVersion: MOCK.seedVersion,
          orders: clone(MOCK.orders),
          reviews: clone(MOCK.reviews),
          terms: clone(MOCK.terms)
        };
        write(stored);
      }
      this.data = stored;
      this.persistent = persistent;
      return this;
    },

    save: function () { write(this.data); this.persistent = persistent; },

    counts: function () {
      return { orders: this.data.orders.length, reviews: this.data.reviews.length, terms: this.data.terms.length };
    },

    orders: function () { return clone(this.data.orders); },
    getOrder: function (id) {
      var n = Number(id);
      return clone(this.data.orders.find(function (o) { return o.id === n; }) || null);
    },
    nextOrderId: function () {
      return this.data.orders.reduce(function (m, o) { return Math.max(m, o.id); }, 0) + 1;
    },
    saveOrder: function (order) {
      var list = this.data.orders;
      var i = list.findIndex(function (o) { return o.id === order.id; });
      if (i >= 0) list[i] = clone(order); else list.push(clone(order));
      this.save();
      return clone(order);
    },
    deleteOrder: function (id) {
      var n = Number(id);
      this.data.orders = this.data.orders.filter(function (o) { return o.id !== n; });
      this.data.reviews.forEach(function (r) {
        r.orderIds = (r.orderIds || []).filter(function (oid) { return oid !== n; });
      });
      this.save();
    },

    reviews: function () { return clone(this.data.reviews); },
    getReview: function (id) {
      return clone(this.data.reviews.find(function (r) { return r.id === id; }) || null);
    },
    getReviewByDate: function (date) {
      return clone(this.data.reviews.find(function (r) { return r.date === date; }) || null);
    },
    saveReview: function (review) {
      var list = this.data.reviews;
      var i = list.findIndex(function (r) { return r.id === review.id; });
      if (i >= 0) list[i] = clone(review); else list.push(clone(review));
      this.save();
      return clone(review);
    },
    deleteReview: function (id) {
      this.data.reviews = this.data.reviews.filter(function (r) { return r.id !== id; });
      this.save();
    },
    findReviewForOrder: function (orderId) {
      var n = Number(orderId);
      var hit = this.data.reviews.find(function (r) {
        return (r.orderIds || []).indexOf(n) >= 0;
      });
      return clone(hit || null);
    },

    terms: function () { return clone(this.data.terms); },
    getTerm: function (id) {
      return clone(this.data.terms.find(function (t) { return t.id === id; }) || null);
    },
    saveTerm: function (term) {
      var list = this.data.terms;
      var i = list.findIndex(function (t) { return t.id === term.id; });
      if (i >= 0) list[i] = clone(term); else list.unshift(clone(term));
      this.save();
      return clone(term);
    },
    deleteTerm: function (id) {
      this.data.terms = this.data.terms.filter(function (t) { return t.id !== id; });
      this.save();
    },
    reset: function () {
      try { localStorage.removeItem(KEY); } catch (err) { /* ignore */ }
      memory = null;
      this.init();
    }
  };

  window.Store = Store.init();
})();
