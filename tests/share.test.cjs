const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const start = html.indexOf('const tcxName='), end = html.indexOf('\n};', html.indexOf("$('share').onclick=")) + 3;

function harness({userAgent = 'iPhone', canShare = () => true, share = async () => {}} = {}) {
 const elements = {dl:{}, share:{}, msg:{}, shareLinks:{hidden:true}};
 const shared = [], downloads = [];
 const context = vm.createContext({$:id => elements[id], File, Blob, setTimeout() {},
  URL:{createObjectURL:() => 'blob:x', revokeObjectURL() {}},
  document:{createElement:() => ({click() { downloads.push(this.download); }})},
  result:{t0:Date.UTC(2026, 11, 24, 10, 30)}, tcx:() => '<tcx/>',
  navigator:{userAgent, platform:'', maxTouchPoints:5, canShare, share:async d => { shared.push(d); return share(); }}});
 vm.runInContext(html.slice(start, end), context);
 return {elements, shared, downloads, context};
}

test('iPhone : ouvre le menu de partage avec le fichier TCX', async () => {
 const h = harness();
 await h.elements.share.onclick();
 const [file] = h.shared[0].files;
 assert.match(file.name, /-2026-12-24-10-30\.tcx$/);
 assert.equal(await file.text(), '<tcx/>');
 assert.match(h.elements.msg.textContent, /Partage terminé.*Garmin/);
 assert.equal(h.elements.shareLinks.hidden, false);
 assert.equal(h.elements.share.disabled, false);
 assert.equal(h.downloads.length, 0);
});

test('Android ou navigateur incompatible : télécharge puis propose Strava et Garmin', async () => {
 const refused = async () => { throw Object.assign(Error(), {name:'NotAllowedError'}); };
 for (const options of [{userAgent:'Android Chrome'}, {canShare:() => false}, {share:refused}]) {
  const h = harness(options);
  await h.elements.share.onclick();
  assert.match(h.downloads[0], /\.tcx$/);
  assert.equal(h.downloads.length, 1);
  assert.equal(h.elements.shareLinks.hidden, false);
  assert.match(h.elements.msg.textContent, /Garmin ou Strava/);
 }
});

test('un partage annulé ne télécharge rien, une simulation se partage avec un nom distinct', async () => {
 const h = harness({share:async () => { throw Object.assign(Error(), {name:'AbortError'}); }});
 await h.elements.share.onclick();
 assert.equal(h.elements.msg.textContent, 'Partage annulé.');
 assert.equal(h.downloads.length, 0);
 const s = harness({userAgent:'Android Chrome'}); s.context.result.simulated = true;
 await s.elements.share.onclick();
 assert.match(s.downloads[0], /-simulation\.tcx$/);
 s.elements.dl.onclick();
 assert.equal(s.downloads.length, 2);
});

test('le TCX d’une simulation contient les valeurs du programme et le signale', () => {
 const from = html.indexOf('function tcx(r){');
 const context = vm.createContext({r:{simulated:true, t0:0, pos:'', gps:false, laps:[{start:0, from:0, T:1, D:0, U:200}],
  pts:[{time:0, d:0, a:100, v:null, w:null, wt:210, c:null}, {time:1000, d:0, a:100, v:null, w:0, wt:0, c:0, paused:true}]}});
 vm.runInContext(html.slice(from, start), context);
 const xml = vm.runInContext('tcx(r)', context);
 assert.match(xml, /<Notes>Simulation/);
 assert.doesNotMatch(xml, /NaN|undefined|null/);
 assert.match(xml, /<Watts>210<\/Watts>/);
 assert.match(xml, /<Watts>0<\/Watts>/);
});
