/* 异步桩服务层：签名与未来真实接口保持一致，当前读写 Store / localStorage。
   正式版替换时只需改函数体，页面调用处不动。
   约定：
   - GET    /api/orders                 → Array<Order>
   - GET    /api/orders/:id             → Order | null
   - POST   /api/orders                 → Order
   - PUT    /api/orders/:id             → Order
   - DELETE /api/orders/:id             → { ok: true }
   - GET    /api/reviews                → Array<Review>
   - GET    /api/reviews/:id            → Review | null
   - POST   /api/reviews                → Review
   - DELETE /api/reviews/:id            → { ok: true }
   - GET    /api/terms                  → Array<Term>
   - POST   /api/terms                  → Term
   - PATCH  /api/terms/:id              → Term
   - DELETE /api/terms/:id              → { ok: true }
   - POST   /api/export/orders          → { filename, count }
*/
(function () {
  'use strict';

  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function delay(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

  var Api = {
    async listOrders() {
      // TODO: replace with fetch('/api/orders')
      await delay(150);
      return clone(Store.orders()).sort(function (a, b) {
        return a.openTime < b.openTime ? 1 : a.openTime > b.openTime ? -1 : 0;
      });
    },

    async getOrder(id) {
      // TODO: replace with fetch('/api/orders/' + id)
      await delay(90);
      return Store.getOrder(id);
    },

    async saveOrder(order) {
      // TODO: replace with POST/PUT /api/orders
      await delay(220);
      return Store.saveOrder(order);
    },

    async deleteOrder(id) {
      // TODO: replace with DELETE /api/orders/:id
      await delay(160);
      Store.deleteOrder(id);
      return { ok: true };
    },

    async listReviews() {
      // TODO: replace with fetch('/api/reviews')
      await delay(140);
      return clone(Store.reviews()).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    },

    async getReview(id) {
      // TODO: replace with fetch('/api/reviews/' + id)
      await delay(90);
      return Store.getReview(id);
    },

    async saveReview(review) {
      // TODO: replace with POST/PUT /api/reviews
      await delay(220);
      return Store.saveReview(review);
    },

    async deleteReview(id) {
      // TODO: replace with DELETE /api/reviews/:id
      await delay(160);
      Store.deleteReview(id);
      return { ok: true };
    },

    async listTerms() {
      // TODO: replace with fetch('/api/terms')
      await delay(120);
      return clone(Store.terms());
    },

    async saveTerm(term) {
      // TODO: replace with POST/PATCH /api/terms
      await delay(140);
      return Store.saveTerm(term);
    },

    async deleteTerm(id) {
      // TODO: replace with DELETE /api/terms/:id
      await delay(140);
      Store.deleteTerm(id);
      return { ok: true };
    },

    async exportOrders(ids) {
      // TODO: replace with POST /api/export/orders and real xlsx writing
      await delay(700);
      return { filename: MOCK.exportName, count: ids.length };
    }
  };

  window.Api = Api;
})();
