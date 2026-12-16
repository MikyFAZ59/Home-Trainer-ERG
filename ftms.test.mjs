import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ControlPoint, parseHeartRateMeasurement, parseIndoorBikeData, powerCommand } from './ftms.mjs';

const view = bytes => new DataView(Uint8Array.from(bytes).buffer);
test('décode cadence et puissance après les champs optionnels', () => {
  const flags = (1 << 1) | (1 << 2) | (1 << 3) | (1 << 4) | (1 << 5) | (1 << 6);
  const data = view([flags, 0, 0x40, 0x06, 0, 0, 180, 0, 0, 0, 0x34, 0x12, 0, 0, 0, 250, 0]);
  assert.deepEqual(parseIndoorBikeData(data), { speed: 16, cadence: 90, distance: 0x1234, power: 250 });
});
test('ne fabrique pas les mesures absentes et refuse les données tronquées', () => {
  assert.deepEqual(parseIndoorBikeData(view([1, 0])), {});
  assert.throws(() => parseIndoorBikeData(view([0x40, 0, 0, 0, 10])), /incomplètes/);
});
test('décode une fréquence cardiaque sur 8 ou 16 bits', () => {
  assert.equal(parseHeartRateMeasurement(view([0, 142])), 142);
  assert.equal(parseHeartRateMeasurement(view([1 | (1 << 3), 0x2c, 0x01, 0x10, 0x00])), 300);
  assert.throws(() => parseHeartRateMeasurement(view([1, 0x2c])), /incomplètes/);
});
test('encode la puissance ERG en little endian', () => {
  assert.deepEqual(powerCommand(300), [5, 44, 1]);
  assert.throws(() => powerCommand(0));
  assert.throws(() => powerCommand(1801));
});
function fakeCharacteristic() {
  return {
    addEventListener(_type, listener) { this.listener = listener; },
    async writeValueWithResponse(bytes) { this.written = [...bytes]; },
    reply(bytes) { this.listener({ target: { value: view(bytes) } }); }
  };
}
test('attend une indication correspondant à la commande', async () => {
  const characteristic = fakeCharacteristic(), cp = new ControlPoint(characteristic, 50);
  const command = cp.send(powerCommand(300));
  characteristic.reply([0x80, 0, 1]);
  assert.ok(cp.pending);
  characteristic.reply([0x80, 5, 1]);
  await command;
  assert.deepEqual(characteristic.written, [5, 44, 1]);
});
test('remonte les refus et les absences de réponse', async () => {
  const characteristic = fakeCharacteristic(), cp = new ControlPoint(characteristic, 10);
  const refused = cp.send([0]);
  characteristic.reply([0x80, 0, 5]);
  await assert.rejects(refused, /refusée/);
  await assert.rejects(cp.send([7]), /ne confirme pas/);
  await assert.rejects(cp.send([7]), /Reconnectez/);
});
test('annule une commande en cas de déconnexion', async () => {
  const characteristic = fakeCharacteristic(), cp = new ControlPoint(characteristic, 50);
  const command = cp.send([0]);
  cp.cancel();
  await assert.rejects(command, /déconnecté/);
});
test('le délai reste effectif si une écriture Bluetooth ne se termine pas', async () => {
  const characteristic = fakeCharacteristic();
  characteristic.writeValueWithResponse = () => new Promise(() => {});
  const cp = new ControlPoint(characteristic, 10);
  await assert.rejects(cp.send([0]), /ne confirme pas/);
});
