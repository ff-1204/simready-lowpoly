// 사용: node convert.mjs <원본 glb 폴더> <결과 폴더> [변환할 이름 목록 파일] [report 파일 이름]
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptDecoder,MeshoptSimplifier as MS} from 'meshoptimizer';import sharp from 'sharp';import fs from 'fs';import path from 'path';import zlib from 'zlib';
await MeshoptDecoder.ready;await MS.ready;
const [,,IN,OUT,LIST,REP='report.json']=process.argv;const only=LIST&&new Set(fs.readFileSync(LIST,'utf8').split(/\s+/).filter(Boolean));fs.mkdirSync(OUT,{recursive:true});
const TIERS=process.env.BIG?[12000,20000,35000]:[300,500,1000,2000,3000,4000,6000,8000].filter(t=>t>=+(process.env.MINTIER??0)),MINIOU=0.96,MINCOL=.93,COLTIER=2000,LAYERED=.9,LAYERFIT=.985,LAYERTIER=6000,CW=+(process.env.CW??.2),VIEWS=80,RES=process.env.BIG?1500:512;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const lin=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
const LUT=Float32Array.from({length:256},(_,i)=>lin(i/255));

async function load(f){ // 모든 부품을 한 좌표계로 합치고 (위치, 재질)로 꼭짓점을 묶는다
  const doc=await io.read(f),mats=[],mi=new Map(),pos=[],mat=[],col=[],idx=[],map=new Map();
  const getMat=async m=>{if(mi.has(m))return mi.get(m);const o={f:m?m.getBaseColorFactor():[1,1,1,1],glass:!!m?.getExtension('KHR_materials_transmission')||m?.getAlphaMode()==='BLEND'};
    const t=m?.getBaseColorTexture();if(t){const r=await sharp(t.getImage()).removeAlpha().raw().toBuffer({resolveWithObject:true});o.t=r.data;o.w=r.info.width;o.h=r.info.height;const x=m.getBaseColorTextureInfo().getExtension('KHR_texture_transform');if(x)o.x=[x.getOffset(),x.getScale(),x.getRotation()]}
    o.metal=m?.getMetallicFactor()??0;o.rough=m?.getRoughnessFactor()??.8;o.trans=m?.getExtension('KHR_materials_transmission')?.getTransmissionFactor()??.6;
    const mr=m?.getMetallicRoughnessTexture();if(mr){const q=(await sharp(mr.getImage()).removeAlpha().stats()).channels;if(q[2].stdev>40&&o.metal>0){const r=await sharp(mr.getImage()).removeAlpha().raw().toBuffer({resolveWithObject:true});o.mr={t:r.data,w:r.info.width,h:r.info.height,x:o.x,f:[1,1,1]}}o.rough*=q[1].mean/255;o.metal*=q[2].mean/255}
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

function subdivide(g){ // 텍스처가 있는 긴 면을 나눠, 라벨 같은 무늬의 경계에도 꼭짓점이 생기게 한다
  let {idx,uv}=g;const pos=[...g.pos],mat=[...g.mat],lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<pos.length;i++){const k=i%3;if(pos[i]<lo[k])lo[k]=pos[i];if(pos[i]>hi[k])hi[k]=pos[i]}
  const lim=(Math.hypot(...hi.map((h,k)=>h-lo[k]))/2*.1)**2;
  const varied=g.mats.map(o=>{if(!o.t)return false;const n=o.t.length/3,m=[0,0,0],q=[0,0,0];for(let i=0;i<4000;i++){const j=Math.floor(i/4000*n)*3;for(let k=0;k<3;k++){m[k]+=o.t[j+k]/4000;q[k]+=o.t[j+k]**2/4000}}return m.some((v,k)=>q[k]-v*v>60)});
  for(let it=0;it<6;it++){const mid=new Map(),ni=[],nu=[];let did=0;const len=(a,b)=>(pos[a*3]-pos[b*3])**2+(pos[a*3+1]-pos[b*3+1])**2+(pos[a*3+2]-pos[b*3+2])**2;
    const M=(a,b)=>{const k=a<b?a*4194304+b:b*4194304+a;let v=mid.get(k);if(v===undefined){v=mat.length;mid.set(k,v);mat.push(mat[a]);for(let j=0;j<3;j++)pos.push((pos[a*3+j]+pos[b*3+j])/2)}return v};
    for(let t=0;t<idx.length/3;t++){const V=[idx[t*3],idx[t*3+1],idx[t*3+2]],U=[0,1,2].map(k=>[uv[t*6+k*2],uv[t*6+k*2+1]]);const S=varied[mat[V[0]]]?[0,1,2].map(i=>len(V[i],V[(i+1)%3])>lim):[false,false,false],n=S[0]+S[1]+S[2];
      const put=(...c)=>{for(const [v,u] of c){ni.push(v);nu.push(u[0],u[1])}},C=i=>[V[i%3],U[i%3]],H=i=>{const a=i%3,b=(i+1)%3;return [M(V[a],V[b]),[(U[a][0]+U[b][0])/2,(U[a][1]+U[b][1])/2]]};
      if(!n){put(C(0),C(1),C(2));continue}did++;
      if(n===3){const a=H(0),b=H(1),c=H(2);put(C(0),a,c);put(a,C(1),b);put(c,b,C(2));put(a,b,c)}
      else if(n===1){const i=S.indexOf(true),h=H(i);put(C(i),h,C(i+2));put(h,C(i+1),C(i+2))}
      else{const i=(S.indexOf(false)+1)%3,a=H(i),b=H(i+1);put(a,C(i+1),b);put(C(i),a,b);put(C(i),b,C(i+2))}}
    idx=Uint32Array.from(ni);uv=Float32Array.from(nu);if(!did||idx.length>9e6)break}
  return {...g,idx,uv,pos:Float32Array.from(pos),mat:Int32Array.from(mat)}}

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
  return {seen,hit,lo,hi}}

function masks(g,idx,lo,hi,col){ // 14방향 깊이 그림. col(꼭짓점 색)을 주면 유리를 뺀 색 그림
  const c=hi.map((h,k)=>(h+lo[k])/2),R=Math.hypot(...hi.map((h,k)=>h-lo[k]))/2,s=RES/2/R,out=[],p=g.pos;
  for(let q=0;q<14;q++){const y=1-2*(q+.5)/14,r=Math.sqrt(1-y*y),a=q*2.39996323,d=[r*Math.cos(a),y,r*Math.sin(a)];let X=[d[2],0,-d[0]];const l=Math.hypot(...X);X=X.map(v=>v/l);const Y=[d[1]*X[2]-d[2]*X[1],d[2]*X[0]-d[0]*X[2],d[0]*X[1]-d[1]*X[0]];const M=new Float32Array(RES*RES).fill(-9),K=col&&new Uint8Array(RES*RES*3);
    const pr=v=>{const x=p[v*3]-c[0],y=p[v*3+1]-c[1],z=p[v*3+2]-c[2];return [(x*X[0]+y*X[1]+z*X[2])*s+RES/2,(x*Y[0]+y*Y[1]+z*Y[2])*s+RES/2,(x*d[0]+y*d[1]+z*d[2])/R]};
    for(let t=0;t<idx.length;t+=3){if(col&&g.mats[g.mat[idx[t]]].glass)continue;const [ax,ay,az]=pr(idx[t]),[bx,by,bz]=pr(idx[t+1]),[cx,cy,cz]=pr(idx[t+2]),ar=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(Math.abs(ar)<1e-6)continue;
      const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),x1=Math.min(RES-1,Math.floor(Math.max(ax,bx,cx)-.5)),y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),y1=Math.min(RES-1,Math.floor(Math.max(ay,by,cy)-.5));
      for(let py=y0;py<=y1;py++)for(let px=x0;px<=x1;px++){const fx=px+.5,fy=py+.5,w1=((fx-ax)*(cy-ay)-(fy-ay)*(cx-ax))/ar,w2=((bx-ax)*(fy-ay)-(by-ay)*(fx-ax))/ar;if(w1>=0&&w2>=0&&w1+w2<=1){const z=az*(1-w1-w2)+bz*w1+cz*w2,o=py*RES+px;if(z>M[o]){M[o]=z;if(col)for(let k=0;k<3;k++)K[o*3+k]=255*(col[idx[t]*3+k]*(1-w1-w2)+col[idx[t+1]*3+k]*w1+col[idx[t+2]*3+k]*w2)}}}}
    out.push(col?{M,K}:M)}return out}
const seenColor=(A,B)=>{let bad=0,n=0;A.forEach((a,q)=>{const b=B[q];for(let i=0;i<a.M.length;i++)if(a.M[i]>-9&&b.M[i]>-9){n++;if(Math.max(Math.abs(a.K[i*3]-b.K[i*3]),Math.abs(a.K[i*3+1]-b.K[i*3+1]),Math.abs(a.K[i*3+2]-b.K[i*3+2]))>50)bad++}});return n?1-bad/n:1};
const iou=(A,B)=>{let i=0,u=0;A.forEach((a,q)=>{const b=B[q];for(let k=0;k<a.length;k++){if(a[k]>-9||b[k]>-9){u++;if(Math.abs(a[k]-b[k])<.03)i++}}});return i/u};

function buried(g,lo,hi){ // 상표 바로 안쪽의 캔 벽처럼, 같은 방향의 다른 면이 바로 앞을 덮은 삼각형을 찾는다
  const {pos:p,idx}=g,nt=idx.length/3,R=Math.hypot(...hi.map((h,k)=>h-lo[k]))/2,D=R*.025,cell=R*.04,grid=new Map(),N=new Float32Array(nt*3),out=new Uint8Array(nt),cl=(v,k)=>Math.floor((v-lo[k])/cell)+4,key=(x,y,z)=>(x*256+y)*256+z;
  for(let t=0;t<nt;t++){const V=[0,1,2].map(k=>idx[t*3+k]*3),n=cross(p,...V),l=Math.hypot(...n)||1;for(let k=0;k<3;k++)N[t*3+k]=n[k]/l;
    const a=[0,1,2].map(k=>cl(Math.min(p[V[0]+k],p[V[1]+k],p[V[2]+k]),k)),b=[0,1,2].map(k=>cl(Math.max(p[V[0]+k],p[V[1]+k],p[V[2]+k]),k));
    for(let x=a[0];x<=b[0];x++)for(let y=a[1];y<=b[1];y++)for(let z=a[2];z<=b[2];z++){const q=key(x,y,z),L=grid.get(q);L?L.push(t):grid.set(q,[t])}}
  const covered=(q,n,self)=>{const seen=new Set();for(const s of [0,.5,1]){const L=grid.get(key(...[0,1,2].map(k=>cl(q[k]+n[k]*D*s,k))));if(!L||seen.has(L))continue;seen.add(L);
    for(const t of L){if(t===self)continue;const m=[N[t*3],N[t*3+1],N[t*3+2]],dn=m[0]*n[0]+m[1]*n[1]+m[2]*n[2];if(dn<.8)continue;const A=idx[t*3]*3,B=idx[t*3+1]*3,C=idx[t*3+2]*3,d=[0,1,2].reduce((a,k)=>a+(p[A+k]-q[k])*m[k],0)/dn;if(d<R*2e-5||d>D)continue;
      const h=q.map((v,k)=>v+n[k]*d),side=(a,b)=>{const u=[0,1,2].map(k=>p[b+k]-p[a+k]),w=[0,1,2].map(k=>h[k]-p[a+k]);return (u[1]*w[2]-u[2]*w[1])*m[0]+(u[2]*w[0]-u[0]*w[2])*m[1]+(u[0]*w[1]-u[1]*w[0])*m[2]};if(side(A,B)>=-1e-12&&side(B,C)>=-1e-12&&side(C,A)>=-1e-12)return true}}return false};
  for(let t=0;t<nt;t++){const V=[0,1,2].map(k=>idx[t*3+k]*3),n=[N[t*3],N[t*3+1],N[t*3+2]],ce=[0,1,2].map(k=>(p[V[0]+k]+p[V[1]+k]+p[V[2]+k])/3);if(covered(ce,n,t)&&V.every(v=>covered([0,1,2].map(k=>p[v+k]*.95+ce[k]*.05),n,t)))out[t]=1}
  return out}

function compact(g,seen){const {idx,uv}=g,ni=[],nu=[];for(let t=0;t<seen.length;t++)if(seen[t]){ni.push(idx[t*3],idx[t*3+1],idx[t*3+2]);for(let k=0;k<6;k++)nu.push(uv[t*6+k])}
  const re=new Map(),p=[],m=[];const I=Uint32Array.from(ni,v=>{let r=re.get(v);if(r===undefined){r=m.length;re.set(v,r);p.push(g.pos[v*3],g.pos[v*3+1],g.pos[v*3+2]);m.push(g.mat[v])}return r});
  return {...g,idx:I,uv:Float32Array.from(nu),pos:Float32Array.from(p),mat:Int32Array.from(m)}}

function sample(o,u,v){let c=[o.f[0],o.f[1],o.f[2]];if(o.t){if(o.x){const [of,sc,r]=o.x;const a=u*sc[0],b=v*sc[1];u=Math.cos(r)*a+Math.sin(r)*b+of[0];v=-Math.sin(r)*a+Math.cos(r)*b+of[1]}
  const x=Math.min(o.w-1,((u%1+1)%1*o.w)|0),y=Math.min(o.h-1,((v%1+1)%1*o.h)|0),i=(y*o.w+x)*3;c=c.map((f,k)=>f*LUT[o.t[i+k]])}return c}

const texel=(o,u,v,k)=>{if(o.x){const [of,sc,r]=o.x,a=u*sc[0],b=v*sc[1];u=Math.cos(r)*a+Math.sin(r)*b+of[0];v=-Math.sin(r)*a+Math.cos(r)*b+of[1]}return o.t[(Math.min(o.h-1,((v%1+1)%1*o.h)|0)*o.w+Math.min(o.w-1,((u%1+1)%1*o.w)|0))*3+k]/255};
const enc=c=>c.map(v=>Math.sqrt(Math.max(0,Math.min(1,v)))); // 눈에 보이는 밝기에 가깝게
function surface(g,lo,hi){ // 원본의 보이는 표면에서 색과 방향을 뽑아 격자에 담는다
  const N=200000,nt=g.idx.length/3,p=g.pos,R=Math.hypot(...hi.map((h,k)=>h-lo[k]))/2,cell=R*.035,cum=new Float64Array(nt),nor=new Float32Array(nt*3);let tot=0;
  for(let t=0;t<nt;t++){const [a,b,c]=[g.idx[t*3]*3,g.idx[t*3+1]*3,g.idx[t*3+2]*3],n=cross(p,a,b,c),l=Math.hypot(...n);for(let k=0;k<3;k++)nor[t*3+k]=n[k]/(l||1);tot+=l;cum[t]=tot}
  const P=new Float32Array(N*3),C=new Float32Array(N*3),T=new Int32Array(N),MT=new Float32Array(N),grid=new Map(),mean=new Map();let seed=1,t=0;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const key=(m,x,y,z)=>((m*512+x)*512+y)*512+z,cl=(v,k)=>Math.floor((v-lo[k])/cell)+8;
  for(let i=0;i<N;i++){const r=(i+rnd())/N*tot;while(t<nt-1&&cum[t]<r)t++;let a=rnd(),b=rnd();if(a+b>1){a=1-a;b=1-b}const w=[1-a-b,a,b];let u=0,v=0;
    for(let k=0;k<3;k++){const V=g.idx[t*3+k]*3;for(let j=0;j<3;j++)P[i*3+j]+=p[V+j]*w[k];u+=g.uv[t*6+k*2]*w[k];v+=g.uv[t*6+k*2+1]*w[k]}
    const m=g.mat[g.idx[t*3]],c=sample(g.mats[m],u,v);C.set(c,i*3);T[i]=t;MT[i]=g.mats[m].mr?texel(g.mats[m].mr,u,v,2):+(g.mats[m].metal>.5);const k=key(m,cl(P[i*3],0),cl(P[i*3+1],1),cl(P[i*3+2],2));let q=grid.get(k);q?q.push(i):grid.set(k,[i]);const o=mean.get(m)??mean.set(m,[0,0,0,0]).get(m);for(let j=0;j<3;j++)o[j]+=c[j];o[3]++}
  // q 근처(반지름 r)에서 같은 재질, 같은 방향을 본 색의 평균
  const all=[...new Set(g.mat)],opaque=all.filter(k=>!g.mats[k].glass);
  return {cell,
    metal(m,q,n){for(const rr of [cell,cell*2,cell*5]){const h=Math.ceil(rr/cell),x=cl(q[0],0),y=cl(q[1],1),z=cl(q[2],2);let a=0,c=0;for(let i=x-h;i<=x+h;i++)for(let j=y-h;j<=y+h;j++)for(let k=z-h;k<=z+h;k++)for(const e of grid.get(key(m,i,j,k))??[])if((P[e*3]-q[0])**2+(P[e*3+1]-q[1])**2+(P[e*3+2]-q[2])**2<=rr*rr&&nor[T[e]*3]*n[0]+nor[T[e]*3+1]*n[1]+nor[T[e]*3+2]*n[2]>.3){a+=MT[e];c++}if(c>=3)return a/c>.5}return g.mats[m].metal>.5},
    // 점 q 바로 옆에 어두운 불투명 면이 있는지 (화면 유리인지 볼 때 쓴다)
    dark(q){const x=cl(q[0],0),y=cl(q[1],1),z=cl(q[2],2);let a=0,c=0;for(const k of opaque)for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)for(let w=-1;w<=1;w++)for(const e of grid.get(key(k,x+u,y+v,z+w))??[]){a+=.3*C[e*3]+.59*C[e*3+1]+.11*C[e*3+2];c++}return c>=3&&a/c<.12},
    // 점 q에서 원본 겉면의 재질 (가장 가까운 표본, 같은 방향)
    top(q,n){const x=cl(q[0],0),y=cl(q[1],1),z=cl(q[2],2);let best=cell*cell,r=-1;for(const k of all)for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)for(let w=-1;w<=1;w++)for(const e of grid.get(key(k,x+u,y+v,z+w))??[]){const d=(P[e*3]-q[0])**2+(P[e*3+1]-q[1])**2+(P[e*3+2]-q[2])**2;if(d<best&&Math.abs(nor[T[e]*3]*n[0]+nor[T[e]*3+1]*n[1]+nor[T[e]*3+2]*n[2])>.8){best=d;r=k}}return r},
    has(m,q,n,rr){const h=Math.ceil(rr/cell),x=cl(q[0],0),y=cl(q[1],1),z=cl(q[2],2);for(let i=x-h;i<=x+h;i++)for(let j=y-h;j<=y+h;j++)for(let k=z-h;k<=z+h;k++)for(const e of grid.get(key(m,i,j,k))??[])if((P[e*3]-q[0])**2+(P[e*3+1]-q[1])**2+(P[e*3+2]-q[2])**2<=rr*rr&&Math.abs(nor[T[e]*3]*n[0]+nor[T[e]*3+1]*n[1]+nor[T[e]*3+2]*n[2])>.3)return true;return false},at(m,q,n,r=cell){for(const rr of [r,cell*2,cell*5]){const h=Math.ceil(rr/cell),x=cl(q[0],0),y=cl(q[1],1),z=cl(q[2],2),s=[0,0,0,0],any=[0,0,0,0];
      for(let i=x-h;i<=x+h;i++)for(let j=y-h;j<=y+h;j++)for(let k=z-h;k<=z+h;k++){const L=grid.get(key(m,i,j,k));if(L)for(const e of L){if((P[e*3]-q[0])**2+(P[e*3+1]-q[1])**2+(P[e*3+2]-q[2])**2>rr*rr)continue;const o=!n||nor[T[e]*3]*n[0]+nor[T[e]*3+1]*n[1]+nor[T[e]*3+2]*n[2]>.3?s:any;o[0]+=C[e*3];o[1]+=C[e*3+1];o[2]+=C[e*3+2];o[3]++}}
      const o=s[3]>=3?s:(rr>cell*4&&any[3]?any:null);if(o)return [o[0]/o[3],o[1]/o[3],o[2]/o[3]]}
    const o=mean.get(m);return o?[o[0]/o[3],o[1]/o[3],o[2]/o[3]]:g.mats[m].f.slice(0,3)}}}
function cross(p,a,b,c){const u=[0,1,2].map(k=>p[b+k]-p[a+k]),v=[0,1,2].map(k=>p[c+k]-p[a+k]);return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]}

function paint(g,sim,sf){ // 면의 모서리마다 색을 정하고, 색이 비슷한 것끼리만 꼭짓점을 합친다
  const p=g.pos,corner=[],by=new Map();let area=0,bad=0;
  for(let t=0;t<sim.length;t+=3){const V=[sim[t]*3,sim[t+1]*3,sim[t+2]*3],n=cross(p,...V),l=Math.hypot(...n),un=n.map(x=>x/(l||1)),m=g.mat[sim[t]],ce=[0,1,2].map(k=>(p[V[0]+k]+p[V[1]+k]+p[V[2]+k])/3),r=Math.max(sf.cell,Math.min(sf.cell*3,.2*Math.sqrt(l/2)));
    const cs=V.map((v,i)=>{const c=sf.at(m,[0,1,2].map(k=>p[v+k]*.7+ce[k]*.3),un,r);corner.push(c);(by.get(sim[t+i])??by.set(sim[t+i],[]).get(sim[t+i])).push(t+i);return c});
    const a=enc(sf.at(m,ce,un,r)),b=enc([0,1,2].map(k=>(cs[0][k]+cs[1][k]+cs[2][k])/3));let e=Math.max(...a.map((x,k)=>Math.abs(x-b[k])));
    for(let i=0;i<3;i++){const q=[0,1,2].map(k=>(p[V[i]+k]+p[V[(i+1)%3]+k])*.4+ce[k]*.2),a=enc(sf.at(m,q,un,r)),b=enc([0,1,2].map(k=>(cs[i][k]+cs[(i+1)%3][k])/2));e=Math.max(e,...a.map((x,k)=>Math.abs(x-b[k])))}
    area+=l;if(e>.15)bad+=l}
  const pos=[],mat=[],cols=new Map(),out=new Uint32Array(sim.length);
  for(const [v,L] of by){const cl=[];for(const i of L){const e=enc(corner[i]);let k=cl.find(k=>k.e.every((x,j)=>Math.abs(x-e[j])<.09));if(!k)cl.push(k={e,s:[0,0,0],l:[]});k.l.push(i);for(let j=0;j<3;j++)k.s[j]+=corner[i][j]}
    for(const k of cl){const id=mat.length;mat.push(g.mat[v]);pos.push(p[v*3],p[v*3+1],p[v*3+2]);cols.set(id,k.s.map(x=>x/k.l.length));for(const i of k.l)out[i]=id}}
  return {g:{...g,pos:Float32Array.from(pos),mat:Int32Array.from(mat)},sim:out,cols,cfit:1-bad/(area||1)}}

function writeGLB(f,g,sim,cols,lo,hi,sf){ // 좌표 int16, 색 uint8, 번호 uint16, 법선과 텍스처 없음
  const sc=Math.max(...hi.map((h,k)=>h-lo[k]))/2,ce=hi.map((h,k)=>(h+lo[k])/2);const re=new Map(),order=[];const groups=[[],[],[]],kind=t=>{const m=g.mat[sim[t]],o=g.mats[m];if(o.glass)return 2;if(!o.mr)return o.metal>.5?1:0;const V=[0,1,2].map(k=>sim[t+k]*3),n=cross(g.pos,...V),l=Math.hypot(...n)||1;return sf.metal(m,[0,1,2].map(k=>(g.pos[V[0]+k]+g.pos[V[1]+k]+g.pos[V[2]+k])/3),n.map(x=>x/l))?1:0},screen=new Map(),used=[new Set,new Set,new Set];
  for(let t=0;t<sim.length;t+=3){const o=g.mats[g.mat[sim[t]]];const k=kind(t);used[k].add(o);groups[k].push(sim[t],sim[t+1],sim[t+2])}
  for(const G of groups)for(const v of G)if(!re.has(v)){re.set(v,order.length);order.push(v)}
  const nv=order.length,vb=Buffer.alloc(nv*12),mn=[32767,32767,32767],mx=[-32767,-32767,-32767];
  // 검은 화면 앞의 유리만 어둡게 두어 하얗게 뜨지 않게 한다
  const clear=v=>{const o=g.mats[g.mat[v]],c=cols.get(v);return o.glass?o.trans*(.3*c[0]+.59*c[1]+.11*c[2]):0},dim=v=>screen.get(root(pk(v)))>.6?1-.65*clear(v):1;
  // 이어진 유리 조각마다, 뒤에 어두운 면이 붙은 넓이의 비율을 구한다
  const pk=v=>[0,1,2].map(k=>Math.round((g.pos[v*3+k]-ce[k])/sc*8192)).join(),up=new Map(),root=k=>{while(up.has(k)&&up.get(k)!==k)k=up.get(k);return k};
  {const G=groups[2],ar=new Map();for(let t=0;t<G.length;t+=3){const [a,b,c]=[0,1,2].map(k=>root(pk(G[t+k])));up.set(a,a);up.set(b,a);up.set(c,a)}
   for(let t=0;t<G.length;t+=3){const V=[0,1,2].map(k=>G[t+k]*3),A=Math.hypot(...cross(g.pos,...V)),r=root(pk(G[t])),o=ar.get(r)??ar.set(r,[0,0]).get(r);let d=0;for(const [x,y] of [[.33,.33],[.1,.1],[.8,.1],[.1,.8],[.45,.45],[.1,.45],[.45,.1],[.2,.6],[.6,.2],[.2,.2]])if(sf.dark([0,1,2].map(k=>g.pos[V[0]+k]*(1-x-y)+g.pos[V[1]+k]*x+g.pos[V[2]+k]*y)))d++;o[0]+=A*d/10;o[1]+=A}
   for(const [r,[d,a]] of ar)screen.set(r,a?d/a:0)}
  // 유리: 흰 배경에서는 원래 색, 어두운 배경에서는 어둡게 보이도록 투명도와 색을 나눈다
  const tint=new Map();for(const v of order)if(g.mats[g.mat[v]].glass){const c=cols.get(v).map(x=>Math.max(0,Math.min(1,x))),a=Math.max(.18,1-g.mats[g.mat[v]].trans*Math.min(...c)),d=dim(v);tint.set(v,process.env.LENS?{a:a*.4,c:c.map(x=>x*.3)}:{a,c:c.map(x=>Math.max(0,(x-1+a)/a)*d)})}
  order.forEach((v,i)=>{for(let k=0;k<3;k++){const q=Math.round(Math.max(-1,Math.min(1,(g.pos[v*3+k]-ce[k])/sc))*32767);vb.writeInt16LE(q,i*12+k*2);mn[k]=Math.min(mn[k],q);mx[k]=Math.max(mx[k],q);vb[i*12+8+k]=Math.round(Math.max(0,Math.min(1,(tint.get(v)?.c??cols.get(v))[k]))*255)}vb[i*12+11]=Math.round((tint.get(v)?.a??1)*255)});
  const all=groups.flat().map(v=>re.get(v));const wide=nv>65535;let ib=Buffer.from((wide?Uint32Array:Uint16Array).from(all).buffer);if(ib.length%4)ib=Buffer.concat([ib,Buffer.alloc(2)]);const bin=Buffer.concat([vb,ib]);
  const J={asset:{version:'2.0',copyright:'NVIDIA SimReady, CC BY 4.0, modified (low-poly)'},extensionsUsed:['KHR_mesh_quantization'],extensionsRequired:['KHR_mesh_quantization'],scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,translation:ce,scale:[sc,sc,sc]}],meshes:[{primitives:[]}],materials:[],buffers:[{byteLength:bin.length}],
    bufferViews:[{buffer:0,byteLength:vb.length,byteStride:12,target:34962},{buffer:0,byteOffset:vb.length,byteLength:all.length*(wide?4:2),target:34963}],
    accessors:[{bufferView:0,componentType:5122,normalized:true,count:nv,type:'VEC3',min:mn,max:mx},{bufferView:0,byteOffset:8,componentType:5121,normalized:true,count:nv,type:'VEC4'}]};
  let off=0;groups.forEach((G,i)=>{if(!G.length)return;J.accessors.push({bufferView:1,byteOffset:off*(wide?4:2),componentType:wide?5125:5123,count:G.length,type:'SCALAR'});off+=G.length;
    const av=k=>[...used[i]].reduce((a,o)=>a+o[k],0)/used[i].size,r2=x=>+x.toFixed(2);
    J.materials.push({pbrMetallicRoughness:{metallicFactor:i===1?1:0,roughnessFactor:r2(Math.max([.65,.45,.2][i],av('rough')))},doubleSided:true,...(i===2?{alphaMode:'BLEND'}:{})});J.meshes[0].primitives.push({attributes:{POSITION:0,COLOR_0:1},indices:J.accessors.length-1,material:J.materials.length-1})});
  let js=Buffer.from(JSON.stringify(J));js=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,32)]);const h=Buffer.alloc(20);h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(28+js.length+bin.length,8);h.writeUInt32LE(js.length,12);h.write('JSON',16);const h2=Buffer.alloc(8);h2.writeUInt32LE(bin.length);h2.write('BIN\0',4);
  const o=Buffer.concat([h,js,h2,bin]);fs.writeFileSync(f,o);
  const r=x=>+x.toFixed(4);const json=JSON.stringify({positions:order.flatMap(v=>[r(g.pos[v*3]),r(g.pos[v*3+1]),r(g.pos[v*3+2])]),colors:order.flatMap(v=>cols.get(v).map(r)),indices:all});
  return {verts:nv,bytes:o.length,gz:zlib.gzipSync(o).length,json:Buffer.byteLength(json)}}

const rep=[];
for(const f of fs.readdirSync(IN).filter(f=>f.endsWith('.glb')&&(!only||only.has(f.slice(0,-4))))){try{const t0=Date.now(),raw=await load(path.join(IN,f)),tiny=raw.idx.length/3<=300,g0=tiny?raw:subdivide(raw);const {seen,hit,lo,hi}=visible(g0),bur=process.env.BURY&&!tiny?buried(g0,lo,hi):null;if(bur){let n=0;if(process.env.BURY==='2')hit.forEach((h,t)=>{if(!h)bur[t]=1});bur.forEach((b,t)=>{if(b){seen[t]=0;n++}});console.error(f,"buried",n,"/",bur.length)}
  // 통째로 안 보이는 부품만 먼저 뺀다. 삼각형 단위로 미리 빼면 메시가 찢어져 단순화가 깨진다
  const par=Int32Array.from(g0.mat,(_,i)=>i),fd=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i};
  for(let i=0;i<g0.idx.length;i+=3){par[fd(g0.idx[i])]=fd(g0.idx[i+1]);par[fd(g0.idx[i+1])]=fd(g0.idx[i+2])}
  const live=new Set();seen.forEach((v,t)=>{if(v||tiny)live.add(fd(g0.idx[t*3]))});
  const keep=seen.map((_,t)=>!bur?.[t]&&live.has(fd(g0.idx[t*3]))&&(seen[t]||!g0.mats[g0.mat[g0.idx[t*3]]].shell)?1:0),g=compact(g0,keep),vis=seen.filter((_,t)=>keep[t]);
  const src={...g,idx:g.idx.filter((_,i)=>vis[(i/3)|0]),uv:g.uv.filter((_,i)=>vis[(i/6)|0])};
  const log=[],ALL=process.env.ALL;let sim,err,tier,fit,pt;const ref=masks(g,g.idx,lo,hi),sf=surface(src,lo,hi),strict=hit.filter((_,t)=>keep[t]),
    // 원본에서 제대로 보이던 표면. 스치듯 보인 안쪽 면은 뺀다
    sv0=surface({...g,idx:g.idx.filter((_,i)=>vis[(i/3)|0]&&strict[(i/3)|0]>=4),uv:g.uv.filter((_,i)=>vis[(i/6)|0]&&strict[(i/6)|0]>=4)},lo,hi),NV=g.mat.length,att=new Float32Array(NV*3);for(let v=0;v<NV;v++)att.set(g.mats[g.mat[v]].t?enc(sf.at(g.mat[v],[g.pos[v*3],g.pos[v*3+1],g.pos[v*3+2]])):enc(g.mats[g.mat[v]].f.slice(0,3)),v*3);const refc=masks(g,g.idx,lo,hi,att);let rfit;const usedM=new Set(g.mat),RAW=raw.idx.length/3; // 삼각형 수는 원본을 넘지 않는다
  // 화면이나 표지판처럼 면이 몇 장뿐인 넓은 판은 단순화하면 통째로 지워지므로 따로 두었다가 그대로 붙인다
  const plates=[];{const pr=Int32Array.from(g.mat,(_,i)=>i),fr=i=>{while(pr[i]!==i)i=pr[i]=pr[pr[i]];return i};for(let i=0;i<g.idx.length;i+=3){pr[fr(g.idx[i])]=fr(g.idx[i+1]);pr[fr(g.idx[i+1])]=fr(g.idx[i+2])}
    const by=new Map();for(let t=0;t<g.idx.length/3;t++){const r=fr(g.idx[t*3]),o=by.get(r)??by.set(r,{n:0,a:0,l:[]}).get(r);o.n++;if(o.n<=12){o.l.push(t);if(vis[t])o.a+=Math.hypot(...cross(g.pos,g.idx[t*3]*3,g.idx[t*3+1]*3,g.idx[t*3+2]*3))/2}}
    const R=Math.hypot(...hi.map((h,k)=>h-lo[k]))/2;for(const o of by.values())if(o.n<=12&&o.a>(R*.06)**2)plates.push(o);plates.sort((a,b)=>b.a-a.a)}
  const simplify=tier=>{const hold=new Set();for(const o of plates)if((hold.size+o.n)<=Math.min(tier,RAW)*.25)for(const t of o.l)hold.add(t);
    if(!hold.size)return MS.simplifyWithAttributes(g.idx,g.pos,3,att,3,[CW,CW,CW],null,Math.min(tier*3,RAW*3,g.idx.length),1,['Prune','Permissive']);
    const rest=g.idx.filter((_,i)=>!hold.has((i/3)|0)),kept=g.idx.filter((_,i)=>hold.has((i/3)|0)&&vis[(i/3)|0]);if(!rest.length)return [kept,0];
    const [a,e]=MS.simplifyWithAttributes(rest,g.pos,3,att,3,[CW,CW,CW],null,Math.min(rest.length,Math.max(3,Math.min(tier,RAW)*3-kept.length)),1,['Prune','Permissive']);const out=new Uint32Array(a.length+kept.length);out.set(a);out.set(kept,a.length);return [out,e]};
  for(tier of TIERS){[sim,err]=tiny?[g.idx,0]:simplify(tier);
    if(!tiny){const sv=visible({...g,idx:sim}).seen;sim=sim.filter((_,i)=>sv[(i/3)|0]||g.mats[g.mat[sim[i-i%3]]].shell);
      // 줄이면서 바깥으로 뚫고 나온 안쪽 면을 뺀다. 원본의 그 자리에서 보이지 않던 재질이면 안쪽 면이다
      const ok=new Uint8Array(sim.length/3);for(let t=0;t<ok.length;t++){const V=[0,1,2].map(k=>sim[t*3+k]*3),n=cross(g.pos,...V),l=Math.hypot(...n)||1,un=n.map(x=>x/l),m=g.mat[sim[t*3]],ce=[0,1,2].map(k=>(g.pos[V[0]+k]+g.pos[V[1]+k]+g.pos[V[2]+k])/3);ok[t]=process.env.BIG||sv0.has(m,ce,un,sv0.cell*1.5)||V.some(v=>sv0.has(m,[0,1,2].map(k=>g.pos[v+k]*.6+ce[k]*.4),un,sv0.cell))?1:0}
      sim=sim.filter((_,i)=>ok[(i/3)|0])}
    fit=iou(ref,masks(g,sim,lo,hi));
    // 화면 뒤판처럼 바로 뒤에 있던 면이 앞으로 뚫고 나온 것을 뺀다. 빼서 모양이 나빠지면 그대로 둔다
    if(!tiny&&g.mats.length>1){const bad=new Uint8Array(sim.length/3);for(let t=0;t<bad.length;t++){const m=g.mat[sim[t*3]];if(g.mats[m].glass)continue;const V=[0,1,2].map(k=>sim[t*3+k]*3),n=cross(g.pos,...V),l=Math.hypot(...n)||1,un=n.map(x=>x/l);if(l<(sf.cell*1.5)**2)continue;let o=0,c=0;for(const [x,y] of [[.33,.33],[.15,.15],[.7,.15],[.15,.7],[.42,.42],[.15,.42],[.42,.15],[.2,.6],[.6,.2],[.25,.25]]){const r=sf.top([0,1,2].map(k=>g.pos[V[0]+k]*(1-x-y)+g.pos[V[1]+k]*x+g.pos[V[2]+k]*y),un);if(r>=0&&!g.mats[r].glass){c++;if(r!==m)o++}}if(c>=6&&o>=c*.9)bad[t]=1}
      if(bad.some(x=>x)){const s2=sim.filter((_,i)=>!bad[(i/3)|0]),f2=iou(ref,masks(g,s2,lo,hi));if(f2>=fit-.002){sim=s2;fit=f2}}}if(!ALL&&fit<MINIOU&&tier!==TIERS.at(-1)&&tier<RAW)continue;pt=paint(g,sim,sf);{const c=new Float32Array(pt.g.mat.length*3);for(const [v,x] of pt.cols)c.set(enc(x),v*3);rfit=seenColor(refc,masks(pt.g,pt.sim,lo,hi,c))}log.push(tier+':'+fit.toFixed(3)+'/'+pt.cfit.toFixed(3)+'/'+rfit.toFixed(3));
    // 유리나 거의 겹친 면이 있으면 조금만 줄여도 안쪽 면이 뚫고 나오므로 모양 기준을 높인다
    const layered=rfit<LAYERED||g.mats.some((o,i)=>o.glass&&usedM.has(i));if(!ALL&&tier>=RAW)break;if(!ALL&&(!process.env.BIG||fit>=MINIOU||tier===TIERS.at(-1))&&(!layered||fit>=LAYERFIT||tier>=LAYERTIER)&&(pt.cfit>=MINCOL||tier>=COLTIER))break}
  if(ALL){console.log(f,log.join('  '));continue}
    const r=writeGLB(path.join(OUT,f),pt.g,pt.sim,pt.cols,lo,hi,sf);
  const x={name:f.slice(0,-4),srcTris:raw.idx.length/3,visTris:src.idx.length/3,target:tier,tris:sim.length/3,err:+err.toFixed(4),fit:+fit.toFixed(3),cfit:+pt.cfit.toFixed(3),rfit:+rfit.toFixed(3),src:fs.statSync(path.join(IN,f)).size,...r,sec:(Date.now()-t0)/1e3};rep.push(x);fs.writeFileSync(path.join(OUT,REP),JSON.stringify(rep,null,1));console.log(JSON.stringify(x))}catch(e){console.log('FAIL',f,e.message)}}
fs.writeFileSync(path.join(OUT,REP),JSON.stringify(rep,null,1));
const s=k=>rep.reduce((a,b)=>a+b[k],0);console.log('SUM',s('src'),s('bytes'),s('gz'),s('json'));
