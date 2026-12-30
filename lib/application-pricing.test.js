const test = require('node:test');
const assert = require('node:assert/strict');
const pricing = require('./application-pricing.json');
const { getConsultancyFee } = require('./promo');

test('Infinity exposes the four approved application tiers and fees', () => {
  assert.deepEqual(pricing.plans.map(({ id, fee }) => [id, fee]), [
    ['free', 0],
    ['professional', 2999],
    ['premium', 5999],
    ['elite', 14999]
  ]);
  for (const plan of pricing.plans) assert.equal(getConsultancyFee('No', plan.id), plan.fee);
});
