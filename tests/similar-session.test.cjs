const withUnits=require('./with-units.js');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const context=withUnits(vm.createContext({}));
vm.runInContext(html.slice(html.indexOf('// séance similaire : calcul'),html.indexOf('// fin du calcul de la séance similaire'))+';globalThis.make=similarSteps;globalThis.short=similarShort',context);
const step=(type,t,v,g)=>({name:type,type,t,v,g}),V=250,R=120;
const base=[step('warmup',600,R,G0()),...Array.from({length:5},()=>[step('effort',180,V,1),step('recovery',120,R,0)]).flat(),step('cooldown',360,R,0)];
function G0(){return 0}
const efforts=steps=>steps.filter(s=>s.type==='effort'),total=list=>list.reduce((a,s)=>a+s.t,0);
const make=options=>context.make(base,{p:0,parts:{t:Math.abs(options.p||0)},form:'same',seed:0,...options}).steps;

test('the time lever changes the effort volume by the requested percentage',()=>{
 for(const form of ['same','short','long','pyramid'])for(const p of [-10,-5,0,5,10])for(const seed of [0,1,2]){
  const volume=total(efforts(make({form,p,seed})));assert.ok(Math.abs(volume/900-(1+p/100))<.035,`${form} ${p} ${seed}: ${volume}`)
 }
});
test('warm-up and cool-down are kept and durations stay valid',()=>{
 for(const form of ['same','short','long','pyramid']){
  const steps=make({form,p:10});assert.deepEqual([steps[0].t,steps.at(-1).t,steps.at(-1).type],[600,360,'cooldown']);
  assert.ok(steps.every(s=>s.t>0&&s.t%5===0&&Number.isFinite(s.v)))
 }
 assert.ok(efforts(make({form:'short'})).length>5);assert.ok(efforts(make({form:'long'})).length<5)
});
test('the power share keeps the volume, changes little and never exceeds the device limit',()=>{
 const steps=make({parts:{v:10},p:10});assert.equal(total(efforts(steps)),900);assert.equal(efforts(steps)[0].v,263);
 const both=make({parts:{t:5,v:5},p:10});assert.equal(total(efforts(both)),950);assert.equal(efforts(both)[0].v,256);
 const fast=context.make(base.map(s=>({...s,v:s.type==='effort'?1795:s.v})),{p:10,parts:{v:10},form:'short',seed:2});
 assert.ok(efforts(fast.steps).every(s=>s.v<=1800));assert.equal(fast.notes.length,1);
 const rising=[step('effort',240,200,90),step('recovery',60,100,80),step('effort',240,260,80)];
 const short=Array.from(efforts(context.make(rising,{p:0,parts:{},form:'short',seed:0}).steps),s=>s.v);assert.ok(short.at(-1)>short[0]+40)
});
test('mixed sessions keep each effort when the shape is unchanged, and sessions without effort are refused',()=>{
 const mixed=[step('effort',60,V,1),step('recovery',60,R,0),step('effort',120,R,2)];
 assert.deepEqual(Array.from(context.make(mixed,{p:0,parts:{},form:'same',seed:0}).steps,s=>[s.t,s.v]),[[60,V],[60,R],[120,R]]);
 assert.equal(context.make([step('warmup',60,R,0)],{p:0,parts:{},form:'same',seed:0}),null);
 const single=context.make([step('effort',3000,R,0)],{p:0,parts:{},form:'short',seed:0}).steps;assert.ok(efforts(single).length>1&&single.some(s=>s.type==='recovery'))
});
