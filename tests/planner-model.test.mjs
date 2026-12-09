import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocationTotal, freedomNumber, futureValue, monthsToTarget, requiredContribution,
} from '../src/components/wealth-goal/planner-model.ts';

test('Freedom Number uses the stated net monthly cash yield', () => {
  assert.equal(freedomNumber(5_000_000, 1), 500_000_000);
  assert.equal(freedomNumber(5_000_000, 0), null);
  assert.equal(freedomNumber(-1, 1), null);
});

test('timeline and budget illustrations match the reference vectors', () => {
  const target = 500_000_000;
  assert.equal(Math.round(requiredContribution(target, 0, 12, 0, 120)), 2_252_962);
  assert.equal(Math.round(requiredContribution(target, 0, 12, 0, 180)), 1_060_540);
  assert.equal(Math.round(requiredContribution(target, 0, 12, 0, 240)), 548_720);
  assert.equal(Math.round(requiredContribution(target, 0, 0, 0, 180)), 2_777_778);
  assert.equal(monthsToTarget(target, 0, 1_000_000, 12, 0), 186);
  assert.equal(monthsToTarget(target, 0, 0, 0, 0), null);
  assert.equal(monthsToTarget(target, target, 0, 0, 0), 0);
});

test('annual step-ups begin at month 13 and allocation can remain unconfigured', () => {
  assert.equal(futureValue(0, 100, 0, 12, 10), 1_200);
  assert.equal(futureValue(0, 100, 0, 13, 10), 1_310);
  assert.equal(allocationTotal({}), 0);
  assert.equal(allocationTotal({ collective: 95 }), 95);
  assert.equal(allocationTotal({ stocks: 100 }), 100);
});
