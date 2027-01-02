const withUnits=require('./with-units.js');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const measurement = html.slice(html.indexOf('function freeMeasurement('), html.indexOf('function treadmillDisconnected('));
const tick = html.slice(html.indexOf('function tick(){'), html.indexOf('function advance(){'));
const tcx = html.slice(html.indexOf('function tcx('), html.indexOf("$('dl').onclick="));
const startFree = html.slice(html.indexOf('function freeControlCommand('), html.indexOf('function lap(){'));
const startProgram = html.slice(html.indexOf('function startSession('), html.indexOf("$('start').onclick="));
const finishSession = html.slice(html.indexOf('const sessionResult=()=>('), html.indexOf('function openHistoryDb(){'));
const plotResult = html.slice(html.indexOf('function resultPoints('), html.indexOf('function drawPreviewPlot(){'));
const profilesLogic = html.slice(html.indexOf('// profils : logique'), html.indexOf('// fin de la logique des profils'));
const timeFormatting = html.slice(html.indexOf('const mmss='), html.indexOf('const MAX_POWER='));
const scales = html.slice(html.indexOf('const powerScale='), html.indexOf('const view='));

test('formats elapsed time in hours from one hour onward', () => {
 const context = withUnits(vm.createContext({}));
 vm.runInContext(timeFormatting, context);
 for (const [seconds, expected] of [[0,'0:00'],[3599.9,'59:59'],[3600,'1:00:00'],[3780,'1:03:00'],[36000,'10:00:00']]) {
  assert.equal(vm.runInContext(`formatElapsed(${seconds})`, context), expected);
 }
});

function startHarness({connected = true, writable = true, rejectOpcode = null, failWrite = null, noReply = null} = {}) {
 const speedButtons = [100,150,200,250,300,350].map(power => ({dataset:{power:String(power)}, disabled:false, onclick:null}));
 const elements = new Map(), writes = [], listeners = new Set(), timeouts = new Map(), spoken = [], events = new Map();
 let nextTimeout = 0;
 const speechSynthesis = {cancel() {}, resume() {}, speak(utterance) { spoken.push(utterance.text); }};
 function SpeechSynthesisUtterance(text) { this.text = text; }
 const control = {
  addEventListener(name, fn) { listeners.add(fn); },
  removeEventListener(name, fn) { listeners.delete(fn); },
  async writeValueWithResponse(value) {
   const bytes = Array.from(value);
   writes.push(bytes);
   const reply = new DataView(new Uint8Array([0x80, bytes[0], bytes[0] === rejectOpcode ? 4 : 1]).buffer);
   if (bytes[0] !== noReply) for (const listener of listeners) listener({target:{value:reply}});
   if (bytes[0] === failWrite) throw Error('Écriture Bluetooth impossible');
  }
 };
 const context = withUnits(vm.createContext({
  $: id => {
   if (!elements.has(id)) elements.set(id, {textContent:'', disabled:false, hidden:false, checked:true, focus() {}, select() {}, showModal() {this.open=true}, close() {this.open=false}});
   if (id === 'freeSpeedControls' && !elements.get(id).querySelectorAll) elements.get(id).querySelectorAll = () => speedButtons;
   return elements.get(id);
  },
  cp:writable ? control : null, treadmillData:connected ? {} : null,
  treadmillDevice:{gatt:{connected}}, Q:Promise.resolve(), freeStarting:false, freeSpeedBusy:false, freeSpeedBlocked:false,
  S:null, pendingHistoryResult:null, editing:false, prog:[], sec:()=>0, Date, Uint8Array,
  window:{speechSynthesis, SpeechSynthesisUtterance, addEventListener(name, fn) {events.set(name, fn);}, removeEventListener(name) {events.delete(name);}},
  document:{hidden:false, addEventListener(name, fn) {events.set(name, fn);}, removeEventListener(name) {events.delete(name);}},
  speechSynthesis, SpeechSynthesisUtterance,
  setTimeout(fn, delay) { const id = ++nextTimeout; timeouts.set(id, {fn, delay}); return id; },
  clearTimeout(id) { timeouts.delete(id); },
  setInterval() { return 1; }, point() {}, view() {}, wake() {}, draw() {}, tick() {},
  powerCommand: w => w > 0 ? [5, w & 255, w >> 8] : [4, 0], MAX_POWER: 1800
 }));
 vm.runInContext(startFree, context);
 const click = () => vm.runInContext('startFreeSession()', context);
 const flushTasks = () => new Promise(resolve => setImmediate(resolve));
 const start = () => click();
 const respond = opcode => {
  const value = new DataView(new Uint8Array([0x80,opcode,1]).buffer);
  for (const listener of listeners) listener({target:{value}});
 };
 return {context, elements, writes, timeouts, spoken, events, speedButtons, click, start, respond, flushTasks};
}

test('starts directly at 80 W without a choice or countdown and waits for pedaling', async () => {
 const h = startHarness();
 await h.start();
 assert.deepEqual(h.writes, [[0], [5, 80, 0], [7]]);
 assert.deepEqual(h.spoken, []);
 assert.equal(h.timeouts.size, 0);
 assert.equal(h.context.S.free, true);
 assert.equal(h.context.S.freePower, 80);
 assert.equal(h.context.S.waiting, true);
 assert.equal(h.context.S.T, 0);
 assert.equal(h.context.S.autoControl, false);
 assert.equal(h.elements.get('skip').hidden, true);
});

test('simulates a free session without a home trainer and never sends commands', async () => {
 const h = startHarness({connected:false});
 await h.start();
 assert.equal(h.context.S.simulated, true);
 assert.equal(h.context.S.freePower, 80);
 assert.deepEqual(h.writes, []);
});

test('plus and minus change the requested power by 5 W and send only the final value', async () => {
 const h = startHarness();
 await h.start();
 h.writes.length = 0;
 for (let i = 0; i < 3; i++) h.elements.get('powerPlus').onclick();
 h.elements.get('powerMinus').onclick();
 assert.equal(h.context.S.freePower, 90);
 assert.deepEqual(h.writes, []);
 assert.equal(h.timeouts.size, 1);
 const [id, timer] = h.timeouts.entries().next().value;
 assert.equal(timer.delay, 400);
 h.timeouts.delete(id);
 await timer.fn();
 assert.deepEqual(h.writes, [[5, 90, 0]]);
 assert.equal(h.context.S.confirmedPower, 90);
 assert.match(h.elements.get('runSpeedStatus').textContent, /90 W/);
});

test('minus never goes below 0 W and simulation changes power without commands', async () => {
 const h = startHarness({connected:false});
 await h.start();
 for (let i = 0; i < 20; i++) h.elements.get('powerMinus').onclick();
 assert.equal(h.context.S.freePower, 0);
 h.elements.get('powerPlus').onclick();
 assert.equal(h.context.S.freePower, 5);
 assert.deepEqual(h.writes, []);
 assert.match(h.elements.get('runSpeedStatus').textContent, /Simulation/);
});

test('tapping the power opens a manual entry that sends the typed value at once', async () => {
 const h = startHarness();
 await h.start();
 h.writes.length = 0;
 h.elements.get('pace').onclick();
 assert.equal(h.elements.get('powerEntry').open, true);
 assert.equal(h.elements.get('powerEntryValue').value, 80);
 h.elements.get('powerEntryValue').value = '2000';
 h.elements.get('powerEntryForm').onsubmit({preventDefault() {}});
 assert.equal(h.elements.get('powerEntry').open, true);
 assert.match(h.elements.get('powerEntryStatus').textContent, /entre 0 et 1800/);
 h.elements.get('powerEntryValue').value = '173';
 h.elements.get('powerEntryForm').onsubmit({preventDefault() {}});
 assert.equal(h.elements.get('powerEntry').open, false);
 assert.equal(h.context.S.freePower, 173);
 const [id, timer] = h.timeouts.entries().next().value;
 assert.equal(timer.delay, 0);
 h.timeouts.delete(id);
 await timer.fn();
 assert.deepEqual(h.writes, [[5, 173, 0]]);
});

test('power cannot be changed while paused', async () => {
 const h = startHarness();
 await h.start();
 h.context.S.paused = true;
 h.elements.get('powerPlus').onclick();
 assert.equal(h.context.S.freePower, 80);
 assert.match(h.elements.get('runSpeedStatus').textContent, /Reprenez/);
});

test('shows an error when the connected home trainer cannot be controlled', async () => {
 const h = startHarness({writable:false});
 await h.click();
 assert.match(h.elements.get('startStatus').textContent, /Connectez un home trainer/);
 assert.equal(h.context.S, null);
 assert.deepEqual(h.writes, []);
});

test('quick power buttons request control and send each chosen power', async () => {
 for (const [speed, low, high] of [[100,100,0],[150,150,0],[200,200,0],[250,250,0],[300,44,1],[350,94,1]]) {
  const h = startHarness();
  h.context.S = {free:true,simulated:false,paused:false};
  await vm.runInContext(`setFreeSpeed(${speed})`, h.context);
  assert.deepEqual(h.writes, [[0], [5,low,high]]);
  assert.match(h.elements.get('freeSpeedStatus').textContent, /Puissance demandée/);
  assert.ok(h.speedButtons.every(button=>!button.disabled));
 }
});

test('quick speed reuses control acquired at the start of a connected free session', async () => {
 const h = startHarness();
 await h.start();
 await vm.runInContext('setFreeSpeed(150)', h.context);
 assert.deepEqual(h.writes, [[0],[5,80,0],[7],[5,150,0]]);
});

test('quick speed updates simulation without sending treadmill commands', async () => {
 const h = startHarness({connected:false});
 h.context.S = {free:true,simulated:true,paused:false,freePower:200};
 await vm.runInContext('setFreeSpeed(300)', h.context);
 assert.equal(h.context.S.freePower, 300);
 assert.deepEqual(h.writes, []);
 assert.match(h.elements.get('freeSpeedStatus').textContent, /Simulation/);
});

test('only speed opens the chooser, cancellation sends nothing, and a choice closes it', async () => {
 const h = startHarness({connected:false});
 h.context.S = {free:true,simulated:true,paused:false,freePower:200};
 const dialog = h.elements.get('freeSpeedControls');
 assert.doesNotMatch(html, /id="openSpeedFromPace"/);
 h.elements.get('openSpeedFromSpeed').onclick();
 assert.equal(dialog.open, true);
 h.elements.get('cancelFreeSpeed').onclick();
 assert.equal(dialog.open, false);
 assert.deepEqual(h.writes, []);
 h.elements.get('openSpeedFromSpeed').onclick();
 await h.speedButtons.find(button=>button.dataset.power==='350').onclick();
 assert.equal(dialog.open, false);
 assert.equal(h.context.S.freePower, 350);
 assert.match(h.elements.get('runSpeedStatus').textContent, /350 W/);
 assert.deepEqual(h.writes, []);
});

test('quick speed reports refusal, disconnection and pause without claiming success', async () => {
 const refused = startHarness({rejectOpcode:5});
 refused.context.S = {free:true,simulated:false,paused:false};
 await vm.runInContext('setFreeSpeed(150)', refused.context);
 assert.match(refused.elements.get('freeSpeedStatus').textContent, /non confirmée.*refusée/);
 assert.deepEqual(refused.writes, [[0],[5,150,0]]);
 for (const mode of ['disconnected','paused']) {
  const h = startHarness({connected:mode !== 'disconnected'});
  h.context.S = {free:true,simulated:false,paused:mode === 'paused'};
  await vm.runInContext('setFreeSpeed(150)', h.context);
  assert.deepEqual(h.writes, []);
  assert.match(h.elements.get('freeSpeedStatus').textContent, mode === 'paused'?/Reprenez/:/déconnecté/);
 }
});

test('a session ending during control acquisition prevents a delayed speed command', async () => {
 const h = startHarness({noReply:0});
 h.context.S = {free:true,simulated:false,paused:false};
 const pending = vm.runInContext('setFreeSpeed(300)', h.context);
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(h.speedButtons.every(button=>button.disabled));
 await vm.runInContext('setFreeSpeed(100)', h.context);
 assert.deepEqual(h.writes, [[0]]);
 h.context.S = null;
 h.respond(0);
 await pending;
 assert.deepEqual(h.writes, [[0]]);
 assert.ok(h.speedButtons.every(button=>!button.disabled));
});

test('a timed-out power change blocks retries until the home trainer reconnects', async () => {
 const h = startHarness({noReply:5});
 h.context.S = {free:true,simulated:false,paused:false};
 const pending = vm.runInContext('setFreeSpeed(150)', h.context);
 while(h.writes.length<2)await new Promise(resolve=>setImmediate(resolve));
 for(const timer of h.timeouts.values())timer.fn();
 await pending;
 assert.match(h.elements.get('freeSpeedStatus').textContent, /non confirmée.*Reconnectez/);
 assert.equal(h.context.freeSpeedBlocked, true);
 h.context.S = {free:true,simulated:false,paused:false};
 await vm.runInContext('setFreeSpeed(200)', h.context);
 assert.deepEqual(h.writes, [[0],[5,150,0]]);
 assert.match(h.elements.get('freeSpeedStatus').textContent, /reconnectez/);
 h.context.S = null;
 await h.click();
 assert.deepEqual(h.writes, [[0],[5,150,0]]);
 assert.match(h.elements.get('startStatus').textContent, /reconnectez/);
});

test('free-session chart uses a taller plot and a fixed 80 bpm minimum with 20 bpm headroom', () => {
 const elements = new Map();
 const context = withUnits(vm.createContext({
  $:id=>{if(!elements.has(id))elements.set(id,{});return elements.get(id)},
  window:{matchMedia:()=>({matches:false})}
 }));
 vm.runInContext(profilesLogic + timeFormatting + scales + plotResult, context);
 const chart = (rates) => {
  context.testResult = {free:true,T:10,pts:rates.map((hr,i)=>({elapsed:i*10,v:2,e:0,hr}))};
  vm.runInContext("drawResultPlot(testResult,'runPlot',true)", context);
  return elements.get('runPlot').innerHTML;
 };
 let svg=chart([100,100]);
 assert.match(svg, /viewBox="0 0 1070 600"/);
 let labels=[...svg.matchAll(/fill="var\(--plot-heart\)">(\d+)<\/text>/g)].map(match=>Number(match[1]));
 assert.deepEqual(labels, [80,90,100,110,120]);
 svg=chart([190,190]);
 labels=[...svg.matchAll(/fill="var\(--plot-heart\)">(\d+)<\/text>/g)].map(match=>Number(match[1]));
 assert.equal(labels[0], 80);
 assert.equal(labels.at(-1), 210);
 context.window.matchMedia=()=>({matches:true});
 elements.get('runPlot').getBoundingClientRect=()=>({width:800,height:640});
 assert.match(chart([100,120]), /viewBox="0 0 1070 856"/);
 context.testResult.T=3780;
 vm.runInContext("drawResultPlot(testResult,'runPlot',true)", context);
 assert.match(elements.get('runPlot').innerHTML, />1:03:00<\/text>/);
});

test('session summary uses the same fixed heart-rate scale as the live graph', () => {
 const elements = new Map();
 const context = withUnits(vm.createContext({
  $:id=>{if(!elements.has(id))elements.set(id,{});return elements.get(id)},
  window:{matchMedia:()=>({matches:false})}
 }));
 vm.runInContext(profilesLogic + timeFormatting + scales + plotResult, context);
 const chart = (points, showHeartRate = true) => {
  context.testResult = {T:40,pts:points.map((point,i)=>({elapsed:i*10,v:2,e:0,...point}))};
  context.showHeartRate = showHeartRate;
  vm.runInContext("drawResultPlot(testResult,'resultPlot',showHeartRate)", context);
  return elements.get('resultPlot').innerHTML;
 };
 let svg=chart([{hr:145},{hr:91},{hr:75,paused:true},{hr:0},{hr:NaN}]);
 let labels=[...svg.matchAll(/fill="var\(--plot-heart\)">(\d+)<\/text>/g)].map(match=>Number(match[1]));
 assert.equal(labels[0],80);
 assert.equal(labels.at(-1),165);
 assert.match(svg,/viewBox="0 0 1070 480"/);
 assert.equal(elements.get('heartPlotStatus').textContent,'');

 svg=chart([{hr:140}]);
 labels=[...svg.matchAll(/fill="var\(--plot-heart\)">(\d+)<\/text>/g)].map(match=>Number(match[1]));
 assert.equal(labels[0],80);
 assert.equal(labels.at(-1),160);
 assert.doesNotMatch(svg,/NaN|Infinity/);

 svg=chart([{hr:null},{hr:0}]);
 assert.match(elements.get('heartPlotStatus').textContent,/Aucune donnée/);
 assert.doesNotMatch(svg,/NaN|Infinity/);
 svg=chart([{hr:140}],false);
 assert.doesNotMatch(svg,/FC \(bpm\)/);
 assert.equal(elements.get('heartPlotStatus').textContent,'');
});

test('dashboard preview removes its duplicate legend and distinguishes grade from elevation', () => {
 assert.doesNotMatch(html, /class="preview-legend"/);
 assert.match(html, /\.picker-import\{[^}]*border:1px solid var\(--line\)/);
 assert.match(html, /--plot-elevation:#596f00;--plot-grade:#7c3aed/);
 assert.match(html, /--plot-elevation:#b4e540;--plot-grade:#c084fc/);
});

test('programmed sessions without a treadmill use simulation in either mode', () => {
 for (const auto of [true, false]) {
  const elements = new Map();
  const context = withUnits(vm.createContext({
   $: id => {
    if (!elements.has(id)) elements.set(id, {textContent:'',value:id === 'name'?'Test':'',checked:false});
    return elements.get(id);
   },
   freeStarting:false, freeSpeedBusy:false, freeSpeedBlocked:false, pendingHistoryResult:null, prog:[{name:'Effort',d:'1:00',w:250,c:90,type:'effort'}],
   stepType:step=>step.type, sec:()=>60, treadmillData:null, treadmillDevice:null, cp:null,
   Date, AudioContext:class {}, lap(){}, point(){}, buildRunPlot(){}, view(){}, wake(){}, tick(){},
   setInterval(){return 1}, draw(){}
  }));
  vm.runInContext(startProgram, context);
  vm.runInContext(`startSession(${auto})`, context);
  assert.equal(context.S.simulated, true);
  assert.equal(context.S.autoControl, false);
  assert.match(elements.get('runControlStatus').textContent, /Simulation/);
 }
});

test('finishing a simulation does not stop a home trainer or save a result', () => {
 const elements = new Map(), calls = [];
 const context = withUnits(vm.createContext({
  $: id => {
   if (!elements.has(id)) elements.set(id, {textContent:'',checked:false,value:''});
   return elements.get(id);
  },
  S:{simulated:true,name:'Test',t0:1,T:2,D:3,U:0,pts:[],laps:[]},
  timer:1, lock:null, window:{}, crypto:{randomUUID:()=> 'simulation'},
  clearInterval(){}, voicePause(){}, stopTreadmill(){calls.push('stop')},
  showEnd(){calls.push('show')}, savePendingHistory(){calls.push('save')}
 }));
 vm.runInContext(profilesLogic + finishSession, context);
 vm.runInContext('finish()', context);
 assert.deepEqual(calls, ['show']);
 assert.equal(context.pendingHistoryResult, null);
 assert.equal(context.result.simulated, true);
});

test('does not start the home trainer if the target power is rejected', async () => {
 const h = startHarness({rejectOpcode:5});
 await h.start();
 assert.deepEqual(h.writes, [[0], [5, 80, 0]]);
 assert.equal(h.context.S, null);
 assert.match(h.elements.get('startStatus').textContent, /refusée.*résistance/);
 assert.equal(h.elements.get('startManual').disabled, false);
});

test('requires both a successful write and a matching response', async () => {
 const h = startHarness({failWrite:5});
 await h.start();
 assert.deepEqual(h.writes, [[0], [5, 80, 0]]);
 assert.equal(h.context.S, null);
 assert.match(h.elements.get('startStatus').textContent, /Écriture Bluetooth impossible/);
});

test('reports an unanswered start command without recording a false start', async () => {
 const h = startHarness({noReply:7});
 const pending = h.start();
 while (h.writes.length < 3) await new Promise(resolve => setImmediate(resolve));
 for (const timeout of h.timeouts.values()) timeout.fn();
 await pending;
 assert.equal(h.context.S, null);
 assert.match(h.elements.get('startStatus').textContent, /Réponse du home trainer non reçue.*résistance/);
});

function harness({waiting = false} = {}) {
 let now = 100000;
 const context = withUnits(vm.createContext({
  Date: {now: () => now},
  $: () => ({checked:false}),
  S: {free:true, waiting, idle:false, T:0, D:0, U:0, last:now, clock:now, t0:now, paused:false,
   pts:waiting ? [] : [{time:now}], laps:[{start:now,T:0,D:0,U:0}], missingSpeed:0, missingPower:0},
  M: {v:12, w:200, vAt:now, wAt:now},
  point() { context.S.pts.push({time:context.S.clock, paused:!!(context.S.paused || context.S.idle)}); },
  draw() {}
 }));
 vm.runInContext(measurement + tick, context);
 return {
  state:context.S,
  advance(ms) { now += ms; vm.runInContext('tick()', context); },
  sample(speed, power, cadence = null) {
   context.M = {v:speed, w:power, vAt:now, wAt:now, ...(cadence === null ? {} : {c:cadence, cAt:now})};
  },
  cadence(value) { context.M = {v:20, w:150, c:value, vAt:now, wAt:now, cAt:now}; },
  disconnect() { context.M = null; }
 };
}

test('free session integrates measured speed and power, not a planned target', () => {
 const h = harness();
 h.advance(2000);
 assert.ok(Math.abs(h.state.D - 20 / 3) < 0.0001);
 assert.ok(Math.abs(h.state.U - 400) < 0.0001);
 assert.equal(h.state.missingSpeed, 0);
 assert.equal(h.state.missingPower, 0);
});

test('lost readings stop the timer instead of inventing time, and recording resumes with pedaling', () => {
 const h = harness();
 h.advance(1000);
 h.disconnect();
 h.advance(2000);
 const distance = h.state.D;
 h.sample(9, 150);
 h.advance(1000);
 assert.equal(h.state.T, 2);
 assert.ok(Math.abs(h.state.D - distance - 2.5) < 0.0001);
 assert.ok(h.state.pts.some(p => p.paused));
});

test('the timer waits for the first pedal stroke and only runs while pedaling', () => {
 const h = harness({waiting:true});
 h.cadence(0);
 h.advance(3000);
 assert.equal(h.state.waiting, true);
 assert.equal(h.state.T, 0);
 assert.equal(h.state.pts.length, 0);
 h.cadence(85);
 h.advance(250);
 assert.equal(h.state.waiting, false);
 assert.equal(h.state.T, 0);
 assert.equal(h.state.pts.length, 1);
 h.advance(2000);
 assert.equal(h.state.T, 2);
 h.cadence(0);
 h.advance(5000);
 assert.equal(h.state.T, 2);
 assert.equal(h.state.idle, true);
 assert.equal(h.state.pts.at(-1).paused, true);
 h.cadence(90);
 h.advance(1000);
 assert.equal(h.state.T, 3);
 assert.equal(h.state.idle, false);
});

test('missing power and pause do not invent work or advance the active timer', () => {
 const h = harness();
 h.sample(12, null, 80);
 h.advance(1000);
 assert.equal(h.state.missingSpeed, 0);
 assert.equal(h.state.missingPower, 1);
 assert.equal(h.state.U, 0);
 h.state.paused = true;
 h.advance(5000);
 assert.equal(h.state.T, 1);
 assert.equal(h.state.missingPower, 1);
});

test('stale measurements expire even when unrelated home trainer packets arrive', () => {
 const context = withUnits(vm.createContext({}));
 vm.runInContext(measurement, context);
 context.reading = {v:12, w:200, vAt:1000, wAt:1000, t:4000};
 assert.equal(vm.runInContext('freeMeasurement(reading, 3999).speed', context), 12);
 assert.equal(vm.runInContext('freeMeasurement(reading, 4000).speed', context), null);
 assert.equal(vm.runInContext('freeMeasurement(reading, 4000).power', context), null);
});

test('a packet received during a tick does not erase the preceding measurement', () => {
 const context = withUnits(vm.createContext({}));
 vm.runInContext(measurement, context);
 context.reading = {
  v:14, vAt:1150, vHistory:[{t:1000,value:12},{t:1150,value:14}],
  w:220, wAt:1150, wHistory:[{t:1000,value:180},{t:1150,value:220}]
 };
 assert.equal(vm.runInContext('freeMeasurement(reading, 1100).speed', context), 12);
 assert.equal(vm.runInContext('freeMeasurement(reading, 1100).power', context), 180);
 assert.equal(vm.runInContext('freeMeasurement(reading, 1200).speed', context), 14);
});

test('TCX omits unavailable measurements and records the incomplete-data warning', () => {
 const context = withUnits(vm.createContext({}));
 vm.runInContext(tcx, context);
 context.session = {
  free:true, missingSpeed:1, missingPower:1, t0:100000,
  laps:[{start:100000,T:2,D:2,from:0}],
  pts:[
   {time:100000,d:0,a:100,v:2,hr:140,distanceKnown:true},
   {time:101000,d:2,a:null,v:null,hr:null,distanceKnown:false}
  ]
 };
 const xml = vm.runInContext('tcx(session)', context);
 const second = xml.match(/<Trackpoint><Time>[^<]+<\/Time><\/Trackpoint>/);
 assert.ok(second);
 assert.match(xml, /<Notes>Mesures incomplètes/);
 assert.match(xml, /<Speed>2\.00<\/Speed>/);
 assert.doesNotMatch(xml, /null|NaN/);
});
