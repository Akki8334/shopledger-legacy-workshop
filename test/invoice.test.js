var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

test('invoice totals and GST match checkout for HSN slabs and coupons', function () {
  var items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 640, qty: 1 },
    { id: 2, name: 'Oil', hsn: '1512', price: 190, qty: 2 }
  ];
  var checkout = pricing.computeTotals(items, 'SAVE10');
  var figures = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });

  assert.equal(figures.subtotal, checkout.subtotal);
  assert.equal(figures.discount, checkout.discount);
  assert.equal(figures.tax, checkout.tax);
  assert.equal(figures.cgst, checkout.cgst);
  assert.equal(figures.sgst, checkout.sgst);
  assert.equal(figures.total, checkout.total);
});

test('invoice uses the HSN GST slab used by checkout', function () {
  var items = [{ id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 1 }];
  var order = { items: items, coupon: '' };

  assert.equal(pricing.computeTotals(items, '').tax, 5);
  assert.equal(pricing.computeTotals(items, '').total, 105);
  assert.deepEqual(invoice.computeInvoiceFigures(order), {
    subtotal: 100,
    discount: 0,
    tax: 5,
    cgst: 2.5,
    sgst: 2.5,
    total: 105,
    rows: [{
      name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 100,
      gstPercent: 5, line: 100, lineTax: 5
    }]
  });
});

test('invoice treats a decimal gstRate as a decimal rate, like checkout', function () {
  var order = {
    items: [{ name: 'Decimal rate item', gstRate: 0.05, price: 100, qty: 1 }]
  };

  assert.equal(invoice.computeInvoiceFigures(order).rows[0].gstPercent, 5);
  assert.equal(invoice.computeInvoiceFigures(order).tax, 5);
});

test('invoice applies percentage coupon on subtotal, like checkout', function () {
  var items = [{ name: 'Goods', hsn: '1006', price: 1000, qty: 1 }];
  var order = { items: items, coupon: 'SAVE10' };

  assert.equal(pricing.computeTotals(items, 'SAVE10').discount, 100);
  assert.equal(invoice.computeInvoiceFigures(order).discount, 100);
  assert.equal(invoice.computeInvoiceFigures(order).total, 945);
});

test('invoice ignores an inactive coupon, like checkout', function () {
  var order = {
    items: [{ name: 'Goods', price: 1000, qty: 1 }],
    coupon: 'DIWALI20'
  };

  assert.equal(invoice.computeInvoiceFigures(order).discount, 0);
});

test('invoice render agrees with the ledger total for checkout figures', function () {
  var html = invoice.render({
    id: 42,
    date: '2026-11-28',
    items: [{ name: 'Rice', hsn: '1006', price: 100, qty: 1 }],
    coupon: '',
    total: 105
  });

  assert.match(html, /Invoice Total<\/td><td class="r">₹105\.00/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
