// 사용: node convert.mjs <원본 glb 폴더> <결과 폴더>
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptDecoder,MeshoptSimplifier as MS} from 'meshoptimizer';import sharp from 'sharp';import fs from 'fs';import path from 'path';import zlib from 'zlib';
await MeshoptDecoder.ready;await MS.ready;
const [,,IN,OUT]=process.argv;fs.mkdirSync(OUT,{recursive:true});
const TIERS=[300,500,1000,2000,3000,4000,6000,8000],MAXERR=0.012,MINIOU=0.96,VIEWS=80,RES=512;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const lin=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
const LUT=Float32Array.from({length:256},(_,i)=>lin(i/255));

async function load(f){ // 모든 부품을 한 좌표계로 합치고 (위치, 재질)로 꼭짓점을 묶는다
  const doc=await io.read(f),mats=[],mi=new Map(),pos=[],mat=[],col=[],idx=[],map=new Map();
  const getMat=async m=>{if(mi.has(m))return mi.get(m);const o={f:m?m.getBaseColorFactor():[1,1,1,1],glass:!!m?.getExtension('KHR_materials_transmission')||m?.getAlphaMode()==='BLEND'};
    const t=m?.getBaseColorTexture();if(t){const r=await sharp(t.getImage()).removeAlpha().raw().toBuffer({resolveWithObject:true});o.t=r.data;o.w=r.info.width;o.h=r.info.height;const x=m.getBaseColorTextureInfo().getExtension('KHR_texture_transform');if(x)o.x=[x.getOffset(),x.getScale(),x.getRotation()]}
    o.metal=m?.getMetallicFactor()??0;o.rough=m?.getRoughnessFactor()??.8;o.trans=m?.getExtension('KHR_materials_transmission')?.getTransmissionFactor()??.6;
    const mr=m?.getMetallicRoughnessTexture();if(mr){const q=(await sharp(mr.getImage()).removeAlpha().stats()).channels;o.rough*=q[1].mean/255;o.metal*=q[2].mean/255}
    if(o.glass){o.shell=true;if(o.trans<=.6&&m.getAlphaMode()!=="BLEND")o.glass=false}
    mats.push(o);mi.set(m,mats.length-1);return mats.length-1};
  const tris=[]; // 삼각형별 uv, 재질
  for(const n of doc.getRoot().listNodes()){const me=n.getMesh();if(!me)continue;const M=n.getWorldMatrix();
    for(const p of me.listPrimitives()){if(p.getMode()!==4)continue;const k=await getMat(p.getMaterial());
      const P=p.getAttribute('POSITION'),U=p.getAttribute('TEXCOORD_'+(p.getMaterial()?.getBaseColorTextureInfo()?.getTexCoord()??0)),I=p.getIndices();
      const id=new Uint32Array(P.getCount()),e=[],uv=new Float32Array(P.getCount()*2);
      for(let i=0;i<id.length;i++){P.getElement(i,e);const [x,y,z]=e;const w=[M[0]*x+M[4]*y+M[8]*z+M[12],M[1]*x+M[5]*y+M[9]*z+M[13],M[2]*x+M[6]*y+M[10]*z+M[14]];
        const key=w.map(v=>Math.round(v*2e4)).join()+'|'+k;let v=map.get(key);if(v===undefined){v=mat.length;map.set(key,v);pos.push(...w);mat.push(k)}id[i]=v;
        if(U){U.getElement(i,e);uv[i*2]=e[0];uv[i*2+1]=e[1]}}
      const c=I?I.getCount():id.length;for(let i=0;i<c;i+=3){const a=I?I.getScalar(i):i,b=I?I.getScalar(i+1):i+1,d=I?I.getScalar(i+2):i+2;
        if(id[a]===id[b]||id[b]===id[d]||id[a]===id[d])continue;idx.push(id[a],id[b],id[d]);tris.push(uv[a*2],uv[a*2+1],uv[b*2],uv[b*2+1],uv[d*2],uv[d*2+1])}}}
  return {pos:Float32Array.from(pos),mat:Int32Array.from(mat),idx:Uint32Array.from(idx),uv:Float32Array.from(tris),mats}}

function visible(g){ // 여러 방향에서 그려 보고 한 번이라도 보인 삼각형만 남긴다
  const {pos,idx,mats,mat}=g,nt=idx.length/3,seen=new Uint8Array(nt),hit=new Uint8Array(nt),last=new Int16Array(nt).fill(-1),nv=pos.length/3;
  const c=[0,0,0],lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<nv;i++)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],pos[i*3+k]);hi[k]=Math.max(hi[k],pos[i*3+k])}
  for(let k=0;k<3;k++)c[k]=(lo[k]+hi[k])/2;const R=Math.hypot(...hi.map((h,k)=>h-lo[k]))/2,s=RES/2/R;
  const P=new Float32Array(nv*3),Z=new Float32Array(RES*RES),T=new Int32Array(RES*RES),Zg=new Float32Array(RES*RES),Tg=new Int32Array(RES*RES);
  for(let q=0;q<VIEWS;q++){const y=1-2*(q+.5)/VIEWS,r=Math.sqrt(1-y*y),a=q*2.39996323;const d=[r*Math.cos(a),y,r*Math.sin(a)];
    let u=Math.abs(d[1])>.9?[1,0,0]:[0,1,0];let X=[u[1]*d[2]-u[2]*d[1],u[2]*d[0]-u[0]*d[2],u[0]*d[1]-u[1]*d[0]];const l=Math.hypot(...X);X=X.map(v=>v/l);const Y=[d[1]*X[2]-d[2]*X[1],d[2]*X[0]-d[0]*X[2],d[0]*X[1]-d[1]*X[0]];
    for(let i=0;i<nv;i++){const x=pos[i*3]-c[0],yy=pos[i*3+1]-c[1],z=pos[i*3+2]-c[2];P[i*3]=(x*X[0]+yy*X[1]+z*X[2])*s+RES/2;P[i*3+1]=(x*Y[0]+yy*Y[1]+z*Y[2])*s+RES/2;P[i*3+2]=x*d[0]+yy*d[1]+z*d[2]}
    Z.fill(-1e9);T.fill(-1);Zg.fill(-1e9);Tg.fill(-1);
    for(let t=0;t<nt;t++){const om=mats[mat[idx[t*3]]],gl=om.glass,sh=om.shell,ZZ=gl?Zg:Z,TT=gl?Tg:T;const A=idx[t*3]*3,B=idx[t*3+1]*3,C=idx[t*3+2]*3;const ax=P[A],ay=P[A+1],bx=P[B],by=P[B+1],cx=P[C],cy=P[C+1];
      const ar=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(sh&&ar<=0)continue;
      const put=(px,py,z)=>{if(px<0||py<0||px>=RES||py>=RES)return;const o=py*RES+px;if(sh&&!gl)z+=R*.012;if(z>ZZ[o]){ZZ[o]=z;TT[o]=t}};
      put(((ax+bx+cx)/3)|0,((ay+by+cy)/3)|0,(P[A+2]+P[B+2]+P[C+2])/3);
      if(Math.abs(ar)<1e-6)continue;
      const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),x1=Math.min(RES-1,Math.floor(Math.max(ax,bx,cx)-.5)),y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),y1=Math.min(RES-1,Math.floor(Math.max(ay,by,cy)-.5));
      for(let py=y0;py<=y1;py++)for(let px=x0;px<=x1;px++){const fx=px+.5,fy=py+.5;const w1=((fx-ax)*(cy-ay)-(fy-ay)*(cx-ax))/ar,w2=((bx-ax)*(fy-ay)-(by-ay)*(fx-ax))/ar;if(w1<0||w2<0||w1+w2>1)continue;put(px,py,P[A+2]*(1-w1-w2)+P[B+2]*w1+P[C+2]*w2)}}
    for(const B of [T,Tg])for(const t of B)if(t>=0&&last[t]!==q){last[t]=q;hit[t]++;seen[t]=1}}
  // 유리 바깥면은 절반쯤의 방향에서 보인다. 몇 번 스친 면은 안쪽 면이다
  for(let t=0;t<nt;t++)if(mats[mat[idx[t*3]]].shell&&hit[t]<VIEWS*.1)seen[t]=0;
  // 불투명 처리한 유리와 정확히 겹친 면(병 라벨 등)은 원본처럼 유리에 가려진 것으로 본다
  const key=v=>[0,1,2].map(k=>Math.round(pos[v*3+k]*2e4)).join(),on=new Set(),shell=t=>{const o=mats[mat[idx[t*3]]];return o.shell&&!o.glass};
  for(let t=0;t<nt;t++)if(shell(t))for(let k=0;k<3;k++)on.add(key(idx[t*3+k]));
  if(on.size)for(let t=0;t<nt;t++)if(!mats[mat[idx[t*3]]].shell&&[0,1,2].every(k=>on.has(key(idx[t*3+k]))))seen[t]=0;
  return {seen,lo,hi}}

function masks(g,idx,lo,hi){ // 14방향 깊이 그림
  const c=hi.map((h,k)=>(h+lo[k])/2),R=Math.hypot(...hi.map((h,k)=>h-lo[k]))/2,s=RES/2/R,out=[],p=g.pos;
  for(let q=0;q<14;q++){const y=1-2*(q+.5)/14,r=Math.sqrt(1-y*y),a=q*2.39996323,d=[r*Math.cos(a),y,r*Math.sin(a)];let X=[d[2],0,-d[0]];const l=Math.hypot(...X);X=X.map(v=>v/l);const Y=[d[1]*X[2]-d[2]*X[1],d[2]*X[0]-d[0]*X[2],d[0]*X[1]-d[1]*X[0]];const M=new Float32Array(RES*RES).fill(-9);
    const pr=v=>{const x=p[v*3]-c[0],y=p[v*3+1]-c[1],z=p[v*3+2]-c[2];return [(x*X[0]+y*X[1]+z*X[2])*s+RES/2,(x*Y[0]+y*Y[1]+z*Y[2])*s+RES/2,(x*d[0]+y*d[1]+z*d[2])/R]};
    for(let t=0;t<idx.length;t+=3){const [ax,ay,az]=pr(idx[t]),[bx,by,bz]=pr(idx[t+1]),[cx,cy,cz]=pr(idx[t+2]),ar=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(Math.abs(ar)<1e-6)continue;
      const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),x1=Math.min(RES-1,Math.floor(Math.max(ax,bx,cx)-.5)),y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),y1=Math.min(RES-1,Math.floor(Math.max(ay,by,cy)-.5));
      for(let py=y0;py<=y1;py++)for(let px=x0;px<=x1;px++){const fx=px+.5,fy=py+.5,w1=((fx-ax)*(cy-ay)-(fy-ay)*(cx-ax))/ar,w2=((bx-ax)*(fy-ay)-(by-ay)*(fx-ax))/ar;if(w1>=0&&w2>=0&&w1+w2<=1){const z=az*(1-w1-w2)+bz*w1+cz*w2,o=py*RES+px;if(z>M[o])M[o]=z}}}
    out.push(M)}return out}
const iou=(A,B)=>{let i=0,u=0;A.forEach((a,q)=>{const b=B[q];for(let k=0;k<a.length;k++){if(a[k]>-9||b[k]>-9){u++;if(Math.abs(a[k]-b[k])<.03)i++}}});return i/u};

function compact(g,seen){const {idx,uv}=g,ni=[],nu=[];for(let t=0;t<seen.length;t++)if(seen[t]){ni.push(idx[t*3],idx[t*3+1],idx[t*3+2]);for(let k=0;k<6;k++)nu.push(uv[t*6+k])}
  const re=new Map(),p=[],m=[];const I=Uint32Array.from(ni,v=>{let r=re.get(v);if(r===undefined){r=m.length;re.set(v,r);p.push(g.pos[v*3],g.pos[v*3+1],g.pos[v*3+2]);m.push(g.mat[v])}return r});
  return {...g,idx:I,uv:Float32Array.from(nu),pos:Float32Array.from(p),mat:Int32Array.from(m)}}

function sample(o,u,v){let c=[o.f[0],o.f[1],o.f[2]];if(o.t){if(o.x){const [of,sc,r]=o.x;const a=u*sc[0],b=v*sc[1];u=Math.cos(r)*a+Math.sin(r)*b+of[0];v=-Math.sin(r)*a+Math.cos(r)*b+of[1]}
  const x=Math.min(o.w-1,((u%1+1)%1*o.w)|0),y=Math.min(o.h-1,((v%1+1)%1*o.h)|0),i=(y*o.w+x)*3;c=c.map((f,k)=>f*LUT[o.t[i+k]])}return c}

function bake(g,sim){ // 원본 표면에서 색을 뽑아 가장 가까운 새 꼭짓점(같은 재질)에 평균낸다
  const N=150000,nt=g.idx.length/3,cum=new Float64Array(nt);let tot=0;const p=g.pos;
  for(let t=0;t<nt;t++){const [a,b,c]=[g.idx[t*3]*3,g.idx[t*3+1]*3,g.idx[t*3+2]*3];const u=[0,1,2].map(k=>p[b+k]-p[a+k]),v=[0,1,2].map(k=>p[c+k]-p[a+k]);tot+=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);cum[t]=tot}
  const used=[...new Set(sim)],by=new Map();for(const v of used){const m=g.mat[v];(by.get(m)??by.set(m,[]).get(m)).push(v)}
  const acc=new Map(used.map(v=>[v,[0,0,0,0]]));let seed=1;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;const S=[];let t=0;
  for(let i=0;i<N;i++){const r=(i+rnd())/N*tot;while(t<nt-1&&cum[t]<r)t++;const m=g.mat[g.idx[t*3]],L=by.get(m);if(!L)continue;let a=rnd(),b=rnd();if(a+b>1){a=1-a;b=1-b}const w=[1-a-b,a,b],q=[0,0,0];let u=0,v=0;
    for(let k=0;k<3;k++){const V=g.idx[t*3+k]*3;for(let j=0;j<3;j++)q[j]+=p[V+j]*w[k];u+=g.uv[t*6+k*2]*w[k];v+=g.uv[t*6+k*2+1]*w[k]}
    const c=sample(g.mats[m],u,v);let best=1e9,bv=-1;for(const V of L){const d=(p[V*3]-q[0])**2+(p[V*3+1]-q[1])**2+(p[V*3+2]-q[2])**2;if(d<best){best=d;bv=V}}
    const o=acc.get(bv);o[0]+=c[0];o[1]+=c[1];o[2]+=c[2];o[3]++;if(i%20===0)S.push([m,...q,...c])}
  const out=new Map();for(const [v,o] of acc){if(o[3]){out.set(v,[o[0]/o[3],o[1]/o[3],o[2]/o[3]]);continue}let best=1e9,c=g.mats[g.mat[v]].t?[.2,.2,.2]:g.mats[g.mat[v]].f.slice(0,3);for(const s of S)if(s[0]===g.mat[v]){const d=(p[v*3]-s[1])**2+(p[v*3+1]-s[2])**2+(p[v*3+2]-s[3])**2;if(d<best){best=d;c=s.slice(4)}}out.set(v,c)}
  return out}

function writeGLB(f,g,sim,cols,lo,hi){ // 좌표 int16, 색 uint8, 번호 uint16, 법선과 텍스처 없음
  const sc=Math.max(...hi.map((h,k)=>h-lo[k]))/2,ce=hi.map((h,k)=>(h+lo[k])/2);const re=new Map(),order=[];const groups=[[],[],[]],kind=o=>o.glass?2:o.metal>.5?1:0,used=[new Set,new Set,new Set];
  for(let t=0;t<sim.length;t+=3){const o=g.mats[g.mat[sim[t]]];used[kind(o)].add(o);groups[kind(o)].push(sim[t],sim[t+1],sim[t+2])}
  for(const G of groups)for(const v of G)if(!re.has(v)){re.set(v,order.length);order.push(v)}
  const nv=order.length,vb=Buffer.alloc(nv*12),mn=[32767,32767,32767],mx=[-32767,-32767,-32767];
  order.forEach((v,i)=>{for(let k=0;k<3;k++){const q=Math.round(Math.max(-1,Math.min(1,(g.pos[v*3+k]-ce[k])/sc))*32767);vb.writeInt16LE(q,i*12+k*2);mn[k]=Math.min(mn[k],q);mx[k]=Math.max(mx[k],q);vb[i*12+8+k]=Math.round(Math.max(0,Math.min(1,cols.get(v)[k]))*255)}vb[i*12+11]=255});
  const all=groups.flat().map(v=>re.get(v));let ib=Buffer.from(Uint16Array.from(all).buffer);if(ib.length%4)ib=Buffer.concat([ib,Buffer.alloc(2)]);const bin=Buffer.concat([vb,ib]);
  const J={asset:{version:'2.0',copyright:'NVIDIA SimReady, CC BY 4.0, modified (low-poly)'},extensionsUsed:['KHR_mesh_quantization'],extensionsRequired:['KHR_mesh_quantization'],scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,translation:ce,scale:[sc,sc,sc]}],meshes:[{primitives:[]}],materials:[],buffers:[{byteLength:bin.length}],
    bufferViews:[{buffer:0,byteLength:vb.length,byteStride:12,target:34962},{buffer:0,byteOffset:vb.length,byteLength:all.length*2,target:34963}],
    accessors:[{bufferView:0,componentType:5122,normalized:true,count:nv,type:'VEC3',min:mn,max:mx},{bufferView:0,byteOffset:8,componentType:5121,normalized:true,count:nv,type:'VEC4'}]};
  let off=0;groups.forEach((G,i)=>{if(!G.length)return;J.accessors.push({bufferView:1,byteOffset:off*2,componentType:5123,count:G.length,type:'SCALAR'});off+=G.length;
    const av=k=>[...used[i]].reduce((a,o)=>a+o[k],0)/used[i].size,r2=x=>+x.toFixed(2);
    J.materials.push({pbrMetallicRoughness:{metallicFactor:i===1?1:0,roughnessFactor:r2(Math.max([.65,.45,.2][i],av('rough'))),...(i===2?{baseColorFactor:[1,1,1,r2(1-.65*av('trans'))]}:{})},doubleSided:true,...(i===2?{alphaMode:'BLEND'}:{})});J.meshes[0].primitives.push({attributes:{POSITION:0,COLOR_0:1},indices:J.accessors.length-1,material:J.materials.length-1})});
  let js=Buffer.from(JSON.stringify(J));js=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,32)]);const h=Buffer.alloc(20);h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(28+js.length+bin.length,8);h.writeUInt32LE(js.length,12);h.write('JSON',16);const h2=Buffer.alloc(8);h2.writeUInt32LE(bin.length);h2.write('BIN\0',4);
  const o=Buffer.concat([h,js,h2,bin]);fs.writeFileSync(f,o);
  const r=x=>+x.toFixed(4);const json=JSON.stringify({positions:order.flatMap(v=>[r(g.pos[v*3]),r(g.pos[v*3+1]),r(g.pos[v*3+2])]),colors:order.flatMap(v=>cols.get(v).map(r)),indices:all});
  return {verts:nv,bytes:o.length,gz:zlib.gzipSync(o).length,json:Buffer.byteLength(json)}}

const rep=[];
for(const f of fs.readdirSync(IN).filter(f=>f.endsWith('.glb'))){const t0=Date.now(),g0=await load(path.join(IN,f));const {seen,lo,hi}=visible(g0);
  // 통째로 안 보이는 부품만 먼저 뺀다. 삼각형 단위로 미리 빼면 메시가 찢어져 단순화가 깨진다
  const par=Int32Array.from(g0.mat,(_,i)=>i),fd=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i};
  for(let i=0;i<g0.idx.length;i+=3){par[fd(g0.idx[i])]=fd(g0.idx[i+1]);par[fd(g0.idx[i+1])]=fd(g0.idx[i+2])}
  const live=new Set();seen.forEach((v,t)=>{if(v)live.add(fd(g0.idx[t*3]))});
  const keep=seen.map((_,t)=>live.has(fd(g0.idx[t*3]))&&(seen[t]||!g0.mats[g0.mat[g0.idx[t*3]]].shell)?1:0),g=compact(g0,keep),vis=seen.filter((_,t)=>keep[t]);
  const src={...g,idx:g.idx.filter((_,i)=>vis[(i/3)|0]),uv:g.uv.filter((_,i)=>vis[(i/6)|0])};
  const log=[],ALL=process.env.ALL;let sim,err,tier,fit;const ref=masks(g,g.idx,lo,hi);for(tier of TIERS){[sim,err]=MS.simplify(g.idx,g.pos,3,Math.min(tier*3,g.idx.length),1,['Prune','Permissive']);
    {const sv=visible({...g,idx:sim}).seen;sim=sim.filter((_,i)=>sv[(i/3)|0]||g.mats[g.mat[sim[i-i%3]]].shell)}
    fit=iou(ref,masks(g,sim,lo,hi));log.push(tier+':'+fit.toFixed(3)+'/'+err.toFixed(3));if(!ALL&&err<=MAXERR&&fit>=MINIOU)break}
  if(ALL){console.log(f,log.join('  '));continue}
    const r=writeGLB(path.join(OUT,f),g,sim,bake(src,sim),lo,hi);
  const x={name:f.slice(0,-4),srcTris:g0.idx.length/3,visTris:src.idx.length/3,target:tier,tris:sim.length/3,err:+err.toFixed(4),fit:+fit.toFixed(3),src:fs.statSync(path.join(IN,f)).size,...r,sec:(Date.now()-t0)/1e3};rep.push(x);console.log(JSON.stringify(x))}
fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(rep,null,1));
const s=k=>rep.reduce((a,b)=>a+b[k],0);console.log('SUM',s('src'),s('bytes'),s('gz'),s('json'));
