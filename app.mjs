import { ControlPoint, parseHeartRateMeasurement, parseIndoorBikeData, powerCommand } from './ftms.mjs';

const $ = id => document.getElementById(id);
const storageKey = 'home-trainer-erg-workouts-v1';
const defaultSteps = () => [
  { name: 'Échauffement', seconds: 300, watts: 100, cadence: 85 },
  { name: 'Effort', seconds: 300, watts: 180, cadence: 90 },
  { name: 'Retour au calme', seconds: 300, watts: 90, cadence: 80 }
];
let steps = defaultSteps(), device = null, control = null, heartRateDevice = null, heartRate = null, heartRateAt = 0, measurements = {}, run = null, busy = false;
let library = [];
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (!Array.isArray(saved)) throw new Error('Format invalide');
  library = saved;
} catch (error) {
  $('editorStatus').textContent = `Impossible de lire les séances enregistrées : ${error.message}`;
}

function duration(seconds) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}
function parseDuration(value) {
  if (!/^\d{1,3}:[0-5]\d$/.test(value)) throw new Error('Utilisez une durée au format minutes:secondes.');
  const [minutes, seconds] = value.split(':').map(Number);
  const total = minutes * 60 + seconds;
  if (total < 1) throw new Error('La durée doit être supérieure à zéro.');
  return total;
}
function validateStep(step) {
  if (!step.name.trim()) throw new Error('Chaque étape doit avoir un nom.');
  if (!Number.isInteger(step.seconds) || step.seconds < 1 || step.seconds > 59999) throw new Error('Durée invalide.');
  if (!Number.isInteger(step.watts) || step.watts < 1 || step.watts > 1800) throw new Error('La puissance doit être comprise entre 1 et 1800 W.');
  if (step.cadence !== null && (!Number.isInteger(step.cadence) || step.cadence < 1 || step.cadence > 200)) throw new Error('La cadence doit être comprise entre 1 et 200 tr/min.');
  return step;
}
function readSteps(allowEmpty = false) {
  const rows = [...$('steps').querySelectorAll('tr')];
  if (!rows.length && !allowEmpty) throw new Error('Ajoutez au moins une étape.');
  return rows.map(row => {
    const fields = row.querySelectorAll('input');
    return validateStep({
      name: fields[0].value.trim(), seconds: parseDuration(fields[1].value.trim()),
      watts: fields[2].value === '' ? NaN : Number(fields[2].value),
      cadence: fields[3].value === '' ? null : Number(fields[3].value)
    });
  });
}
function renderSteps() {
  $('steps').replaceChildren();
  for (const [index, step] of steps.entries()) {
    const row = document.createElement('tr');
    for (const [value, type, label] of [[step.name, 'text', 'Nom'], [duration(step.seconds), 'text', 'Durée'], [step.watts, 'number', 'Puissance'], [step.cadence ?? '', 'number', 'Cadence']]) {
      const cell = document.createElement('td'), input = document.createElement('input');
      input.type = type; input.value = value; input.setAttribute('aria-label', `${label} étape ${index + 1}`);
      cell.append(input); row.append(cell);
    }
    const cell = document.createElement('td'), button = document.createElement('button');
    button.textContent = '×'; button.className = 'secondary'; button.setAttribute('aria-label', `Supprimer étape ${index + 1}`);
    button.onclick = () => {
      try { steps = readSteps(); steps.splice(index, 1); renderSteps(); }
      catch (error) { $('editorStatus').textContent = error.message; }
    };
    cell.append(button); row.append(cell); $('steps').append(row);
  }
  updateProfile();
}
function updateProfile() {
  $('profile').replaceChildren();
  try {
    const rows = readSteps(), total = rows.reduce((sum, step) => sum + step.seconds, 0), max = Math.max(...rows.map(step => step.watts));
    for (const step of rows) {
      const bar = document.createElement('div');
      bar.style.flex = `${step.seconds} 1 0`; bar.style.height = `${step.watts / max * 100}%`;
      bar.title = `${step.name} · ${duration(step.seconds)} · ${step.watts} W`;
      $('profile').append(bar);
    }
    $('summary').textContent = `${rows.length} étapes · ${duration(total)} · puissance moyenne cible ${Math.round(rows.reduce((sum, step) => sum + step.watts * step.seconds, 0) / total)} W`;
  } catch (error) { $('summary').textContent = error.message; }
}
$('steps').addEventListener('input', updateProfile);
function refreshLibrary() {
  const selected = $('library').value;
  $('library').replaceChildren(new Option('— Sélectionner —', ''));
  library.forEach((item, index) => $('library').add(new Option(item.name, String(index))));
  if ([...$('library').options].some(option => option.value === selected)) $('library').value = selected;
}
function saveLibrary(next) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
    library = next; refreshLibrary(); return true;
  } catch (error) { $('editorStatus').textContent = `Enregistrement impossible : ${error.message}`; return false; }
}
function readWorkout() {
  const name = $('name').value.trim();
  if (!name) throw new Error('Donnez un nom à la séance.');
  return { name, steps: readSteps() };
}
function showWorkout(workout) {
  $('name').value = workout.name;
  steps = workout.steps.map(step => validateStep({ ...step }));
  renderSteps();
}
$('new').onclick = () => { if (!confirm('Remplacer le programme affiché ?')) return; $('name').value = 'Ma séance'; steps = defaultSteps(); renderSteps(); $('library').value = ''; };
$('add').onclick = () => {
  try { steps = readSteps(true); steps.push({ name: 'Nouvelle étape', seconds: 60, watts: 100, cadence: null }); renderSteps(); }
  catch (error) { $('editorStatus').textContent = error.message; }
};
$('addIntervals').onclick = () => {
  try {
    const current = readSteps(true), count = Number($('repeat').value);
    if (!Number.isInteger(count) || count < 1 || count > 50) throw new Error('Choisissez entre 1 et 50 répétitions.');
    const cadence = $('intervalCadence').value === '' ? null : Number($('intervalCadence').value);
    const effort = validateStep({ name: 'Effort', seconds: parseDuration($('effortTime').value.trim()), watts: Number($('effortPower').value), cadence });
    const rest = validateStep({ name: 'Récupération', seconds: parseDuration($('restTime').value.trim()), watts: Number($('restPower').value), cadence });
    for (let i = 0; i < count; i++) current.push({ ...effort }, { ...rest });
    steps = current; renderSteps(); $('editorStatus').textContent = 'Intervalles ajoutés.';
  } catch (error) { $('editorStatus').textContent = error.message; }
};
$('save').onclick = () => {
  try {
    const workout = readWorkout(), index = library.findIndex(item => item.name === workout.name);
    if (index >= 0 && !confirm(`Remplacer la séance « ${workout.name} » ?`)) return;
    const next = [...library]; if (index < 0) next.push(workout); else next[index] = workout;
    if (saveLibrary(next)) { $('library').value = String(index < 0 ? next.length - 1 : index); $('editorStatus').textContent = 'Séance enregistrée sur cet appareil.'; }
  } catch (error) { $('editorStatus').textContent = error.message; }
};
$('load').onclick = () => {
  if ($('library').value === '') { $('editorStatus').textContent = 'Sélectionnez une séance.'; return; }
  if (!confirm('Remplacer le programme affiché ?')) return;
  try { showWorkout(library[Number($('library').value)]); $('editorStatus').textContent = 'Séance chargée.'; }
  catch (error) { $('editorStatus').textContent = `Séance invalide : ${error.message}`; }
};
$('delete').onclick = () => {
  if ($('library').value === '') { $('editorStatus').textContent = 'Sélectionnez une séance.'; return; }
  const index = Number($('library').value);
  if (confirm(`Supprimer « ${library[index].name} » ?`) && saveLibrary(library.filter((_, i) => i !== index))) {
    $('library').value = ''; $('editorStatus').textContent = 'Séance supprimée.';
  }
};
function download(content, name, type) {
  const url = URL.createObjectURL(new Blob([content], { type })), link = document.createElement('a');
  link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('export').onclick = () => {
  try {
    const workout = readWorkout(), doc = document.implementation.createDocument('', 'home-trainer-workout');
    doc.documentElement.setAttribute('name', workout.name);
    for (const step of workout.steps) {
      const node = doc.createElement('step');
      for (const [key, value] of Object.entries(step)) if (value !== null) node.setAttribute(key, value);
      doc.documentElement.append(node);
    }
    download(new XMLSerializer().serializeToString(doc), `${workout.name.replace(/[\\/:*?"<>|]/g, '_')}.xml`, 'application/xml');
    $('editorStatus').textContent = 'Séance exportée.';
  } catch (error) { $('editorStatus').textContent = error.message; }
};
$('import').onchange = async event => {
  const file = event.target.files[0]; if (!file) return;
  try {
    const doc = new DOMParser().parseFromString(await file.text(), 'application/xml');
    if (doc.querySelector('parsererror') || doc.documentElement.tagName !== 'home-trainer-workout') throw new Error('Fichier XML de séance vélo invalide.');
    const name = doc.documentElement.getAttribute('name')?.trim(), nodes = [...doc.documentElement.children];
    if (!name || !nodes.length || nodes.some(node => node.tagName !== 'step')) throw new Error('Nom ou étapes manquants.');
    const imported = nodes.map(node => {
      const name = node.getAttribute('name'), seconds = node.getAttribute('seconds'), watts = node.getAttribute('watts'), cadence = node.getAttribute('cadence');
      if (!name || seconds === null || watts === null || seconds.trim() === '' || watts.trim() === '' || cadence === '') throw new Error('Étape incomplète.');
      return validateStep({ name, seconds: Number(seconds), watts: Number(watts), cadence: cadence === null ? null : Number(cadence) });
    });
    if (!confirm('Remplacer le programme affiché par la séance importée ?')) return;
    showWorkout({ name, steps: imported }); $('library').value = ''; $('editorStatus').textContent = 'Séance importée. Enregistrez-la pour la conserver.';
  } catch (error) { $('editorStatus').textContent = `Import impossible : ${error.message}`; }
  finally { event.target.value = ''; }
};

function showMeasurement() {
  const fresh = Date.now() - (measurements.at || 0) < 5000;
  $('power').textContent = fresh && measurements.power !== undefined ? measurements.power : '—';
  $('cadence').textContent = fresh && measurements.cadence !== undefined ? measurements.cadence : '—';
  const heartRateFresh = Date.now() - heartRateAt < 5000;
  $('heartRate').textContent = heartRateFresh && heartRate !== null ? heartRate : '—';
  $('sessionHeartRate').textContent = heartRateFresh && heartRate !== null ? heartRate : '—';
}
function setBusy(value) {
  busy = value;
  for (const id of ['connect', 'connectHeartRate', 'start', 'startFree', 'applyFreePower', 'pause', 'skip', 'stop']) $(id).disabled = value;
}
function freezeRun(message) {
  if (!run || run.paused) return;
  run.elapsed += (performance.now() - run.started) / 1000;
  run.paused = true; $('pause').textContent = 'Reprendre'; $('sessionStatus').textContent = message;
}
$('connect').onclick = async () => {
  if (device?.gatt.connected) {
    if (run && !run.paused) { $('sessionStatus').textContent = 'Mettez la séance en pause avant de déconnecter.'; return; }
    device.gatt.disconnect(); return;
  }
  if (!navigator.bluetooth) { $('connection').textContent = 'Bluetooth indisponible : utilisez Chrome ou Edge sur une page HTTPS ou localhost.'; return; }
  let selected;
  setBusy(true);
  try {
    selected = await navigator.bluetooth.requestDevice({ filters: [{ services: [0x1826] }] });
    $('connection').textContent = 'Connexion en cours…';
    const service = await (await selected.gatt.connect()).getPrimaryService(0x1826);
    const data = await service.getCharacteristic(0x2ad2);
    const cp = await service.getCharacteristic(0x2ad9);
    const nextControl = new ControlPoint(cp);
    data.addEventListener('characteristicvaluechanged', event => {
      try { measurements = { ...parseIndoorBikeData(event.target.value), at: Date.now() }; showMeasurement(); }
      catch (error) { $('connection').textContent = error.message; }
    });
    selected.addEventListener('gattserverdisconnected', () => {
      if (device !== selected) return;
      control?.cancel(); control = null; device = null; measurements = {};
      $('connect').textContent = 'Connecter le home trainer';
      $('connection').textContent = 'Home trainer déconnecté. La résistance doit être vérifiée sur l’appareil.';
      freezeRun('Connexion perdue : séance en pause. Reconnectez le home trainer avant de reprendre.');
      showMeasurement();
    });
    await data.startNotifications(); await cp.startNotifications();
    device = selected; control = nextControl;
    $('connect').textContent = 'Déconnecter'; $('connection').textContent = `Connecté : ${device.name || 'home trainer FTMS'}.`;
  } catch (error) {
    if (selected?.gatt.connected) selected.gatt.disconnect();
    $('connection').textContent = `Connexion impossible : ${error.message}`;
  } finally { setBusy(false); }
};
$('connectHeartRate').onclick = async () => {
  if (heartRateDevice?.gatt.connected) {
    heartRateDevice.gatt.disconnect();
    return;
  }
  if (!navigator.bluetooth) {
    $('heartRateStatus').textContent = 'Bluetooth indisponible : utilisez Chrome ou Edge sur une page HTTPS ou localhost.';
    return;
  }
  let selected;
  setBusy(true);
  try {
    selected = await navigator.bluetooth.requestDevice({ filters: [{ services: [0x180d] }] });
    const service = await (await selected.gatt.connect()).getPrimaryService(0x180d);
    const data = await service.getCharacteristic(0x2a37);
    data.addEventListener('characteristicvaluechanged', event => {
      if (heartRateDevice !== selected) return;
      try {
        heartRate = parseHeartRateMeasurement(event.target.value);
        heartRateAt = Date.now();
        showMeasurement();
      } catch (error) { $('heartRateStatus').textContent = error.message; }
    });
    selected.addEventListener('gattserverdisconnected', () => {
      if (heartRateDevice !== selected) return;
      heartRateDevice = null; heartRate = null; heartRateAt = 0;
      $('connectHeartRate').textContent = 'Connecter une ceinture cardio';
      $('heartRateStatus').textContent = 'Ceinture cardio déconnectée.';
      showMeasurement();
    });
    await data.startNotifications();
    heartRateDevice = selected;
    $('connectHeartRate').textContent = 'Déconnecter la ceinture cardio';
    $('heartRateStatus').textContent = `Connectée : ${selected.name || 'ceinture cardio Bluetooth'}.`;
  } catch (error) {
    if (selected?.gatt.connected) selected.gatt.disconnect();
    $('heartRateStatus').textContent = `Connexion cardio impossible : ${error.message}`;
  } finally { setBusy(false); }
};
async function activate(watts) {
  if (!control || !device?.gatt.connected) throw new Error('Connectez le home trainer avant de démarrer ou reprendre.');
  await control.send([0x00]);
  await control.send(powerCommand(watts));
  await control.send([0x07]);
  if (!control || !device?.gatt.connected) throw new Error('Home trainer déconnecté.');
}
function updateRun() {
  if (!run) return;
  const elapsed = run.elapsed + (run.paused ? 0 : (performance.now() - run.started) / 1000);
  if (run.free) {
    $('currentStep').textContent = 'Séance libre';
    $('remaining').textContent = duration(elapsed);
    $('targetPower').textContent = run.targetWatts;
    $('targetCadence').textContent = '—';
    $('next').textContent = 'Aucune étape programmée';
    $('elapsed').textContent = 'Temps écoulé';
    $('freePowerControls').hidden = false;
    $('skip').hidden = true;
    showMeasurement();
    return;
  }
  const step = run.steps[run.index];
  $('currentStep').textContent = `${run.index + 1}/${run.steps.length} · ${step.name}`;
  $('remaining').textContent = duration(Math.max(0, Math.ceil(step.seconds - (elapsed - run.stepStart))));
  $('targetPower').textContent = step.watts; $('targetCadence').textContent = step.cadence ?? '—';
  const next = run.steps[run.index + 1];
  $('next').textContent = next ? `À suivre : ${next.name} · ${next.watts} W${next.cadence ? ` · ${next.cadence} tr/min` : ''}` : 'Dernière étape';
  $('elapsed').textContent = `Temps écoulé : ${duration(elapsed)}`;
  $('freePowerControls').hidden = true;
  $('skip').hidden = false;
  showMeasurement();
}
async function stopWorkout() {
  if (!run) return;
  freezeRun('Fin de séance en cours…');
  let notice = '';
  if (control && device?.gatt.connected) {
    try { await control.send([0x08, 0x01]); }
    catch (error) { notice = ` Arrêt non confirmé : ${error.message} Vérifiez le home trainer.`; }
  } else notice = ' Home trainer déconnecté : vérifiez sa résistance.';
  $('resultText').textContent = `${run.name} · ${duration(run.elapsed)}${notice}`;
  run = null; $('session').hidden = true; $('result').hidden = false;
}
async function advance() {
  if (!run || run.free) return;
  if (run.index + 1 >= run.steps.length) { await stopWorkout(); return; }
  const next = run.steps[run.index + 1];
  try {
    if (!control || !device?.gatt.connected) throw new Error('Home trainer déconnecté.');
    await control.send(powerCommand(next.watts));
    if (!run || run.paused) return;
    run.elapsed = run.elapsed + (performance.now() - run.started) / 1000;
    run.started = performance.now(); run.stepStart = run.elapsed; run.index++;
    $('sessionStatus').textContent = ''; updateRun();
  } catch (error) { freezeRun(`Changement de puissance non confirmé : ${error.message} Vérifiez le home trainer.`); }
}
$('start').onclick = async () => {
  try {
    const workout = readWorkout(); setBusy(true);
    await activate(workout.steps[0].watts);
    run = { ...workout, index: 0, elapsed: 0, stepStart: 0, started: performance.now(), paused: false };
    $('editor').hidden = true; $('result').hidden = true; $('session').hidden = false;
    $('pause').textContent = 'Pause'; $('sessionStatus').textContent = ''; updateRun();
  } catch (error) { $('editorStatus').textContent = `Démarrage impossible : ${error.message} Vérifiez la résistance du home trainer.`; }
  finally { setBusy(false); }
};
$('startFree').onclick = async () => {
  try {
    const watts = Number($('freePower').value);
    if (!Number.isInteger(watts) || watts < 1 || watts > 1800) throw new Error('La puissance doit être comprise entre 1 et 1800 W.');
    setBusy(true);
    await activate(watts);
    run = { name: 'Séance libre', free: true, targetWatts: watts, elapsed: 0, started: performance.now(), paused: false };
    $('sessionFreePower').value = watts;
    $('editor').hidden = true; $('result').hidden = true; $('session').hidden = false;
    $('pause').textContent = 'Pause'; $('sessionStatus').textContent = ''; updateRun();
  } catch (error) { $('editorStatus').textContent = `Démarrage impossible : ${error.message} Vérifiez la résistance du home trainer.`; }
  finally { setBusy(false); }
};
$('applyFreePower').onclick = async () => {
  if (!run?.free || run.paused) { $('sessionStatus').textContent = 'Reprenez la séance avant de modifier la puissance.'; return; }
  const watts = Number($('sessionFreePower').value);
  if (!Number.isInteger(watts) || watts < 1 || watts > 1800) {
    $('sessionStatus').textContent = 'La puissance doit être comprise entre 1 et 1800 W.';
    return;
  }
  setBusy(true);
  try {
    if (!control || !device?.gatt.connected) throw new Error('Home trainer déconnecté.');
    await control.send(powerCommand(watts));
    if (!run?.free || run.paused) return;
    run.targetWatts = watts;
    $('sessionStatus').textContent = 'Puissance cible appliquée.';
    updateRun();
  } catch (error) {
    $('sessionStatus').textContent = `Changement de puissance non confirmé : ${error.message} Vérifiez le home trainer.`;
  } finally { setBusy(false); }
};
$('pause').onclick = async () => {
  if (!run) return;
  setBusy(true);
  try {
    if (run.paused) {
      await activate(run.free ? run.targetWatts : run.steps[run.index].watts);
      run.started = performance.now(); run.paused = false; $('pause').textContent = 'Pause'; $('sessionStatus').textContent = '';
    } else {
      freezeRun('Mise en pause…');
      if (!control || !device?.gatt.connected) throw new Error('Home trainer déconnecté.');
      await control.send([0x08, 0x02]); $('sessionStatus').textContent = 'Séance en pause.';
    }
  } catch (error) { $('sessionStatus').textContent = `Commande non confirmée : ${error.message} Vérifiez le home trainer.`; }
  finally { setBusy(false); updateRun(); }
};
$('skip').onclick = async () => {
  if (!run || run.paused) { $('sessionStatus').textContent = 'Reprenez la séance avant de passer à l’étape suivante.'; return; }
  setBusy(true); try { await advance(); } finally { setBusy(false); }
};
$('stop').onclick = async () => { setBusy(true); try { await stopWorkout(); } finally { setBusy(false); } };
$('back').onclick = () => { $('result').hidden = true; $('editor').hidden = false; };
setInterval(async () => {
  if (!run) { showMeasurement(); return; }
  updateRun();
  const elapsed = run.elapsed + (run.paused ? 0 : (performance.now() - run.started) / 1000);
  if (!run.free && !busy && !run.paused && elapsed - run.stepStart >= run.steps[run.index].seconds) {
    setBusy(true); try { await advance(); } finally { setBusy(false); }
  }
}, 250);
refreshLibrary(); renderSteps();
