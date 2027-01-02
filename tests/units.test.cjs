const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),withUnits=require('./with-units.js');
const load=units=>vm.runInContext('UNIT',withUnits(vm.createContext({localStorage:{getItem:()=>units}})));
test('metric is the default and leaves every value unchanged',()=>{
 const unit=load(null);assert.equal(unit.speed,'km/h');assert.equal(unit.v(12.3),12.3);assert.equal(unit.kmh(12.3),12.3);assert.equal(unit.h(40),40);assert.equal(unit.d(1500),1.5)
});
test('imperial converts the display and always stores speeds by 0.1 km/h steps',()=>{
 const unit=load('imperial');assert.equal(unit.speed,'mph');assert.equal(unit.kmh(7.5),12.1);assert.equal(unit.d(1609.344),1);assert.equal(Math.round(unit.h(100)),328);
 for(let tenth=5;tenth<=99;tenth++){const mph=tenth/10,kmh=unit.kmh(mph);assert.equal(Number(unit.v(kmh).toFixed(1)),mph);assert.equal(Number(kmh.toFixed(1)),kmh);assert.ok(kmh<=16)}
});
