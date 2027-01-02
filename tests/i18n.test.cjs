const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),script=/<script id="i18n">([\s\S]*?)<\/script>/.exec(html)[1];
const load=lang=>{const context=vm.createContext({localStorage:{getItem:()=>lang}});return vm.runInContext(`${script};({tr,trUser})`,context)};
const {tr,trUser}=load('en');
// Français reconnaissable, hors abréviations communes aux deux langues
const FRENCH=/récup|[àâçèêëîïôùûœ]|é|[«»]|(?:^|[ (’'])(?:le|la|les|un|une|des|du|de|et|ou|sur|avec|pour|dans|est|sont|pas|aucune?|cette?|votre|vos|depuis|avant|puis|sans|tapis|vitesse|pente|puissance|effort|effort[s]|heures?|secondes?|repos|FC|moy|jusqu|limite|fin|reste|erreur|code inconnu)(?=$|[ ,.:;)’?])|(?:^| )[ldnqs]’/i;
// Morceaux de phrases assemblées (traduites une fois complètes) et textes jamais affichés
const ALLOWED=new Set([
 "Elle sera supprimée définitivement de la tablette. Votre historique est conservé.{}",
 "Les {} % sont répartis entre vos choix. − et + changent la part.{}",
 "FC max {} · repos {} bpm{}",
 "effort",
 "Choisissez le type de {} étape{} avant de démarrer.",
 "{} séance{} enregistrée{}",
 "Supprimer définitivement la séance « {} » ?{}",
 "Séance « {} » enregistrée{}.",
 ", mais pas son type",
 "Aucune étape",
 "trouvée dans le fichier XML.",
 "Connecté à",
 "Recherche du home trainer impossible :",
 "Sélection du home trainer impossible :",
 "· profil par défaut",
 "{} Mêmes couleurs que Garmin.",
 "Commande de puissance non confirmée : {}. Vérifiez la résistance du home trainer.{}",
 "Reconnectez le home trainer avant de réessayer.",
 "{} séance{}",
 "Séance libre ·",
 ", du travail cumulé",
 ", de la cadence",
 ", de la cadence cible",
 "et de la fréquence cardiaque",
 "Copie de secours de la séance impossible :",
 "Lecture de la copie de secours impossible :",
 "le temps d’effort change.",
 "la puissance change légèrement.",
 "Un peu plus dure",
 "Un peu plus facile",
 "d’après",
 "Échec de l’enregistrement du service worker :"
]);
test('every French text has an English translation',()=>{
 const {texts,fragments}=JSON.parse(execFileSync(process.execPath,['--expose-internals','--no-warnings',path.join(__dirname,'i18n-strings.js')],{encoding:'utf8',maxBuffer:1e8}));
 const missing=[];
 for(const source of [...texts,...fragments]){
  if(ALLOWED.has(source)||!FRENCH.test(source.replace(/\{\}/g,'7')))continue;
  const out=tr(source.replace(/\{\}/g,'7'));if(FRENCH.test(out))missing.push(`${source}  =>  ${out}`)
 }
 assert.deepEqual(missing,[]);assert.ok(texts.length>100&&fragments.length>300)
});
test('keeps French untouched, translates once and leaves user names alone',()=>{
 const french=load('fr');assert.equal(french.tr('Réglages'),'Réglages');
 for(const text of ['Réglages','Effort 3','Connecté à KICKR CORE 2','3 séances enregistrées','Échauffement · 12 séances']){const once=tr(text);assert.notEqual(once,text);assert.equal(tr(once),once)}
 assert.equal(tr('1 séance'),'1 workout');assert.equal(tr('2 minutes 30 secondes'),'2 minutes 30 seconds');assert.equal(tr('1 minute'),'1 minute');
 assert.equal(tr('« Côte de Récup » du 30 déc. 2026, 10:50. Le programme enregistré est conservé.'),'“Côte de Récup” of 30 déc. 2026, 10:50. The saved program is kept.');
 assert.equal(trUser('Séance dure'),'Séance dure');assert.equal(trUser('Séance libre'),'Free workout');assert.equal(trUser('Effort 1'),'Effort 1');
});
test('translates messages assembled from several parts',()=>{
 for(const text of [
  'FC max 190 · repos 60 bpm · profil par défaut','Connecté à DOMYOS-TC (lecture seule)','Connexion impossible : GATT Server is disconnected. Nouvelle tentative dans 10 s.',
  'État du tapis : Tapis déconnecté','État du home trainer : Connecté à KICKR CORE 2','Elle sera supprimée définitivement de la tablette. Votre historique est conservé. Les modifications non enregistrées seront aussi perdues.',
  'Séance « Test » enregistrée, mais pas son type.','Choisissez le type de 3 étapes avant de démarrer.','Recherche du tapis impossible : timeout','Sélection du home trainer impossible : timeout',
  'Commande de vitesse non confirmée : Réponse du tapis non reçue. Vérifiez la vitesse sur le tapis. Reconnectez le tapis avant de réessayer.',
  'Commande de puissance non confirmée : Commande refusée par le home trainer. Vérifiez la résistance du home trainer.','Le home trainer a refusé la commande « puissance cible » (code 4) : vérifiez sa résistance.',
  'Zones calculées en pourcentage de la FC max. Mêmes couleurs que Garmin.','Séance libre · 12:40 · 2.51 km (incomplète) · 40 m','Les 10 % sont répartis entre vos choix. − et + changent la part. Vitesse et pente avancent par pas de 0,5.','Les 5 % portent sur un seul élément. Touchez-en un autre pour les répartir.','4 efforts à +0,5','1 effort à −0,5','+0:45 d’effort','Dupliquer « Test »',
  'Restauré : 1 séance(s), 0 séance(s) réalisée(s), 0 profil(s). 2 élément(s) illisible(s) ignoré(s).','Restauration impossible : ce fichier vient de ClickRide, pas de ClickRun.',
  'Graphique de la vitesse, du dénivelé cumulé, de la pente programmée et de la fréquence cardiaque en fonction du temps','Graphique de la puissance, de la cadence et de la fréquence cardiaque en fonction du temps',
  '5:00 · pause auto','Récupération 2','Échauffement 2','Retour au calme 2','3 efforts de 2:00, 12 km/h, 1 %','8 × 2:00, 247 W, 90 tr/min','Récupération : 1:35 à 2:45','Tapis : 12 km/h, pente 6 %','Impossible d’enregistrer la séance dans l’historique : espace de stockage insuffisant. Réessayez avant de démarrer une autre séance et téléchargez le TCX avant de quitter.'
 ]){const out=tr(text);assert.doesNotMatch(out.replace(/\beffort\b/g,''),FRENCH,`${text} => ${out}`);assert.equal(tr(out),out)}
});
