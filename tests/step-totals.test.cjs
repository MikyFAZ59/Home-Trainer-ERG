const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const code = html.slice(html.indexOf('function effortStats('), html.indexOf('const formatDistance='));

test('effortStats totals every step as well as the efforts', () => {
 const context = vm.createContext({watts: w => `${Math.round(w)} W`, rpm: c => `${Math.round(c)} rpm`});
 vm.runInContext(code, context);
 context.session = {
  pts: Array.from({length: 9}, (_, i) => ({w: 100 + i * 10, c: 80, hr: 120})),
  laps: [{from: 0, T: 3, D: 30, U: 3000, type: 'warmup'}, {from: 3, T: 3, D: 30, U: 6000, type: 'effort'}, {from: 6, T: 3, D: 30, U: 2000, type: 'recovery'}]
 };
 const result = vm.runInContext('effortStats(session)', context);
 assert.equal(result.efforts.length, 1);
 assert.equal(result.work, 6000);
 assert.equal(result.steps.length, 3);
 assert.equal(result.all.duration, 9);
 assert.equal(result.all.work, 11000);
 assert.equal(result.all.powers.length, 9);
});
