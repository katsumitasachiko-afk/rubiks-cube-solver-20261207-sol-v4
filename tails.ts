// Runtime coset frontiers and a two-phase search scored after tail reduction.
import { initialize,initializeCorners,identity,turn,replay,solved,inverse,invertMoves,rotations,rotated,allowed,twistCoord,flipCoord,sliceCoord,pack,rank,maskRank,simplify,P2,MOVES } from './cube.ts';
import { deepen,buildBits } from './finish.ts';

export function buildFrontier(length) {
  const p=initialize().phaseOne,capacity=4*15**(length-1),words=new Uint8Array(capacity*length),cubies=new Uint8Array(capacity*40);
  const path=new Uint8Array(length),seen=new Set();let count=0;
  function visit(cube,depth,last) {
    if(depth<length) {
      for(let m=0;m<18;m++)if(allowed((m/3)|0,last)){path[depth]=m;visit(turn(cube,m),depth+1,(m/3)|0);}
      return;
    }
    if(length>=3) {
      const co=twistCoord(cube),eo=flipCoord(cube),sl=sliceCoord(cube),code=p.canonical[co*495+sl],sy=code&15;
      if(p.distance[(code>>>4)*2048+(p.eoSym[sy*2048+eo]^p.eoDelta[sy*495+sl])]!==length)return;
      const key=pack(co,eo,sl);if(seen.has(key))return;seen.add(key);
    }
    if(count>=capacity)throw new Error('Tail frontier capacity exceeded');
    words.set(path,count*length);const offset=count*40;
    cubies.set(cube.cp,offset);cubies.set(cube.co,offset+8);cubies.set(cube.ep,offset+16);cubies.set(cube.eo,offset+28);count++;
  }
  const goal=identity();
  for(const m of [3,6,12,15]){path[0]=m;visit(turn(goal,m),1,(m/3)|0);}
  return {length,count,words:words.slice(0,count*length),cubies:cubies.slice(0,count*40)};
}

const orders=Array.from({length:7},(_,l)=>{
  const out=[],last=l-1;
  for(let face=0;face<6;face++)if(face!==last&&face!==last-3)for(let power=0;power<3;power++)out.push(face*3+power);
  return new Uint8Array(out);
});
const secondOrders=Array.from({length:7},(_,l)=>{
  const out=[],last=l-1;
  for(let k=0;k<10;k++){const face=(P2[k]/3)|0;if(face!==last&&face!==last-3)out.push(k);}
  return new Uint8Array(out);
});
const edgeMoves=new Uint8Array(MOVES.flatMap(m=>m.ep)),faces=new Uint8Array(Array.from({length:18},(_,m)=>(m/3)|0));
const p2Mask=P2.reduce((mask,m)=>mask|(1<<m),0);

export function createTailSearch() {
  const t=initialize(),p=t.phaseOne,corners=initializeCorners(),maximum=p.maximumDepth+1;
  const tw=t.twist,fl=t.flip,sl=t.slice,cpMoves=t.corner,c2=t.corner2,e2=t.edge2,s2=t.slice2;
  const ts=t.twistSlice,fs=t.flipSlice,tf=t.twistFlip,cs=t.cornerSlice,es=t.edgeSlice;
  const canon=p.canonical,lookup=p.lookup,eos=p.eoSym,eod=p.eoDelta,prune=p.distance,bits9=p.bits9,bits8=p.bits8,bits7=p.bits7,bits6=p.bits6;
  const cc=corners.canonical,cd=corners.distance,ct=corners.coSym;
  const path1=new Uint8Array(32),path2=new Uint8Array(32),edges=new Uint8Array(32*12),rootCorners=new Uint8Array(8);
  let validEdges,work,work2,endpoints,reachedDepth,answer,bound,finalBound,budget,stopped,tailWords,tailOffset,tailLength,phaseDepth,ties,selected;
  function dfs2(c,e,s,left,last,depth) {
    if(!left) {
      if(c||e||s)return false;
      const raw=Array.from(path1.subarray(0,phaseDepth)).concat(Array.from(path2.subarray(0,depth)));
      for(let j=0;j<tailLength;j++)raw.push(tailWords[tailOffset+j]);
      const candidate=simplify(raw);if(candidate.length>=finalBound){ties++;return false;}
      selected=candidate;return true;
    }
    const ci=c*10,ei=e*10,si=s*10,moves=secondOrders[last+1];let quota=budget-work,pending=0;
    for(let ki=0;ki<moves.length;ki++) {
      if(--quota<0){work=budget-quota;work2+=pending;stopped=true;return false;}pending++;
      const k=moves[ki],nc=c2[ci+k],ne=e2[ei+k],ns=s2[si+k];
      if(cs[nc*24+ns]>=left||es[ne*24+ns]>=left)continue;
      const m=P2[k];path2[depth]=m;work=budget-quota;work2+=pending;pending=0;
      if(dfs2(nc,ne,ns,left-1,faces[m],depth+1))return true;
      if(stopped)return false;quota=budget-work;
    }
    work=budget-quota;work2+=pending;return false;
  }
  function finish(c,depth,last) {
    if(depth&&(p2Mask&(1<<path1[depth-1])))return;
    endpoints++;
    for(let d=validEdges;d<depth;d++) {
      const src=d*12,dst=src+12,mi=path1[d]*12;
      for(let j=0;j<12;j++)edges[dst+j]=edges[src+edgeMoves[mi+j]];
    }
    validEdges=depth;phaseDepth=depth;
    const e=rank(edges,depth*12,8),s=rank(edges,depth*12+8,4,8),lower=Math.max(cs[c*24+s],es[e*24+s]);
    for(let length=lower;length<=Math.min(18,bound-depth-1);length++) {
      if(dfs2(c,e,s,length,last,0)){answer=selected;finalBound=answer.length;bound=finalBound-tailLength+1;break;}
      if(stopped)break;
    }
  }
  function dfs1(co,eo,slice,cp,left,last,depth) {
    if(!left){if(!co&&!eo&&!slice)finish(cp,depth,last);return;}
    const ci=co*18,ei=eo*18,si=slice*18,pi=cp*18,moves=orders[last+1],bitmap=left===10?bits9:left===9?bits8:left===8?bits7:left===7?bits6:null;
    let quota=budget-work;
    for(let mi=0;mi<moves.length;mi++) {
      if(--quota<0){work=budget-quota;stopped=true;return;}
      const m=moves[mi],nc=tw[ci+m],ne=fl[ei+m],ns=sl[si+m];
      if(left===1) {
        if((nc|ne|ns)||(p2Mask&(1<<m)))continue;
        if(validEdges>depth)validEdges=depth;work=budget-quota;path1[depth]=m;finish(cpMoves[pi+m],depth+1,faces[m]);
        if(stopped)return;quota=budget-work;continue;
      }
      if(left<=maximum) {
        if(left<=7&&(ts[nc*495+ns]>=left||fs[ne*495+ns]>=left||tf[nc*2048+ne]>=left))continue;
        const code=lookup[nc*495+ns],index=(code&0x0fffffff)^eos[(code>>>28)*2048+ne];
        if(bitmap?!(bitmap[index>>>5]&(1<<(index&31))):prune[index]>=left)continue;
      }
      const ncp=cpMoves[pi+m];
      if(bound-depth-2<11) {
        const code=cc[ncp];if(cd[(code>>>4)*2187+ct[(code&15)*2187+nc]]>=bound-depth-1)continue;
      }
      if(validEdges>depth)validEdges=depth;
      path1[depth]=m;work=budget-quota;dfs1(nc,ne,ns,ncp,left-1,faces[m],depth+1);
      if(stopped)return;quota=budget-work;
    }
    work=budget-quota;
  }
  return function search(cube,incumbent,limit,frontier,at,minimum=0) {
    tailWords=frontier.words;tailLength=frontier.length;tailOffset=at*tailLength;
    const a=frontier.cubies,offset=at*40;
    for(let j=0;j<8;j++)rootCorners[j]=a[offset+cube.cp[j]];
    let co=0,eo=0,mask=0;
    for(let j=6;j>=0;j--)co=co*3+(a[offset+8+cube.cp[j]]+cube.co[j])%3;
    for(let j=10;j>=0;j--)eo=eo*2+(a[offset+28+cube.ep[j]]^cube.eo[j]);
    for(let j=0;j<12;j++){const value=a[offset+16+cube.ep[j]];edges[j]=value;if(value>=8)mask|=1<<j;}
    const slice=maskRank[mask],cp=rank(rootCorners),code=canon[co*495+slice],sy=code&15;
    const lower=prune[(code>>>4)*2048+(eos[sy*2048+eo]^eod[sy*495+slice])];
    validEdges=0;work=0;work2=0;endpoints=0;reachedDepth=0;ties=0;answer=null;finalBound=incumbent;bound=incumbent-tailLength+1;budget=limit;stopped=false;
    for(let depth=Math.max(lower,minimum);depth<=Math.min(18,bound-1)&&work<budget;depth++) {
      reachedDepth=depth;dfs1(co,eo,slice,cp,depth,-1,0);if(stopped)break;
    }
    return {moves:answer,work,work2,endpoints,reachedDepth,ties};
  };
}

let frontiers;
export function finishTailSet(instances) {
  if(!instances.some(row=>row.answer.length>=18))return;
  deepen();buildBits();
  frontiers??=[2,3,4].map(buildFrontier);
  const search=createTailSearch(),inverseLimits=[50000,5000,512],forwardLimits=[10000,2500];
  for(let side=1;side>=0;side--)for(let family=0;family<(side?frontiers.length:forwardLimits.length);family++) {
    const frontier=frontiers[family],eligible=instances.filter(row=>row.answer.length>=18);
    if(!eligible.length)break;
    // Reserve the possible budget-plus-one candidate for every forward call.
    const limit=side?inverseLimits[family]:Math.max(0,Math.min(forwardLimits[family],Math.floor(50000000/(eligible.length*3*frontier.count))-1));
    for(const row of eligible)for(const rotation of rotations) {
      const view=rotated(row.cube,rotation),cube=side?inverse(view):view;
      for(let at=0;at<frontier.count&&row.answer.length>=18;at++) {
        const result=search(cube,row.answer.length,limit,frontier,at);
        if(result.moves) {
          const moves=(side?invertMoves(result.moves):result.moves).map(m=>rotation.back[(m/3)|0]*3+m%3);
          if(moves.length<row.answer.length) {
            if(!solved(replay(row.cube,moves)))throw new Error('Tail solution replay failed');
            row.answer=moves;
          }
        }
      }
    }
  }
}
