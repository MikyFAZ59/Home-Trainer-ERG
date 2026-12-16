export function parseIndoorBikeData(view) {
  let offset = 0;
  const read = (size, signed = false) => {
    if (offset + size > view.byteLength) throw new Error('Données vélo Bluetooth incomplètes.');
    const value = size === 1 ? view.getUint8(offset) :
      size === 3 ? view.getUint8(offset) + view.getUint16(offset + 1, true) * 256 :
      signed ? view.getInt16(offset, true) : view.getUint16(offset, true);
    offset += size;
    return value;
  };
  const flags = read(2);
  const result = {};
  if (!(flags & 1)) result.speed = read(2) / 100;
  if (flags & (1 << 1)) read(2);
  if (flags & (1 << 2)) result.cadence = read(2) / 2;
  if (flags & (1 << 3)) read(2);
  if (flags & (1 << 4)) result.distance = read(3);
  if (flags & (1 << 5)) read(2, true);
  if (flags & (1 << 6)) result.power = read(2, true);
  return result;
}

export function parseHeartRateMeasurement(view) {
  if (view.byteLength < 1) throw new Error('Données cardio Bluetooth incomplètes.');
  const flags = view.getUint8(0);
  const size = flags & 1 ? 2 : 1;
  if (view.byteLength < 1 + size) throw new Error('Données cardio Bluetooth incomplètes.');
  return size === 2 ? view.getUint16(1, true) : view.getUint8(1);
}

export class ControlPoint {
  constructor(characteristic, timeout = 5000) {
    this.characteristic = characteristic;
    this.timeout = timeout;
    this.pending = null;
    this.usable = true;
    characteristic.addEventListener('characteristicvaluechanged', event => this.receive(event.target.value));
  }

  receive(value) {
    if (value.byteLength < 3 || value.getUint8(0) !== 0x80 || !this.pending ||
        value.getUint8(1) !== this.pending.opcode) return;
    const pending = this.pending;
    this.pending = null;
    clearTimeout(pending.timer);
    const code = value.getUint8(2);
    if (code === 1) pending.resolve();
    else pending.reject(new Error(`Commande FTMS refusée (code ${code}).`));
  }

  cancel(message = 'Home trainer déconnecté.') {
    if (!this.pending) return;
    const pending = this.pending;
    this.pending = null;
    clearTimeout(pending.timer);
    pending.reject(new Error(message));
  }

  async send(bytes) {
    if (!this.usable) throw new Error('Reconnectez le home trainer après le délai de réponse dépassé.');
    if (this.pending) throw new Error('Une commande Bluetooth est déjà en cours.');
    const response = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending = null;
        this.usable = false;
        reject(new Error('Le home trainer ne confirme pas la commande FTMS. Reconnectez-le.'));
      }, this.timeout);
      this.pending = { opcode: bytes[0], resolve, reject, timer };
    });
    const write = Promise.resolve()
      .then(() => this.characteristic.writeValueWithResponse(new Uint8Array(bytes)))
      .catch(error => {
        this.usable = false;
        const message = `Écriture Bluetooth impossible : ${error.message}`;
        this.cancel(message);
        throw new Error(message);
      });
    await Promise.all([write, response]);
  }
}

export function powerCommand(watts) {
  if (!Number.isInteger(watts) || watts < 1 || watts > 1800) throw new Error('Puissance invalide.');
  return [0x05, watts & 255, watts >> 8];
}
