const XB_ALL_CLEAR_RUN_RATE=1.4*.75;
window.XBEnding=class {
 constructor(api){
  Object.assign(this,api);
  this.roll=null;
  // Keep just the north overlay after decoding the original full-size canvas once.
  const stairs=document.createElement('canvas');stairs.width=360;stairs.height=437;
  stairs.getContext('2d').drawImage(this.renderer.images.stairs,1350,33,360,437,0,0,360,437);
  this.renderer.images.stairs=stairs;
  this.sync(this.store.snapshot());
  this.store.subscribe(s=>this.sync(s));
  const style=document.createElement('style');
  style.textContent='body.ascending .shell> :not(.game-frame),body.ascending .control-bar,body.ascending #stage> :not(#game):not(#cameraPresentation):not(#overlay){visibility:hidden!important;pointer-events:none!important}body.credits-mode > :not(#creditsFilm):not(#endingTools):not(#creditsNotice):not(#endingReturn){visibility:hidden!important;pointer-events:none!important}body.credits-mode{background:black!important}#creditsFilm{position:fixed;inset:0;width:100%;height:100%;z-index:2147483645;background:black}';
  document.head.append(style);
 }
 get flags(){return this.store.value.worldProgress.playedEvents}
 sharedExitKey(){
  const runId=this.store.value.worldProgress.dungeonD?.runId;
  return /^[0-9a-f-]{36}$/i.test(runId)?this.store.key+'.eg-handhold.v1.'+runId:null;
 }
 sharedExitWatched(){
  if(this.flags['EG:handhold'])return true;
  const key=this.sharedExitKey();if(!key)return false;
  if(this.sharedExits?.has(key))return true;
  try{return localStorage.getItem(key)==='played'}catch{return false}
 }
 queueSharedExit(region){
  // Displayed E is internal C. Schedule only when this first clear completes the pair.
  if(this.store.value.completed[region==='C'?'G':'C']&&!this.sharedExitWatched())
   this.store.value.worldProgress.pendingEvents['EG:handhold:'+region]=true;
 }
 playSharedExit(m,lines,finishDialogue,done){
  const world=this.store.value.worldProgress,pending='EG:handhold:'+m.id;
  if(!world.pendingEvents[pending]||!this.store.value.completed.C||!this.store.value.completed.G||this.sharedExitWatched())return false;
  const E=this.E,s=this.state(),c=this.camera;
  if(c.active)return false;
  const pair=s.leader.id==='ex'?[s.leader,s.follower]:[s.follower,s.leader];
  const original=pair.map(({x,y,dir})=>({x,y,dir}));
  // Keep the archived north-exit blocking for G, centered on the cooperating maze's exit for C.
  const x=m.id==='G'?375:1305;
  const ready=[{x,y:165},{x:x+75,y:240}],top=[{x,y:45},{x:x+75,y:105}];
  const align=pair.map((p,i)=>{
   if(E.segmentAllowed(m,p,ready[i],p.id,s.gateOpen))return [original[i],ready[i]];
   const route=E.worldRoute(m,p,[ready[i]],s.gateOpen,[p.id],{allowLinks:false});
   return route.length?[original[i],...route.map(n=>n.world)]:null;
  });
  if(align.some(p=>!p)||!ready.every((p,i)=>E.segmentAllowed(m,p,top[i],pair[i].id,s.gateOpen))){
   c.record('EG-handhold-route-unavailable',{region:m.id});return false;
  }
  const position=(points,t)=>{
   const lengths=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.y-points[i].y));
   let distance=lengths.reduce((total,length)=>total+length,0)*t;
   for(let i=0;i<lengths.length;i++){
    if(distance<=lengths[i]||i===lengths.length-1){
     const a=points[i],b=points[i+1],fraction=lengths[i]?Math.min(1,distance/lengths[i]):1;
     return {x:a.x+(b.x-a.x)*fraction,y:a.y+(b.y-a.y)*fraction};
    }
    distance-=lengths[i];
   }
   return points.at(-1);
  };
  const run=ready.map((p,i)=>[p,top[i]]);
  let previous=0;
  const move=(paths,t,elapsed)=>{
   const dt=Math.max(0,elapsed-previous);previous=elapsed;
   pair.forEach((p,i)=>{
    const q=position(paths[i],t),dx=q.x-p.x,dy=q.y-p.y;
    if(dx||dy)p.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);
    Object.assign(p,q);E.animate(p,dt*1.8,!!(dx||dy),this.C);
   });
   c.center={x:(pair[0].x+pair[1].x)/2,y:(pair[0].y+pair[1].y)/2};
  };
  this.clearInput();this.stopActors();
  this.talk([lines[5]],()=>{
   pair.forEach(p=>{delete p.pose;delete p.poseTimeMs;p.dir=3});
   this.talk([lines[6]],()=>{s.phase='eg-handhold'});
   c.play('EG-handhold-run',[
    c.hold(.55,{label:'EG-handhold-pair',onUpdate:(t,elapsed)=>move(align,t,elapsed)}),
    c.hold(.6,{label:'EG-handhold-sprint',onStart:()=>{previous=0},onUpdate:(t,elapsed)=>move(run,t*.4,elapsed)}),
    c.shade(1,.9,{label:'EG-handhold-fade',onUpdate:(t,elapsed)=>move(run,.4+t*.6,.6+elapsed)}),
    c.hold(1.35,{label:'EG-handhold-cry'})
   ],()=>{
    if(s.phase==='dialogue')finishDialogue();
    this.companions.bubbles.clear();
    // Restore the playable positions before showing the existing exit options.
    pair.forEach((p,i)=>Object.assign(p,original[i]));
    this.stopActors();this.resetTrail();this.renderer.cameraSnap=true;
    world.playedEvents['EG:handhold']=true;delete world.pendingEvents[pending];
    const key=this.sharedExitKey();
    if(key){
     (this.sharedExits??=new Set()).add(key);
     try{localStorage.setItem(key,'played')}catch{}
    }
    this.store.commit();done();
   });
  });
  return true;
 }
 sync(s){
  this.unlocked=s.finalUnlocked;
  const open=!!(s.finalUnlocked&&this.flags.northStairs);
  if(open===this.open)return;
  this.open=open;this.reveal=+open;this.flicker=0;
  const m=this.hub;
  if(open||m.collision.walkable.includes(this.cfg.passage)){
   m.collision.walkable=m.collision.walkable.filter(x=>x!==this.cfg.passage);
   if(open)m.collision.walkable.push(this.cfg.passage);
   this.E.releaseNavigation(m);m.rows=null;this.E.prepareMap(m);
  }
 }
 update(){
  const s=this.state(),c=this.camera;
  if(s.region!=='HUB')return false;
  if(s.phase==='all-clear-arrival'){
   const fade=document.getElementById('fade');
   if(fade.classList.contains('active')||Number(getComputedStyle(fade).opacity)>.01)return true;
   s.phase='explore';this.allClearHallFrame=s;this.saveAllClear();
  }
  if(this.last!==s){this.last=s;this.inside=false;if(s.phase!=='final-film')document.body.classList.remove('ascending')}
  if(this.roll||s.phase==='final-film'||s.phase==='final-confirm')return true;
  if(!this.open&&this.unlocked&&s.phase==='explore'&&!c.active&&this.partyReady()){
   if(this.hallFrame!==s){this.hallFrame=s;return false}
   s.phase='final-film';
   c.play('north-stairs',[
    c.focus({x:1530,y:320},3.8,1.45,{maximumZoom:4}),
    c.hold(1.1,{onStart:()=>{c.shake({seconds:1,strength:4})},onUpdate:t=>this.flicker=t}),
    c.hold(1.35,{onStart:()=>{this.flicker=0;XBGateCamera.rise(c);this.sound.play('stairs-open')},onUpdate:t=>this.reveal=c.ease(t)}),
    c.hold(.85),c.returnToPlayer(1.4)
   ],()=>{this.flags.northStairs=true;this.store.commit();s.phase='explore'});
   return true;
  }
  const fade=document.getElementById('fade');
  if(this.store.development&&this.testAllClearRoute===this.returnRegion&&this.returnRegion&&this.open&&this.allClearReady()&&s.phase==='explore'&&!c.active&&this.partyReady()&&
     !fade.classList.contains('active')&&Number(getComputedStyle(fade).opacity)<=.01&&this.allClearAttempt!==s){
   if(this.allClearHallFrame!==s){this.allClearHallFrame=s;return false}
   return this.startAllClear();
  }
  return false;
 }

 firstEDWatched(){return this.store.value.escaped===true&&this.flags.staffFinished===true}
 secondEDWatched(){return this.flags.allClearScene===true||this.flags['E:escapeScene']===true}
 allClearReady(){
  return this.store.snapshot().allFormalCleared&&this.firstEDWatched()&&!this.secondEDWatched();
 }
 stairEnding(){
  const progress=this.store.snapshot(),ids=this.store.data.exploration.phaseOneRegionIds;
  if(!ids.every(id=>progress.completed[id]===true))return null;
  if(!this.firstEDWatched())return 'first';
  if(!progress.allFormalCleared)return 'replay-first';
  return this.secondEDWatched()?'replay':'second';
 }
 startAllClear(){
  if(['C','E','G'].includes(this.returnRegion))return this.startRouteAllClear(this.returnRegion);
  // The stable arrival autosave precedes the film. Resume its original route after reload.
  const {leader,follower}=this.state(),portal=this.hub.portals.find(p=>p.id==='G');
  if(portal&&leader.id==='ex'&&follower.id==='bird'&&
     Math.hypot(follower.x-portal.arrivalWorld.x,follower.y-portal.arrivalWorld.y)<1&&
     Math.abs(leader.x-follower.x)<1&&leader.y<follower.y)return this.startRouteAllClear('G');
  return this.startAllClearLegacy();
 }
 startRouteAllClear(region){
  const s=this.state(),E=this.E,m=this.hub,c=this.camera;
  const pair=['ex','bird'].map(id=>[s.leader,s.follower].find(p=>p.id===id));
  const original=pair.map(p=>({x:p.x,y:p.y,dir:p.dir}));
  const gap=this.renderer.normalFollowDistance(m);
  // Source-map coordinates for the east cooperation entrance, west teleport entrance, and G.
  const sideEntry=region!=='G',eastEntry=region==='C';
  const stop=sideEntry?{x:eastEntry?1980:1080,y:885}:{x:1530,y:2265};
  const red=sideEntry?[stop]:[{x:885,y:2265},stop];
  const blue=sideEntry?[{x:1530,y:885},{x:1530,y:150}]:[{x:1530,y:150}];
  const points=[{...original[1]},{...original[0]},...red,...blue];
  const cumulative=[0];for(let i=1;i<points.length;i++)cumulative.push(cumulative.at(-1)+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y));
  const walkEnd=cumulative[1+red.length],end=cumulative.at(-1),speed=m.tileSize/(m.movement?.stepSeconds||.1),zoom=this.renderer.cinematicZoom||1;
  const sample=distance=>{
   for(let i=1;i<points.length;i++)if(distance<=cumulative[i]+1e-6){const a=points[i-1],b=points[i],length=cumulative[i]-cumulative[i-1],t=length?Math.max(0,Math.min(1,(distance-cumulative[i-1])/length)):1;return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}}
   return {...points.at(-1)};
  };
  // Place Bird at the marked world-space gap by having them stop earlier on the arrival trail.
  const dialogueGap=390,birdStop=walkEnd-dialogueGap;
  const nearGap=Math.max(E.partyGap(m,pair[0],pair[1])*1.1,gap*.8),start=birdStop+nearGap;
  const birdDistance=(d,running)=>running?Math.max(birdStop,d-gap):Math.min(birdStop,d-gap);
  // Check the actual trail in both phases, including the new handhold spacing.
  for(const [from,to,running] of [[gap,walkEnd,false],[start,end,true]]){
   for(let d=from;d<=to+1e-6;d=Math.min(to,d+10)){
    const a={id:'ex',...sample(d)},b={id:'bird',...sample(birdDistance(d,running))};
    if(!E.allowed(m,a.x,a.y,'ex',true)||!E.allowed(m,b.x,b.y,'bird',true)||!E.partySeparated(m,a,b)){
     c.record('all-clear-route-unavailable',{region,distance:d});this.allClearAttempt=s;return false;
    }
    if(d===to)break;
   }
  }
  if(points.slice(1).some((p,i)=>!['ex','bird'].every(id=>E.segmentAllowed(m,points[i],p,id,true)))){
   c.record('all-clear-route-unavailable',{region});this.allClearAttempt=s;return false;
  }
  this.allClearReturn={state:s,pair,original,region};
  s.phase='final-film';s.step=null;s.autoPath=[];this.clearInput();this.stopActors();
  this.companions.clearIdle();this.companions.endApproach();this.companions.bubbles.clear();
  c.record('all-clear-route',{region,stop,red,blue,gap,dialogueGap,walkSpeed:speed,runSpeed:speed*XB_ALL_CLEAR_RUN_RATE});
  let tracked=null,last=0;
  const followCamera=dt=>{
   const target=c.home(),blend=1-Math.exp(-6*dt);tracked??={...c.center};
   tracked={x:tracked.x+(target.x-tracked.x)*blend,y:tracked.y+(target.y-tracked.y)*blend};c.center={...tracked};
  };
  const move=(distance,elapsed,running)=>{
   const dt=Math.max(0,elapsed-last);last=elapsed;
   pair.forEach((actor,i)=>{
    const along=i?birdDistance(distance,running):distance;
    const q=sample(along),dx=q.x-actor.x,dy=q.y-actor.y;
    if(dx||dy)actor.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);
    E.animate(actor,dt*(running?XB_ALL_CLEAR_RUN_RATE:1),!!(dx||dy),this.C);Object.assign(actor,q);
   });
   followCamera(dt);
  };
  const beginRun=()=>{
   const approach=walkEnd-start,seconds=approach/speed;
   tracked=null;
   s.phase='final-film';this.clearInput();document.body.classList.add('ascending');
   c.record('all-clear-approach-start',{region,gap,nearGap,actors:pair.map(p=>({id:p.id,x:p.x,y:p.y}))});
   let previous=0;
   c.play('all-clear-'+region+'-approach',[
    c.hold(seconds,{label:'all-clear-ex-approach',easing:'linear',onUpdate:(t,e)=>{
     const q=sample(walkEnd-approach*t),actor=pair[0],dt=e-previous;previous=e;
     const dx=q.x-actor.x,dy=q.y-actor.y;if(dx||dy)actor.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);
     E.animate(actor,dt,!!(dx||dy),this.C);Object.assign(actor,q);followCamera(dt);
    },onEnd:()=>this.stopActors()})
   ],()=>{
    c.record('all-clear-approach-complete',{region,actors:pair.map(p=>({id:p.id,x:p.x,y:p.y}))});
    pair[0].dir=eastEntry?1:2;last=0;tracked=null;
    c.play('all-clear-'+region+'-run',[
     c.hold((end-start)/(speed*XB_ALL_CLEAR_RUN_RATE),{label:'all-clear-run',easing:'linear',restoreFollow:true,onStart:()=>this.sound.walk(),onUpdate:(t,e)=>move(start+(end-start)*t,e,true)})
    ],()=>{this.stopActors();this.sound.fadeExit(.9);this.showAllClear()});
   });
  };
  const lines=window.XB_DATA.regions.E.exitDialogue;
  c.play('all-clear-'+region+'-walk',[
   c.hold((walkEnd-gap)/speed,{label:'all-clear-walk',easing:'linear',onUpdate:(t,e)=>move(gap+(walkEnd-gap)*t,e,false),onEnd:()=>this.stopActors()}),
   c.pan(()=>c.home(),.35,{label:'all-clear-dialogue-settle',zoom,type:'return'})
  ],()=>{
   pair[0].dir=eastEntry?2:1;pair[1].dir=eastEntry?1:2;
   this.stopActors();c.record('all-clear-dialogue',{region,actors:pair.map(p=>({id:p.id,x:p.x,y:p.y,dir:p.dir}))});
   this.talk([lines[5]],()=>this.talk([lines[6]],beginRun));
  });
  return true;
 }
 startAllClearLegacy(){
  const s=this.state(),E=this.E,m=this.hub,c=this.camera;
  const pair=['ex','bird'].map(id=>[s.leader,s.follower].find(p=>p.id===id));
  const original=pair.map(p=>({x:p.x,y:p.y,dir:p.dir}));
  const ready=[{x:1530,y:850},{x:1530,y:1040}],top=[{x:1530,y:150},{x:1530,y:340}];
  const speed=m.tileSize/(m.movement?.stepSeconds||.1);
  const path=(actor,from,to,other)=>{
   const route=E.worldRoute(m,{...actor,...from},[to],true,[actor.id],{allowLinks:false,avoidActors:[other]});
   return route.length?[from,...route.map(n=>n.world)]:null;
  };
  const paths=[path(pair[0],original[0],ready[0],pair[1]),
    path(pair[1],original[1],ready[1],{...pair[0],...ready[0]})];
  if(paths.some(p=>!p)){c.record('all-clear-route-unavailable');this.allClearAttempt=s;return false}
  // Parallel running preserves the existing separation on this straight stairway.
  if(!E.segmentAllowed(m,ready[0],top[0],'ex',true)||
     !E.segmentAllowed(m,ready[1],top[1],'bird',true)){
   c.record('all-clear-stairs-unavailable');this.allClearAttempt=s;return false;
  }
  const length=points=>points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-points[i].x,p.y-points[i].y),0);
  const move=(actor,points,t,elapsed,running=false)=>{
   let left=length(points)*t,q=points.at(-1);
   for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],distance=Math.hypot(b.x-a.x,b.y-a.y);
    if(left<=distance){const u=distance?left/distance:1;q={x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u};break}
    left-=distance;
   }
   const dx=q.x-actor.x,dy=q.y-actor.y;
   if(dx||dy)actor.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);
   E.animate(actor,Math.max(0,elapsed-(actor.filmTime||0))*(running?XB_ALL_CLEAR_RUN_RATE:1),!!(dx||dy),this.C);
   actor.filmTime=elapsed;Object.assign(actor,q);
   c.center={x:(pair[0].x+pair[1].x)/2,y:(pair[0].y+pair[1].y)/2};
  };
  this.allClearReturn={state:s,pair,original};
  s.phase='final-film';s.step=null;s.autoPath=[];this.clearInput();this.stopActors();
  this.companions.clearIdle();this.companions.endApproach();this.companions.bubbles.clear();
  const steps=paths.map((points,i)=>c.hold(length(points)/speed,{
   label:'all-clear-position-'+pair[i].id,easing:'linear',
   onStart:()=>{pair[i].filmTime=0},
   onUpdate:(t,e)=>move(pair[i],points,t,e)
  }));
  const lines=window.XB_DATA.regions.E.exitDialogue;
  c.play('all-clear-position',steps,()=>{
   pair.forEach(p=>{p.dir=3;delete p.filmTime});
   this.talk([lines[5]],()=>{
    this.talk([lines[6]],()=>this.runAllClear(pair,ready,top,move,speed));
   });
  });
  return true;
 }
 runAllClear(pair,ready,top,move,speed){
  const c=this.camera,s=this.state(),duration=(ready[0].y-top[0].y)/(speed*XB_ALL_CLEAR_RUN_RATE);
  s.phase='final-film';this.clearInput();document.body.classList.add('ascending');
  c.play('all-clear-stairs',[
   c.hold(duration,{easing:'linear',onStart:()=>{pair.forEach(p=>p.filmTime=0);this.sound.walk()},
    onUpdate:(t,e)=>pair.forEach((p,i)=>move(p,[ready[i],top[i]],t,e,true))})
  ],()=>{this.sound.fadeExit(.9);this.showAllClear()});
 }
 showAllClear(){
  const canvas=document.createElement('canvas');canvas.id='creditsFilm';canvas.style.background='transparent';
  document.body.append(canvas);this.roll={canvas,time:0,allClear:true};
  document.querySelector('.shell').inert=true;
 }
 drawAllClear(dt){
  const r=this.roll,cv=r.canvas,ratio=Math.min(2,devicePixelRatio||1),w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio);
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  r.time+=dt;const c=cv.getContext('2d'),unit=Math.min(w/24,h/22,32*ratio);
  const ease=n=>this.camera.ease(Math.max(0,Math.min(1,n)));
  c.clearRect(0,0,w,h);c.globalAlpha=ease(r.time/.9);c.fillStyle='white';c.fillRect(0,0,w,h);
  c.globalAlpha=ease((r.time-.9)/.9);c.fillStyle='#24201c';c.textAlign='center';c.textBaseline='middle';
  const rows=[['完全クリア！',1.15,-4],['ALL CLEAR!',2.3,-1],['最後まで遊んでくれてありがとう！',.8,2],['THANK YOU FOR PLAYING!',1,4],['残りの2つの迷宮は、いつか開放されるかも……？',.55,7]];
  for(const [text,size,y]of rows){c.font='bold '+unit*size+'px Georgia,serif';c.fillText(text,w/2,h/2+unit*y,w*.9)}
  c.globalAlpha=1;
  if(r.time>=1.8&&!r.done){
   r.done=true;
   if(!this.replay){
    this.flags.allClearScene=true;this.flags['E:escapeScene']=true;delete this.flags['E:sharedPending'];
    const region=this.allClearReturn.region;if(region)this.flags['allClearRoute:'+region]=true;
    this.store.commit();
   }
   const saved=this.allClearReturn;
   saved.pair.forEach((p,i)=>{Object.assign(p,saved.original[i]);delete p.filmTime;p.moving=false});
   this.camera.cancel(true);this.resetTrail();this.clearInput();
   if(!this.replay){this.roll=null;saved.state.phase='explore';this.saveAllClear();}
   this.roll=r;saved.state.phase='final-film';
   const box=document.createElement('div');box.id='endingReturn';
   box.innerHTML='<button>大広間へ戻る</button>';document.body.append(box);
   box.append(this.surveyLink());box.querySelector('button').onclick=()=>{
    box.remove();cv.remove();this.roll=null;
    if(this.replay){this.allClearReturn=null;this.finishReplay();return;}
    const saved=this.allClearReturn;
    saved.pair.forEach((p,i)=>{Object.assign(p,saved.original[i]);delete p.filmTime;p.moving=false});
    this.allClearReturn=null;document.body.classList.remove('ascending');
    document.querySelector('.shell').inert=false;this.camera.cancel(true);this.stopActors();this.resetTrail();
    this.clearInput();this.sound.stopSE();this.sound.exitSilenced=false;
    saved.state.phase='explore';this.sound.setScene('HUB');this.store.commit();
   };
  }
 }
 draw(c){
  const im=this.renderer.images,t=this.flicker,u=this.reveal;
  if(!t&&!u)return;
  c.save();
  if(t){
   const dx=6*Math.sin(87*t);
   c.drawImage(im['ground-HUB'],1460,125,140,180,1460+dx,125,140,180);
   const g=c.createRadialGradient(1530,225,0,1530,225,210);
   g.addColorStop(0,'rgba(255,200,60,'+(.34+.30*Math.sin(50*t))+')');g.addColorStop(1,'rgba(255,180,0,0)');
   c.fillStyle=g;c.fillRect(1320,15,420,420);
  }
  if(u){
   // The lamp is baked into HUB. Reuse its neighboring masonry behind the transparent stairs.
   c.globalAlpha=Math.min(1,u*8);
   c.drawImage(im['ground-HUB'],1160,0,230,458,1300,0,230,458);
   c.drawImage(im['ground-HUB'],1670,0,230,458,1530,0,230,458);
   c.globalAlpha=1;c.beginPath();c.rect(1530-190*u,0,380*u,470);c.clip();
   c.drawImage(im.stairs,1350,33);
  }
  c.restore();
 }
 blocksStairWalk(from,to){
  const passage=this.cfg.passage;
  // The upper steps are crossed by the ending film, not by ordinary input.
  return this.open&&to.y<=from.y&&to.y<passage.y+220&&this.E.contains(passage,to.x,to.y);
 }
 requestNorth(){return this.state().region==='HUB'&&this.state().phase==='explore'&&this.exit(true)}
 exit(retry=false){
  const s=this.state();
  if(s.region!=='HUB')return false;
  const inside=()=>this.E.contains(this.cfg.trigger,this.state().leader.x,this.state().leader.y);
  if(!this.open||!inside()){this.inside=false;return false}
  if(this.camera.active||!['explore','auto'].includes(s.phase))return false;
  const mode=this.stairEnding();
  if(!mode||this.inside&&(mode!=='first'||!retry))return false;
  if(!this.transitionCheck(inside))return true;
  this.last=s;this.inside=true;s.phase='final-confirm';s.autoPath=[];this.stopActors();
  if(mode==='replay'||mode==='replay-first'){this.replayMenu(mode==='replay-first');return true;}
  if(mode==='second'){
   this.clearInput();
   if(!this.stageStairAllClear(this.returnRegion||'G'))s.phase='explore';
   return true;
  }
  this.show(this.card('<h2>迷宮から脱出しますか？</h2><div class="options"><button id="escapeYes">はい</button><button id="escapeNo">いいえ</button></div>'),'info');
  document.getElementById('escapeNo').onclick=()=>{this.close();this.clearInput();s.step=null;s.autoPath=[];s.lastMoveDir=null;this.resetTrail();s.phase='explore'};
  document.getElementById('escapeYes').onclick=()=>{
   this.close();if(!this.transitionCheck()){s.phase='explore';this.inside=false;return}
   this.depart();
  };
  return true;
 }
 replayMenu(firstOnly=false){
  const s=this.state();
  const title=firstOnly?'最初のエンディングを見ますか？':'どちらのエンディングを見ますか？';
  const second=firstOnly?'':'<button id="replaySecond">二度目のエンディング</button>';
  this.show(this.card('<h2>'+title+'</h2><div class="options"><button id="replayFirst">最初のエンディング</button>'+second+'<button id="replayBack">戻る</button></div>'),'info');
  const leave=()=>{this.close();s.step=null;s.lastMoveDir=null;s.phase='explore';this.resetTrail();};
  const play=mode=>{
   if(!this.transitionCheck()){leave();return;}
   this.close();
   const pair=[s.leader,s.follower],original=pair.map(({x,y,dir})=>({x,y,dir}));
   this.replay={state:s,pair,original};
   if(mode==='first'){this.depart(true);return;}
   const region=['C','E','G'].find(id=>this.flags['allClearRoute:'+id])||'G';
   if(!this.stageStairAllClear(region))this.finishReplay();
  };
  document.getElementById('replayFirst').onclick=()=>play('first');
  if(!firstOnly)document.getElementById('replaySecond').onclick=()=>play('second');
  document.getElementById('replayBack').onclick=leave;
 }
 stageStairAllClear(region){
  const {leader,follower}=this.state(),pair=[leader,follower];
  const original=pair.map(({x,y,dir})=>({x,y,dir}));
  const portal=this.hub.portals.find(p=>p.destination===region);
  if(portal?.arrival&&portal.followerArrival){
   const ex=pair.find(p=>p.id==='ex'),bird=pair.find(p=>p.id==='bird');
   const a=this.E.center(portal.arrival,this.hub),b=this.E.center(portal.followerArrival,this.hub),gap=this.renderer.normalFollowDistance(this.hub);
   Object.assign(bird,a);Object.assign(ex,{x:a.x+Math.sign(b.x-a.x)*gap,y:a.y+Math.sign(b.y-a.y)*gap});
   if(this.startRouteAllClear(region))return true;
   pair.forEach((p,i)=>Object.assign(p,original[i]));
  }
  return this.startAllClearLegacy();
 }
 finishReplay(){
  const {state,pair,original}=this.replay;
  this.replay=null;
  pair.forEach((p,i)=>{Object.assign(p,original[i]);delete p.filmTime;p.moving=false;});
  this.camera.cancel(true);this.stopActors();this.resetTrail();this.clearInput();state.phase='explore';
  this.inside=true;document.body.classList.remove('ascending','credits-mode');document.querySelector('.shell').inert=false;
  this.sound.stopSE();this.sound.setTrack(null);this.sound.exitSilenced=false;this.sound.setScene('HUB');
 }
 clipStairActor(ctx,bounds){
  const owner=this.camera.active?.owner;
  if(!this.open||!owner||!(owner==='ascent'||owner==='all-clear-stairs'||/^all-clear-[CEG]-run$/.test(owner)))return;
  // The lower edge of the overhead lintel is above the first stair tread.
  const left=1330, right=1730, bottom=58;
  if(bounds.y>=bottom||bounds.x>=right||bounds.x+bounds.width<=left)return;
  ctx.beginPath();
  ctx.rect(0,0,this.hub.worldWidth,this.hub.worldHeight);
  ctx.rect(left,0,right-left,bottom);
  ctx.clip('evenodd');
 }
 depart(replay=false){
  const s=this.state(),pair=[s.leader,s.follower],c=this.camera;
  s.phase='final-film';this.clearInput();this.stopActors();
  document.body.classList.add('ascending');
  const start=pair.map(p=>({x:p.x,y:p.y}));
  const side=start[0].x<=start[1].x?-1:1;
  const move=(t,elapsed,from,to)=>{
   pair.forEach((p,i)=>{
    p.dir=3;p.x=from[i].x+(to[i].x-from[i].x)*t;p.y=from[i].y+(to[i].y-from[i].y)*t;
    this.E.animate(p,Math.max(0,elapsed-(p.filmTime||0)),true,this.C);p.filmTime=elapsed;
   });
  };
  const ready=pair.map((p,i)=>({x:1530+(i?-side:side)*55,y:435}));
  const walk=()=>{
   s.phase='final-film';pair.forEach(p=>p.filmTime=0);
   const top=ready.map(p=>({...p,y:125}));
   c.play('ascent',[c.place({x:1530,y:330},3.8,.01,{maximumZoom:4}),
    c.hold(1.15,{onStart:()=>this.sound.walk(),onUpdate:(t,e)=>move(t*.56,e,ready,top)}),
    c.hold(1.05,{alpha:1,onStart:()=>this.sound.fadeExit(1.05),onUpdate:(t,e)=>move(.56+.44*t,1.15+e,ready,top)})],
    ()=>{if(!replay)this.store.escape();this.begin()});
  };
  pair.forEach(p=>{p.dir=3;p.filmTime=0});
  c.play('exit-pair',[c.focus({x:1530,y:330},3.8,1.25,{maximumZoom:4,onUpdate:(t,e)=>move(c.ease(t),e,start,ready),onEnd:()=>this.stopActors()}),c.hold(.65)],
   ()=>this.cfg.dialogue.length?this.talk(this.cfg.dialogue,walk):walk());
 }
 surveyLink(){
  const link=document.getElementById('surveyLink').cloneNode(true);
  link.removeAttribute('id');link.textContent='アンケートに回答する ↗';
  return link;
 }
 showReturn(){
   const box=document.createElement('div');box.id='endingReturn';
   box.innerHTML='<p>迷宮からの脱出に成功しました！</p><button>大広間へ戻る</button>';
   document.body.append(box);box.append(this.surveyLink());box.querySelector('button').onclick=()=>{
    box.remove();this.notice?.remove();this.roll?.canvas.remove();this.roll=null;
    document.body.classList.remove('credits-mode');document.querySelector('.shell').inert=false;
    if(this.replay)this.finishReplay();
    else{this.sound.stopSE();this.sound.setTrack(null);this.sound.exitSilenced=false;this.reset(false);}
   };
 }
 begin(time=0,{preview=false}={}){
  this.sound.stopSE();this.sound.exitSilenced=false;this.sound.setScene('STAFF');
  this.state().phase='final-film';
  const canvas=document.createElement('canvas');canvas.id='creditsFilm';
  document.body.classList.remove('ascending');document.body.append(canvas);document.body.classList.add('credits-mode');
  document.querySelector('.shell').inert=true;
  const cfg=this.cfg.staffRoll;
  this.roll={canvas,time,preview};
  this.notice=document.createElement('div');this.notice.id='creditsNotice';this.notice.className='speech-bubble new-dialogue interaction-prompt';this.notice.dataset.kind='important';this.notice.textContent='！';this.notice.setAttribute('aria-hidden','true');document.body.append(this.notice);
  if(cfg.bgm){this.music=new Audio(cfg.bgm);this.pause(false)}
  this.advance(0);
 }
 pause(hidden){
  if(!this.music||!this.roll||this.roll.done)return;
  if(hidden)this.music.pause();
  else{this.music.currentTime=this.roll.time;this.music.play().catch(()=>{})}
 }
 runner(p,id){
  const keys=this.cfg.staffRoll.running.keys;let distance=0,value=keys[0][id];
  for(let i=1;i<keys.length;i++){
   const a=keys[i-1],b=keys[i],span=b.at-a.at,u=Math.max(0,Math.min(1,(p-a.at)/span));
   distance+=span*(a[id+'Speed']*u+(b[id+'Speed']-a[id+'Speed'])*(u**3-.5*u**4));
   if(p>=a.at)value=a[id]+(b[id]-a[id])*this.camera.ease(u);
  }
  return {x:value,animation:distance*this.cfg.staffRoll.seconds};
 }
 advance(dt){
  if(this.roll.allClear){this.drawAllClear(dt);return}
  const r=this.roll,cfg=this.cfg.staffRoll,cv=r.canvas;
  const ratio=Math.min(2,devicePixelRatio||1),w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio);
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  else if(r.done)return;
  const t=r.time=Math.min(cfg.seconds,r.time+dt),p=t/cfg.seconds,c=cv.getContext('2d');
  if(this.music&&!this.music.paused&&Math.abs(this.music.currentTime-t)>.25)this.music.currentTime=t;
  const smooth=x=>this.camera.ease(Math.max(0,Math.min(1,x)));
  const unit=Math.min(w/24,h/22,32*ratio),run=cfg.running;
  if(this.notice)this.notice.hidden=true;
  c.fillStyle='#000';c.fillRect(0,0,w,h);c.textAlign='center';c.textBaseline='middle';
  c.fillStyle='white';
  if(p<run.cardStart){
   const rows=[];let total=0;
   const add=(text,size,gap=1.7)=>{
    const font=size*unit;c.font='500 '+font+'px Georgia,serif';let line='';
    for(const char of text){if(line&&c.measureText(line+char).width>w*.88){rows.push({text:line,size,y:total});total+=font*1.5;line=''}line+=char}
    rows.push({text:line,size,y:total});total+=font*gap;
   };
   for(const section of cfg.sections){
    if(section.title)add(section.title,['ふたり、迷宮。','STAFF ROLL','SPECIAL THANKS'].includes(section.title)?1.1:.65);
    for(const name of section.names){if(name)add(name,1);else total+=unit*2}
    total+=unit*1.8;
   }
   for(const text of cfg.disclaimer.split('\n'))add(text,.63);
   const offset=(h*.83+total)*t/cfg.scrollSeconds;
   c.save();c.beginPath();c.rect(0,0,w,h*.76);c.clip();
   rows.forEach(row=>{
    const y=h*.83+row.y-offset;
    c.globalAlpha=smooth((.76-y/h)*9)*smooth(y/h*10);
    c.font='500 '+unit*row.size+'px Georgia,serif';
    if(row.text==='ふたり、迷宮。'){c.save();c.textAlign='left';const q=c.measureText(row.text);c.fillText(row.text,w/2-(q.actualBoundingBoxRight-q.actualBoundingBoxLeft)/2+q.actualBoundingBoxLeft,y);c.restore()}else c.fillText(row.text,w/2,y);
   });c.restore();
   c.imageSmoothingEnabled=false;
   ['bird','ex'].forEach((id,i)=>{
    const a=this.C.characters[id],fw=a.frameWidth,fh=a.frameHeight,size=unit*3.5;
    const actor=this.runner(p,id),cycle=this.C.animation.walkCycle,f=cycle[Math.floor(actor.animation*1000/this.C.animation.frameMs+i)%cycle.length],x=w*actor.x+Math.sin(t*2+i)*unit*.12;
    const sh=size*fh/fw,y=h*.88+(id==='ex'?unit*.20:0);
    c.drawImage(this.renderer.images[id==='ex'&&this.state().maskOn===false?'ex2':id],fw*f,a.rows.left*fh,fw,fh,Math.round(x-size/2),Math.round(y-sh/2),size,sh);
    if(id==='ex'&&p>=run.noticeStart&&p<run.noticeEnd){
     this.notice.hidden=false;Object.assign(this.notice.style,{position:'fixed',zIndex:'2147483646',left:(x/ratio-18)+'px',top:((y-sh/2)/ratio-45+3*Math.sin(t*9))+'px'});
    }
   });
   if(p>run.lightStart){
    const k=smooth((p-run.lightStart)/(1-run.lightStart)),g=c.createRadialGradient(0,h*.88,0,0,h*.88,Math.max(w,h)*(.04+.7*k));
    g.addColorStop(0,'white');g.addColorStop(.26,'rgba(255,250,229,.88)');g.addColorStop(1,'rgba(255,249,220,0)');
    c.globalAlpha=smooth((p-run.lightStart)/.15);c.fillStyle=g;c.fillRect(0,0,w,h);c.globalAlpha=1;
   }
  }
  if(p>=.965&&!r.audioFading){r.audioFading=true;this.sound.fadeExit(cfg.seconds*.035)}
  if(p>run.whiteStart){c.globalAlpha=smooth((p-run.whiteStart)/(run.cardStart-run.whiteStart));c.fillStyle='white';c.fillRect(0,0,w,h);c.globalAlpha=1}
  if(p>run.cardStart){
   c.globalAlpha=smooth((p-run.cardStart)/(1-run.cardStart));c.fillStyle='#24201c';
   this.cfg.endCard.forEach((line,i)=>{c.font='bold '+unit*[1.15,2.3,1][i]+'px Georgia,serif';c.fillText(line,w/2,h/2+(i-1)*unit*3,w*.9)});c.globalAlpha=1;
  }
  if(p===1&&!r.done){r.done=true;this.music?.pause();if(!this.replay&&!r.preview){this.flags.staffFinished=true;this.store.commit();}if(!window.XB_END_ONLY)this.showReturn()}
 }
};
