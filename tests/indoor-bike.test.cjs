const withUnits=require('./with-units.js');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const parser = html.slice(html.indexOf('function data(e){'), html.indexOf('const fresh='));
const command = html.slice(html.indexOf('const powerCommand='), html.indexOf('function send(){'));

function parse(bytes, previous = null) {
 const context = withUnits(vm.createContext({M: previous, Date}));
 vm.runInContext(parser, context);
 context.data({target: {value: new DataView(new Uint8Array(bytes).buffer)}});
 return context.M;
}

test('reads speed, cadence and power from FTMS Indoor Bike Data', () => {
 // Drapeaux 0x44 : vitesse présente, cadence (bit 2) et puissance (bit 6).
 const m = parse([0x44, 0, 0x8a, 0x0c, 0xb0, 0, 0xf5, 0]);
 assert.equal(m.v, 32.1);
 assert.equal(m.c, 88);
 assert.equal(m.w, 245);
 assert.equal(m.wHistory.length, 1);
});

test('skips optional fields that precede power', () => {
 // Vitesse, cadence, cadence moyenne (bit 3), distance (bit 4), résistance (bit 5), puissance (bit 6).
 const m = parse([0x7c, 0, 0xe8, 0x03, 0xb4, 0, 0, 0, 1, 2, 3, 9, 0, 0x2c, 0x01]);
 assert.equal(m.c, 90);
 assert.equal(m.w, 300);
});

test('ignores truncated packets instead of inventing values', () => {
 const previous = {w: 200, t: 1};
 assert.equal(parse([0x44, 0, 0x8a], previous), previous);
});

test('sends ERG target power, or releases resistance at 0 W', () => {
 const context = withUnits(vm.createContext({}));
 vm.runInContext(command, context);
 assert.deepEqual(Array.from(vm.runInContext('powerCommand(250)', context)), [5, 250, 0]);
 assert.deepEqual(Array.from(vm.runInContext('powerCommand(1800)', context)), [5, 8, 7]);
 assert.deepEqual(Array.from(vm.runInContext('powerCommand(0)', context)), [4, 0]);
});

test('detects pedaling with thresholds that ignore residual values after stopping', () => {
 const context = withUnits(vm.createContext({}));
 vm.runInContext(html.slice(html.indexOf('const MIN_PEDALING_CADENCE='), html.indexOf('function freePedaling(')), context);
 const pedaling = (c, w) => vm.runInContext(`pedalingFrom(${c}, ${w})`, context);
 assert.equal(pedaling(85, 150), true);
 assert.equal(pedaling(15, 0), true);
 assert.equal(pedaling(8, 150), false);
 assert.equal(pedaling(0, 120), false);
 assert.equal(pedaling(null, 120), true);
 assert.equal(pedaling(null, 12), false);
 assert.equal(pedaling(null, null), false);
});
