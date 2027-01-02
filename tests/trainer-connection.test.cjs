const withUnits=require('./with-units.js');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const source = html.slice(html.indexOf('let cp=null,M=null,Q=Promise.resolve();'), html.indexOf('function heartRateData'));
const flush = () => new Promise(resolve => setImmediate(resolve));

function device(id, failures = 0) {
 const listeners = new Map();
 const data = {
  addEventListener() {}, removeEventListener() {}, async startNotifications() {}
 };
 const control = {
  async startNotifications() {}, async writeValueWithResponse() {}
 };
 const service = {async getCharacteristic(uuid) { return uuid === 0x2AD2 ? data : control; }};
 const dev = {
  id, name: id, attempts: 0,
  addEventListener(name, fn) { listeners.set(name, fn); },
  removeEventListener(name, fn) { if (listeners.get(name) === fn) listeners.delete(name); },
  gatt: {
   connected: false,
   async connect() {
    dev.attempts++;
    if (dev.attempts <= failures) throw Error('hors de portée');
    this.connected = true;
    return {async getPrimaryService() { return service; }};
   },
   disconnect() { this.connected = false; listeners.get('gattserverdisconnected')?.(); }
  }
 };
 return dev;
}

function harness({id = null, devices = [], bluetooth = {}, storageFails = false} = {}) {
 const indicator = () => ({classList: {toggle() {}}, setAttribute() {}});
 const elements = {bt: {}, bts: {}, ctl: {checked: true}, btIndicator: indicator(), hrIndicator: indicator(), hrStatus: {}};
 const timers = new Map();
 let nextTimer = 0;
 const storage = new Map(id ? [['ht.trainerDeviceId', id]] : []);
 const context = withUnits(vm.createContext({
  $: id => elements[id],
  navigator: {bluetooth: {async getDevices() { return devices; }, ...bluetooth}},
  localStorage: {
   getItem(key) { if (storageFails) throw Error('storage'); return storage.get(key) ?? null; },
   setItem(key, value) { if (storageFails) throw Error('storage'); storage.set(key, value); }
  },
  setTimeout(fn, delay) { const id = ++nextTimer; timers.set(id, {fn, delay}); return id; },
  clearTimeout(id) { timers.delete(id); },
  Uint8Array, S: null
 }));
 vm.runInContext(source, context);
 return {
  elements, timers, storage,
  start() { vm.runInContext('startAutomaticTreadmill()', context); },
  async click() { await elements.bt.onclick(); await flush(); },
  async retry() {
   const [id, timer] = timers.entries().next().value;
   assert.equal(timer.delay, 10000);
   timers.delete(id); timer.fn(); await flush();
  }
 };
}

test('restores only the selected treadmill and retries until connected', async () => {
 const treadmill = device('treadmill', 2), other = device('heart-rate');
 const h = harness({id: 'treadmill', devices: [other, treadmill]});
 h.start(); await flush();
 assert.equal(treadmill.attempts, 1);
 assert.match(h.elements.bts.textContent, /Nouvelle tentative dans 10 s/);
 await h.retry();
 assert.equal(treadmill.attempts, 2);
 await h.retry();
 assert.equal(treadmill.attempts, 3);
 assert.equal(other.attempts, 0);
 assert.equal(h.timers.size, 0);
 assert.match(h.elements.bts.textContent, /Connecté à treadmill/);
 treadmill.gatt.disconnect();
 assert.match(h.elements.bts.textContent, /déconnecté/);
 assert.equal(h.timers.size, 0);
});

test('requires a first manual selection and remembers it even if connection fails', async () => {
 const treadmill = device('treadmill', 1);
 const h = harness({bluetooth: {async requestDevice() { return treadmill; }}});
 h.start();
 assert.match(h.elements.bts.textContent, /première fois/);
 await h.click();
 assert.equal(h.storage.get('ht.trainerDeviceId'), 'treadmill');
 assert.equal(h.timers.size, 1);
 await h.retry();
 assert.match(h.elements.bts.textContent, /Connecté à treadmill/);
});

test('handles unavailable authorization and unsupported automatic reconnection', async () => {
 const missing = harness({id: 'old', devices: []});
 missing.start(); await flush();
 assert.match(missing.elements.bts.textContent, /autorisé introuvable/);
 assert.equal(missing.timers.size, 0);
 const unsupported = harness({id: 'old', bluetooth: {getDevices: undefined}});
 unsupported.start();
 assert.match(unsupported.elements.bts.textContent, /indisponible dans ce navigateur/);
 assert.equal(unsupported.timers.size, 0);
});

test('keeps retrying after a failed device lookup and a cancelled manual selection', async () => {
 let lookups = 0;
 const treadmill = device('treadmill');
 const h = harness({id: 'treadmill', bluetooth: {
  async getDevices() { if (++lookups === 1) throw Error('Bluetooth désactivé'); return [treadmill]; },
  async requestDevice() { throw Error('annulé'); }
 }});
 h.start(); await flush();
 assert.equal(h.timers.size, 1);
 await h.click();
 assert.equal(h.timers.size, 1);
 await h.retry();
 assert.equal(treadmill.attempts, 1);
 assert.match(h.elements.bts.textContent, /Connecté à treadmill/);
});

test('prevents concurrent manual connections while restoring', async () => {
 let finishLookup, selections = 0;
 const treadmill = device('treadmill');
 const h = harness({id: 'treadmill', bluetooth: {
  getDevices() { return new Promise(resolve => { finishLookup = resolve; }); },
  async requestDevice() { selections++; return treadmill; }
 }});
 h.start();
 assert.equal(h.elements.bt.disabled, true);
 await h.click();
 assert.equal(selections, 0);
 finishLookup([treadmill]); await flush();
 assert.equal(treadmill.attempts, 1);
 assert.equal(h.elements.bt.disabled, false);
});

test('reports when the selected device cannot be remembered', async () => {
 const treadmill = device('treadmill');
 const h = harness({storageFails: true, bluetooth: {async requestDevice() { return treadmill; }}});
 h.start();
 assert.match(h.elements.bts.textContent, /Impossible de retrouver/);
 await h.click();
 assert.match(h.elements.bts.textContent, /Connecté à treadmill/);
 assert.match(h.elements.bts.textContent, /Impossible de mémoriser/);
});
