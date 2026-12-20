/* Four rooms share one unmodified map. Only this controller owns C's required cooperation. */
window.XBCooperationC=class {
 constructor(api){Object.assign(this,api);this.cfg=this.data.cooperationC;this.lines=this.data.cooperationDialogue;this.clock=0;this.motion=null;this.assigned=null;this.npc=null;this.sequence=null;this.plateVisual=new Map();this.pressed=new Set();this.roomGate=null;this.fall=null;this.lastSave=0;this.renderer.cooperation=this;addEventListener('pagehide',()=>{if(this.active())this.save()})}
 get saved(){return this.store.value.worldProgress.cooperationC}
 active(){return this.map()?.id==='C'}
 actor(id){return [this.state().leader,this.state().follower].find(p=>p.id===id)}
 roomAt(p){return p.y>=this.cfg.roomTransitions[0].y?1:p.y>=1410?2:p.y>=975?3:4}
 roomBounds(){return this.cfg.rooms.find(r=>r.id===this.saved.room).bounds}
 visiblePoint(p){return this.E.contains(this.roomBounds(),p.x,p.y)}
 visibleLamp(p){return p.room===this.saved.room}
 drawLamps(c){if(!this.active())return;for(const part of this.cfg.lampRegions)if(part.room===this.saved.room||(part.room===3&&this.saved.room===2&&(this.saved.room2Open||this.roomGate?.group===2)))this.renderer.worldImage(c,this.renderer.images['scenery-C-lamps'],part.bounds)}
 allowsAmbientSegment(a,b){return !this.active()||(this.visiblePoint(a)&&this.visiblePoint(b))}
 independent(){return this.active()&&!!(this.assigned||this.splitActive||this.motion||this.fall||this.memoryActive)}
 suspendsCompanions(){return this.active()&&(this.memoryActive||this.saved.room<=2||this.splitActive||this.assigned||this.motion||this.sequence||this.fall||this.roomGate||this.state().phase.startsWith('c-')||this.saved.room===4&&!this.saved.solved&&this.occupants().length>0)}
 locksLeader(){if(this.permitsSwitch())return false;return this.active()&&!!(this.splitActive||this.assigned||this.motion||this.fall||this.roomGate||this.state().phase!=='explore')}
 shouldResume(){return this.saved.location==='C'}
 stop(){for(const p of [this.state().leader,this.state().follower])this.E.animate(p,0,false,this.data.characters)}
 face(id,target){const p=this.actor(id),dx=target.x-p.x,dy=target.y-p.y;p.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3)}
 save(capture=true){if(capture&&this.active()&&this.state().phase==='explore'&&!this.motion&&!this.fall&&!this.roomGate){this.saved.checkpoint={leader:this.state().leader.id,actors:[this.state().leader,this.state().follower].map(({id,x,y,dir})=>({id,x,y,dir}))}}this.store.commit()}
 onLeave(){if(this.active()){this.save();this.saved.location='HUB';this.save(false)}this.companions.setHeld(false)}
 onNewRun(){this.motion=this.assigned=this.npc=this.sequence=this.roomGate=this.fall=null;this.splitActive=false;this.meetingStarted=false;this.reunionRetryAt=0;this.hintElapsed=null;this.pendingArrival=null;this.waitAt=null;this.plateVisual.clear();this.pressed.clear();this.resetUpgradeRuntime();this.resetRoomTracking();if(this.data.regions.C)this.data.regions.C.dynamicBlocks=[]}
 updateBlocks(){if(!this.active())return;const d=this.saved,blocks=this.cfg.gates.filter(g=>g.group===1?!d.room1Open:!d.crossGates[g.id.endsWith('left')?'left':'right']).map(g=>g.worldBounds);if(!d.hintSceneDone||this.memoryEntranceSealed())blocks.push(this.cfg.room4Prerequisite);this.map().dynamicBlocks=blocks}

 recoverSplitBoundary(){
  const d=this.saved;if(!this.active()||!d.splitPlanDone||d.reunionDone||d.room2Open)return;
  for(const link of this.cfg.crossLinks){
   const actor=this.actor(link.actor);if(this.roomAt(actor)<3)continue;
   const stand=this.cfg.switches.find(p=>p.id===link.plate).stand;
   if(this.E.allowed(this.map(),stand.x,stand.y,actor.id,false))Object.assign(actor,stand,{moving:false});
  }
  d.room=this.roomAt(this.state().leader);this.resetRoomTracking();
 }
 onEnter(id,{resume=false}={}){
  this.onNewRun();if(id!=='C')return;if(this.sound.audio)this.sound.buffer?.('gate-rise');const d=this.saved,s=this.state();this.companions.sceneReset();d.location='C';s.chosen=null;this.updateBlocks();
  if(resume&&d.checkpoint){for(const p of d.checkpoint.actors||[]){const actor=this.actor(p.id);if(actor&&this.E.allowed(this.map(),p.x,p.y,p.id,s.gateOpen))Object.assign(actor,p,{moving:false})}this.leader(d.checkpoint.leader,'C-resume')}
  if(d.solved){this.npc=this.assigned=null;this.splitActive=false;this.companions.setHeld(false)}d.room=this.roomAt(s.leader);this.resetRoomTracking();this.exitConsumed=false;this.renderer.cameraSnap=true;this.resumeCrossGates();this.recoverSplitBoundary();
  if(d.pendingFall||d.thirdFallPendingLeader&&!d.thirdFallSceneDone){this.respawnThird();this.finishFall();return}
  if(d.firstWrongDone&&!d.realizationDone){this.respawnThird();this.dialogue('realization',()=>{d.realizationDone=true;this.normal()});return}
  if(!d.introDone){this.dialogue('intro',()=>{d.introDone=true;this.normal()});return}
  if(d.room1Open&&!d.splitPlanDone&&!d.room2Open){this.prepareSplit();return}
  if(d.room1Open&&d.splitPlanDone&&!d.reunionDone){this.beginSplit(true);return}
  if(d.phaseOneSolved&&!d.solved&&d.room===4){this.beginMemory();return}
  if(d.memoryCompletePending){this.resumeMemoryCompletion();return}if(d.solved&&!s.gateOpen){this.startGateOpening('c-success');return}if(d.solved&&!d.successSceneDone){this.afterFinalGate();return}
  this.normal();
 }
 normal(){this.state().phase='explore';this.clearInput();this.stop();if(this.saved.solved&&!this.memoryActive){const s=this.state(),route=this.E.worldRoute(this.map(),s.follower,[s.leader],s.gateOpen,[s.follower.id],{preferShortRoutes:true,allowLinks:false});this.resetTrail(route.length?route.map(p=>p.world):null)}else this.resetTrail();this.save()}
 transitionBlocked(){return this.active()&&(this.independent()||!!this.roomGate||this.sequence?.key==='reunion'||this.saved.solved&&!!this.npc)}
 partyRejoining(){if(!this.active())return false;if(this.independent()||this.roomGate||this.sequence?.key==='reunion')return true;if(!this.saved.solved)return false;if(this.independent()||this.npc||this.companions.blocksParty())return true;const s=this.state(),gap=this.renderer.normalFollowDistance(this.map())+this.map().tileSize;return Math.hypot(s.leader.x-s.follower.x,s.leader.y-s.follower.y)>gap||!this.E.segmentAllowed(this.map(),s.follower,s.leader,s.follower.id,s.gateOpen)}
 dialogue(key,done){this.state().step=null;this.state().phase='c-dialogue';this.clearInput();this.companions.clearIdle();this.companions.bubbles.clear();this.stop();this.talk(this.lines[key],()=>{done?.();this.save()})}
 scriptBubbles(key,done=null,onLine=null){this.companions.bubbles.clear();this.sequence={key,index:0,next:this.clock,done,onLine};this.tickSequence()}
 tickSequence(){const q=this.sequence;if(!q)return;if(this.state().phase!=='explore'){q.next=Math.max(q.next,this.clock+.3);return}if(this.clock<q.next)return;const lines=this.lines[q.key];if(q.index>=lines.length){this.sequence=null;q.done?.();return}const [name,text]=lines[q.index++],id=name==='バード'?'bird':'ex';this.companions.say(id,text,'c-script',this.cfg.scriptBubbleSeconds);q.next=this.clock+this.cfg.scriptBubbleSeconds+(this.cfg.splitWander?.replyGapSeconds??.3);q.onLine?.(id,q.index);this.record('C-short-line',{group:q.key,id,text})}
 advanceActor(move,dt,avoid=true){
  const p=this.actor(move.id),other=this.actor(move.id==='ex'?'bird':'ex'),m=this.map(),s=this.state();
  if(Math.hypot(p.x-move.target.x,p.y-move.target.y)<1e-5){this.E.animate(p,0,false,this.data.characters);return true}
  if(!move.route){if(this.clock<(move.retryAt||0))return false;const route=this.E.worldRoute(m,p,[move.target],s.gateOpen,[p.id],{preferShortRoutes:true,allowLinks:false,...(avoid?{avoidActors:[other]}:{})});if(!route.length){move.retryAt=this.clock+.5;return false}move.route=route;move.index=0;move.blockedFor=0;this.record('C-route',{actor:move.id,target:move.target,points:move.route.length,room:this.saved.room})}
  let left=dt,guard=0;const speed=m.tileSize/m.movement.stepSeconds;
  while(left>1e-8&&guard++<100){const to=move.route[move.index]?.world;if(!to)return true;const dx=to.x-p.x,dy=to.y-p.y,dist=Math.hypot(dx,dy);if(dist<1e-6){move.index++;continue}const used=Math.min(left,dist/speed),ratio=used*speed/dist,next={x:p.x+dx*ratio,y:p.y+dy*ratio};
   if(!this.E.segmentAllowed(m,p,next,p.id,s.gateOpen)){
    // A cross gate can close after this path was calculated.
    move.route=null;move.retryAt=this.clock+.25;this.E.animate(p,0,false,this.data.characters);return false;
   }
   const prior={x:p.x,y:p.y};this.spacing??=new this.E.PartySpacing();this.spacing.resolve(m,s,{[p.id]:next},used,{priority:other.id,fixed:[other.id]});const moved=Math.hypot(p.x-prior.x,p.y-prior.y);if(moved>1e-7)p.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);this.E.animate(p,used,moved>1e-7,this.data.characters);left-=used;if(moved<used*speed-1e-5){move.blockedFor=(move.blockedFor||0)+used;if(move.blockedFor>.45){move.route=null;move.retryAt=this.clock+.25}return false}move.blockedFor=0;if(Math.hypot(p.x-to.x,p.y-to.y)<1e-5)move.index++;
  }return Math.hypot(p.x-move.target.x,p.y-move.target.y)<1e-5;
 }
 walk(specs,done){
  // Sequential scripted moves must not wait forever on each other's destinations.
  let moves=specs.map(p=>({...p}));
  if(this.saved.room===4&&moves.length===2&&moves[0].id!==moves[1].id){
   const [a,b]=moves,p=this.actor(a.id),other=this.actor(b.id),m=this.map(),E=this.E,open=this.state().gateOpen;
   if(!E.partySeparated(m,{...p,...a.target},other)){
    if(E.partySeparated(m,{...other,...b.target},p))moves=[b,a];
    else{
     let stage=null;
     for(const distance of [m.tileSize,m.tileSize*2]){
      for(const [dx,dy]of [[0,1],[0,-1],[1,0],[-1,0]]){
       const q={x:p.x+dx*distance,y:p.y+dy*distance};
       if(!E.contains(this.cfg.rooms.find(r=>r.id===4).bounds,q.x,q.y)||!E.allowed(m,q.x,q.y,p.id,open)||
          !E.partySeparated(m,{...p,...q},other)||!E.partySeparated(m,{...p,...q},{...other,...b.target}))continue;
       const route=(actor,target,avoid)=>E.worldRoute(m,actor,[target],open,[actor.id],{preferShortRoutes:true,allowLinks:false,avoidActors:[avoid]}).length;
       if(route(p,q,other)&&route(other,b.target,{...p,...q})&&route({...p,...q},a.target,{...other,...b.target})){stage=q;break}
      }if(stage)break;
     }
     if(stage){moves=[{id:a.id,target:stage},b,a];this.record('C-script-yield',{actor:a.id,target:stage})}
    }
   }
  }
  this.state().step=null;this.state().phase='c-script';this.clearInput();this.companions.clearIdle();this.motion={moves,done};this.stop()
 }
 tickMotion(dt){const q=this.motion;if(!q)return;if(!q.moves.length){this.motion=null;q.done();return}const move=q.moves[0],actor=this.actor(move.id),x=actor.x,y=actor.y;
  const arrived=this.advanceActor(move,dt,true);
  if(this.meetingStarted&&this.splitActive&&!this.saved.reunionDone){
   q.stalled=arrived||actor.x!==x||actor.y!==y?0:(q.stalled||0)+dt;
   if(q.stalled>1.5){this.motion=null;this.meetingStarted=false;this.reunionRetryAt=this.clock+2;this.planSplitEx();this.normal();return}
  }
  if(arrived){q.moves.shift();if(!q.moves.length){this.motion=null;q.done()}}}
 prepareSplit(){if(this.saved.splitPlanDone){this.beginSplit(true);return}this.companions.facePair();this.dialogue('splitPlan',()=>{this.saved.splitPlanDone=true;this.saved.splitIntroDone=true;this.beginSplit()})}
 beginSplit(resume=false){this.companions.sceneReset();this.splitActive=true;this.state().chosen=null;this.saved.splitIntroDone=true;this.planSplitEx();this.normal();this.splitActive=true;this.save();this.record('C-split-start',{room:this.saved.room})}
 occupants(room=this.saved.room){if(!this.active())return [];return [this.state().leader,this.state().follower].map(actor=>({actor,plate:this.cfg.switches.find(p=>(room==null||p.room===room)&&this.E.contains(p.trigger,actor.x,actor.y))})).filter(p=>p.plate)}
 updatePlates(dt){const occupants=this.occupants(null),now=new Set(occupants.map(p=>p.plate.id)),effective=new Set();for(const plate of this.cfg.switches){const down=now.has(plate.id)&&!(plate.room===4&&this.memoryStage!=='input'&&(this.releaseMemoryPlates||this.memoryActive&&!this.answerPress&&!this.fall));if(down)effective.add(plate.id);if(down&&!this.pressed.has(plate.id)){this.sound.play(this.cfg.pressSound);if(plate.room===4&&this.memoryStage!=='input')for(const item of occupants.filter(o=>o.plate.id===plate.id))item.actor.dir=0;}if(!down&&this.pressed.has(plate.id))this.sound.play('plate-release');const prior=this.plateVisual.get(plate.id)||0,goal=down?1:0,duration=down?this.cfg.plateTweenSeconds:this.cfg.plateReleaseSeconds;this.plateVisual.set(plate.id,prior+Math.sign(goal-prior)*Math.min(Math.abs(goal-prior),dt/duration))}this.pressed=effective;return occupants}
 depression(id){const t=this.plateVisual.get(id)||0;return t*t*(3-2*t)}
 openGroup(group){if(this.roomGate)return;this.sequence=null;if(group!==2)this.companions.bubbles.clear();this.state().step=null;this.state().phase='c-gates';this.clearInput();this.stop();this.sound.play('quiz-correct');this.sound.play('gate-rise');if(group===1)XBGateCamera.rise(this.renderer.cameraDirector);this.roomGate={group,elapsed:0};this.record('C-pair-success',{room:group});this.save(false)}
 tickGates(dt){const q=this.roomGate;q.elapsed=Math.min(this.cfg.gateSeconds,q.elapsed+dt);if(q.elapsed<this.cfg.gateSeconds)return;this.saved[q.group===1?'room1Open':'room2Open']=true;this.roomGate=null;this.assigned=null;this.companions.setHeld(false);this.updateBlocks();if(q.group===2){this.resumeCrossGates();this.splitActive=true;this.npc={id:this.state().follower.id,target:this.cfg.meeting[this.state().follower.id]};this.normal()}else this.prepareSplit();this.save()}
 startReunion(){if(this.meetingStarted)return;
  if(this.reunionRetryAt&&this.clock<this.reunionRetryAt)return;
  this.meetingStarted=true;this.npc=null;const moves=[];if(!this.E.partySeparated(this.map(),{id:'bird',...this.cfg.meeting.bird},this.actor('ex'))){const park=[{x:900,y:1365},{x:1800,y:1365},{x:1350,y:1050}].find(q=>this.E.allowed(this.map(),q.x,q.y,'ex',false)&&this.E.partySeparated(this.map(),{id:'ex',...q},this.actor('bird'))&&this.E.worldRoute(this.map(),this.actor('ex'),[q],false,['ex'],{avoidActors:[this.actor('bird')]}).length);if(park)moves.push({id:'ex',target:park})}moves.push({id:'bird',target:this.cfg.meeting.bird},{id:'ex',target:this.cfg.meeting.ex});this.walk(moves,()=>{this.saved.room=3;this.resetRoomTracking();this.splitActive=false;this.state().chosen=null;this.companions.setHeld(false);this.normal();this.scriptBubbles('reunion',()=>{this.saved.reunionDone=true;this.save();if(this.saved.room===3)this.beginHints()})})}
 beginHints(){
  const d=this.saved,cam=this.renderer.cameraDirector,cfg=this.cfg;
  if(d.hintSceneDone||this.hintElapsed!=null||cam.active)return;
  const finish=()=>{d.hintsShown=true;this.hintElapsed=null;this.save(false);
   this.dialogue('hints',()=>{d.hintSceneDone=true;this.updateBlocks();this.resetRoomTracking();this.normal()})};
  if(d.hintsShown){finish();return}
  this.save();this.hintElapsed=0;this.state().phase='c-hints';this.clearInput();this.companions.bubbles.clear();this.stop();
  for(const id of ['bird','ex'])this.face(id,{x:this.actor(id).x,y:cfg.hintLookAt.y});
  const steps=[];
  cfg.hintRows.forEach((row,i)=>{
   const center={x:row.x+row.width/2,y:row.y+row.height/2};
   const zoom=Math.min(2.5,this.renderer.logicalWidth/(row.width+180));
   steps.push(cam.focus(center,zoom,.78,{label:'C-hint-focus-'+i,easing:'smooth'}),
    cam.hold(cfg.hintFadeSeconds,{label:'C-hint-show-'+i,onUpdate:t=>{this.hintElapsed=cfg.hintRowStarts[i]+cfg.hintFadeSeconds*t}}),
    cam.hold(1.35,{label:'C-hint-read-'+i}));
  });
  steps.push(cam.returnToPlayer(.85,{label:'C-hints-return',easing:'smooth'}));
  cam.play('C-hints',steps,finish);
 }
 beginForced(){if(this.saved.firstWrongDone||this.motion)return;this.companions.sceneReset();this.walk(['ex','bird'].sort((a,b)=>this.actor(a).y-this.actor(b).y).map(id=>({id,target:this.cfg.room4Stands[id]})),()=>{this.face('bird',this.cfg.switches.find(p=>p.id==='defense').stand);this.face('ex',this.cfg.switches.find(p=>p.id==='stamina').stand);this.dialogue('forcedWrong',()=>{this.walk([{id:'ex',target:this.cfg.switches.find(p=>p.id==='stamina').stand},{id:'bird',target:this.cfg.switches.find(p=>p.id==='defense').stand}],()=>this.beginFall(true))})})}
 beginFall(first=false){
  this.answerPress=true;if(this.fall||this.renderer.cameraDirector.active)return false;const d=this.saved,triggerLeader=this.state().leader.id,count=++d.fallCount;if(this.memoryPendingWrong){d.memoryNeedsRetry=true;d.memorySequence=[];d.memoryRound=0}d.lastFallLeader=triggerLeader;d.pendingFall={count,leader:triggerLeader,first};if(count===3&&!d.thirdFallSceneDone)d.thirdFallPendingLeader=triggerLeader;this.assigned=null;this.npc=null;this.companions.setHeld(false);this.sequence=null;this.companions.bubbles.clear();this.fall={elapsed:0,first,count,triggerLeader,plates:this.occupants().map(p=>p.plate.id),stage:'press',black:false};if(first)d.firstWrongDone=true;this.state().phase='c-fall';this.state().step=null;this.clearInput();this.stop();this.save(false);this.record('C-fall',{first,count,triggerLeader,plates:this.fall.plates});const framing=this.answerFraming(),reaction=count===2?this.lines.fallSecondReactions:count===3?null:this.lines.fallReactions,cry=count===2?this.lines.fallSecond:count===3?this.lines.fallThird:this.lines.fall;
  const react=(index)=>{const line=reaction?.[index];if(!line)return;const id=line[0]==='エクス'?'ex':'bird';this.companions.say(id,line[1],'c-reaction',this.cfg.fallHoverSeconds+(count===2?this.cfg.answerCamera.holdSeconds:0));this.record('C-fall-line',{speaker:line[0],text:line[1]})};
  const camera=this.renderer.cameraDirector,stage=(name)=>{if(this.fall)this.fall.stage=name;this.record('C-fall-stage',{stage:name,first})};
  camera.play('C-fall',[
   camera.hold(this.cfg.fallPressSeconds,{label:'C-plate-press',onStart:()=>stage('press')}),
   ...this.answerFocusSteps(framing,()=>{stage('suspense');if(count===2){react(0);react(1)}}),
   camera.hold(this.cfg.fallHoverSeconds,{label:'C-hover-look',onStart:()=>{stage('hover');this.onMemoryFailureBlack();this.fall.black=true;camera.shake(this.cfg.answerCamera.blackShake);this.sound.play('quiz-wrong');this.companions.facePair();this.record('C-fall-look',{actors:['ex','bird'].map(id=>({id,x:this.actor(id).x,y:this.actor(id).y,dir:this.actor(id).dir}))})}}),
   camera.hold(this.cfg.airPanicSeconds,{label:'C-air-panic',onStart:()=>{stage('panic');this.fall.airElapsed=0;if(count!==2)react(0)},onUpdate:t=>{this.fall.airElapsed=t*this.cfg.airPanicSeconds;if(count!==2&&t>=.35&&!this.fall.birdReacted){this.fall.birdReacted=true;react(1)}}}),
   camera.hold(this.cfg.fallCrySeconds,{label:'C-cry-before-fall',onStart:()=>{stage('cry');this.companions.bubbles.clear();this.show(this.card(cry.map(([name,text])=>'<div class="speaker">'+name+'</div><p class="dialogue-text">'+text+'</p>').join('')));this.state().phase='c-fall';for(const [speaker,text]of cry)this.record('C-fall-line',{speaker,text})},onUpdate:t=>{this.fall.airElapsed=this.cfg.airPanicSeconds+t*this.cfg.fallCrySeconds}}),
   camera.hold(this.cfg.fallSeconds,{label:'C-fall',onStart:()=>{stage('drop');this.sound.play('fall')},onUpdate:t=>{if(this.fall)this.fall.elapsed=t*this.cfg.fallSeconds}}),
   camera.shade(1,this.cfg.fallBlackSeconds,{label:'C-fall-dark',onEnd:()=>{this.close();this.respawnThird();if(this.fall)this.fall.returned=true;this.save()}}),
   camera.place(()=>this.answerHome(),1,.1,{label:'C-fall-return'}),camera.shade(0,this.cfg.fallBlackSeconds,{label:'C-fall-reveal',restoreFollow:true})
  ],()=>this.finishFall());return true;
 }
 failureHint(done){
  const reason=this.saved.memoryFailureReasons;
  if(!reason){done();return}
  const lines=[];
  if(reason.actor)lines.push(['SYSTEM',this.lines.memoryWrongActor]);
  if(reason.plate)lines.push(['SYSTEM',this.lines.memoryWrongPlate]);
  this.talk(lines,()=>{delete this.saved.memoryFailureReasons;this.save(false);done()});
 }
 finishFall(){const d=this.saved,first=d.pendingFall?.first;this.fall=null;d.pendingFall=null;if(d.thirdFallPendingLeader&&!d.thirdFallSceneDone){const id=d.thirdFallPendingLeader;this.dialogue(id==='ex'?'fallThirdAfterEx':'fallThirdAfterBird',()=>{d.thirdFallSceneDone=true;d.thirdFallPendingLeader=null;this.failureHint(()=>this.normal())});return}if((first||d.firstWrongDone)&&!d.realizationDone){this.dialogue('realization',()=>{d.realizationDone=true;this.failureHint(()=>this.normal())});return}this.failureHint(()=>this.normal())}
 respawnThird(){const s=this.state();for(const id of ['bird','ex'])Object.assign(this.actor(id),this.cfg.returnStands[id],{dir:3,moving:false});this.leader('bird','C-return-third');s.chosen=null;s.step=null;this.saved.room=3;this.resetRoomTracking();this.resetMemoryAfterFall();this.companions.setHeld(false);this.assigned=null;this.npc=null;this.splitActive=false;this.pressed.clear();this.plateVisual.clear();this.restoreLatchedPlates();this.updateBlocks();this.resetTrail();this.renderer.cameraSnap=true}
 afterFinalGate(){this.companions.setHeld(false);this.assigned=null;this.npc=null;this.motion=null;this.splitActive=false;this.splitStory=null;this.sequence=null;this.memoryActive=false;this.memoryStage=null;this.resetMemoryConfirmation();this.completionStanceHeld=false;this.state().step=null;this.state().autoPath=[];if(this.saved.successSceneDone){this.normal();return}this.dialogue('correct',()=>this.dialogue('memoryComplete',()=>{this.saved.successSceneDone=true;this.normal()}))}
 gateOpened(){if(this.active()&&this.saved.solved)this.afterFinalGate()}
 events(){
  if(!this.active())return false;const d=this.saved,s=this.state();if(s.phase!=='explore')return true;let room=this.playerRoom(s.leader);
  if(this.splitActive&&!d.reunionDone&&this.roomAt(s.leader)>=3)room=2;
  if(room!==d.room){d.room=room;this.save();this.record('C-room-enter',{room})}
  if(room===1&&!d.tutorialDone&&this.cfg.switches.some(p=>p.room===1&&Math.hypot(p.stand.x-s.leader.x,p.stand.y-s.leader.y)<330)){this.dialogue('tutorial',()=>{d.tutorialDone=true;this.normal()});return true}
  if(d.room1Open&&!d.splitPlanDone&&!d.room2Open){this.prepareSplit();return true}
  this.recordRouteArrivals();
  if(d.room2Open&&d.routeOrder.length===2&&!d.reunionDone&&this.roomAt(this.actor('ex'))===3&&this.roomAt(this.actor('bird'))===3){this.startReunion();return true}
  if(room===3&&d.reunionDone&&!d.hintSceneDone&&!this.sequence){this.beginHints();return true}
  if(room===4&&d.phaseOneSolved&&!d.solved&&!this.memoryActive){this.beginMemory();return true}
  if(room===4&&d.hintSceneDone&&!d.firstWrongDone){this.beginForced();return true}
  const atExit=s.gateOpen&&this.E.contains(this.map().exit.triggerWorld,s.leader.x,s.leader.y);if(!atExit)this.exitConsumed=false;
  if(atExit&&!this.exitConsumed){
   if(this.canExit){if(!this.canExit(()=>this.E.contains(this.map().exit.triggerWorld,s.leader.x,s.leader.y)))return true}
   else if(this.companions.blocksParty()||this.partyRejoining()){this.companions.blockExit(true);return true}
   this.exitConsumed=true;d.clearDone=true;this.save();this.complete();
  }
  return true;
 }
 postFrame(dt){
  if(!this.active()||this.state().phase==='info')return;this.updatePlates(dt);if(this.state().phase!=='explore')return;this.events();if(this.state().phase!=='explore')return;const d=this.saved,occupants=this.occupants(),pair=occupants.length===2&&occupants[0].plate.id!==occupants[1].plate.id;
  if(d.room===1&&!d.room1Open&&pair){this.alignPlatePair(occupants,()=>this.openGroup(1));return}
  if(this.splitActive){this.activateCrossPlates();this.recordRouteArrivals();}

  if(d.room===4&&d.firstWrongDone&&!d.phaseOneSolved&&!d.solved&&pair)this.resolveFirstAnswer(occupants);

 }
 update(dt){
  if(!this.active())return false;const s=this.state();if(document.hidden||s.phase==='info')return false;this.clock+=dt;this.tickUpgradeVisuals(dt);this.tickCrossGates(dt);
  if(this.suspendsCompanions()){this.companions.clock+=dt;for(const[id,b]of this.companions.bubbles)if(this.companions.clock>=b.until)this.companions.bubbles.delete(id)}this.tickSequence();
  if(this.renderer.cameraDirector.active)return false;if(this.tickMemory(dt))return true;
  if(this.motion){this.tickMotion(dt);return true}if(this.roomGate){this.tickGates(dt);return true}
  if(s.phase==='explore'){
   if(this.assigned&&!this.assigned.arrived){if(this.advanceActor(this.assigned,dt,false)){this.assigned.arrived=true;this.companions.setHeld(true)}}
   if(this.npc&&!this.npc.arrived&&s.leader.id!==this.npc.id&&this.advanceActor(this.npc,dt,true)){this.E.animate(this.actor(this.npc.id),0,false,this.data.characters);if(this.npc.nextTarget)this.npc={id:this.npc.id,target:this.npc.nextTarget};else{this.npc.arrived=true;this.npc.arrivedAt=this.clock}}
   this.tickSplitWaiting();this.tickSplitStory();this.tickWaitingLook(dt);
   if(this.clock-this.lastSave>2){this.lastSave=this.clock;this.save()}
  }return false;
 }
 interactionTarget(){if(!this.active()||this.state().phase!=='explore'||this.motion)return null;const s=this.state(),d=this.saved;const special=this.upgradeInteraction();if(special)return special;if(this.memoryActive)return null;if(this.splitActive||this.sequence)return null;if(d.room===3&&d.hintSceneDone&&this.E.contains(this.cfg.hintInteraction,s.leader.x,s.leader.y))return {id:'C-hints',type:'cooperation',kind:'object',priority:85,distance:0,action:'hint'};
  if(![1,4].includes(d.room)||d.room===1&&d.room1Open||d.room===4&&d.solved)return null;
  const plate=this.cfg.switches.filter(p=>p.room===d.room&&Math.hypot(p.stand.x-s.leader.x,p.stand.y-s.leader.y)<=this.cfg.switchInteractionDistance&&this.E.segmentAllowed(this.map(),s.leader,p.stand,s.leader.id,s.gateOpen)).sort((a,b)=>Math.hypot(a.stand.x-s.leader.x,a.stand.y-s.leader.y)-Math.hypot(b.stand.x-s.leader.x,b.stand.y-s.leader.y))[0];
  if(plate)return {id:'C-switch-'+plate.id,type:'cooperation',kind:'object',priority:85,distance:0,plate,action:'switch'};if(d.room===4&&!d.phaseOneSolved&&Math.hypot(s.leader.x-s.follower.x,s.leader.y-s.follower.y)<=this.cfg.switchInteractionDistance)return {id:'C-partner-command',type:'cooperation',kind:'dialogue',priority:85,distance:0,action:'switch'};return null;
 }
 interact(target){if(target.action==='memoryConfirm')return this.requestMemoryConfirmation(true);if(this.memoryActive)return false;if(target.action==='hintChest')return this.treasures.open(target.chest);if(target.action==='hint'){this.talk([['',this.lines.investigate]],()=>{this.state().phase='explore';this.clearInput()});return true}if(this.companions.detached){this.companions.blockExit();return true}const s=this.state();s.phase='c-command';this.clearInput();this.show(this.card('<p class="dialogue-text">'+this.lines.holdChoice+'？</p><div class="options"><button id="coopHold">'+this.lines.holdChoice+'</button><button id="coopRelease">'+this.lines.releaseChoice+'</button><button id="coopCancel">'+this.lines.cancelChoice+'</button></div>'));
  document.getElementById('coopHold').onclick=()=>{this.companions.setHeld(false);this.assigned={id:s.follower.id,target:target.plate?.stand||{x:s.follower.x,y:s.follower.y},plate:target.plate?.id||null};this.close();s.phase='explore';this.clearInput();this.save()};
  document.getElementById('coopRelease').onclick=()=>{this.assigned=null;this.companions.setHeld(false);this.close();this.normal()};document.getElementById('coopCancel').onclick=()=>{this.close();s.phase='explore';this.clearInput()};return true;
 }
 drawPlate(c,p){
  if(p.surfacePolygon){this.drawInsetPlate(c,p);return}
  const art=p.bounds,b=p.surfaceBounds||art,t=this.depression(p.id),sink=t*this.cfg.plateSinkPixels,black=this.fall?.black&&this.fall.plates.includes(p.id);
  c.save();if(p.surfaceBounds)this.renderer.worldImage(c,this.renderer.images['prop-C-C-'+p.id],art);this.drawPlateGlow(c,p);c.fillStyle='rgba(13,16,18,'+(t*.95)+')';c.fillRect(b.x+4,b.y+4,b.width-8,b.height-8);
  c.beginPath();c.rect(b.x,b.y,b.width,b.height);c.clip();
  if(black){c.fillStyle='#070c12';c.fillRect(b.x+4,b.y+4,b.width-8,b.height-8)}else{c.save();c.translate(0,sink);this.renderer.worldImage(c,this.renderer.images['prop-C-C-'+p.id],art);c.restore();if(t>0){c.fillStyle='rgba(6,10,13,'+(t*.75)+')';c.fillRect(b.x+7,b.y+5,b.width-14,Math.max(1,sink*.55));c.fillRect(b.x+5,b.y+5,6,b.height-10);c.strokeStyle='rgba(207,191,150,'+(t*.65)+')';c.lineWidth=4;c.beginPath();c.moveTo(b.x+5,b.y+b.height-3);c.lineTo(b.x+b.width-5,b.y+b.height-3);c.stroke()}}c.restore();
 }
 drawInsetPlate(c,p){
  const points=p.surfacePolygon,t=this.depression(p.id),sink=t*this.cfg.plateSinkPixels,x=points.reduce((n,q)=>n+q.x,0)/points.length,y=points.reduce((n,q)=>n+q.y,0)/points.length,top=Math.min(...points.map(q=>q.y)),bottom=Math.max(...points.map(q=>q.y));
  const shape=()=>{c.beginPath();c.moveTo(points[0].x,points[0].y);for(const q of points.slice(1))c.lineTo(q.x,q.y);c.closePath()};
  this.renderer.worldImage(c,this.renderer.images['prop-C-C-'+p.id],p.bounds);if(t<=0)return;
  c.save();shape();c.clip();const wall=c.createLinearGradient(0,top,0,bottom);wall.addColorStop(0,'#181713');wall.addColorStop(.45,'#38352d');wall.addColorStop(1,'#514c40');c.fillStyle=wall;c.fillRect(p.bounds.x,p.bounds.y,p.bounds.width,p.bounds.height);
  c.save();c.translate(x,y+sink);c.scale(1-.045*t,1-.035*t);c.translate(-x,-y);shape();c.clip();this.renderer.worldImage(c,this.renderer.images['prop-C-C-'+p.id],p.bounds);c.restore();
  const shadow=c.createLinearGradient(0,top,0,top+sink+12);shadow.addColorStop(0,'rgba(0,0,0,'+(.62*t)+')');shadow.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=shadow;c.fillRect(p.bounds.x,top,p.bounds.width,sink+12);c.restore();
  c.save();shape();c.strokeStyle='rgba(18,17,14,'+(.72*t)+')';c.lineWidth=3+3*t;c.stroke();c.beginPath();c.moveTo(points[2].x,points[2].y);c.lineTo(points[3].x,points[3].y);c.strokeStyle='rgba(211,195,155,'+(.42*t)+')';c.lineWidth=2;c.stroke();c.restore();
 }
 drawFloor(c){if(!this.active())return;const d=this.saved;for(const p of this.cfg.switches)this.drawPlate(c,p);
  if(d.room!==3)return;for(let i=0;i<this.cfg.hintRows.length;i++){const row=this.cfg.hintRows[i],alpha=d.hintsShown?1:this.hintElapsed==null?0:Math.max(0,Math.min(1,(this.hintElapsed-this.cfg.hintRowStarts[i])/this.cfg.hintFadeSeconds));if(!alpha)continue;c.save();c.globalAlpha=alpha;c.beginPath();c.rect(row.x||0,row.y,row.width||2700,row.height);c.clip();for(const j of row.images)this.renderer.worldImage(c,this.renderer.images['prop-C-C-hint-'+j]);c.restore()}
 }
 objects(){if(!this.active())return [];return this.cfg.gates.map(g=>({kind:'c-gate',gate:g,bounds:g.imageBounds,x:g.imageBounds.x,y:g.imageBounds.y,depth:g.imageBounds.y+g.imageBounds.height}))}
 drawObject(c,o){const g=o.gate,open=g.group===1?this.saved.room1Open:this.saved.crossGates[g.id.endsWith('left')?'left':'right'],t=g.group===2?(this.crossAnimations.get(g.id)?.progress??(open?1:0)):open?1:this.roomGate?.group===g.group?this.roomGate.elapsed/this.cfg.gateSeconds:0;if(t>=1)return;const b=g.imageBounds;c.save();c.beginPath();c.rect(b.x,b.y,b.width,b.height);c.clip();this.renderer.worldImage(c,this.renderer.images['prop-C-C-gate-'+g.id],b,-g.risePixels*t);c.restore()}
 actorVisual(p){if(!this.active())return null;const plate=this.cfg.switches.find(q=>this.E.contains(q.trigger,p.x,p.y)),sink=plate?this.depression(plate.id)*this.cfg.plateSinkPixels:0,f=this.fall;if(f&&!f.returned){const t=f.stage==='drop'?Math.min(1,f.elapsed/this.cfg.fallSeconds):0;return {normalSprite:true,...(['panic','cry'].includes(f.stage)?{frame:this.data.characters.animation.walkCycle[Math.floor((f.airElapsed||0)*1000*this.cfg.airPanicSpeed/this.data.characters.animation.frameMs)%this.data.characters.animation.walkCycle.length]}:{}),alpha:f.stage==='drop'?1-Math.max(0,(t-.45)/.55):1,drop:(f.black?0:sink)+(f.stage==='drop'?this.cfg.fallDistanceWorld*t*t:['hover','panic','cry'].includes(f.stage)?-3:0)}}return {alpha:1,drop:sink}}

 drawNorthMask(c,v,b){
  const opening=this.roomGate?.group===2?Math.min(1,this.roomGate.elapsed):0;
  const light=this.saved.room===2?(this.saved.room2Open?1:opening):0;
  const height=Math.max(0,b.y-v.y);
  if(!light||!height){c.fillRect(v.x,v.y,v.width,height);return}
  const room=this.cfg.rooms.find(r=>r.id===3).bounds;
  const top=Math.max(v.y,Math.min(b.y,room.y));
  c.fillRect(v.x,v.y,v.width,top-v.y);
  c.save();c.globalAlpha*=1-light;c.fillRect(v.x,top,v.width,b.y-top);c.restore();
 }
 drawRoomMask(c){if(!this.active())return;const b=this.roomBounds(),r=this.renderer,scale=r.viewScale||1,v={x:r.camera.x,y:r.camera.y,width:r.canvas.width/scale,height:r.canvas.height/scale},right=b.x+b.width,bottom=b.y+b.height;c.save();c.fillStyle='#000000';this.drawNorthMask(c,v,b);c.fillRect(v.x,Math.max(v.y,bottom),v.width,Math.max(0,v.y+v.height-bottom));c.fillRect(v.x,b.y,Math.max(0,b.x-v.x),b.height);c.fillRect(right,b.y,Math.max(0,v.x+v.width-right),b.height);c.restore()}
 drawDebug(c){if(!this.active())return;c.save();c.lineWidth=4;c.font='32px monospace';c.textAlign='center';for(const p of this.cfg.switches){c.strokeStyle='#ffe585';c.strokeRect(p.trigger.x,p.trigger.y,p.trigger.width,p.trigger.height);c.fillStyle='#ffe585';c.fillText(p.id,p.stand.x,p.trigger.y-10)}for(const g of this.cfg.gates){const b=g.worldBounds;c.strokeStyle=(g.group===1?this.saved.room1Open:this.saved.crossGates[g.id.endsWith('left')?'left':'right'])?'#8d969a':'#ff7777';c.strokeRect(b.x,b.y,b.width,b.height)}const r=this.roomBounds();c.strokeStyle='#76cfff';c.strokeRect(r.x,r.y,r.width,r.height);c.restore()}
 snapshot(){return {...structuredClone(this.saved),independent:this.independent(),waiting:this.assigned?.plate||null,motion:this.motion?.moves.map(m=>({id:m.id,target:m.target,remaining:m.route?.slice(m.index)}))||null,npc:this.npc?{id:this.npc.id,target:this.npc.target,nextTarget:this.npc.nextTarget||null,arrived:!!this.npc.arrived}:null,memoryStage:this.memoryStage||null,darkBlend:this.darkBlend||0,flash:this.memoryFlash||null,hintElapsed:this.hintElapsed??null,plateDepression:Object.fromEntries(this.cfg.switches.map(p=>[p.id,this.depression(p.id)])),fall:this.fall?{stage:this.fall.stage,black:this.fall.black,elapsed:this.fall.elapsed,returned:!!this.fall.returned}:null}}
};
