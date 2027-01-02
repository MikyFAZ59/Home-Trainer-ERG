// Charge les unités (métriques) de la page dans un contexte de test
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const source=html.slice(html.indexOf("// Unités d'affichage"),html.indexOf('\nif(IMPERIAL){'));
module.exports=context=>{vm.runInContext(source,context);return context};
