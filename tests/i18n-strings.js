// Liste les textes français d'index.html (HTML et JavaScript) ; lancé par i18n.test.cjs avec --expose-internals
const fs=require('node:fs'),path=require('node:path'),acorn=require('internal/deps/acorn/acorn/dist/acorn');
const page=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const code=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).sort((a,b)=>b.length-a.length)[0];
const html=page.slice(page.indexOf('<body')).replace(/<script[\s\S]*?<\/script>/g,''),texts=new Set(),fragments=new Set();
const clean=text=>text.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
for(const m of html.matchAll(/<([a-z0-9]+)([^>]*)>([^<>]+)(?=<)/g))if(!/ lang="/.test(m[2]))texts.add(clean(m[3]));
for(const m of html.matchAll(/<\/[a-z0-9]+>([^<>]+)(?=<)/g))texts.add(clean(m[1]));
for(const m of html.matchAll(/(?:aria-label|placeholder|title|data-note)="([^"]+)"/g))texts.add(clean(m[1]));
const add=text=>{for(const m of text.matchAll(/(?:aria-label|placeholder|title)="([^"]+)"/g))fragments.add(clean(m[1]));text.split(/<[^>]*>/).forEach(part=>fragments.add(clean(part)))};
(function walk(node){
 if(!node||typeof node.type!=='string')return;
 if(node.type==='Literal'&&typeof node.value==='string')add(node.value);
 if(node.type==='TemplateLiteral')add(node.quasis.map(q=>q.value.cooked).join('{}'));
 for(const key in node){const value=node[key];if(Array.isArray(value))value.forEach(walk);else if(value&&typeof value==='object')walk(value)}
})(acorn.parse(code,{ecmaVersion:'latest'}));
console.log(JSON.stringify({texts:[...texts],fragments:[...fragments]}));
