const withUnits=require('./with-units.js');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const cut = (from, to) => {
 const a = html.indexOf(from), b = html.indexOf(to, a);
 assert.ok(a >= 0 && b > a, from);
 return html.slice(a, b);
};
const code = cut('function data(e){', 'function treadmillDisconnected(){') + cut('function tick(){', 'function advance(){');

// Paquets FTMS réels (vitesse, puis cadence et puissance si présentes) reçus toutes les 250 ms.
function harness({free = false, simulated = false} = {}) {
 let now = 100000;
 const S = {free, simulated, autoControl:!simulated, waiting:false, idle:false, paused:false, T:0, D:0, U:0, last:now, clock:now,
  t0:now, q:[{t:600, w:200, c:90}], k:0, el:0, pts:[{time:now}], laps:[{T:0, D:0, U:0}], missingSpeed:0, missingPower:0, freePower:200};
 const context = withUnits(vm.createContext({Date:{now:() => now}, S, M:null, treadmillData:{}, $:() => ({checked:false, value:'10'}),
  draw() {}, advance() {}, speakSegment() {},
  point() { S.pts.push({time:S.clock}); }}));
 vm.runInContext(code, context);
 return {
  S, context,
  run(seconds, v, c, w) {
   for (let i = 0; i < seconds * 4; i++) {
    now += 250;
    if (v !== undefined) {
     const bytes = [(c === null ? 0 : 4) | (w === null ? 0 : 64), 0];
     const push = n => bytes.push(n & 255, n >> 8);
     push(v * 100); if (c !== null) push(c * 2); if (w !== null) push(w);
     context.data({target:{value:new DataView(new Uint8Array(bytes).buffer)}});
    }
    vm.runInContext('tick()', context);
   }
  }
 };
}

for (const free of [false, true]) {
 const mode = free ? 'séance libre' : 'séance programmée';
 const stops = (name, ...sample) => test(`${mode} : pause automatique, ${name}`, () => {
  const h = harness({free});
  h.run(10, 30, 90, 200);
  assert.ok(Math.abs(h.S.T - 10) < 0.3);
  h.run(5, ...sample);
  assert.equal(h.S.idle, true);
  const stopped = h.S.T;
  assert.ok(stopped < 14, `arrêt en moins de 4 s (${stopped})`);
  h.run(60, ...sample);
  assert.equal(h.S.T, stopped);
  h.run(5, 30, 90, 200);
  assert.equal(h.S.idle, false);
  assert.ok(h.S.T >= stopped + 4.5);
 });
 stops('cadence à zéro', 10, 0, 0);
 stops('cadence qui n’est plus transmise', 10, null, 0);
 stops('home trainer connecté mais muet');
 stops('cadence figée à 0 W', 10, 90, 0);
 stops('roue arrêtée avec valeurs figées', 0, 90, 200);
}

test('la perte de connexion ne relance pas un chrono en pause', () => {
 const h = harness();
 h.run(5, 30, 90, 200);
 h.run(5, 10, 0, 0);
 const stopped = h.S.T;
 h.context.M = null; h.context.treadmillData = null;
 h.run(60);
 assert.equal(h.S.T, stopped);
});

test('la perte de connexion en plein effort ne bloque pas la séance programmée', () => {
 const h = harness();
 h.run(5, 30, 90, 200);
 h.context.M = null; h.context.treadmillData = null;
 h.run(10);
 assert.ok(h.S.T > 14.5);
});

test('la simulation continue sans home trainer', () => {
 const h = harness({simulated:true});
 h.run(10);
 assert.ok(Math.abs(h.S.T - 10) < 0.01);
});
