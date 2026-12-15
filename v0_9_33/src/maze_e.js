/* Coordinates are feet positions on the original 2700 px painting. */
window.XBMazeE=class {
 constructor(api){
  Object.assign(this,api);
  this.pads=this.renderer.map.id==='E'?this.renderer.map.warpPads:window.XB_DATA.regions.E.warpPads;
  this.reset();
 }
 reset(){this.latches={};this.warp=null;this.wallLight=null;this.anim={};}
 get travelProgress(){return this.store.value.worldProgress.mazeEProgress??=( {player:0,npc:0,pending:false,watched:false,trophy:false})}
 leave(){const p=this.travelProgress;p.player=0;p.npc=0;this.store.commit()}
 countWarp(npc){const p=this.travelProgress,key=npc?'npc':'player';p[key]++;
  if(p[key]===11){const fresh=!this.store.value.unlocked.teleportAddict;this.mark('teleportAddict');if(npc&&!p.watched){p.pending=true;p.trophy=fresh;this.companions.beginReturn()}}
  this.store.commit();
 }
 hiddenReturn(){const p=this.travelProgress;if(!this.companions.detached){p.npc=0;if(p.pending&&!p.watched){
  this.talk([['エクス','わーい～～！！ 楽しかった～～～！'],['バード',p.trophy?'…？？？ お前、さっきまで何してたんだよ！！ なんかトロフィー出てきたぞ～～！':'…？？？ お前、さっきまで何してたんだよ！！'],['エクス','何回も瞬間移動して遊んでたよ～～！'],['バード','…。']],()=>{p.watched=true;p.pending=false;this.companions.bubbles.delete('bird');this.store.commit();this.resume()},{onLine:i=>{if(i===1)this.companions.say('bird','？','reaction',Infinity);else this.companions.bubbles.delete('bird')}});return true
 }}return false}
 returnNPC(dt){
  if(!this.travelProgress.pending||this.map().id!=='E')return false;
  const s=this.state(),a=s.follower,E=window.XBEngine,m=this.map();
  if(Math.hypot(a.x-s.leader.x,a.y-s.leader.y)<=this.renderer.followDistance(m)+m.tileSize*.25&&this.companions.segmentSafe(a,s.leader)||E.worldRoute(m,a,[s.leader],s.gateOpen,[a.id],{allowLinks:false}).length)return false;
  const route=(from,to)=>Math.hypot(from.x-to.x,from.y-to.y)<2?[]:E.worldRoute(m,from,[to],s.gateOpen,[a.id],{allowLinks:false});
  const reachable=(from,to)=>Math.hypot(from.x-to.x,from.y-to.y)<2||route(from,to).length;
  const seen=new Set(),queue=[{point:a,first:null}];let best=null;
  for(let h=0;h<queue.length&&!best;h++){const node=queue[h];if(node.first!==null&&reachable(node.point,s.leader)){best={r:route(a,this.pads[node.first]),pad:node.first};break}for(let i=0;i<4;i++){if(seen.has(i)||!reachable(node.point,this.pads[i]))continue;seen.add(i);queue.push({point:this.pads[i^1],first:node.first??i})}}
  if(!best)return true;
  if(this.latches[a.id]===best.pad&&this.pad(a)===best.pad){const p=this.pads[best.pad],away=[{x:p.x+115,y:p.y},{x:p.x-115,y:p.y},{x:p.x,y:p.y+115},{x:p.x,y:p.y-115}].find(q=>E.segmentAllowed(m,a,q,a.id,s.gateOpen));if(away)best.r=[{world:away}];else return true}
  const q=best.r.map(n=>n.world).find(q=>Math.hypot(q.x-a.x,q.y-a.y)>1),speed=m.tileSize/m.movement.stepSeconds*this.companions.cfg.motion.runMultiplier;
  if(q){const dx=q.x-a.x,dy=q.y-a.y,d=Math.hypot(dx,dy),f=Math.min(1,speed*dt/d);a.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);this.companions.partyMove(a,{x:a.x+dx*f,y:a.y+dy*f},dt);E.animate(a,dt,true,window.XB_DATA.characters)}return true;
 }
 get flags(){return this.store.value.worldProgress.playedEvents}
 done(id){return !!this.flags['E:'+id]}
 mark(id){this.flags['E:'+id]=true;this.store.commit()}
 enter(){this.reset();this.prepareWall();this.sync()}
 prepareWall(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=300;
  const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.fillStyle='#332f2b';c.fillRect(0,0,300,300);
  // The supplied true-exit overlay contains an open floor. Reuse its intact
  // masonry above the passage to compose a closed state without changing PNGs.
  for(const x of [0,150]){c.save();c.translate(x,0);this.renderer.imagePatch(c,this.renderer.images['prop-E-wall_true'],{x:0,y:900,width:150,height:300});c.restore()}
  this.closedWall=canvas;
 }
 sync(){
  const m=this.map(),s=this.state();if(m.id!=='E')return;
  const block=(x,y,width,height)=>({type:'rect',x,y,width,height});
  m.dynamicBlocks=[];
  if(!this.done('gate1'))m.dynamicBlocks.push(block(900,300,300,300));
  if(!this.done('gate2'))m.dynamicBlocks.push(block(1800,900,300,300));
  if(!this.done('gate3')){
   m.dynamicBlocks.push(block(300,1200,300,300));
   if(this.anim.wall_true!==0)m.dynamicBlocks.push(block(0,1200,300,300));
  }
  if(this.done('gate3')||this.anim.wall_fake===1)m.dynamicBlocks.push(block(885,0,332,350));
  s.gateOpen=this.done('gate3');
 }
 lock(phase){this.clearInput();this.state().step=null;this.state().phase=phase}
 resume(){this.state().phase='explore';this.clearInput()}
 pad(actor){return this.pads.findIndex(p=>Math.abs(actor.x-p.x)<=95&&Math.abs(actor.y-p.y)<=95)}
 tick(dt){
  const s=this.state();if(s.phase==='explore'&&!this.warp&&this.hiddenReturn())return;if(s.phase!=='explore'&&s.phase!=='e-warp')return;
  if(this.warp){
   const w=this.warp;w.time+=dt;
   if(!w.moved&&w.time>=.6){
    const p=this.pads[w.to];w.moved=true;
    const m=this.map(),E=window.XBEngine,arrivals=[{x:p.x,y:p.y}];
    if(w.actors.length===2){
     const follower=w.actors[1],offsets=[{x:0,y:90},{x:90,y:0},{x:-90,y:0},{x:0,y:-90}];
     const next=offsets.map(d=>({x:p.x+d.x,y:p.y+d.y})).find(q=>E.allowed(m,q.x,q.y,follower.id,this.state().gateOpen)&&E.partySeparated(m,{id:w.actors[0].id,...arrivals[0]},{id:follower.id,...q}));
     if(!next)throw Error('E warp has no safe follower landing');
     arrivals.push(next);
    }
    w.actors.forEach((a,i)=>{Object.assign(a,arrivals[i],{moving:false});this.latches[a.id]=w.to});
    if(w.actors.length===1&&this.companions.detached)this.companions.detached.eWarped=true;
    if(w.npc){const d=this.companions.detached;if(d&&!this.travelProgress.pending){d.route=[];d.legs=[];d.state='chain-wait';d.pauseRemaining=.1;if(!this.companions.continueTrip()){d.route=[];d.legs=[];d.state='chain-wait';d.pauseRemaining=1}}}
    else{this.resetTrail();this.renderer.cameraSnap=true}
   }
   if(w.time>=1.2){this.warp=null;this.countWarp(w.npc);if(!w.npc){this.resume();if(w.actors.length===2&&!this.done('firstWarp'))this.talk([['エクス',"うわー！！バード、僕たち瞬間移動したよ！？"],['バード','本当だ～！！すごいな、この地下迷宮！！']],()=>{this.mark('firstWarp');this.resume()})}}
   return;
  }
  const detached=this.companions.detached;
  for(const a of detached?[s.leader,s.follower]:[s.leader]){
   const pad=this.pad(a);
   if(pad<0){delete this.latches[a.id];continue}
   if(this.latches[a.id]===pad)continue;
   const npc=a===s.follower;if(npc&&(a.id!=='ex'||!(['traveling'].includes(detached.state)||this.travelProgress.pending&&detached.state==='returning')))continue;
   const actors=npc||detached?[a]:[a,s.follower];
   this.warp={actors,from:pad,to:pad^1,time:0,npc,moved:false};
   if(!npc)this.lock('e-warp');
   this.sound.play('g-blink');return;
  }
 }
 alpha(actor){const w=this.warp;return w?.actors.includes(actor)?Math.min(1,Math.abs(w.time-.6)/.38):1}
 // Original yellow paint bounds: x1204..1502, y1501..1809. Inset avoids ragged edges.
 atQuestion(actor=this.state().leader){return actor.x>=1215&&actor.x<=1490&&actor.y>=1515&&actor.y<=1790}
 event(){
  if(this.warp||this.state().phase!=='explore')return false;
  const p=this.state().leader,near=(x,y,r)=>Math.hypot(p.x-x,p.y-y)<=r;
  if(!this.ready())return false;
  if(!this.done('gate1')&&near(748,456,75)){this.openGate(1);return true}
  if(!this.done('gate3')&&near(2247,444,75)){this.switchExits();return true}
  if(!this.done('gate3')&&!this.done('fakeVisit')&&near(1050,120,110)){
   this.talk([['バード',"あれ…？出口じゃないのか？\n外に出られないぞ…。"],['エクス','不思議だね～。']],()=>{this.mark('fakeVisit');this.resume()});return true
  }
  if(!this.done('gate2')&&this.atQuestion(p)){
   this.choose();return true
  }
  return false;
 }
 plateStep(id){
  const cfg=window.XB_DATA.cooperationC,name='switch_0'+id;
  return this.camera.hold(cfg.plateTweenSeconds,{label:'E-plate-'+id,onStart:()=>{this.sound.play(cfg.pressSound);this.anim[name]=0},onUpdate:t=>{this.anim[name]=t*t*(3-2*t)}});
 }
 opening(id){
  const duration=window.XB_DATA.regions.D.gate.animationSeconds,name='gate_0'+id;
  return this.camera.hold(duration,{label:'E-gate-'+id+'-rise',
   onStart:()=>{this.sound.play('gate-rise');XBGateCamera.rise(this.camera);this.anim[name]=0;this.camera.record('E-gate-rise',{gate:id,duration})},
   onUpdate:t=>{this.anim[name]=t},
   onEnd:()=>{this.mark('gate'+id);this.sync()}});
 }
 returnSteps(){
  const c=this.camera;
  return [c.hold(.6,{label:'E-mechanism-hold'}),c.shade(1,.45,{label:'E-return-fade-out'}),
   c.place(()=>c.home(),this.camera.isMobile()?this.camera.preferredZoom:(this.camera.desktopZoom??1),0,{label:'E-return-hidden-cut',onStart:()=>{c.light=null;this.renderer.cameraSnap=true}}),
   c.shade(0,.45,{label:'E-return-fade-in',restoreFollow:true})];
 }
 openGate(id,done=()=>this.resume()){
  if(this.camera.active)return false;
  this.lock('e-gate');const c=this.camera,b=this.map().props.find(p=>p.id==='gate_0'+id).bounds;
  const focus={x:b.x+b.width/2,y:b.y+b.height/2};
  const steps=id===1?[this.plateStep(1)]:[];
  steps.push(c.focus(focus,2,window.XB_DATA.camera.regions.D.exitGate.panSeconds,{label:'E-gate-'+id+'-focus',onStart:()=>{c.light={...focus,radius:520,edge:100,clarity:1}}}),this.opening(id),...this.returnSteps());
  return c.play('E-gate-'+id,steps,()=>{this.sync();done()});
 }
 protectFakeWall(){
  const E=window.XBEngine,m=this.map(),s=this.state(),wall={x:885,y:0,width:332,height:350};
  for(const actor of [s.leader,s.follower]){
   if(!E.overlap(E.footRect(m,actor.x,actor.y,actor.id),wall))continue;
   const safe={x:Math.max(945,Math.min(1155,actor.x)),y:435};
   if(!E.allowed(m,safe.x,safe.y,actor.id,s.gateOpen))return false;
   Object.assign(actor,safe,{moving:false});this.camera.record('E-wall-safety',{actor:actor.id,...safe});
  }
  this.resetTrail();return true;
 }
 switchExits(){
  if(this.camera.active||!this.protectFakeWall())return false;
  this.lock('e-exits');
  const c=this.camera,fake={x:1050,y:175},real={x:290,y:1350};
  const light=p=>{c.light={...p,radius:560,edge:100,clarity:1}};
  return c.play('E-exits',[this.plateStep(2),c.focus(fake,2,1.2,{label:'E-fake-focus',onStart:()=>light(fake)}),
   c.hold(.9,{label:'E-fake-wall-close',onStart:()=>{this.sound.play('stairs-open');XBGateCamera.rise(c)},onUpdate:t=>{this.anim.wall_fake=t},onEnd:()=>{this.anim.wall_fake=1;this.sync();c.record('E-fake-closed')}}),
   c.hold(.6,{label:'E-fake-hold'}),
   c.focus(real,2,1.2,{label:'E-true-focus',onStart:()=>light(real)}),
   c.hold(.9,{label:'E-true-wall-open',onStart:()=>{this.sound.play('stairs-open');XBGateCamera.rise(c)},onUpdate:t=>{this.anim.wall_true=1-t},onEnd:()=>{this.anim.wall_true=0;this.sync();c.record('E-true-wall-open')}}),
   this.opening(3),...this.returnSteps()],()=>{
    this.sync();
    this.talk([['バード','えっ！？じゃあ、今まで出口だと思ってたのは偽物で、こっちが本物の出口なのか？'],['エクス','奥が深いね～。']],()=>this.resume());
   });
 }
 exit(){
  if(!this.done('gate3')||this.store.value.completed.E)return false;
  if(!this.ready()){this.companions.blockExit(true);return true}
  const s=this.state(),lines=this.map().exitDialogue;
  this.lock('e-escape-dialogue');
  this.camera.record('E-escape-start',{sushi:!!this.store.value.worldProgress.openedChests['E:sushi']});
  const shared=this.store.value.completed.G&&!this.done('escapeScene');
  this.talk(lines.slice(0,shared?6:5),()=>{
   this.companions.bubbles.delete('bird');
   if(shared)this.runExit(lines[6],()=>{this.completeExit();this.returnToHall()});
   else{this.completeExit();this.returnToHall()}
  },{
   onLine:index=>{if(index===4)this.companions.say('bird','？','reaction',Infinity);else this.companions.bubbles.delete('bird')}
  });
  return true;
 }
 finishSharedG(done){
  if(!this.done('sharedPending')||this.done('escapeScene')){done();return}
  const lines=window.XB_DATA.regions.E.exitDialogue;
  this.talk([lines[5]],()=>this.runExit(lines[6],done));
 }
 runExit(cry,done){
  const E=window.XBEngine,m=this.map(),s=this.state(),c=this.camera,pair=['ex','bird'].map(id=>[s.leader,s.follower].find(p=>p.id===id));
  const north=m.id==='G';
  const ready=north?[{x:375,y:165},{x:450,y:240}]:[{x:225,y:1320},{x:330,y:1395}],top=north?[{x:375,y:45},{x:450,y:105}]:[{x:45,y:1350},{x:135,y:1380}];
  const plan=(actor,target)=>{
   const path=E.worldRoute(m,actor,[target],s.gateOpen,[actor.id],{allowLinks:false});
   return path.length?[{x:actor.x,y:actor.y},...path.map(p=>p.world)]:null;
  };
  const align=pair.map((p,i)=>plan(p,ready[i]));
  const run=ready.map((p,i)=>E.segmentAllowed(m,p,top[i],pair[i].id,true)?[p,top[i]]:null);
  if(align.some(p=>!p)||run.some(p=>!p)){this.camera.record('E-escape-route-unavailable');this.resume();return}
  const position=(points,t)=>{
   const lengths=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.y-points[i].y)),distance=lengths.reduce((a,b)=>a+b,0)*t;
   let left=distance;
   for(let i=0;i<lengths.length;i++){
    if(left<=lengths[i]||i===lengths.length-1){const f=lengths[i]?Math.min(1,left/lengths[i]):1;return {x:points[i].x+(points[i+1].x-points[i].x)*f,y:points[i].y+(points[i+1].y-points[i].y)*f}}
    left-=lengths[i];
   }
   return points.at(-1);
  };
  let previous=0;
  const move=(paths,t,elapsed)=>{
   const dt=Math.max(0,elapsed-previous);previous=elapsed;
   pair.forEach((p,i)=>{const q=position(paths[i],t),dx=q.x-p.x,dy=q.y-p.y;if(dx||dy)p.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);Object.assign(p,q);E.animate(p,dt*1.8,!!(dx||dy),window.XB_DATA.characters)});
   c.center={x:(pair[0].x+pair[1].x)/2,y:(pair[0].y+pair[1].y)/2};
  };
  pair.forEach(p=>{delete p.pose;delete p.poseTimeMs;p.dir=north?3:1});
  this.talk([cry],()=>{s.phase='e-escape-run'});
  c.play('E-escape-run',[
   c.hold(.55,{label:'E-escape-pair',onUpdate:(t,elapsed)=>move(align,t,elapsed)}),
   c.hold(.6,{label:'E-escape-sprint',onStart:()=>{previous=0},onUpdate:(t,elapsed)=>move(run,t*.4,elapsed)}),
   c.shade(1,.9,{label:'E-escape-fade',onUpdate:(t,elapsed)=>move(run,.4+t*.6,.6+elapsed)}),
   c.hold(1.35,{label:'E-escape-cry',onEnd:()=>{
    const fade=document.getElementById('fade');fade.style.transition='none';fade.classList.add('active');
    void fade.offsetWidth;fade.style.removeProperty('transition');
   }})
  ],()=>{
   if(s.phase==='dialogue')this.finishDialogue();
   this.companions.bubbles.clear();delete this.flags['E:sharedPending'];this.mark('escapeScene');
   if(north)document.getElementById('fade').classList.remove('active');
   done();
  });
 }
 actorSink(actor){
  const cfg=window.XB_DATA.cooperationC,plates=[{id:'switch_01',gate:'gate1',x:748,y:456},{id:'switch_02',gate:'gate3',x:2247,y:444}];
  const plate=plates.find(p=>Math.hypot(actor.x-p.x,actor.y-p.y)<=85);
  return plate?(this.anim[plate.id]??Number(this.done(plate.gate)))*cfg.plateSinkPixels:0;
 }
 drawPlate(c,prop){
  const cfg=window.XB_DATA.cooperationC,b=prop.bounds,id=prop.id,down=this.anim[id]??Number(this.done(id==='switch_01'?'gate1':'gate3')),sink=down*cfg.plateSinkPixels;
  c.save();
  c.beginPath();c.rect(b.x,b.y,b.width,b.height);c.clip();this.renderer.worldImage(c,this.renderer.images['prop-E-'+id],b,sink);
  if(down>0){c.fillStyle='rgba(6,10,13,'+(down*.75)+')';c.fillRect(b.x+7,b.y+5,b.width-14,Math.max(1,sink*.55));c.fillRect(b.x+5,b.y+5,6,b.height-10);c.strokeStyle='rgba(6,10,13,'+(down*.45)+')';c.lineWidth=4;c.beginPath();c.moveTo(b.x+5,b.y+b.height-3);c.lineTo(b.x+b.width-5,b.y+b.height-3);c.stroke()}
  c.restore();
 }
  choose(){
  const s=this.state();this.lock('choice');
  this.show(this.card('<p class="label">CROSSROADS</p><p>どっちについていく？</p><div class="options"><button id="eEx">エクスに任せる</button><button id="eBird">バードに任せる</button></div>'));
  const take=id=>{this.close();this.lead(id,'choice');const chest=this.store.value.worldProgress.openedChests['E:sushi'];
   const answer=()=>{s.phase='quiz';const q={question:'この迷宮の宝箱に入っているお寿司はどれ？',options:['あんこクリーム寿司','チョコバナナ寿司','いちごクリーム寿司']};
    this.show(this.questionCard(q,id==='ex','QUESTION'));
    const resolve=i=>{this.close();this.store.quizResult(id,i===0);this.sound.play(i===0?'quiz-correct':'quiz-wrong');
     this.talk([['SYSTEM',i===0?'正解！':'不正解！']],()=>{if(i!==0){answer();return}this.openGate(2,()=>{
      if(id==='bird'){this.resume();return}
      this.talk(chest?[['エクス','やっぱり～！'],['バード',"…。"]]:[['バード',"よし、開いた…。\nっていうか、なんでわかったんだ…？"],['エクス','だって、あんこクリーム寿司のにおいがしたんだもん！'],['バード',"…マジかよ…。"]],()=>this.resume())
     })})
    };
    if(id==='ex'){
     this.camera.record('E-auto-question',{chest:!!chest});
     this.later(()=>{
      if(this.state()!==s||s.phase!=='quiz')return;
      document.querySelector('[data-answer="0"]')?.classList.add('selected');
      this.camera.record('E-auto-selected',{answer:0,chest:!!chest});
      this.later(()=>{if(this.state()===s&&s.phase==='quiz')resolve(0)},Math.max(1000,window.XB_DATA.events.exAnswerDisplayMs));
     },Math.max(3200,window.XB_DATA.events.exQuizPauseMs));
    }else document.querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>resolve(Number(b.dataset.answer)));
   };
   if(id==='ex')this.talk([['エクス','わかった！絶対あんこクリーム寿司だ！！'],['バード',chest?"いや、さっき手に入れたばっかりだろ…。":"…ちょっと待てよ。まだ宝箱、開けてないだろ！？"]],answer);else answer()
  };
  document.getElementById('eEx').onclick=()=>take('ex');document.getElementById('eBird').onclick=()=>take('bird');
 }
 chest(ch){if(!this.ready()){this.companions.blockExit();return false}
  return this.treasures.open(ch,()=>this.talk([['エクス','ここにもあんこクリーム寿司があったよ～！バード～～！'],['バード','はいはい、よかったな～。'],['エクス','持って帰ってタイショーさんに見せようよ～！'],['バード',"えっ…！？持って帰るのかよ！！"]],()=>this.resume()))
 }
 draw(c,time){
  const r=this.renderer,opened=this.done('gate3');
  for(const prop of this.map().props){
   const id=prop.id,b=prop.bounds;let opacity=1,dy=0;
   if(id.startsWith('switch_')){this.drawPlate(c,prop);continue}
   if(id==='wall_true'){
    const remaining=this.anim.wall_true??Number(!opened);
    if(remaining>0){c.save();c.beginPath();c.rect(0,1200,300,300*remaining);c.clip();c.drawImage(this.closedWall,0,1200);c.restore()}
    continue;
   }
   if(id.startsWith('gate_')){const n=Number(id.slice(-1));if(this.done('gate'+n))continue;dy=-window.XB_DATA.regions.D.gate.risePixels*b.height/window.XB_DATA.regions.D.gate.imageBounds.height*(this.anim[id]||0)}
   if(id==='question'&&this.done('gate2')){
    const example=window.XB_DATA.regions.A.quiz;
    this.solvedFloor??={stageId:'E-question',floorAppearance:{...example.floorAppearance,bounds:{x:1200,y:1500,width:300,height:300}}};
    r.fadedQuizFloor(this.solvedFloor);opacity=example.markerCompletedAlpha;
   }
   if(id==='wall_fake')opacity=this.anim[id]??Number(opened);
   if(opacity<=0)continue;c.save();c.globalAlpha=opacity;
   if(id.startsWith('gate_')){c.beginPath();c.rect(b.x,b.y,b.width,b.height);c.clip()}
   r.worldImage(c,r.images['prop-E-'+id],b,dy);c.restore()
  }
  this.pads.forEach((p,i)=>{const color=i<2?'70,180,255':'255,97,90',w=this.warp,active=w&&(w.moved?w.to:w.from)===i;
   if(!active)return;
   c.save();const glow=c.createRadialGradient(p.x,p.y,8,p.x,p.y,136);glow.addColorStop(0,'rgba('+color+','+(active?.5:.12+.06*Math.sin(time/530))+')');glow.addColorStop(1,'rgba('+color+',0)');c.fillStyle=glow;c.fillRect(p.x-136,p.y-136,272,272);
   if(active){const beam=c.createLinearGradient(0,p.y-320,0,p.y);beam.addColorStop(0,'transparent');beam.addColorStop(1,'rgba('+color+',.5)');c.fillStyle=beam;c.fillRect(p.x-55,p.y-320,110,320);c.fillStyle='white';for(let j=0;j<12;j++)c.fillRect(p.x+Math.sin(j*13)*50,p.y-(w.time*310+j*37)%300,5,5)}c.restore()
  });
 }
};
