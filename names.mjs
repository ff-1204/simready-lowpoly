// 사용: node names.mjs  : lowpoly 폴더의 GLB를 읽어 한국어·영어·일본어 이름과 검색어를 names/items.csv로 만든다
// GLB가 생기거나 지워지면 목록도 따라 바뀐다. 사전(names/words.csv)에 없는 낱말은 영어로 두고 names/missing.txt에 적는다.
import fs from 'fs';
import {GROUPS} from './classify.mjs';
const D=new Map,DROP=new Set;let L=1;
for(const l of fs.readFileSync('names/words.csv','utf8').replace(/\r/g,'').trim().split('\n').slice(1)){const [t,en,ko,ja]=l.split(',');if(t==='drop')DROP.add(en);else D.set(en,{t,en,ko,ja});L=Math.max(L,en.split(' ').length)}
// 비슷한 말(names/synonyms.csv): 물건 이름에 name이 낱말째로 들어 있으면 words로도 찾을 수 있다
const SYN=fs.readFileSync('names/synonyms.csv','utf8').replace(/\r/g,'').trim().split('\n').slice(1).map(l=>l.split(','));
const plural=w=>/[^a-z]|s$/.test(w)?w:/(x|z|ch|sh)$/.test(w)?w+'es':/[^aeiou]y$/.test(w)?w.slice(0,-1)+'ies':/(shel|kni|loa|lea)fe?$/.test(w)?w.replace(/fe?$/,'ves'):/(tomat|potat)o$/.test(w)?w+'es':w+'s';
const kata=s=>/^[ぁ-んー]{2,}$/.test(s)?s.replace(/[ぁ-ん]/g,c=>String.fromCharCode(c.charCodeAt(0)+96)):'';
const near=(o,ko,en)=>[...o.filter(x=>x.t!=='mod').map(x=>plural(x.en.toLowerCase().split(' ').pop())),...o.map(x=>kata(x.ja)),...SYN.filter(([n])=>[ko,en].some(s=>` ${s.toLowerCase()} `.includes(` ${n} `))).flatMap(([,w])=>w.split(' '))].filter(Boolean);
// 물건이 무엇인지 말하는 낱말(커피 머그컵 → 머그컵 mug). 검색할 때 이 낱말이 맞는 물건을 먼저 보인다
const headOf=(o,ko,en)=>{const e=o.at(-1);if(!e)return [];const k=e.ko.toLowerCase().split(' ').pop(),E=en.toLowerCase().split(' '),f=E.filter(x=>{const d=D.get(x);return d&&d.t!=='mod'&&k.endsWith(d.ko.toLowerCase().split(' ').pop())}),h=f.length?f:[E.at(-1)];
 return [...new Set([k,e.ja.toLowerCase(),kata(e.ja),...h,...h.map(plural),...SYN.filter(([n])=>(n.split(' ').pop()===k||h.includes(n))&&[ko,en].some(s=>` ${s.toLowerCase()} `.includes(` ${n} `))).flatMap(([,w])=>w.split(' '))])].filter(Boolean)};
const split=n=>n.replace(/_[a-z]?\d+$/,'').replace(/([a-z])([A-Z])/g,'$1_$2').toLowerCase().split('_').filter(Boolean);
const same=(t,en,ko,ja)=>({t,en,ko:ko??en,ja:ja??ko??en});
// 치수: 15_16in → 15/16인치, 11_8in(쇠지렛대) → 11.8인치, 10m10cm → 10m 10cm
const size=(w,i,all)=>{const inch=(v,n)=>[same('mod',v+'in',v+'인치',v+'インチ'),n],bar=all.includes('pry');let m;
 if(/^\d+$/.test(w[i])){if(m=/^(\d+)in$/.exec(w[i+1]??''))return inch(w[i]+(bar?'.':'/')+m[1],2);if(/^\d+$/.test(w[i+1]??'')&&(m=/^(\d+)in$/.exec(w[i+2]??'')))return inch(`${w[i]} ${w[i+1]}/${m[1]}`,3);return [same('mod',w[i]),1]}
 if(m=/^(\d+)in$/.exec(w[i]))return inch(m[1],1);
 if(m=/^(\d+)m(\d+)cm$/.exec(w[i]))return [same('mod',`${m[1]}m ${m[2]}cm`),1];
 if((m=/^(\d)(5)mm$/.exec(w[i]))&&all.includes('screwdriver'))return [same('mod',`${m[1]}.${m[2]}mm`),1];
 if(/^\d+(m|cm|mm)$/.test(w[i]))return [same('mod',w[i]),1];return null};
const parse=(w,miss)=>{const out=[];for(let i=0;i<w.length;){let hit=null,n=0;for(n=Math.min(L,w.length-i);n;n--)if(hit=D.get(w.slice(i,i+n).join(' ')))break;const s=(!hit||n<2)&&size(w,i,w);if(s){out.push(s[0]);i+=s[1];continue}if(hit){out.push(hit);i+=n;continue}miss.add(w[i]);out.push(same('mod',w[i]));i++}return out};
const pre=w=>{for(let n=Math.min(L,w.length-1);n;n--){if(D.get(w.slice(0,n+1).join(' '))?.t==='noun'&&n)return 0;if(DROP.has(w.slice(0,n).join(' ')))return n}return 0};
const uniq=(a,j)=>{const r=[];for(const x of a.join(' ').split(' '))if(!r.includes(x))r.push(x);return r.join(j)};
export const nameOf=(asset,miss=new Set)=>{const w=split(asset),p=parse(w.slice(pre(w)),miss),o=['mod','noun','head'].flatMap(t=>p.filter(x=>x.t===t));
 const words=w.map(x=>D.get(x)).filter(Boolean);
 const ko=uniq(o.map(x=>x.ko),' '),en=uniq(o.map(x=>x.en),' ');
 return {ko,en,ja:uniq(o.map(x=>x.ja),''),words:[...w,...words.flatMap(x=>[x.ko,x.ja]),...o.flatMap(x=>[...x.ko.split(' '),x.ja]),...near(o,ko,en)],heads:headOf(o,ko,en)}};
export const build=(root='lowpoly')=>{const miss=new Set,rep=new Map(JSON.parse(fs.readFileSync(root+'/report.json','utf8')).map(x=>[x.name,x])),rows=[];
 for(const g of Object.keys(GROUPS)){if(!fs.existsSync(`${root}/${g}`))continue;for(const f of fs.readdirSync(`${root}/${g}`).filter(f=>f.endsWith('.glb')).sort()){
  const a=f.slice(0,-4),b=fs.readFileSync(`${root}/${g}/${f}`),J=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12))),ps=J.meshes.flatMap(m=>m.primitives),n=nameOf(a,miss);
  const shown=`${n.ko} ${n.en} ${n.ja}`.toLowerCase().split(' '),extra=[...new Set(n.words.map(x=>x.toLowerCase()))].filter(x=>/^[^\x00-\x7f]|../.test(x)&&!shown.includes(x));
  const tri=ps.reduce((s,p)=>s+J.accessors[p.indices??p.attributes.POSITION].count/3,0);
  rows.push([a,g,n.ko,n.en,n.ja,tri,b.length,ps.length,extra.join(' '),n.heads.join(' ')])}}
 return {rows,miss:[...miss].sort(),rep}};
if(process.argv[1]?.replace(/\\/g,'/').endsWith('/names.mjs')){const {rows,miss}=build();const bad=rows.flat().find(x=>/[",\n|]/.test(String(x)));if(bad)throw new Error('쉼표나 세로줄이 든 값: '+bad);
 const csv='asset,group,ko,en,ja,triangles,bytes,materials,keywords,heads\n'+rows.map(r=>r.join()).join('\n')+'\n',old=fs.existsSync('names/items.csv')?fs.readFileSync('names/items.csv','utf8').replace(/\r/g,''):'';
 const set=s=>new Set(s.trim().split('\n').slice(1).map(l=>l.split(',')[0])),A=set(old),B=set(csv);console.log(`${rows.length}개, 더함 ${[...B].filter(x=>!A.has(x)).length}, 지움 ${[...A].filter(x=>x&&!B.has(x)).length}, 사전에 없는 낱말 ${miss.length}`);
 if(process.env.CHECK){if(csv!==old){console.log('names/items.csv가 낡았어요. node names.mjs를 돌려 주세요.');process.exitCode=1}}
 else{fs.writeFileSync('names/items.csv',csv);fs.writeFileSync('names/missing.txt',miss.join('\n')+(miss.length?'\n':''))}}
