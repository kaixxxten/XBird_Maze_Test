/* v0.3: image-pixel world coordinates, independent footprints and classified sources. */
function createXBEngine(){
 const DESKTOP_VIEW_WIDTH=768;
 const nav=globalThis.navigator,agent=nav?.userAgent||'';
 const appleTouchWebKit=/AppleWebKit\//.test(agent)&&(/iPhone|iPad|iPod/.test(agent)||(nav?.platform==='MacIntel'&&nav.maxTouchPoints>1));
 const androidChromium=/\bAndroid\b/.test(agent)&&/\b(?:Chrome|Chromium)\//.test(agent);
 let active=null;const size=m=>(m||active)?.tileSize||32;
 const center=(p,m)=>({x:(p.x+.5)*size(m),y:(p.y+.5)*size(m)}),tile=(p,m)=>({x:Math.floor(p.x/size(m)),y:Math.floor(p.y/size(m))}),key=p=>p.x+','+p.y;
 function contains(s,x,y){
  if(s.type==='rect')return x>=s.x&&y>=s.y&&x<=s.x+s.width&&y<=s.y+s.height;
  const p=s.points;let inside=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>y)!==(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])inside=!inside;
  return inside;
 }
 const overlap=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
 const navigationRasters=new WeakMap();
 function navigationReady(m){return !!navigationRasters.get(m)?.ready}
 function warmNavigation(m){
  if(typeof Worker==='undefined'||m.render.fullView||navigationRasters.has(m)||!window.XB_DATA)return;
  const entry={col:m.collision,ready:false,actors:{}};navigationRasters.set(m,entry);
  // Build the unchanged foot/edge tests off the UI thread. No actor, event or
  // random behavior runs in this worker. Gates remain live on the main thread.
  const source='self.window=self;const create='+createXBEngine.toString()+`;onmessage=({data})=>{self.XB_DATA=data.data;const E=create(),m=data.map,out={};for(const id of ['ex','bird']){const cells=new Uint8Array(m.width*m.height),edges=new Uint8Array(cells.length);for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++)if(m.rows[y]?.[x]==='.') {const p=E.center({x,y},m);cells[y*m.width+x]=+E.allowed(m,p.x,p.y,id,true)}for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){const i=y*m.width+x;if(!cells[i])continue;for(const [dx,dy,bit,reverse]of [[1,0,2,8],[0,1,4,1]]){const nx=x+dx,ny=y+dy,j=ny*m.width+nx;if(nx>=m.width||ny>=m.height||!cells[j])continue;if(E.segmentAllowed(m,E.center({x,y},m),E.center({x:nx,y:ny},m),id,true)){edges[i]|=bit;edges[j]|=reverse}}}out[id]={cells,edges,foot:E.footRect(m,0,0,id)}}postMessage(out,Object.values(out).flatMap(a=>[a.cells.buffer,a.edges.buffer]));close()}`;
  let worker,url;try{url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));worker=new Worker(url);entry.worker=worker;worker.onmessage=e=>{Object.assign(entry,{actors:e.data,ready:true,worker:null});URL.revokeObjectURL(url)};worker.onerror=()=>{worker.terminate();entry.worker=null;URL.revokeObjectURL(url)};
   const data=window.XB_DATA;worker.postMessage({map:{...m,dynamicBlocks:[]},data:{characters:data.characters,regions:{[m.id]:m,HUB:data.regions.HUB}}});
  }catch{if(worker)worker.terminate();if(url)URL.revokeObjectURL(url)}
 }
 function rasterActor(m,id){const entry=navigationRasters.get(m);if(!entry?.ready||entry.col!==m.collision)return null;return entry.actors[id]||null}
 // Completion is owned by the quiz stage, not by either entrance trigger.
 // Maps without this optional binding retain their existing event behavior.
 function choiceEnabled(m,choice,state){return !choice.disabledAfterQuizStageId||!state.choiceDecisions?.[choice.disabledAfterQuizStageId]&&!(state.quizPassed||[]).includes(choice.disabledAfterQuizStageId)}
 function actorReference(m){const ref=window.XB_DATA?.regions[m.render.actorSizeReference];return ref&&ref!==m&&(m.render.fullView||m.render.worldViewWidth)&&ref.render.fullView?ref:null}
 function referenceRatio(m,ref=actorReference(m)){return ref?(m.render.worldViewWidth||m.worldWidth)/ref.worldWidth:1}
 function interactionDistance(m,table){const ref=actorReference(m);return (table[(ref||m).id]??table.default)*referenceRatio(m,ref)}
 function footprint(m,id){
  const ref=actorReference(m),ratio=referenceRatio(m,ref);
  if(!id){const f=(ref||m).collision.navigationFootprint||{width:12,height:6,offsetY:-2};return ref?{width:f.width*ratio,height:f.height*ratio,offsetY:f.offsetY*ratio}:f}
  const c=window.XB_DATA.characters.characters[id],s=(c.collisionScale??c.displayScale)*((ref||m).render.actorScale||1)*ratio,f=c.footCollision;
  return {width:f.width*s,height:f.height*s,offsetY:f.offsetY*s};
 }
 function footRect(m,x,y,id){const f=footprint(m,id);return {x:x-f.width/2,y:y+f.offsetY-f.height/2,width:f.width,height:f.height}}
 const partyGapCache=new WeakMap();
 function partyGap(m,a,b){const factor=window.XB_DATA.events?.partySpacing?.footRadiusScale||1.2,key=[a.id,b.id].sort().join(':');let cached=partyGapCache.get(m);if(!cached||cached.factor!==factor){cached={factor,values:{}};partyGapCache.set(m,cached)}if(cached.values[key]!==undefined)return cached.values[key];const ra=footRect(m,a.x,a.y,a.id),rb=footRect(m,b.x,b.y,b.id);return cached.values[key]=(Math.hypot(ra.width,ra.height)+Math.hypot(rb.width,rb.height))/2*factor}
 function partyRouteSafe(m,a,b,id,others=[]){return others.every(other=>new PartySpacing().prefix(a,other,b,other,partyGap(m,{id,...a},other))>=1)}
 function partySeparated(m,a,b){return Math.hypot(a.x-b.x,a.y-b.y)>=partyGap(m,a,b)-1e-6}
 class PartySpacing{
  constructor(){this.yielding=null;this.adjustments=0}
  reset(){this.yielding=null}
  prefix(a,b,ta,tb,gap){const x=a.x-b.x,y=a.y-b.y,dx=ta.x-a.x-tb.x+b.x,dy=ta.y-a.y-tb.y+b.y,A=dx*dx+dy*dy,C=x*x+y*y-gap*gap;if(A<1e-12)return C>=-1e-5?1:0;const B=2*(x*dx+y*dy),disc=B*B-4*A*C;if(C< -1e-5)return x*dx+y*dy>=-1e-8&&Math.hypot(x+dx,y+dy)>Math.hypot(x,y)?1:0;if(disc<=0)return 1;const t=(-B-Math.sqrt(disc))/(2*A);return t>=0&&t<=1?Math.max(0,t-1e-5):1}
  resolve(m,s,targets,dt,{priority=s.leader.id,fixed=[],secondaryBudget=null}={}){const actors=[s.leader,s.follower],a=actors.find(p=>p.id===priority),b=actors.find(p=>p.id!==priority),oldA={x:a.x,y:a.y},oldB={x:b.x,y:b.y},ta=targets[a.id]||oldA;let tb=targets[b.id]||oldB;const gap=partyGap(m,a,b),speed=m.tileSize/m.movement.stepSeconds,budget=speed*dt,limited=(p,to,max)=>{const d=Math.hypot(to.x-p.x,to.y-p.y),f=d>max?max/d:1;return {x:p.x+(to.x-p.x)*f,y:p.y+(to.y-p.y)*f}},safe=(p,to)=>segmentAllowed(m,p,to,p.id,s.gateOpen);
   const maxA=Math.max(budget,Math.hypot(ta.x-a.x,ta.y-a.y)),maxB=secondaryBudget??budget;let nextA={...ta},nextB=limited(b,tb,maxB),yielded=false;
   const vx=nextA.x-a.x,vy=nextA.y-a.y,vn=Math.hypot(vx,vy);if(this.yielding&&vn>1e-8&&this.yielding.direction&&this.yielding.direction.x*vx/vn+this.yielding.direction.y*vy/vn<.8)this.yielding=null;
   if(this.yielding&&(this.yielding.region!==m.id||this.yielding.actor!==b.id||Math.hypot(a.x-b.x,a.y-b.y)>gap*(window.XB_DATA.events?.partySpacing?.yieldReleaseFactor||2.1)))this.yielding=null;
   if(this.yielding&&!fixed.includes(b.id)){const q=limited(b,this.yielding.goal,budget);if(safe(b,q)&&this.prefix(a,b,oldA,q,gap)>=1){nextB=q;yielded=true}else this.yielding=null}
   let fraction=this.prefix(a,b,nextA,nextB,gap);
   if(fraction<1&&!fixed.includes(b.id)&&Math.hypot(nextA.x-a.x,nextA.y-a.y)>1e-8){
    if(!this.yielding){
     const dx=vx/vn,dy=vy/vn,options=[{x:-dy,y:dx},{x:dy,y:-dx}].sort((u,v)=>(v.x*(b.x-a.x)+v.y*(b.y-a.y))-(u.x*(b.x-a.x)+u.y*(b.y-a.y)));
     // A narrow doorway can fit both footprints without the normal extra side clearance.
     for(const distance of [gap*1.35,gap+1]){
      for(const v of options){
       const goal={x:b.x+v.x*distance,y:b.y+v.y*distance};
       if(safe(b,goal)&&this.prefix(a,b,oldA,goal,gap)>=1){this.yielding={actor:b.id,region:m.id,goal,direction:{x:dx,y:dy},side:v};break}
      }
      if(this.yielding)break;
     }
     // If the line is single file, retreat one legal step until a side opens.
     if(!this.yielding&&targets[b.id]&&(b.x-a.x)*dx+(b.y-a.y)*dy>0){
      const retreat={x:b.x+dx*budget,y:b.y+dy*budget};
      if(safe(b,retreat)&&this.prefix(a,b,oldA,retreat,gap)>=1){
       nextB=retreat;yielded=true;fraction=this.prefix(a,b,nextA,nextB,gap);
      }
     }
    }
    if(this.yielding){if(Math.hypot(b.x-this.yielding.goal.x,b.y-this.yielding.goal.y)<1e-5){const v=this.yielding.side,goal={x:b.x+v.x*gap,y:b.y+v.y*gap};if(safe(b,goal)&&this.prefix(a,b,oldA,goal,gap)>=1)this.yielding.goal=goal;else this.yielding=null}const q=this.yielding?limited(b,this.yielding.goal,budget):oldB;if(safe(b,q)){nextB=q;yielded=true;fraction=this.prefix(a,b,nextA,nextB,gap)}}
   }
   if(fraction<1){this.adjustments++;if(yielded){const f=this.prefix(a,b,nextA,nextB,gap);nextA={x:a.x+(nextA.x-a.x)*f,y:a.y+(nextA.y-a.y)*f};if(this.prefix(a,b,nextA,nextB,gap)<1){nextA=oldA;const r=this.prefix(a,b,nextA,nextB,gap);nextB={x:b.x+(nextB.x-b.x)*r,y:b.y+(nextB.y-b.y)*r}}}else{nextA={x:a.x+(nextA.x-a.x)*fraction,y:a.y+(nextA.y-a.y)*fraction};nextB={x:b.x+(nextB.x-b.x)*fraction,y:b.y+(nextB.y-b.y)*fraction}}}
   if(!safe(a,nextA))nextA=oldA;if(!safe(b,nextB))nextB=oldB;
   a.x=nextA.x;a.y=nextA.y;b.x=nextB.x;b.y=nextB.y;if(yielded&&Math.hypot(nextB.x-oldB.x,nextB.y-oldB.y)>1e-7){b.dir=Math.abs(nextB.x-oldB.x)>Math.abs(nextB.y-oldB.y)?(nextB.x>oldB.x?2:1):(nextB.y>oldB.y?0:3);animate(b,dt,true,window.XB_DATA.characters)}
   return {leaderFraction:Math.hypot(ta.x-oldA.x,ta.y-oldA.y)>1e-9?Math.min(1,Math.hypot(a.x-oldA.x,a.y-oldA.y)/Math.hypot(ta.x-oldA.x,ta.y-oldA.y)):1,adjusted:yielded||fraction<1};
  }
 }
 function sampleRect(r){return [[r.x,r.y],[r.x+r.width,r.y],[r.x,r.y+r.height],[r.x+r.width,r.y+r.height],[r.x+r.width/2,r.y+r.height/2],[r.x+r.width/2,r.y],[r.x+r.width/2,r.y+r.height]]}
 // Cache walkable scan-lines, keeping the full original foot samples and live blockers.
 const lineCaches=new WeakMap();
 function rectangular(col){let entry=lineCaches.get(col);if(!entry||entry.shapes!==col.walkable){entry={shapes:col.walkable,rectangular:col.walkable.every(s=>s.type==='rect'),h:new Map(),v:new Map()};lineCaches.set(col,entry)}return entry.rectangular}
 function walkIntervals(col,axis,fixed){
  rectangular(col);const entry=lineCaches.get(col);
  const cache=entry[axis];if(cache.has(fixed))return cache.get(fixed);
  const intervals=[];for(const r of col.walkable){const inside=axis==='h'?fixed>=r.y&&fixed<=r.y+r.height:fixed>=r.x&&fixed<=r.x+r.width;if(inside)intervals.push(axis==='h'?[r.x,r.x+r.width]:[r.y,r.y+r.height])}
  intervals.sort((a,b)=>a[0]-b[0]);const merged=[];for(const interval of intervals){const last=merged.at(-1);if(last&&interval[0]<=last[1])last[1]=Math.max(last[1],interval[1]);else merged.push(interval)}
  if(cache.size>=2048)cache.clear();cache.set(fixed,merged);return merged;
 }
 function allowed(m,x,y,id=null,open=true){
  const r=footRect(m,x,y,id),col=m.collision;
  const raster=rasterActor(m,id),gx=x/m.tileSize-.5,gy=y/m.tileSize-.5,foot=raster?.foot,cached=raster&&Number.isInteger(gx)&&Number.isInteger(gy)&&gx>=0&&gy>=0&&gx<m.width&&gy<m.height&&r.width===foot.width&&r.height===foot.height&&r.y-y===foot.y;
  if(cached){if(!raster.cells[gy*m.width+gx])return false}
  else if(col.type==='grid'){
   if(!sampleRect(r).every(([px,py])=>col.rows[Math.floor(py/m.tileSize)]?.[Math.floor(px/m.tileSize)]==='.'))return false;
  }else{
   if(!sampleRect(r).every(([px,py])=>rectangular(col)?walkIntervals(col,'h',py).some(([lo,hi])=>px>=lo&&px<=hi):col.walkable.some(s=>contains(s,px,py))))return false;
   if((col.blocked||[]).some(s=>s.type==='rect'?overlap(r,s):sampleRect(r).some(([px,py])=>contains(s,px,py))))return false;
  }
  if((m.dynamicBlocks||[]).some(s=>s.type==='rect'?overlap(r,s):sampleRect(r).some(([px,py])=>contains(s,px,py))))return false;
  const g=m.gate;
  return !g||open||!overlap(r,g.worldBounds||{x:g.x*m.tileSize,y:g.y*m.tileSize,width:g.width*m.tileSize,height:g.height*m.tileSize});
 }
 function prepareMap(m){
  if(m.rows)return;
  const col=m.collision,rects=col.type==='shapes'&&rectangular(col),foot=footRect(m,0,0),t=m.tileSize;
  m.rows=[];
  for(let y=0;y<m.height;y++){
   const row=Array(m.width).fill('#');
   // Every legal footprint must include its centre in the walkable union.
   const ranges=rects?walkIntervals(col,'h',(y+.5)*t+foot.y+foot.height/2):[[0,m.width*t]];
   for(const [lo,hi] of ranges){
    const end=Math.min(m.width-1,Math.floor(hi/t-.5));
    for(let x=Math.max(0,Math.ceil(lo/t-.5));x<=end;x++){
     const p=center({x,y},m);
     // Room 2 lets one actor cross on their own. The generic navigation foot
     // can be wider than that actor, so keep cells valid for either actor.
     const splitFloor=m.id==='C'&&p.y>=1410&&p.y<3090;
     if(allowed(m,p.x,p.y)||splitFloor&&(allowed(m,p.x,p.y,'ex')||allowed(m,p.x,p.y,'bird')))row[x]='.';
    }
   }
   m.rows.push(row.join(''));
  }
 }
 function walkable(m,x,y,open=true){
  if(m.rows?.[y]?.[x]!=='.')return false;const g=m.gate;
  if((m.dynamicBlocks||[]).length){const p=center({x,y},m);if(m.dynamicBlocks.some(s=>overlap(footRect(m,p.x,p.y),s)))return false}
  if(g?.worldBounds&&!open){const p=center({x,y},m);return !overlap(footRect(m,p.x,p.y),g.worldBounds)}
  return !g||open||!(x>=g.x&&x<g.x+g.width&&y>=g.y&&y<g.y+g.height);
 }
 function segmentAllowed(m,a,b,id,open=true){
  const col=m.collision,horizontal=a.y===b.y,vertical=a.x===b.x;
  const raster=rasterActor(m,id),t=m.tileSize,ax=a.x/t-.5,ay=a.y/t-.5,bx=b.x/t-.5,by=b.y/t-.5;
  if(raster&&[ax,ay,bx,by].every(Number.isInteger)&&Math.abs(ax-bx)+Math.abs(ay-by)===1&&ax>=0&&ay>=0&&ax<m.width&&ay<m.height){const foot=footRect(m,0,0,id);if(foot.width===raster.foot.width&&foot.height===raster.foot.height&&foot.y===raster.foot.y){const bit=bx>ax?2:bx<ax?8:by>ay?4:1;if(!(raster.edges[ay*m.width+ax]&bit))return false;const r=footRect(m,a.x,a.y,id),swept={x:r.x+Math.min(0,b.x-a.x),y:r.y+Math.min(0,b.y-a.y),width:r.width+Math.abs(b.x-a.x),height:r.height+Math.abs(b.y-a.y)};if((m.dynamicBlocks||[]).some(block=>block.type!=='rect'))return originalSegment(m,a,b,id,open);return !(m.dynamicBlocks||[]).some(block=>overlap(swept,block))&&(open||!m.gate||!overlap(swept,m.gate.worldBounds||{x:m.gate.x*t,y:m.gate.y*t,width:m.gate.width*t,height:m.gate.height*t}))}}
  if(col.type==='shapes'&&(horizontal||vertical)&&rectangular(col)&&(col.blocked||[]).every(s=>s.type==='rect')&&(m.dynamicBlocks||[]).every(s=>s.type==='rect')){
   const r=footRect(m,a.x,a.y,id),dx=b.x-a.x,dy=b.y-a.y,swept={x:r.x+Math.min(0,dx),y:r.y+Math.min(0,dy),width:r.width+Math.abs(dx),height:r.height+Math.abs(dy)};
   for(const block of [...(col.blocked||[]),...(m.dynamicBlocks||[]),...(!open&&m.gate?[m.gate.worldBounds||{x:m.gate.x*m.tileSize,y:m.gate.y*m.tileSize,width:m.gate.width*m.tileSize,height:m.gate.height*m.tileSize}]:[])])if(overlap(swept,block))return false;
   const axis=horizontal?'h':'v',delta=horizontal?dx:dy;
   // A continuous sweep along all seven existing foot samples. This cannot step
   // across a thin wall as a discretized sweep might, and avoids 2px resampling.
   for(const [x,y]of sampleRect(r)){const v=horizontal?x:y,lo=Math.min(v,v+delta),hi=Math.max(v,v+delta);if(!walkIntervals(col,axis,horizontal?y:x).some(range=>range[0]<=lo&&range[1]>=hi))return false}return true;
  }
  return originalSegment(m,a,b,id,open);
 }
 function originalSegment(m,a,b,id,open){const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/2));
  for(let i=0;i<=n;i++)if(!allowed(m,a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,id,open))return false;
  return true;
 }
 function pathfind(m,start,end,open=true,id=null,options={}){
  if(!start||!end||!walkable(m,start.x,start.y,open)||!walkable(m,end.x,end.y,open))return [];
  const ids=Array.isArray(id)?id:id?[id]:[],width=m.width,total=width*m.height,first=start.y*width+start.x,last=end.y*width+end.x;
  const parent=new Int32Array(total);parent.fill(-2);parent[first]=-1;const queue=new Int32Array(total);queue[0]=first;let count=1;
  const linked=new Map(),actors=ids.map(id=>({id,raster:rasterActor(m,id),foot:footRect(m,0,0,id)})),fast=actors.length&&actors.every(a=>a.raster&&a.foot.width===a.raster.foot.width&&a.foot.height===a.raster.foot.height&&a.foot.y===a.raster.foot.y)&&(m.dynamicBlocks||[]).every(b=>b.type==='rect');
  const blocks=[...(m.dynamicBlocks||[]),...(!open&&m.gate?[m.gate.worldBounds||{x:m.gate.x*m.tileSize,y:m.gate.y*m.tileSize,width:m.gate.width*m.tileSize,height:m.gate.height*m.tileSize}]:[])];
  for(let head=0;head<count;head++){const index=queue[head],x=index%width,y=Math.floor(index/width),p={x,y};if(index===last){const out=[];for(let n=index;n!==-1;n=parent[n])out.push({x:n%width,y:Math.floor(n/width),...(linked.has(n)?{linkId:linked.get(n)}:{})});return out.reverse()}
   for(const [dx,dy,bit]of [[0,-1,1],[1,0,2],[0,1,4],[-1,0,8]]){const nx=x+dx,ny=y+dy,next=ny*width+nx;if(options.avoidActors?.length&&!partyRouteSafe(m,center(p,m),center({x:nx,y:ny},m),ids[0]||'ex',options.avoidActors))continue;if(nx<0||ny<0||nx>=width||ny>=m.height||parent[next]!==-2||!walkable(m,nx,ny,open))continue;
    let safe;if(fast){const from=center(p,m);safe=actors.every(a=>{if(!(a.raster.edges[index]&bit))return false;if(!blocks.length)return true;const f=a.foot,r={x:from.x+f.x+Math.min(0,dx*m.tileSize),y:from.y+f.y+Math.min(0,dy*m.tileSize),width:f.width+Math.abs(dx*m.tileSize),height:f.height+Math.abs(dy*m.tileSize)};return !blocks.some(b=>overlap(r,b))})}else safe=ids.every(actor=>segmentAllowed(m,center(p,m),center({x:nx,y:ny},m),actor,open));
    if(safe){parent[next]=index;queue[count++]=next}
   }
   for(const link of (options.allowLinks===false?[]:m.navigationLinks||[])){const a=tile(link.departureWorld,m),b=tile(link.arrivalWorld,m),next=b.y*width+b.x;if(x!==a.x||y!==a.y||parent[next]!==-2||!walkable(m,b.x,b.y,open)||!ids.every(actor=>allowed(m,link.arrivalWorld.x,link.arrivalWorld.y,actor,open)))continue;parent[next]=index;linked.set(next,link.id);queue[count++]=next}
  }return [];
 }
 // Scripted walking uses the medial lines of the existing rectangular corridors.
 // These lines guide movement only; allowed()/segmentAllowed() remain authoritative.
 function centeredWorldRoute(m,start,waypoints,open,actors,options={}){
  const rects=m.collision.type==='shapes'&&(m.navigation.routeCorridors||m.collision.walkable);
  if(!rects?.length||rects.some(r=>r.type!=='rect'))return null;
  const ids=Array.isArray(actors)?actors:[actors],epsilon=1e-6,same=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<epsilon;
  const valid=p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&ids.every(id=>allowed(m,p.x,p.y,id,open))&&(options.avoidActors||[]).every(other=>partySeparated(m,{id:ids[0]||'ex',...p},other));
  const safe=(a,b)=>ids.every(id=>segmentAllowed(m,a,b,id,open))&&partyRouteSafe(m,a,b,ids[0]||'ex',options.avoidActors);
  if(!valid(start)||!waypoints.every(valid))return null;
  const lines=rects.map(r=>({r,axis:r.width>=r.height?'h':'v',value:r.width>=r.height?r.y+r.height/2:r.x+r.width/2,nodes:new Set()}));
  const nodes=[],lookup=new Map(),edges=[];
  function node(p){const k=p.x.toFixed(6)+','+p.y.toFixed(6);if(lookup.has(k))return lookup.get(k);if(!valid(p))return null;const id=nodes.length;nodes.push({x:p.x,y:p.y});edges.push([]);lookup.set(k,id);return id}
  function onLine(line,p){const id=node(p);if(id!==null)line.nodes.add(id);return id}
  function edge(a,b,linkId=null){if(a===null||b===null||a===b)return;if(!linkId&&!safe(nodes[a],nodes[b]))return;const cost=linkId?0:Math.hypot(nodes[b].x-nodes[a].x,nodes[b].y-nodes[a].y);edges[a].push({to:b,cost,linkId});if(!linkId)edges[b].push({to:a,cost})}
  const project=(line,p)=>line.axis==='h'?{x:p.x,y:line.value}:{x:line.value,y:p.y};
  const inSpan=(line,p)=>line.axis==='h'?p.x>=line.r.x-epsilon&&p.x<=line.r.x+line.r.width+epsilon:p.y>=line.r.y-epsilon&&p.y<=line.r.y+line.r.height+epsilon;
  const junctions=[];
  for(let i=0;i<lines.length;i++)for(let j=i+1;j<lines.length;j++){
   const a=lines[i],b=lines[j];
   if(a.axis!==b.axis){const h=a.axis==='h'?a:b,v=a.axis==='v'?a:b,p={x:v.value,y:h.value};if(inSpan(a,p)&&inSpan(b,p)&&valid(p)){const id=onLine(a,p);b.nodes.add(id);junctions.push(p);continue}}
   const x=Math.max(a.r.x,b.r.x),y=Math.max(a.r.y,b.r.y),right=Math.min(a.r.x+a.r.width,b.r.x+b.r.width),bottom=Math.min(a.r.y+a.r.height,b.r.y+b.r.height);
   if(right<x||bottom<y)continue;
   const p={x:(x+right)/2,y:(y+bottom)/2},pa=project(a,p),pb=project(b,p);
   if(!valid(p)||!valid(pa)||!valid(pb)||!safe(pa,p)||!safe(p,pb))continue;
   const middle=node(p);edge(onLine(a,pa),middle);edge(middle,onLine(b,pb));
  }
  function anchor(p,preferred=null){
   const id=node(p);if(id===null)return null;
   let candidates=lines.filter(line=>contains(line.r,p.x,p.y)).map(line=>({line,p:project(line,p)})).filter(c=>valid(c.p)&&safe(p,c.p));
   if(preferred){const matching=candidates.filter(c=>c.line.axis===preferred);if(matching.length)candidates=matching;candidates.sort((a,b)=>Math.hypot(a.p.x-p.x,a.p.y-p.y)-Math.hypot(b.p.x-p.x,b.p.y-p.y));candidates=candidates.slice(0,1)}
   for(const c of candidates)edge(id,onLine(c.line,c.p));return candidates.length?id:null;
  }
  const preferred=[1,2].includes(options.startDirection)?'h':[0,3].includes(options.startDirection)?'v':null;
  const startId=anchor(start,preferred),goals=waypoints.map((goal,i)=>{
   // Authored via points near a junction guide the turn; the final foot target stays exact.
   if(i<waypoints.length-1){const nearby=junctions.filter(p=>Math.hypot(p.x-goal.x,p.y-goal.y)<=m.tileSize/2&&safe(goal,p)).sort((a,b)=>Math.hypot(a.x-goal.x,a.y-goal.y)-Math.hypot(b.x-goal.x,b.y-goal.y));if(nearby.length)goal=nearby[0]}
   return anchor(goal);
  });
  if(startId===null||goals.some(id=>id===null))return null;
  for(const link of (options.allowLinks===false?[]:m.navigationLinks||[])){const from=anchor(link.departureWorld),to=anchor(link.arrivalWorld);edge(from,to,link.id)}
  for(const line of lines){const list=[...line.nodes].sort((a,b)=>line.axis==='h'?nodes[a].x-nodes[b].x:nodes[a].y-nodes[b].y);for(let i=1;i<list.length;i++)edge(list[i-1],list[i])}
  function search(from,to){const distance=new Map([[from,0]]),previous=new Map(),seen=new Set();
   while(true){let best=null,d=Infinity;for(const [id,cost]of distance)if(!seen.has(id)&&cost<d){best=id;d=cost}if(best===null)return null;if(best===to){const out=[];for(let id=to;id!==from;){const via=previous.get(id);out.push({world:{...nodes[id]},...(via.linkId?{linkId:via.linkId}:{})});id=via.from}return out.reverse()}seen.add(best);for(const e of edges[best])if(!seen.has(e.to)&&d+e.cost<(distance.get(e.to)??Infinity)-epsilon){distance.set(e.to,d+e.cost);previous.set(e.to,{from:best,linkId:e.linkId})}}
  }
  const raw=[{world:{x:start.x,y:start.y}}];let from=startId;
  for(const goal of goals){const route=search(from,goal);if(!route)return null;raw.push(...route);from=goal}
  const out=[];
  for(const p of raw){if(out.length&&!p.linkId&&same(out.at(-1).world,p.world))continue;while(out.length>=2&&!p.linkId&&!out.at(-1).linkId){const a=out.at(-2).world,b=out.at(-1).world,c=p.world,u={x:b.x-a.x,y:b.y-a.y},v={x:c.x-b.x,y:c.y-b.y};if(Math.abs(u.x*v.y-u.y*v.x)>epsilon||u.x*v.x+u.y*v.y<0)break;out.pop()}out.push(p)}
  const result=out.slice(1);result.mode='corridor-center';return result;
 }
 function routeDistance(m,start,route){let from=start,total=0;for(const n of route){const p=n.world||center(n,m);if(!n.linkId)total+=Math.hypot(p.x-from.x,p.y-from.y);from=p}return total}
 function worldRoute(m,start,waypoints,open=true,actors=[],options={}){
  const route=centeredWorldRoute(m,start,waypoints,open,actors,options);if(route&&!options.preferShortRoutes)return route;
  const fallback=legacyWorldRoute(m,start,waypoints,open,actors,options);if(route&&(!fallback.length||routeDistance(m,start,route)<=routeDistance(m,start,fallback)+m.tileSize*2))return route;fallback.mode='grid-fallback';return fallback;
 }
 // Non-rectangular maps retain their existing collision-checked fallback.
 function legacyWorldRoute(m,start,waypoints,open=true,actors=[],options={}){
  const ids=Array.isArray(actors)?actors:[actors],same=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<1e-7,points=[{x:start.x,y:start.y}];
  const safe=(a,b)=>ids.every(id=>segmentAllowed(m,a,b,id,open))&&partyRouteSafe(m,a,b,ids[0]||'ex',options.avoidActors);
  const axes=(a,b)=>{
   for(const turn of [{x:b.x,y:a.y},{x:a.x,y:b.y}]){
    const route=[a,turn,b].filter((p,i,list)=>!i||!same(p,list[i-1]));
    if(route.slice(1).every((p,i)=>safe(route[i],p)))return route.slice(1);
   }return null;
  };
  // Explicit internal passage edges retain their transition identity. They are never
  // flattened into a straight segment through the intervening wall.
  if(m.navigationLinks?.length&&options.allowLinks!==false){
   const out=[];let from={x:start.x,y:start.y};
   for(const goal of waypoints){
    let start=tile(from,m);if(options.avoidActors?.length){const candidates=[];for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const p={x:start.x+dx,y:start.y+dy},q=center(p,m);if(ids.every(id=>allowed(m,q.x,q.y,id,open))&&(options.avoidActors||[]).every(other=>partySeparated(m,{id:ids[0]||'ex',...q},other))&&axes(from,q))candidates.push({p,d:Math.hypot(q.x-from.x,q.y-from.y)})}candidates.sort((a,b)=>a.d-b.d);if(!candidates.length)return [];start=candidates[0].p}const grid=pathfind(m,start,tile(goal,m),open,ids,options);if(!grid.length)return [];
    const first=axes(from,center(grid[0],m)),last=axes(center(grid.at(-1),m),goal);if(!first||!last)return [];
    out.push(...first.map(world=>({world})),...grid.slice(1).map(n=>({world:center(n,m),...(n.linkId?{linkId:n.linkId}:{})})),...last.map(world=>({world})));from=goal;
   }
   return out.filter((n,i)=>n.linkId||!i||Math.hypot(n.world.x-out[i-1].world.x,n.world.y-out[i-1].world.y)>1e-7);
  }
  for(const goal of waypoints){
   if(!Number.isFinite(goal.x)||!Number.isFinite(goal.y)||!ids.every(id=>allowed(m,goal.x,goal.y,id,open)))return [];
   const from=points.at(-1);if(same(from,goal))continue;let route=axes(from,goal);
   if(!route){
    let start=tile(from,m);if(options.avoidActors?.length){const candidates=[];for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const p={x:start.x+dx,y:start.y+dy},q=center(p,m);if(ids.every(id=>allowed(m,q.x,q.y,id,open))&&(options.avoidActors||[]).every(other=>partySeparated(m,{id:ids[0]||'ex',...q},other))&&axes(from,q))candidates.push({p,d:Math.hypot(q.x-from.x,q.y-from.y)})}candidates.sort((a,b)=>a.d-b.d);if(!candidates.length)return [];start=candidates[0].p}const grid=pathfind(m,start,tile(goal,m),open,ids,options);if(!grid.length)return [];
    const first=axes(from,center(grid[0],m)),last=axes(center(grid.at(-1),m),goal);if(!first||!last)return [];
    route=[...first,...grid.slice(1).map(n=>center(n,m)),...last];
   }
   for(const p of route)if(!same(points.at(-1),p))points.push({...p});
  }
  const compact=[];
  for(const p of points){while(compact.length>=2){const a=compact.at(-2),b=compact.at(-1),u={x:b.x-a.x,y:b.y-a.y},v={x:p.x-b.x,y:p.y-b.y};if(Math.abs(u.x*v.y-u.y*v.x)>1e-7||u.x*v.x+u.y*v.y<0)break;compact.pop()}compact.push(p)}
  return compact.slice(1).map(p=>({world:{x:p.x,y:p.y}}));
 }
 // A chronological breadcrumb queue. Repeated points on a U-turn are intentional:
 // the follower replays the leader's route instead of escaping ahead of them.
 class FollowerTrail{
  constructor(m,leader,follower,distance,open,seed=null){
   this.gap=distance;
   const origin={x:follower.x,y:follower.y},target={x:leader.x,y:leader.y};
   const points=[origin,...(seed||[]),target].filter((p,i,a)=>!i||Math.hypot(p.x-a[i-1].x,p.y-a[i-1].y)>1e-7);
   this.points=seed&&points.slice(1).every((p,i)=>segmentAllowed(m,points[i],p,follower.id,open))?points.map(p=>({...p})):[origin];
   if(!seed||this.points.length!==points.length)this.repair(m,origin,target,follower.id,open);
  }
  repair(m,from,to,id,open){
   const origin={x:from.x,y:from.y},target={x:to.x,y:to.y};
   const key=[origin.x,origin.y,target.x,target.y,id,open,...(m.dynamicBlocks||[]).map(b=>[b.x,b.y,b.width,b.height].join(':'))].join('/');
   if(this.failed===key)return false;
   const safe=(a,b)=>segmentAllowed(m,a,b,id,open);
   let path=safe(origin,target)?[target]:null;
   if(!path){
    const grid=pathfind(m,tile(origin,m),tile(target,m),open,id,{allowLinks:false});
    const points=[...grid.map(p=>center(p,m)),target];
    if(grid.length&&points.every((p,i)=>safe(i?points[i-1]:origin,p)))path=points;
    else path=worldRoute(m,origin,[target],open,[id],{allowLinks:false}).map(n=>n.world);
   }
   this.points=[origin,...path].filter((p,i,a)=>!i||Math.hypot(p.x-a[i-1].x,p.y-a[i-1].y)>1e-7);
   this.failed=path.length?null:key;
   return !this.failed;
  }
  together(m,from,to,id,open,limit){
   if(Math.hypot(from.x-to.x,from.y-to.y)>limit)return false;
   if(segmentAllowed(m,from,to,id,open))return true;
   if(Math.hypot(this.points[0].x-from.x,this.points[0].y-from.y)>1e-5)return false;
   const points=[...this.points,to],end=points.at(-2);
   if(this.length+Math.hypot(end.x-to.x,end.y-to.y)>limit)return false;
   return points.slice(1).every((p,i)=>segmentAllowed(m,points[i],p,id,open));
  }
  clearPartner(m,from,partner,id,open){const gap=partyGap(m,{id,...from},partner),index=this.points.findIndex(p=>Math.hypot(p.x-partner.x,p.y-partner.y)>=gap*2),scan=this.points.slice(0,index<0?undefined:index+1),probe=new PartySpacing();let last=from,danger=false;for(const p of scan){if(probe.prefix(last,partner,p,partner,gap)<1){danger=true;break}last=p}if(!danger)return;if(index<0){if(segmentAllowed(m,from,partner,id,open))this.points=[{x:from.x,y:from.y},{x:partner.x,y:partner.y}];return;}const route=worldRoute(m,from,[this.points[index]],open,[id],{allowLinks:false,avoidActors:[partner]});if(route.length)this.points=[{x:from.x,y:from.y},...route.map(n=>n.world),...this.points.slice(index+1)]}
  reconnect(m,from,id,open){const first=this.points[0];if(Math.hypot(first.x-from.x,first.y-from.y)<1e-5)return;const route=segmentAllowed(m,from,first,id,open)?[{world:first}]:worldRoute(m,from,[first],open,[id],{allowLinks:false});if(route.length)this.points=[{x:from.x,y:from.y},...route.map(n=>n.world),...this.points.slice(1)];else this.repair(m,from,this.points.at(-1),id,open)}
  get length(){return this.points.slice(1).reduce((n,p,i)=>n+Math.hypot(p.x-this.points[i].x,p.y-this.points[i].y),0)}
  plan(m,from,to,id,open,budget){
   const first=this.points[0],next=this.points[1],end=this.points.at(-1);
   const broken=Math.hypot(first.x-from.x,first.y-from.y)>1e-5||
    (next&&!segmentAllowed(m,first,next,id,open))||!segmentAllowed(m,end,to,id,open);
   if(broken&&!this.repair(m,from,to,id,open))return [from];
   const points=this.points.map(p=>({...p})),last=points.at(-1);
   if(last.x!==to.x||last.y!==to.y)points.push({...to});
   const length=points.slice(1).reduce((n,p,i)=>n+Math.hypot(p.x-points[i].x,p.y-points[i].y),0);
   let remaining=Math.min(budget,Math.max(0,length-this.gap));const route=[{...from}];
   while(remaining>1e-7&&points.length>1){
    const a=points[0],b=points[1],d=Math.hypot(b.x-a.x,b.y-a.y);
    if(!d){points.shift();continue}
    const travel=Math.min(d,remaining),p={x:a.x+(b.x-a.x)*travel/d,y:a.y+(b.y-a.y)*travel/d};
    if(!segmentAllowed(m,a,p,id,open))break;
    route.push(p);remaining-=travel;
    if(travel>=d-1e-7)points.shift();else points[0]=p;
   }
   this.points=points;return route;
  }
 }
 function animate(p,dt,moving,config){
  p.moving=moving;
  p.animationMs=moving?(p.animationMs||0)+dt*1000:0;
  const c=config.characters[p.id],a=config.animation,cycle=a.walkCycle;
  p.frame=moving?cycle[Math.floor(p.animationMs/a.frameMs)%cycle.length]:c.idleFrame;
 }
 function getWalls(m){
  if(m.background.mode==='complete')return [];
  const out=[],t=m.tileSize;
  for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){
   if(m.rows[y][x]==='.')continue;let near=false;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(m.rows[y+dy]?.[x+dx]==='.')near=true;
   if(near)out.push({kind:'wall',x:x*t,y:(y+1)*t,depth:(y+1)*t,front:m.rows[y+1]?.[x]==='.'});
  }return out;
 }
 // Limit retries to a single load scope; do not keep decoded maps across scenes.
 function imageLoadScope(region='GLOBAL'){return {region,cache:new Map(),failed:new Set()}}
 const recoveredImageUrls=new Map();let imageRetrySequence=0;
 function imageDeadline(path,optional=false){const info=window.XB_IMAGE_INFO?.[path];return !optional&&info&&(info[0]*info[1]>=4000000||info[2]>=2*1024*1024)?60000:15000}
 function decodeImage(url,path,{region,attempt,timeout,fresh,signal}){
  return new Promise((resolve,reject)=>{
   const controller=new AbortController(),im=new Image();let settled=false,objectUrl=null,stage='fetch',http=null;
   function failure(code){return XBLoading.error(code,{region,resource:path,stage,http,attempt})}
   const timer=setTimeout(()=>finish(failure('ASSET_TIMEOUT')),timeout);
   const cancel=()=>finish(signal.reason);
   function finish(error){
    if(settled)return;settled=true;clearTimeout(timer);im.onload=im.onerror=null;signal?.removeEventListener('abort',cancel);
    if(error){controller.abort();im.removeAttribute('src')}
    if(objectUrl)URL.revokeObjectURL(objectUrl);
    if(error)reject(error);else resolve(im)
   }
   if(signal?.aborted){cancel();return}
   signal?.addEventListener('abort',cancel,{once:true});
   im.onload=async()=>{
    if(settled)return;stage='decode';
    try{
     if(im.decode)await im.decode();
     if(settled)return;
     const info=window.XB_IMAGE_INFO?.[path];
     if(!im.naturalWidth||!im.naturalHeight||info&&(im.naturalWidth!==info[0]||im.naturalHeight!==info[1])){stage='validate';finish(failure('ASSET_ERROR'));return}
     finish()
    }catch{finish(failure('DECODE_ERROR'))}
   };
   im.onerror=()=>{stage='decode';finish(failure('DECODE_ERROR'))};
   (async()=>{
    try{
     const response=await fetch(url,{cache:fresh?'reload':'default',signal:controller.signal});if(settled)return;
     http=response.status;
     if(!response.ok){stage='http';finish(failure('ASSET_ERROR'));return}
     stage='body';const blob=await response.blob();if(settled)return;
     stage='decode';objectUrl=URL.createObjectURL(blob);im.src=objectUrl
    }catch{if(!settled)finish(failure(stage==='decode'?'DECODE_ERROR':'ASSET_ERROR'))}
   })()
  })
 }
 async function loadImages(paths,onProgress=()=>{},scope=imageLoadScope(),signal){
  const specs=Object.entries(paths).map(([k,source])=>{const spec=typeof source==='string'?{path:source}:source;return [k,spec,spec.path+':'+!!spec.optional]});
  const unique=new Map();for(const [k,spec,key]of specs)if(!unique.has(key))unique.set(key,{k,spec});
  let done=0;const results=new Map();
  async function load({path,optional=false},key){
   if(signal?.aborted)throw signal.reason;
   if(scope.cache.has(key))return scope.cache.get(key);
   const pending=(async()=>{
    if(window.XB_WEB_IMAGES&&!window.XB_WEB_IMAGES.has(path)){
     if(optional)return null;throw XBLoading.error('ASSET_ERROR',{region:scope.region,resource:path,stage:'manifest'})
    }
    for(let attempt=1;attempt<=(optional?1:2);attempt++){
     const fresh=scope.failed.has(path),url=new URL(path,window.XB_ROOT);
     if(window.XB_RELOAD)url.searchParams.set('_reload',window.XB_RELOAD);
     if(optional&&!window.XB_WEB_IMAGES)url.searchParams.set('_optional','1');
     if(fresh)url.searchParams.set('_retry',Date.now().toString(36)+'-'+(++imageRetrySequence));
     else if(recoveredImageUrls.has(path))url.searchParams.set('_retry',recoveredImageUrls.get(path));
     try{
      const image=await decodeImage(url.href,path,{region:scope.region,attempt,timeout:imageDeadline(path,optional),fresh,signal});
      if(fresh)recoveredImageUrls.set(path,url.searchParams.get('_retry'));
      scope.failed.delete(path);return image
     }catch(e){
      if(signal?.aborted)throw signal.reason;
      scope.failed.add(path);XBLoading.report(e);
      if(optional)return null;if(attempt===2)throw e
     }
    }
   })();
   scope.cache.set(key,pending);
   try{return await pending}catch(e){if(scope.cache.get(key)===pending)scope.cache.delete(key);throw e}
  }
  // Wait for sibling requests to settle before exposing retry. Successful ones
  // stay available inside this scope, failed ones alone are requested again.
  const settled=await Promise.allSettled([...unique].map(async([key,{k,spec}])=>{
   const image=await load(spec,key);if(signal?.aborted)throw signal.reason;results.set(key,image);onProgress(++done,unique.size,k)
  }));
  const bad=settled.find(r=>r.status==='rejected');if(bad)throw bad.reason;
  return Object.fromEntries(specs.map(([k,spec,key])=>[k,results.get(key)]))
 }
 function shape(c,s){c.beginPath();if(s.type==='rect')c.rect(s.x,s.y,s.width,s.height);else{s.points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()}}
  // Alpha occupancy of the shipped E (internal C) and G lamp overlays on the 1024 px tile grid.
  // Recheck this table whenever either PNG is replaced.
  const lampTiles={
   'scenery-C-lamps':{width:2700,height:3900,empty:[]},
   'scenery-G-lamps':{width:3900,height:3900,empty:[15]}
  };
  async function prepareWorldImages(images,data,onProgress=()=>{},signal){
  if(typeof createImageBitmap!=='function')return;
  const specs=new Map(),add=(key,bounds=null,sparse=false)=>{if(images[key]&&!images[key].worldTiles)specs.set(key,{bounds,sparse})};
  for(const m of Object.values(data.regions))if(m.status==='active'&&!m.render.fullView){
   add('ground-'+m.id);for(const l of m.foregroundLayers||[])add('scenery-'+m.id+'-'+l.id,null,true);add('foreground-'+m.id,null,true);
   for(const p of m.props||[])add('prop-'+m.id+'-'+p.id,p.bounds);for(const g of m.extraGates||[])add('extra-gate-'+m.id+'-'+g.id,g.imageBounds);
   if(m.gate?.image)add('gate-'+m.id,m.gate.imageBounds);for(const q of m.quizStages||[])add('quiz-'+m.id+'-'+q.stageId,q.markerCrop,true);
   for(const chest of data.treasures.scenes[m.id]?.chests||[])add('chest-'+m.id+'-'+chest.id,chest.bounds);
  }
  if(!specs.size)return;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;const c=canvas.getContext('2d',{willReadFrequently:true});c.imageSmoothingEnabled=false;
  // Native-resolution tiles avoid oversized GPU textures. Transparent overlay
  // tiles are omitted; PNG bytes and every visible pixel remain unchanged.
   try{let prepared=0;for(const [key,{bounds,sparse}]of specs){const im=images[key],b=bounds||{x:0,y:0,width:im.width,height:im.height},tiles=[];
    const layout=appleTouchWebKit&&lampTiles[key];
    const knownLayout=layout&&im.width===layout.width&&im.height===layout.height;
    try{for(let y=b.y;y<b.y+b.height;y+=1024)for(let x=b.x;x<b.x+b.width;x+=1024){const width=Math.min(1024,b.x+b.width-x),height=Math.min(1024,b.y+b.height-y);if(width<=0||height<=0)continue;
      if(signal?.aborted)throw signal.reason;
      if(knownLayout&&layout.empty.includes(y/1024*Math.ceil(b.width/1024)+x/1024))continue;
     // Snapshot a bounded canvas, avoiding repeated full PNG decoding for each tile.
     c.clearRect(0,0,width,height);c.drawImage(im,x,y,width,height,0,0,width,height);
     let left=0,top=0,right=width,bottom=height;
     if(sparse&&!knownLayout){
      const a=c.getImageData(0,0,width,height).data;
      if(key==='scenery-D-lamps'){
       // The lamp layer is mostly transparent. Keep the exact occupied pixels
       // and their world origin so zooming does not composite empty texels.
       left=width;top=height;right=bottom=0;
       for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(a[(y*width+x)*4+3]){
        left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x+1);bottom=Math.max(bottom,y+1);
       }
       if(right<=left||bottom<=top)continue;
      }else{
       let occupied=false;for(let i=3;i<a.length;i+=4)if(a[i]){occupied=true;break}
       if(!occupied)continue;
      }
     }
     const w=right-left,h=bottom-top;
     const source=await XBLoading.until(createImageBitmap(canvas,left,top,w,h),signal,bitmap=>bitmap.close());
     if(signal?.aborted){source.close();throw signal.reason}
     tiles.push({x:x+left,y:y+top,width:w,height:h,source});
    }images[key]={width:im.width,height:im.height,worldTiles:tiles};
   }catch{for(const tile of tiles)tile.source.close();if(signal?.aborted)throw signal.reason;/* Original image remains a safe fallback. */}onProgress(++prepared,specs.size,key);
  }}finally{canvas.width=canvas.height=1}
 }
 // The existing synthesized hint tone and mechanisms share one unlocked context.
 class Sound{
  constructor(record){this.record=record;this.last=new Map()}
  unlock(){try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;this.audio??=new Audio();if(this.audio.state==='suspended')this.audio.resume().catch(()=>{})}catch{}}
  play(kind,config={}){try{const audio=this.audio;if(!audio||audio.state!=='running'){this.record('sound-unavailable',{kind,reason:'audio context requires user gesture'});return false}const now=audio.currentTime;if(now-(this.last.get(kind)??-Infinity)<.12)return false;this.last.set(kind,now);const hint=kind==='hint',duration=hint?(config.durationSeconds??.14):kind==='gate-fall'?.45:.65,tone=audio.createOscillator(),gain=audio.createGain();tone.type=hint?'sine':'triangle';tone.frequency.setValueAtTime(hint?(config.frequency??880):kind==='gate-fall'?170:90,now);if(!hint)tone.frequency.exponentialRampToValueAtTime(kind==='gate-fall'?55:180,now+duration);gain.gain.setValueAtTime(.001,now);gain.gain.linearRampToValueAtTime(hint?.045:.065,now+.015);gain.gain.exponentialRampToValueAtTime(.001,now+duration);tone.connect(gain);gain.connect(audio.destination);tone.start(now);tone.stop(now+duration);tone.onended=()=>{tone.disconnect();gain.disconnect()};this.record('event-sound',{kind,duration});return true}catch(e){this.record('sound-unavailable',{kind,reason:e.message});return false}}
 }
 class Renderer{
  constructor(canvas,m,images,config){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.images=images;this.config=config;this.camera={x:0,y:0};this.viewScale=1;this.layerCache=new Map();this.quizFloorCache=new Map();this.setRegion(m);this.surfaceObserver=new ResizeObserver(()=>this.syncSurface());this.surfaceObserver.observe(canvas.parentElement)}
  setRegion(m){this.cameraDirector?.cancel(true);this.followCamera=null;active=m;prepareMap(m);warmNavigation(m);this.map=m;this.cameraSnap=true;this.layerCache.clear();this.walls=getWalls(m);document.body.dataset.region=m.id;this.resize()}
  resize(){const mobile=innerWidth<=700||matchMedia('(pointer:coarse)').matches,land=mobile&&innerWidth>innerHeight;
   this.logicalWidth=this.map.render.fullView?800:land?640:mobile?384:DESKTOP_VIEW_WIDTH;
   this.logicalHeight=this.map.render.fullView?800:land?360:mobile?416:512;
   if(this.map.render.worldViewWidth){this.logicalWidth=this.map.render.worldViewWidth;this.logicalHeight=this.map.render.worldViewHeight||this.map.render.worldViewWidth}
   document.documentElement.style.setProperty('--game-aspect',this.logicalWidth/this.logicalHeight);
   this.syncSurface();
  }
  syncSurface(){
   const r=this.canvas.parentElement.getBoundingClientRect(),dpr=devicePixelRatio||1;
   const w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));
   if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;this.layerCache.clear()}
   if(this.canvas.style.width!==w/dpr+'px')this.canvas.style.width=w/dpr+'px';
   if(this.canvas.style.height!==h/dpr+'px')this.canvas.style.height=h/dpr+'px';this.surfaceDpr=dpr;
   this.ctx.imageSmoothingEnabled=false;
   this.layoutHUD();
  }
  layoutHUD(){
   const stage=this.canvas.parentElement,quest=stage.querySelector('#questTracker'),bottom=quest&&!quest.hidden?quest.offsetTop+quest.offsetHeight:4,top=Math.ceil(bottom+8)+'px';
   if(stage.style.getPropertyValue('--hud-debug-top')!==top)stage.style.setProperty('--hud-debug-top',top);
  }
  poseSprite(p){const spec=this.config.characters[p.id].specialSprites?.[p.pose],atlas=this.images['pose-'+p.id+'-'+p.pose+(this.maskOn===false?'-unmasked':'')];return spec&&atlas&&atlas.width>=spec.frameWidth*spec.frameCount&&atlas.height>=spec.frameHeight?{...spec,atlas}:null}
  actorMetrics(p,scale=this.viewScale,map=this.map,displayScale=this.config.characters[p.id].displayScale){
   const C=this.config.characters[p.id],reference=actorReference(map)||map,multiplier=reference.id==='HUB'?(this.hallScale??this.config.rendering.hallScale):1;
   // Use the reference scene's final surface scale before integer snapping.
   // Full-map scenes share the same square surface; world coordinates stay independent.
   const requested=displayScale*(reference.render.actorScale||1)*multiplier*scale*referenceRatio(map,reference===map?null:reference);
   // Preserve the authored normal-view pixel calibration, then apply the same
   // continuous camera zoom as the floor. Never quantize each zoomed sprite.
   const zoom=map===this.map&&Math.abs(scale-this.viewScale)<1e-8?(this.cinematicZoom||1):1,base=requested/zoom;
    let s=this.config.rendering.integerPixels?Math.max(1,Math.round(base)):base;
    // C (teleport) and G refer to the hall's sprite proportions. Calibrate the
    // integer artwork against the desktop view, then scale it with the map.
    if(this.config.rendering.integerPixels&&(map.id==='E'||map.id==='G')&&reference.id==='HUB'&&this.cameraDirector?.isMobile()){
     const desktopBase=displayScale*(reference.render.actorScale||1)*multiplier*DESKTOP_VIEW_WIDTH/reference.worldWidth;
     s=Math.max(1,Math.round(desktopBase))*base/desktopBase;
    }
   const pose=this.poseSprite(p);return {scale:s*zoom,requestedScale:requested,width:Math.round((pose?.frameWidth??C.frameWidth)*s)*zoom,height:Math.round((pose?.frameHeight??C.frameHeight)*s)*zoom,foot:Math.round((pose?.footOffset??C.footOffset)*s)*zoom};
  }
  normalFollowDistance(map=this.map){const factor=window.XB_DATA.events.partySpacing.followDistanceFactor??1;return 1.125*Math.max(partyGap(map,{id:'bird'},{id:'ex'})*1.4,this.followDistance(map)*factor)}
  followDistance(map=this.map){
   const hub=window.XB_DATA.regions.HUB,base=Math.round(this.config.followDistance*(hub.movement.unitScale||1)/hub.tileSize)*hub.tileSize;
   if(map.id==='HUB')return base;
   if(actorReference(map)?.id==='HUB')return base*referenceRatio(map);
   const shell=document.querySelector('.shell'),css=getComputedStyle(shell),stage=this.canvas.parentElement,frame=stage.parentElement;
   const inner=css.display==='grid'?parseFloat(css.gridTemplateColumns):shell.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
   const ui=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-space'))||154;
   const border=parseFloat(getComputedStyle(frame).borderLeftWidth)+parseFloat(getComputedStyle(frame).borderRightWidth);
   const hallPixels=Math.max(1,Math.round((Math.min(inner,innerHeight-ui)-border)*(devicePixelRatio||1))),hallScale=hallPixels/hub.worldWidth;
   const scale=map.render.fullView?this.canvas.width/map.worldWidth:this.canvas.width/this.logicalWidth;
   const actors=Object.keys(this.config.characters).map(id=>({id}));
   // The v0.3.3 gap calibration is independent of costume/display normalization.
   const mean=(m,s)=>actors.reduce((sum,p)=>sum+this.actorMetrics(p,s,m,this.config.characters[p.id].followReferenceScale??this.config.characters[p.id].displayScale).height,0)/actors.length;
   return (base*hallScale/mean(hub,hallScale))*mean(map,scale)/scale;
  }
  sceneLayer(key,terrainVisible=null){
   const im=this.images[key];if(!im)return;
   const c=this.ctx,cv=this.canvas,m=this.map;
   if(!m.render.fullView||this.cameraDirector?.active||(this.cinematicZoom??1)!==1){
    if(key==='ground-'+m.id&&im.worldTiles)this.drawGroundTiles(c,im.worldTiles,terrainVisible);
    else this.worldImage(c,im);
    return;
   }
   let cached=this.layerCache.get(key);
   if(!cached||cached.width!==cv.width||cached.height!==cv.height||cached.source!==im){
    const surface=document.createElement('canvas');surface.width=cv.width;surface.height=Math.round(m.worldHeight*cv.width/m.worldWidth);
     const layer=surface.getContext('2d'),scale=cv.width/m.worldWidth;layer.imageSmoothingEnabled=false;if(im.worldTiles){for(const tile of im.worldTiles)layer.drawImage(tile.source,tile.x*scale,tile.y*scale,tile.width*scale,tile.height*scale)}else layer.drawImage(im,0,0,m.worldWidth*scale,m.worldHeight*scale);
    cached={surface,source:im,width:cv.width,height:cv.height};this.layerCache.set(key,cached);
   }
   c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(cached.surface,-this.camera.x*this.viewScale,-this.camera.y*this.viewScale);c.restore();
  }
  drawGroundTiles(c,tiles,terrainVisible=null){
   const {x:cameraX,y:cameraY}=this.camera,scale=this.viewScale;
   let raster=null,warmed=false;
   if(androidChromium&&this.map.id==='G'&&this.cinematicZoom===1&&!this.cameraDirector?.active&&c.imageSmoothingEnabled===false){
    raster=this.layerCache.get('ground-G:1x');
    if(raster?.tiles!==tiles){
     raster={tiles,draws:new Map(),bytes:0,disabled:false};
     this.layerCache.set('ground-G:1x',raster);
    }
   }
   // Adjacent ground tiles must share the same device-pixel edge when the
   // camera or zoom puts their common boundary between pixels.
   c.save();c.setTransform(1,0,0,1,0,0);
   for(const tile of tiles){
    if(!this.visible(tile))continue;
    const x=Math.round((tile.x-cameraX)*scale),y=Math.round((tile.y-cameraY)*scale);
    const right=Math.round((tile.x+tile.width-cameraX)*scale);
    const bottom=Math.round((tile.y+tile.height-cameraY)*scale);
    const width=right-x,height=bottom-y;
    if(width<=0||height<=0)continue;
    const key=raster&&tile.x+','+tile.y+':'+width+'x'+height;
    let cached=raster?.draws.get(key);
    if(cached?.context.isContextLost?.()){
     raster.draws.delete(key);raster.bytes-=width*height*4;cached=null;
    }
    if(!cached&&raster&&!raster.disabled&&!warmed&&raster.bytes+width*height*4<=6*1024*1024){
     // Same integer destination size and nearest sampling, warmed one tile per frame.
     warmed=true;
     try{
      const surface=document.createElement('canvas');surface.width=width;surface.height=height;
      const context=surface.getContext('2d');
      if(context&&!context.isContextLost?.()){
       context.imageSmoothingEnabled=false;
       context.drawImage(tile.source,0,0,width,height);
       cached={surface,context};raster.draws.set(key,cached);raster.bytes+=width*height*4;
      }else raster.disabled=true;
     }catch{raster.disabled=true}
    }
    // Preserve the original cache population and sampling even for fully masked tiles.
    if(terrainVisible&&!terrainVisible(tile))continue;
    if(cached)c.drawImage(cached.surface,x,y);
    else c.drawImage(tile.source,x,y,width,height);
   }
   c.restore();
  }
  visible(bounds,margin=0){const camera=this.camera,w=this.canvas.width/this.viewScale,h=this.canvas.height/this.viewScale;return bounds.x+bounds.width>=camera.x-margin&&bounds.y+bounds.height>=camera.y-margin&&bounds.x<=camera.x+w+margin&&bounds.y<=camera.y+h+margin}
  worldImage(c,im,bounds=null,offsetY=0){
   if(im?.worldTiles){for(const tile of im.worldTiles){const b={x:tile.x,y:tile.y+offsetY,width:tile.width,height:tile.height};if(!this.visible(b))continue;
    if(!bounds){c.drawImage(tile.source,tile.x,b.y);continue}
    const x=Math.max(tile.x,bounds.x),y=Math.max(tile.y,bounds.y),w=Math.min(tile.x+tile.width,bounds.x+bounds.width)-x,h=Math.min(tile.y+tile.height,bounds.y+bounds.height)-y;
    if(w>0&&h>0)c.drawImage(tile.source,x-tile.x,y-tile.y,w,h,x,y+offsetY,w,h)}return}
   if(!im)return;const b=bounds||{x:0,y:0,width:im.width,height:im.height},cam=this.camera,scale=this.viewScale;
   const x=Math.max(0,b.x,Math.floor(cam.x)-1),y=Math.max(0,b.y,Math.floor(cam.y-offsetY)-1),right=Math.min(im.width,b.x+b.width,Math.ceil(cam.x+this.canvas.width/scale)+1),bottom=Math.min(im.height,b.y+b.height,Math.ceil(cam.y+this.canvas.height/scale-offsetY)+1);
   if(right>x&&bottom>y)c.drawImage(im,x,y,right-x,bottom-y,x,y+offsetY,right-x,bottom-y);
  }
  imagePatch(c,im,b){if(im.worldTiles){for(const t of im.worldTiles){const x=Math.max(t.x,b.x),y=Math.max(t.y,b.y),right=Math.min(t.x+t.width,b.x+b.width),bottom=Math.min(t.y+t.height,b.y+b.height);if(right>x&&bottom>y)c.drawImage(t.source,x-t.x,y-t.y,right-x,bottom-y,x-b.x,y-b.y,right-x,bottom-y)}}else c.drawImage(im,b.x,b.y,b.width,b.height,0,0,b.width,b.height)}
  screenToWorld(clientX,clientY){const r=this.canvas.getBoundingClientRect();return {x:this.camera.x+(clientX-r.left)*this.canvas.width/r.width/this.viewScale,y:this.camera.y+(clientY-r.top)*this.canvas.height/r.height/this.viewScale}}
  fadedQuizFloor(stage){
   const spec=stage.floorAppearance;if(!spec)return;const image=this.images['ground-'+this.map.id];if(!image)return;
   const b=spec.bounds,key=this.map.id+':'+stage.stageId+':'+JSON.stringify(spec);let patch=this.quizFloorCache.get(key);
    if(!patch){patch=document.createElement('canvas');patch.width=b.width;patch.height=b.height;const c=patch.getContext('2d');c.imageSmoothingEnabled=false;this.imagePatch(c,image,b);const pixels=c.getImageData(0,0,b.width,b.height),data=pixels.data;
    for(let i=0;i<data.length;i+=4){const red=data[i],green=data[i+1],blue=data[i+2];if(red>120&&green>100&&red>green*1.05&&blue<green*.78){for(let j=0;j<3;j++)data[i+j]=Math.round(spec.neutralColor[j]+(data[i+j]-spec.neutralColor[j])*spec.completedAlpha)}else data[i+3]=0}
    c.putImageData(pixels,0,0);this.quizFloorCache.set(key,patch);
   }this.ctx.drawImage(patch,b.x,b.y);
  }
  quizMarkers(state,floor){
   const c=this.ctx,m=this.map;
   for(const stage of m.quizStages||(m.quiz?[m.quiz]:[])){
    if((stage.visual==='floor')!==floor)continue;
    const passed=(state.quizPassed||[]).includes(stage.stageId);if((state.gateOpen||passed)&&!stage.persistMarker)continue;if(stage.markerCrop&&!this.visible(stage.markerCrop))continue;
    if(floor&&passed)this.fadedQuizFloor(stage);
    const q=center(stage,m),image=this.images['quiz-'+m.id+'-'+stage.stageId];c.save();c.textAlign='center';c.globalAlpha=passed?(stage.markerCompletedAlpha??stage.markerAlpha??1):(stage.markerAlpha??1);
    if(image){const b=stage.markerCrop;if(image.worldTiles)this.worldImage(c,image,b);else if(b)c.drawImage(image,b.x,b.y,b.width,b.height,b.x,b.y,b.width,b.height);else c.drawImage(image,0,0)}
    else if(floor){c.fillStyle='#536234';c.font='bold '+(stage.fontSize||100)+'px sans-serif';c.fillText('?',q.x,q.y+(stage.fontSize||100)*.3)}
    else{c.fillStyle='#c1af7d';c.fillRect(q.x-9,q.y-31,18,20);c.fillStyle='#203037';c.font='bold 15px monospace';c.fillText('?',q.x,q.y-15)}c.restore();
   }
  }
  draw(state,time,options={}){
   this.maskOn=state.maskOn!==false;
   if(!options.export&&this.surfaceDpr!==(devicePixelRatio||1))this.resize();
   const {ctx:c,canvas:cv,map:m,images:im}=this,full=m.background.mode==='complete',t=m.tileSize;
   let scale=m.render.fullView?cv.width/m.worldWidth:cv.width/this.logicalWidth,w=cv.width/scale,h=cv.height/scale;
   let cx=m.render.fullView?0:Math.max(0,Math.min(m.worldWidth-w,state.leader.x-w/2)),cy=m.render.fullView?0:Math.max(0,Math.min(m.worldHeight-h,state.leader.y-h*.55));
   if(m.render.cameraFollow&&!options.export){const dt=Math.max(0,Math.min(.25,(time-(this.lastCameraTime??time))/1000)),f=1-Math.exp(-m.render.cameraFollow.smoothing*dt);if(!this.cameraSnap){const previous=this.followCamera||this.camera;cx=previous.x+(cx-previous.x)*f;cy=previous.y+(cy-previous.y)*f}this.cameraSnap=false;this.lastCameraTime=time}
   if(m.id==='HUB'&&m.render.fullView&&!options.export&&document.body.classList.contains('touch-device')&&h<m.worldHeight){
    cy=Math.max(0,Math.min(m.worldHeight-h,state.leader.y-h/2));
   }
   this.followCamera={x:cx,y:cy};const view=!options.export&&this.cameraDirector?.view({x:cx,y:cy,scale,width:w,height:h});if(view){cx=view.x;cy=view.y;scale=view.scale;w=view.width;h=view.height}this.cinematicZoom=view?.zoom||1;this.camera={x:cx,y:cy};this.viewScale=scale;const terrainVisible=androidChromium&&m.id==='G'&&this.cinematicZoom===1&&!options.export?this.mazeG?.terrainVisibility(state):null;c.clearRect(0,0,cv.width,cv.height);c.save();c.scale(scale,scale);c.translate(-cx,-cy);this.sceneLayer('ground-'+m.id,terrainVisible);if(m.id==='HUB')this.ending?.draw(c);this.quizMarkers(state,true);this.cooperation?.drawFloor(c);
   if(m.id==='E')this.mazeE.draw(c,time);
   if(m.id==='G')this.mazeG.drawGate(c);
   const objects=full?[]:[...this.walls];
   if(!full){
    for(const p of m.portals){const a=p.wallAnchor||{x:p.trigger.x+p.trigger.width/2,y:p.trigger.y+t};
     if(['north','south'].includes(p.direction))objects.push({kind:'portal',direction:p.direction,x:a.x-64,y:a.y-(p.direction==='north'?80:64),depth:a.y});
     else{const top=a.y-136,left=a.x-20;objects.push({kind:'side',direction:p.direction,x:left,y:top,lower:false,depth:a.y-64});objects.push({kind:'side',direction:p.direction,x:left,y:top+128,lower:true,depth:a.y+64})}
    }
    for(const l of m.lamps||[])objects.push({kind:'lamp',...center(l,m),depth:(l.y+3)*t});
   }
   if(options.people!==false)for(const p of [state.follower,state.leader])objects.push({kind:'person',person:p,x:p.x,y:p.y,depth:p.y});
   if(this.treasures)for(const chest of this.treasures.chests(m))objects.push({kind:'chest',chest,x:chest.bounds.x,y:chest.bounds.y,depth:chest.bounds.y+chest.bounds.height});
   objects.push(...(this.dungeon?.objects(state)||[]),...(this.cooperation?.objects(state)||[]));
   if(m.gate&&!state.gateOpen)objects.push({kind:'gate',x:m.gate.x*t,y:m.gate.y*t,depth:(m.gate.y+m.gate.height)*t,bounds:m.id==='C'?m.gate.imageBounds:undefined});
   // Leave each visible torch body for the same depth pass as the actors.
   // The painted halo stays on the map and never contributes to its footprint.
   const fixtures=(m.collision.blocked||[]).filter(f=>f.fixture&&this.visible(f.fixture)&&(!f.room||f.room===this.cooperation?.saved.room));
   const actorsBehind=f=>[state.leader,state.follower].some(p=>{
    if(p.y>=f.y+f.height)return false;
    const a=this.actorMetrics(p,scale);
    return overlap(f.fixture,{x:p.x-a.width/(2*scale),y:p.y-a.foot/scale,width:a.width/scale,height:a.height/scale});
   });
   // In F/H the bracket is painted directly on the wall. Only its core can
   // overlap a sprite behind it, never the surrounding wall or lighting.
   if(m.construction)for(const f of fixtures.filter(actorsBehind))objects.push({kind:'painted-torch',bounds:f.fixture,depth:f.y+f.height});
   const paintLampLayer=(layer,clipBounds=null)=>{
    if(layer==='hall')this.sceneLayer('foreground-HUB');
    else if(layer==='blue-lamps')this.dungeon.drawBlueLayer(c);
    else if(m.id==='C')this.cooperation.drawLamps(c);
     else if(androidChromium&&m.id==='G'&&(clipBounds||terrainVisible)&&im['scenery-G-'+layer]?.worldTiles){
      // Keep the original tile sampling. Skip draws outside the torch clip or under opaque fog.
      const margin=1/scale,b=clipBounds&&{x:clipBounds.x-margin,y:clipBounds.y-margin,
       width:clipBounds.width+2*margin,height:clipBounds.height+2*margin};
      for(const tile of im['scenery-G-'+layer].worldTiles)
       if(this.visible(tile)&&(!b||overlap(tile,b))&&(!terrainVisible||terrainVisible(tile)))c.drawImage(tile.source,tile.x,tile.y);
     }
    else this.sceneLayer('scenery-'+m.id+'-'+layer);
   };
   for(const layer of (m.id==='HUB'?['hall']:(m.foregroundLayers||[]).map(l=>l.id))){
    if(!['hall','lamps','blue-lamps'].includes(layer)){this.sceneLayer('scenery-'+m.id+'-'+layer);continue}
    const parts=fixtures.filter(f=>!!f.blue===(layer==='blue-lamps')&&actorsBehind(f));
    if(!parts.length){paintLampLayer(layer);continue}
    c.save();c.beginPath();c.rect(cx-1,cy-1,w+2,h+2);
    for(const f of parts){const b=f.fixture;c.rect(b.x,b.y,b.width,b.height);
     objects.push({kind:'torch-slice',layer,bounds:b,depth:f.y+f.height})}
    c.clip('evenodd');paintLampLayer(layer);c.restore();
   }
   objects.sort((a,b)=>a.depth-b.depth);
   for(const o of objects){if(o.bounds?!overlap(o.bounds,{x:cx-100,y:cy-100,width:w+200,height:h+200}):(o.x<cx-220||o.x>cx+w+220||o.y<cy-200||o.y>cy+h+220))continue;
    if(o.kind==='painted-torch'){
     const b=o.bounds,mid=b.x+b.width/2,y=b.y,cup=y+b.height*.48;
     c.save();c.beginPath();c.moveTo(mid,y+4);c.lineTo(mid+b.width*.4,cup);
     c.lineTo(mid+b.width*.2,cup+9);c.lineTo(mid+4,y+b.height-6);c.lineTo(mid-4,y+b.height-6);
     c.lineTo(mid-b.width*.2,cup+9);c.lineTo(mid-b.width*.4,cup);c.closePath();c.clip();
     this.worldImage(c,im['ground-'+m.id],b);c.restore();continue;
    }
    if(o.kind==='torch-slice'){
     const b=o.bounds;c.save();c.beginPath();c.rect(b.x,b.y,b.width,b.height);c.clip();paintLampLayer(o.layer,b);c.restore();continue;
    }
    if(o.kind.startsWith('d-'))this.dungeon.drawObject(c,o,im);if(o.kind==='c-gate')this.cooperation.drawObject(c,o);
    if(o.kind==='wall')c.drawImage(o.front?im.wall:im.cap,o.x,o.y-72);
    if(o.kind==='portal')c.drawImage(im['portal-'+o.direction],o.x,o.y);
    if(o.kind==='side')c.drawImage(im['portal-'+o.direction],0,o.lower?128:0,40,72,o.x,o.y,40,72);
    if(o.kind==='lamp')c.drawImage(im.lamp,o.x-12,o.y-39);
    if(o.kind==='chest')this.treasures.draw(c,o.chest,im['chest-'+m.id+'-'+o.chest.id],m);
     if(o.kind==='gate'&&m.gate.image){const bounds=m.gate.imageBounds,progress=state.gateOpening?Math.min(1,state.gateOpening.elapsed/state.gateOpening.duration):0;c.save();c.beginPath();c.rect(bounds.x,bounds.y,bounds.width,bounds.height);c.clip();this.worldImage(c,im['gate-'+m.id],bounds,-(m.gate.risePixels||bounds.height)*progress);c.restore()}
    if(o.kind==='gate'&&!m.gate.image){c.fillStyle='#333b3b';c.fillRect(o.x+9,o.y,14,96);c.fillStyle='#bcab75';for(let y=0;y<96;y+=12)c.fillRect(o.x+7,o.y+y,18,3);c.fillStyle='#ecd593';c.fillRect(o.x+12,o.y+43,8,9)}
    if(o.kind==='person'){
     const p=o.person,C=this.config.characters[p.id],effect=this.cooperation?.actorVisual(p),pose=effect?.normalSprite||effect?.frame!=null?null:this.poseSprite(p),fw=pose?.frameWidth??C.frameWidth,fh=pose?.frameHeight??C.frameHeight,names=['down','left','right','up'];
     const atlas=pose?.atlas||(p.id==='ex'&&state.maskOn===false?im.ex2:im[p.id]);
     const staticImage=atlas.width===fw&&atlas.height===fh;
     const f=effect?.frame??(pose?Math.floor((p.poseTimeMs||0)/(pose.frameMs||500))%pose.frameCount:staticImage?0:p.moving?(p.frame??C.idleFrame):C.idleFrame),row=pose||staticImage?0:C.rows[names[p.dir]],a=this.actorMetrics(p,scale);
     const bounds={x:p.x-a.width/scale/2,y:p.y-a.foot/scale,width:a.width/scale,height:a.height/scale};
     c.save();c.imageSmoothingEnabled=false;
     if(m.id==='HUB')this.ending?.clipStairActor(c,bounds);
     if(effect){c.globalAlpha=effect.alpha;c.translate(0,effect.drop)}
     if(m.id==='E'){c.globalAlpha*=this.mazeE.alpha(p);c.translate(0,this.mazeE.actorSink(p))}
     c.drawImage(atlas,f*fw,row*fh,fw,fh,bounds.x,bounds.y,bounds.width,bounds.height);c.restore();
    }
   }
   if(m.id!=='HUB')this.sceneLayer('foreground-'+m.id);
   if(m.render.environmentLighting??!full){c.fillStyle='rgba(9,19,25,.12)';c.fillRect(cx,cy,w,h);c.globalCompositeOperation='screen';for(const l of m.lamps||[]){const p=center(l,m);if(p.x<cx-96||p.x>cx+w+96||p.y<cy-96||p.y>cy+h+96)continue;c.drawImage(im.glow,p.x-96,p.y-116)}c.globalCompositeOperation='source-over'}
   if(m.id==='G')this.mazeG.draw(c,state);
   this.fog?.draw(state);
   this.treasures?.drawOpeningEffects(c,m);
   this.dungeon?.drawOverFog(c,state,time);
   c.textAlign='center';
   this.quizMarkers(state,false);
   if(m.exit&&m.background.mode!=='complete'){const p=center(m.exit,m);c.font='bold 12px monospace';c.fillStyle='#e4d29a';c.fillText('EXIT '+m.id,p.x,p.y-28)}
   this.cooperation?.drawRoomMask(c);c.restore();
  }
 }
  return {appleTouchWebKit,releaseNavigation(m){const entry=navigationRasters.get(m);entry?.worker?.terminate();navigationRasters.delete(m)},PartySpacing,partyGap,partySeparated,get T(){return size(active)},center,tile,walkable,pathfind,worldRoute,legacyWorldRoute,routeDistance,prepareMap,allowed,footRect,contains,overlap,choiceEnabled,segmentAllowed,interactionDistance,FollowerTrail,animate,loadImages,imageLoadScope,imageDeadline,Renderer,Sound,warmNavigation,navigationReady,prepareWorldImages};
}
window.XBEngine=createXBEngine();
