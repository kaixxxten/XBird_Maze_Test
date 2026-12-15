/* D story owns its scripted actors and persists every milestone. Artwork is read-only. */
window.XBDungeonD=class {
 constructor(api){Object.assign(this,api);this.cfg=this.data.dungeonD;this.lines=this.data.dungeonDialogue;this.clock=0;this.fadeStarted=new Map();this.started=null;this.motion=null;this.saveClock=0;this.previous=null;this.lastFailure=null;this.pendingAction=null;this.renderer.dungeon=this;this.renderer.fog.dynamicSettings=id=>id==='D'?this.fogSettings():null;addEventListener('pagehide',()=>{if(this.active())this.save()});this.store.commit()}
 get saved(){return this.store.value.worldProgress.dungeonD}
 get camera(){return this.renderer.cameraDirector}
 get shots(){return this.data.camera.regions.D}
 cue(kind){if(!this.camera.skipping)this.sound.play(kind)}
 active(){return this.map()?.id==='D'}
 solo(){return this.active()&&this.saved.trapTriggered&&!this.saved.rescued}
 locksLeader(){return this.active()&&(this.solo()||!['dormant','exploring','rescued'].includes(this.saved.stage))}
 suspendsCompanions(){return this.active()&&(this.solo()||!['dormant','exploring','rescued'].includes(this.saved.stage))}
 shouldResume(){return this.saved.location==='D'}
 actor(id){const s=this.state();return [s.leader,s.follower].find(p=>p.id===id)}
 capture(){if(!this.active()||this.camera.active)return;const s=this.state();this.saved.checkpoint={leader:s.leader.id,actors:[s.leader,s.follower].map(p=>({id:p.id,x:p.x,y:p.y,dir:p.dir}))}}
 save(capture=true){if(capture)this.capture();this.store.saveDungeon(this.saved)}
 setStage(stage){this.state().step=null;this.saved.stage=stage;this.started=null;this.motion=null;this.state().phase='d-script';this.clearInput();this.save()}
 updateBlocks(){const m=this.data.regions.D,closed=this.saved.trapOpen<1-1e-6&&this.saved.trapTriggered;if(closed!==this.blockClosed||!m.dynamicBlocks){m.dynamicBlocks=closed?[this.cfg.trapGate.worldBounds]:[];this.blockClosed=closed}this.state().partyMode=this.solo()?'solo':'party'}
 onEnter(id,{resume=false}={}){
  this.started=null;this.motion=null;this.previous=null;this.saveClock=0;this.captiveLook=null;this.watchLook=null;if(id!=='D')return;
  const d=this.saved,s=this.state(),checkpoint=d.checkpoint;
  if((resume||this.solo()||!['dormant','exploring','rescued'].includes(d.stage))&&checkpoint){
   for(const p of checkpoint.actors||[]){const actor=this.actor(p.id);if(actor&&Number.isFinite(p.x)&&Number.isFinite(p.y))Object.assign(actor,{x:p.x,y:p.y,dir:p.dir,moving:false,animationMs:0})}
   this.leader(this.solo()&&d.soloStarted?'ex':checkpoint.leader,'D-resume');
  }
  if(this.solo()&&d.soloStarted&&!d.captiveLayoutVersion&&Math.hypot(this.actor('bird').x-this.cfg.captiveBirdWorld.x,this.actor('bird').y-this.cfg.captiveBirdWorld.y)>1)this.repositionCaptive=true;
  if(!resume&&!this.solo()&&['dormant','exploring','rescued'].includes(d.stage))for(const actor of [s.leader,s.follower])actor.dir=this.map().spawnDirection;
  d.location='D';s.chosen=this.solo()?'ex':null;this.updateBlocks();
  if(!this.solo())this.resetTrail();else{this.actor('bird').moving=false;this.actor('bird').frame=this.data.characters.characters.bird.idleFrame}
  if(!['dormant','exploring','rescued','torch-search','solo-hint','return'].includes(d.stage))s.phase='d-script';
  if(this.solo()&&d.pending?.key==='questionBlocked')d.pending=null;
  if(d.pending&&['dormant','exploring','rescued','torch-search','solo-hint','return'].includes(d.stage))this.resumeMessage=true;
  this.renderer.cameraSnap=true;this.companions.sceneReset();this.save();
 }
 onLeave(){if(!this.active())return;this.capture();this.saved.location='HUB';this.save(false)}
 onNewRun(){this.started=null;this.motion=null;this.previous=null;this.fadeStarted.clear();this.litStarted?.clear();this.camera.cancel(true);this.repositionCaptive=false;this.blockClosed=false;this.captiveLook=null;this.watchLook=null;this.data.regions.D.dynamicBlocks=[]}
 canLeave(){return !this.active()||!this.solo()}
 film(name,steps,done){this.state().phase='d-camera';this.stop();this.clearInput();if(!this.camera.play('D-'+name,steps,done))throw Error('Camera event already active');}
 statueFilm(){
  const d=this.saved,c=this.camera,p=this.shots.statue;if(d.statueCameraDone){this.setStage('statue-dialogue');return}
  this.film('statue',[
   c.letterbox(p.letterboxFraction,p.actorHoldSeconds,{label:'statue-actors-hold'}),
   c.shade(1,p.fadeOutSeconds,{label:'statue-fade-out'}),
   c.place(p.bottom,p.baseZoom,p.blackoutSeconds,{label:'statue-base-black',maximumZoom:p.maximumZoom,onStart:()=>{c.light={follow:true,radius:p.lightRadius,clarity:p.lightClarity}}}),
   c.shade(0,p.fadeInSeconds,{label:'statue-base-fade-in'}),
   c.hold(p.baseHoldSeconds,{label:'statue-base-hold'}),
   c.focus(p.face,p.faceZoom,p.riseSeconds,{label:'statue-face',easing:p.riseEasing||'smooth'}),c.hold(p.holdSeconds,{label:'statue-face-hold'}),
   c.shade(1,p.returnFadeOutSeconds,{label:'statue-return-fade-out'}),
   c.place(()=>c.home(),1,p.returnBlackoutSeconds,{label:'statue-return-black',onStart:()=>{c.light=null}}),
   c.shade(0,p.returnFadeInSeconds,{label:'statue-return',barsTo:0,restoreFollow:true})
  ],()=>{d.statueCameraDone=true;this.setStage('statue-dialogue')});
 }
 ignite(id){const d=this.saved;if(d.litTorches.includes(id)||d.extinguishedTorches.includes(id))return;d.litTorches.push(id);this.litStarted??=new Map();this.litStarted.set(id,this.clock);this.cue('flame-ignite');this.save(false);this.record('D-flame-lit',{id})}
 trapFilm(){
  const d=this.saved,c=this.camera,p=this.shots.trap,i=this.shots.ignition,steps=[];
  if(!d.trapTriggered){steps.push(c.softFocus(p.focus,p.zoom,p.panSeconds,{label:'trap-focus',onStart:()=>{c.light={...p.focus,radius:p.lightRadius,clarity:p.lightClarity}}}));
  let from=d.trapOpen;
  steps.push(c.hold(this.cfg.gateFallSeconds,{label:'trap-fall',onStart:()=>{from=d.trapOpen},onUpdate:t=>{d.trapOpen=from*(1-t)},onEnd:()=>{d.trapOpen=0;d.trapTriggered=true;d.fogElapsed=0;this.updateBlocks();this.cue('gate-fall');c.shake({...p.impactShake,id:'trap-impact'});this.record('D-trap-closed')}}));
  steps.push(c.hold(p.impactHoldSeconds,{label:'trap-impact-hold'}),c.zoomOut(1,this.cfg.fog.transitionSeconds,{label:'mechanism-and-fog',onStart:()=>{c.shake({...p.rumble,id:'mechanism'})},onEnd:()=>{d.fogElapsed=this.cfg.fog.transitionSeconds}}));
  }else if(d.fogElapsed<this.cfg.fog.transitionSeconds)steps.push(c.hold(this.cfg.fog.transitionSeconds-d.fogElapsed,{label:'resume-fog',onEnd:()=>{d.fogElapsed=this.cfg.fog.transitionSeconds}}));
  if(!d.ignitionDone)for(const id of i.order){const torch=this.cfg.blueTorches.find(t=>t.id===id),q={...i,...i.torches?.[id]};if(d.extinguishedTorches.includes(id)||d.litTorches.includes(id))continue;steps.push(c.softFocus(torch,q.zoom,q.transitionSeconds,{transition:'dark',label:'blue-'+id+'-focus',onStart:()=>{c.light={follow:true,radius:i.lightRadius,clarity:i.lightClarity}}}),c.hold(q.holdSeconds,{label:'blue-'+id+'-ignite',onStart:()=>this.ignite(id)}))}
  steps.push(c.softReturn(i.returnSeconds,{transition:'dark',label:'trap-return',onStart:()=>{c.light=null}}));
  this.film('trap-and-flames',steps,()=>{d.ignitionDone=true;this.setStage('trap-dialogue')});
 }
 noticeFocus(){const p=this.shots.notice,r=this.renderer,base=r.canvas.width/(r.map.render.fullView?r.map.worldWidth:r.logicalWidth),h=r.canvas.height/(base*p.zoom),css=r.canvas.getBoundingClientRect().height;return {x:p.focus.x,y:Math.min(p.focus.y,this.cfg.statue.exclamationWorld.y+h/2-p.minimumMarkerAnchorPixels*h/css)}}
 noticeFilm(){const d=this.saved,c=this.camera,p=this.shots.notice;if(d.noticeCameraDone){this.setStage('solo-hint');return}
  this.film('statue-notice',[c.softFocus(()=>this.noticeFocus(),p.zoom,p.panSeconds,{maximumZoom:p.maximumZoom,transition:p.transition,label:'statue-notice',onStart:()=>{c.light={...this.cfg.statue.exclamationWorld,radius:p.lightRadius,clarity:p.lightClarity}}}),c.hold(p.holdSeconds,{label:'notice-hold',onStart:()=>this.ping()}),c.softReturn(p.returnSeconds,{transition:p.transition,label:'notice-return',onStart:()=>{c.light=null}})],()=>{d.noticeCameraDone=true;this.setStage('solo-hint')});
 }
 rescueGateFilm(){if(this.saved.trapOpen===1){this.setStage('return');return}const d=this.saved,c=this.camera,p=this.shots.rescueGate,duration=this.cfg.trapGate.animationSeconds;let from=d.trapOpen;
  this.film('rescue-gate',[c.softFocus(p.focus,p.zoom,p.panSeconds,{label:'rescue-gate-focus',onStart:()=>{c.light={...p.focus,radius:p.lightRadius,clarity:p.lightClarity}}}),c.hold(duration,{label:'rescue-gate-rise',onStart:()=>{from=d.trapOpen;this.cue('gate-rise');XBGateCamera.rise(c)},onUpdate:t=>{d.trapOpen=from+(1-from)*t},onEnd:()=>{d.trapOpen=1;c.stopShake('gate-rise');this.extinguish(d.trueTorch);this.updateBlocks();this.record('D-trap-open')}}),c.hold(p.holdSeconds,{label:'rescue-gate-hold'}),c.softReturn(p.returnSeconds,{label:'rescue-gate-return',onStart:()=>{c.light=null}})],()=>this.setStage('return'));
 }
 openExitCinematic(resume='explore'){if(this.state().gateOpen||this.state().gateOpening||this.saved.stage==='exit-camera')return false;this.saved.exitResume=resume;this.setStage('exit-camera');return true}
 exitFilm(){const d=this.saved,c=this.camera,p=this.shots.exitGate,g=this.map().gate,b=g.imageBounds,duration=g.animationSeconds;if(this.state().gateOpen){d.exitCameraDone=true;this.setStage('rescued');return}
  this.film('exit-gate',XBGateCamera.steps({camera:c,config:p,focus:{x:b.x+b.width/2,y:b.y+b.height/2},duration,cue:k=>this.cue(k),start:()=>this.startGateOpening(d.exitResume||'explore',true),update:t=>{if(this.state().gateOpening)this.state().gateOpening.elapsed=t*duration},open:()=>this.completeGateOpening()}),()=>{d.exitCameraDone=true;this.setStage('rescued')});
 }
 fogSettings(){const f=this.cfg.fog,d=this.saved,t=d.trapTriggered?Math.min(1,d.fogElapsed/f.transitionSeconds):0;return {...f,opacity:f.initialOpacity+(f.afterTrapOpacity-f.initialOpacity)*t}}
 stop(){for(const p of [this.state().leader,this.state().follower])this.E.animate(p,0,false,this.data.characters)}
 face(id,target){const p=this.actor(id),dx=target.x-p.x,dy=target.y-p.y;p.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3)}
 dialogue(key,done,variant=null){
  const prior=this.saved.pending,offset=prior?.key===key?Math.min(prior.index||0,(Array.isArray(this.lines[key])?this.lines[key].length:1)-1):0;
  let lines=key==='fake'?[this.lines.fake[variant??prior?.variant??0]]:typeof this.lines[key]==='string'?[['SYSTEM',this.lines[key]]]:this.lines[key];
  this.saved.pending={key,index:offset,variant};this.save();
  this.talk(lines.slice(offset),()=>{this.saved.pending=null;this.save();done()},{onLine:i=>{if(this.saved.pending){this.saved.pending.index=offset+i;this.save()}}});
 }
 stageActor(id,target){const p=this.actor(id),m=this.map(),r=this.cfg.staging,base=this.cfg.statue.bounds;let via=[];
  if(p.y<base.y+base.height+80){const aisle=p.x>base.x+base.width/2?r.rightAisle:r.leftAisle;via=[{x:aisle,y:p.y},{x:aisle,y:r.frontY}].filter(q=>['ex','bird'].every(id=>this.E.allowed(m,q.x,q.y,id,this.state().gateOpen)))}
  return {id,target,waypoints:[...via,target],statueStaging:true};
 }
 stagingSpecs(birdOnly=false){
  const bird=this.actor('bird'),ex=this.actor('ex'),r=this.cfg.staging,near=(actor,target)=>Math.hypot(actor.x-target.x,actor.y-target.y)<this.E.partyGap(this.map(),bird,ex)+1;
  if(!near(ex,r.bird))return [this.stageActor('bird',r.bird),...(birdOnly?[]:[this.stageActor('ex',r.ex)])];
  const specs=[];if(near(bird,r.ex)){const parking=r.parking.find(p=>this.E.allowed(this.map(),p.x,p.y,'bird',this.state().gateOpen)&&this.E.partySeparated(this.map(),{id:'bird',...p},ex)&&this.E.worldRoute(this.map(),bird,[p],this.state().gateOpen,['bird'],{avoidActors:[ex]}).length);if(!parking)throw Error('D staging has no safe temporary stand');specs.push(this.stageActor('bird',parking))}
  specs.push(this.stageActor('ex',r.ex),this.stageActor('bird',r.bird));return specs;
 }
 finishStaging(next='statue-camera'){
  for(const id of ['bird','ex'])if(Math.hypot(this.actor(id).x-this.cfg.staging[id].x,this.actor(id).y-this.cfg.staging[id].y)>1e-5)throw Error('D '+id+' has not reached statue-front stand');
  this.resetTrail();this.face('bird',this.cfg.staging.lookAt);this.face('ex',this.cfg.staging.lookAt);this.record('D-staging-ready',{bird:{...this.actor('bird')},ex:{...this.actor('ex')}});this.setStage(next);
 }
 chestFacing(){const b=this.treasures.chests(this.data.regions.D).find(c=>c.requiresRescue).bounds;return {x:b.x+b.width/2,y:b.y+b.height*.8}}
 walkActors(specs,done){
  this.motion={moves:specs.map(spec=>({...spec,route:[],index:0,planned:false})),done};this.state().phase='d-script';this.stop();this.record('D-motion-start',{stage:this.saved.stage,targets:specs.map(x=>({id:x.id,target:x.target}))});
 }
 move(dt){let left=dt,guard=0;while(this.motion&&left>1e-8&&guard++<300){const move=this.motion.moves[0];if(!move){const done=this.motion.done;this.motion=null;this.stop();done();return}
  const p=this.actor(move.id),other=this.actor(move.id==='bird'?'ex':'bird');
  if(!move.planned){if(Math.hypot(p.x-move.target.x,p.y-move.target.y)<1e-5){this.motion.moves.shift();continue}const goals=(move.statueStaging?this.stageActor(move.id,move.target).waypoints:move.waypoints||[move.target]).filter((q,i,list)=>i===list.length-1||this.E.partySeparated(this.map(),{id:p.id,...q},other));move.route=this.E.worldRoute(this.map(),p,goals,this.state().gateOpen,[p.id,other.id],{startDirection:p.dir,avoidActors:[other],preferShortRoutes:true});if(move.finalApproach&&move.route.length){const from=move.route.at(-1).world;if(![p.id,other.id].every(id=>this.E.segmentAllowed(this.map(),from,move.target,id,this.state().gateOpen)))throw Error('D final approach blocked');move.route.push({world:{...move.target}})}move.planned=true;if(!move.route.length){this.lastFailure='Unreachable '+move.id+' story target '+JSON.stringify(move.target);throw Error(this.lastFailure)}this.record('D-motion-route',{stage:this.saved.stage,id:p.id,target:move.target,points:move.route.length,mode:move.route.mode})}
  const to=move.route[move.index]?.world;if(!to){this.motion.moves.shift();continue}const dx=to.x-p.x,dy=to.y-p.y,dist=Math.hypot(dx,dy);if(dist<1e-7){move.index++;continue}
  const speed=this.map().tileSize/this.map().movement.stepSeconds,used=Math.min(left,dist/speed),fraction=used*speed/dist,next={x:p.x+dx*fraction,y:p.y+dy*fraction};
  if(!this.E.segmentAllowed(this.map(),p,next,p.id,this.state().gateOpen)){this.lastFailure='D script collision '+this.saved.stage;throw Error(this.lastFailure)}
  for(const other of [this.state().leader,this.state().follower])if(other.id!==p.id)this.E.animate(other,used,false,this.data.characters);
  p.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);this.partyMove(p,next,used,{fixedPartner:true});if(this.saved.stage==='bird-to-chest')this.watchBird();this.E.animate(p,used,Math.hypot(p.x-to.x,p.y-to.y)>1e-7,this.data.characters);left-=used;if(Math.hypot(p.x-to.x,p.y-to.y)<1e-6){p.x=to.x;p.y=to.y;move.index++;if(move.index>=move.route.length){this.E.animate(p,0,false,this.data.characters);this.motion.moves.shift()}}
 }}
 lookToward(id,target,look,force=false){
  const p=this.actor(id),dx=target.x-p.x,dy=target.y-p.y;if(Math.hypot(dx,dy)<1e-6||(!force&&this.clock<(look.readyAt||0)))return;
  const horizontal=p.dir===1||p.dir===2,h=this.cfg.actorFacing.axisHysteresis;let dir=p.dir;
  if(force||Math.abs(dx)>Math.abs(dy)*h||Math.abs(dy)>Math.abs(dx)*h)dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);
  else dir=horizontal?(dx>0?2:1):(dy>0?0:3);
  if(dir!==p.dir){p.dir=dir;look.readyAt=this.clock+this.cfg.actorFacing.minimumTurnSeconds;this.record('D-facing',{id,dir,stage:this.saved.stage})}
 }
 watchBird(force=false){this.watchLook??={};this.lookToward('ex',this.actor('bird'),this.watchLook,force)}
 captiveFacing(){
  if(!this.solo()||!this.saved.soloStarted){this.captiveLook=null;return}if(this.state().phase!=='explore')return;
  const cfg=this.cfg.captiveFacing,bird=this.actor('bird'),ex=this.actor('ex'),distance=Math.hypot(bird.x-ex.x,bird.y-ex.y),rand=range=>range[0]+Math.random()*(range[1]-range[0]);
  const look=this.captiveLook??={nextAt:this.clock+rand(cfg.turnSeconds),near:false};
  if(distance<=(look.near?cfg.nearReleaseRadius:cfg.nearRadius)){look.near=true;this.lookToward('bird',ex,look);return}
  if(look.near){look.near=false;look.nextAt=this.clock+rand(cfg.turnSeconds)}
  if(this.clock>=look.nextAt){const choices=[0,1,2,3].filter(dir=>dir!==bird.dir);bird.dir=choices[Math.floor(Math.random()*choices.length)];look.nextAt=this.clock+rand(Math.random()<cfg.longHoldChance?cfg.longHoldSeconds:cfg.turnSeconds);this.record('D-captive-look',{dir:bird.dir,nextIn:look.nextAt-this.clock})}
 }
 startStage(){
  const d=this.saved,s=this.state();this.started=d.stage;
  switch(d.stage){
   case 'recall-call':this.companions.sceneReset();for(const p of [s.leader,s.follower]){delete p.pose;delete p.poseTimeMs}this.leader('bird','D-statue-recall');this.walkActors(this.stagingSpecs(true),()=>{this.face('bird',this.cfg.staging.lookAt);this.dialogue('recallCall',()=>this.setStage('recall-walk'))});break;
   case 'recall-walk':this.walkActors([this.stageActor('ex',this.cfg.staging.ex)],()=>{this.finishStaging('recall-reply')});break;
   case 'recall-reply':this.face('ex',this.actor('bird'));this.dialogue('recallReply',()=>this.finishStaging());break;
   case 'staging':this.companions.sceneReset();this.leader('bird','D-statue');this.walkActors(this.stagingSpecs(),()=>this.finishStaging());break;
   case 'statue-camera':this.statueFilm();break;
   case 'statue-dialogue':this.dialogue('statue',()=>{d.plazaDone=true;this.setStage('discovery-dialogue')});break;
   case 'discovery-dialogue':this.face('bird',this.chestFacing());this.face('ex',this.cfg.captiveBirdWorld);this.dialogue('discovery',()=>this.setStage('bird-to-chest'));break;
   case 'bird-to-chest':this.watchLook={};this.watchBird(true);this.face('bird',this.chestFacing());this.walkActors([{id:'bird',target:this.cfg.captiveBirdWorld,waypoints:[this.cfg.captiveApproachWorld],finalApproach:true}],()=>{this.face('bird',this.chestFacing());this.watchBird(true);d.captiveLayoutVersion=2;this.setStage('ex-to-plate')});break;
   case 'ex-to-plate':this.walkActors([{id:'ex',target:this.cfg.pressurePlateWorld}],()=>{this.cue('plate');this.camera.shake({...this.shots.trap.plateShake,id:'plate'});d.animationElapsed=0;this.setStage('closing-trap')});break;
   case 'closing-trap':this.trapFilm();break;
   case 'trap-dialogue':this.face('bird',this.actor('ex'));this.face('ex',this.actor('bird'));this.dialogue('trapped',()=>{s.partyMode='solo';this.leader('ex','D-solo');s.chosen='ex';d.soloStarted=true;this.setStage('notice-camera');this.record('D-solo-start')});break;
   case 'notice-camera':this.noticeFilm();break;
   case 'hint-dialogue':this.dialogue('hint',()=>{d.hintRead=true;this.setStage('torch-search')});break;
   case 'fake-dialogue':this.dialogue('fake',()=>{this.extinguish(d.activeTorch||d.falseFound.at(-1));this.setStage('torch-search')},d.fakeDialogueIndex);break;
   case 'rescue-quiz':s.phase='d-rescue-quiz';this.show(this.questionCard(this.cfg.specialQuiz,true,'RESCUE'),'');d.quizElapsed=0;this.selectedSpecial=false;break;
   case 'exclaim':this.cue('flame-success');this.camera.shake({...this.shots.successShake,id:'quiz-success'});this.dialogue('exclaim',()=>{d.animationElapsed=0;this.setStage('opening-trap')});break;
   case 'opening-trap':this.rescueGateFilm();break;
   case 'exit-camera':this.exitFilm();break;
   case 'rescue-dialogue':this.captiveLook=null;this.face('ex',this.actor('bird'));this.face('bird',this.actor('ex'));this.dialogue('rescue',()=>{d.rescued=true;d.trapOpen=1;d.movedSinceRescue=0;this.updateBlocks();s.chosen=null;this.leader('bird','D-rescue');this.resetTrail();this.companions.sceneReset();this.setStage('rescued');this.record('D-rescue-complete')});break;
   case 'followup':this.dialogue('followup',()=>{d.followupDone=true;this.setStage('rescued')});break;
   case 'chest-note':this.showNote('87',()=>this.setStage('chest-normal'));break;
   case 'chest-normal':this.dialogue('normalChest',()=>this.finishChest());break;
   case 'chest-sushi':this.dialogue('sushiChest',()=>this.finishChest());break;
   case 'clear-dialogue':this.dialogue('clear',()=>{d.clearSceneDone=true;d.stage='rescued';this.started='rescued';this.save();this.complete();this.showClear()});break;
   default:if(s.phase==='d-script')s.phase='explore';this.updateBlocks();break;
  }
 }
 update(dt){if(!this.active())return false;this.clock+=dt;const d=this.saved,s=this.state();
  if(this.repositionCaptive){this.repositionCaptive=false;this.walkActors([{id:'bird',target:this.cfg.captiveBirdWorld}],()=>{d.captiveLayoutVersion=2;s.phase='explore';this.save()});this.record('D-captive-save-migration')}
  if(this.motion){this.move(dt);return true}
  if(d.trapTriggered&&d.fogElapsed<this.cfg.fog.transitionSeconds)d.fogElapsed=Math.min(this.cfg.fog.transitionSeconds,d.fogElapsed+dt);
  this.updateBlocks();if(this.resumeMessage){this.resumeMessage=false;this.started=d.stage;d.pending=null;s.phase='explore';this.save();return false}
  if(this.started!==d.stage)this.startStage();this.captiveFacing();
  if(this.motion){this.move(dt);return true}
  if(this.camera.active)return true;
  if(d.stage==='rescue-quiz'){
   d.quizElapsed=(d.quizElapsed||0)+dt;const pause=this.cfg.specialQuiz.presentation.readSeconds,total=pause+this.cfg.specialQuiz.presentation.answerSeconds;
   if(d.quizElapsed>=pause&&!this.selectedSpecial){this.selectedSpecial=true;document.querySelectorAll('[data-answer]').forEach(button=>button.classList.add('selected'));this.record('D-special-answer',{answer:this.cfg.specialQuiz.exAnswerIndex})}
   if(d.quizElapsed>=total){this.selectedSpecial=false;this.answerSpecial(this.cfg.specialQuiz.exAnswerIndex)}return true;
  }
  return s.phase.startsWith('d-');
 }
 postFrame(dt){if(!this.active())return;const d=this.saved,s=this.state();
  if(this.previous?.id===s.leader.id&&s.phase==='explore'&&d.rescued&&!d.followupDone)d.movedSinceRescue+=Math.hypot(s.leader.x-this.previous.x,s.leader.y-this.previous.y);
  this.previous={id:s.leader.id,x:s.leader.x,y:s.leader.y};this.saveClock+=dt;if(this.saveClock>=this.cfg.captureIntervalSeconds){this.saveClock=0;this.save()}
 }
 events(){if(!this.active()||this.state().phase!=='explore')return false;const d=this.saved,s=this.state(),m=this.map(),p=s.leader;
  if(!d.plazaTriggered&&this.E.contains(this.cfg.plazaTrigger,p.x,p.y)){d.plazaTriggered=true;this.setStage(this.companions.detached?'recall-call':'staging');return true}
  if(this.solo()){
   if(d.stage==='return'&&this.near(this.actor('bird'),this.cfg.rescueRadius)){this.setStage('rescue-dialogue');return true}
   if(m.portals.some(portal=>this.E.contains(portal.trigger,p.x,p.y))&&performance.now()>(this.exitNotice||0)){this.exitNotice=performance.now()+3000;this.toast('バードを救出する')}
   return true;
  }
  if(d.rescued&&!d.followupDone&&d.movedSinceRescue>=this.cfg.followupDistance&&!this.companions.blocksParty()){this.setStage('followup');return true}
  this.checkExit();return s.phase!=='explore';
 }
 near(target,radius){const s=this.state();return Math.hypot(s.leader.x-target.x,s.leader.y-target.y)<=radius&&this.E.segmentAllowed(this.map(),s.leader,target,s.leader.id,s.gateOpen)}
 statueNear(){const s=this.state(),p=s.leader;return this.active()&&this.E.contains(this.cfg.statue.interactionArea,p.x,p.y)&&this.E.allowed(this.map(),p.x,p.y,p.id,s.gateOpen)}
 canInteract(){if(!this.active()||this.state().phase!=='explore')return null;
  const d=this.saved;if(this.solo()){
   if(d.stage==='solo-hint')return this.statueNear();
   if(d.stage==='torch-search')return this.cfg.blueTorches.some(t=>!d.falseFound.includes(t.id)&&!d.extinguishedTorches.includes(t.id)&&this.near(t.standWorld,t.interactionRadius));
   if(d.stage==='return')return this.near(this.actor('bird'),this.cfg.rescueRadius);return false;
  }
  return null;
 }
 interact(target=null){if(!this.active())return false;const d=this.saved;
  if(this.solo()){
   if(d.stage==='solo-hint'&&this.statueNear()){this.face('ex',this.cfg.statue.exclamationWorld);this.setStage('hint-dialogue');return true}
   if(d.stage==='torch-search'){const t=this.cfg.blueTorches.find(t=>(!target?.torchId||t.id===target.torchId)&&!d.falseFound.includes(t.id)&&!d.extinguishedTorches.includes(t.id)&&this.near(t.standWorld,t.interactionRadius));if(t){d.activeTorch=t.id;this.sound.play('flame-investigate');this.face('ex',t);if(t.id===d.trueTorch)this.setStage('rescue-quiz');else{d.fakeDialogueIndex=d.falseFound.length;d.falseFound.push(t.id);this.setStage('fake-dialogue');this.record('D-fake-torch',{id:t.id,count:d.falseFound.length})}return true}}
   if(d.stage==='return'&&this.near(this.actor('bird'),this.cfg.rescueRadius)){this.setStage('rescue-dialogue');return true}return true;
  }
  if(this.chestsBlocked())return true;const chest=target?.chest||this.treasures.available();if(chest&&!this.treasures.opened(chest)&&this.treasures.near(this.state().leader,chest,chest.interactionDistance)){if(this.companions.blocksParty()){this.companions.blockExit();return true}if(chest.requiresRescue&&!d.rescued)return true;
   this.sound.play('chest-open');d.pendingChest=chest.id;d.chestResume=d.rescued?'rescued':'exploring';if(chest.openingGlow)this.treasures.effects.set(this.treasures.key(chest),{at:this.treasures.time,fadeAt:null});this.setStage(chest.paper?'chest-note':'chest-sushi');return true;
  }return false;
 }
 finishChest(){const d=this.saved,c=this.treasures.chests().find(c=>c.id===d.pendingChest);if(c){this.store.openEmpty(this.treasures.key(c));const fx=this.treasures.effects.get(this.treasures.key(c))||{at:-Infinity};fx.fadeAt=this.treasures.time;this.treasures.effects.set(this.treasures.key(c),fx);this.record('D-chest-opened',{id:c.id})}d.pendingChest=null;this.setStage(d.chestResume||'rescued')}
 showNote(text,done){this.state().phase='d-note';this.show(this.card('<div class="d-paper" role="img" aria-label="87">'+text+'</div><button id="dNoteNext" class="next">次へ ▸</button>'));this.pendingAction=done;document.getElementById('dNoteNext').onclick=()=>{this.pendingAction=null;this.close();done()};this.record('D-paper',{text})}
 action(){if(this.active()&&this.state().phase==='d-note'){document.getElementById('dNoteNext')?.click();return true}return false}
 answerSpecial(index){if(!this.active()||this.saved.stage!=='rescue-quiz')return false;if(!this.cfg.specialQuiz.correctIndices.includes(index))return false;this.saved.trueQuestionDone=true;this.setStage('exclaim');return true}
 checkExit(){if(!this.active()||this.state().phase!=='explore'||this.solo())return false;const s=this.state();if(!s.gateOpen&&this.saved.rescued&&this.map().quizStages.every(q=>s.quizPassed.includes(q.stageId))){this.startGateOpening();return true}return false}
 chestsBlocked(){return this.active()&&this.saved.plazaTriggered&&!this.saved.rescued}
 clear(){if(!this.active())return false;if(!this.saved.rescued||this.solo()||!this.state().gateOpen)return true;if(this.saved.clearSceneDone){this.complete();this.showClear()}else this.setStage('clear-dialogue');return true}
 ping(){if(this.sound.play('hint',this.cfg.sound))this.record('D-hint-sound')}
 objects(){if(!this.active())return [];const prop=this.map().props[0],g=this.cfg.trapGate;return [{kind:'d-prop',prop,x:prop.bounds.x,y:prop.depth,depth:prop.depth,bounds:prop.bounds},{kind:'d-gate',gate:g,x:g.imageBounds.x,y:g.imageBounds.y+g.imageBounds.height,depth:g.imageBounds.y+g.imageBounds.height,bounds:g.imageBounds}]}
 drawObject(c,o,images){if(o.kind==='d-prop')this.renderer.worldImage(c,images['prop-D-'+o.prop.id],o.prop.bounds);else{const b=o.gate.imageBounds;c.save();c.beginPath();c.rect(b.x,b.y,b.width,b.height);c.clip();this.renderer.worldImage(c,images['extra-gate-D-'+o.gate.id],b,-o.gate.risePixels*this.saved.trapOpen);c.restore()}}
 extinguish(id){if(this.saved.extinguishedTorches.includes(id))return;this.saved.extinguishedTorches.push(id);this.fadeStarted.set(id,this.clock);this.sound.play('flame-out');this.save();this.record('D-flame-out',{id})}
 torchAlpha(id){if(this.saved.extinguishedTorches.includes(id)){const at=this.fadeStarted.get(id);return at===undefined?0:Math.max(0,1-(this.clock-at)/this.cfg.blueFadeSeconds)}if(!this.saved.litTorches.includes(id))return 0;const at=this.litStarted?.get(id);return at===undefined?1:Math.min(1,(this.clock-at)/(this.shots.ignition.torches?.[id]?.fadeSeconds??this.shots.ignition.fadeSeconds))}
 blueLightStrength(lamp){if(!this.active()||lamp.color!=='blue')return 1;const id=Number(lamp.id?.match(/D_Blue_(\d+)/)?.[1]);return id?this.torchAlpha(id):1}
 drawBlueLayer(c){const image=this.renderer.images['scenery-D-blue-lamps'];if(!image?.blueGroups){this.renderer.worldImage(c,image);return}for(const g of image.blueGroups){this.renderer.worldImage(c,g.body);const alpha=this.torchAlpha(g.id);if(alpha>0){c.save();c.globalAlpha=alpha;this.renderer.worldImage(c,g.fire);c.restore()}}}
 notice(){return this.active()&&this.saved.soloStarted&&!this.saved.hintRead?this.cfg.statue.exclamationWorld:null}
 drawOverFog(c){if(!this.active())return;for(const t of this.cfg.blueTorches){const strength=this.torchAlpha(t.id);if(strength<=0)continue;if(!this.renderer.visible({x:t.x-105,y:t.y-105,width:210,height:210}))continue;const r=105,g=c.createRadialGradient(t.x,t.y,0,t.x,t.y,r);g.addColorStop(0,'rgba(80,170,255,.13)');g.addColorStop(1,'rgba(60,150,255,0)');c.save();c.globalCompositeOperation='screen';c.globalAlpha=strength;c.fillStyle=g;c.fillRect(t.x-r,t.y-r,r*2,r*2);c.restore()}

 }
 drawDebug(c,s){if(!this.active())return;const draw=(box,color,label)=>{c.strokeStyle=color;c.lineWidth=5;c.strokeRect(box.x,box.y,box.width,box.height);if(label){c.fillStyle=color;c.font='35px monospace';c.fillText(label,box.x+box.width/2,box.y-10)}};
  c.fillStyle='rgba(235,57,64,.65)';for(const box of this.map().dynamicBlocks)c.fillRect(box.x,box.y,box.width,box.height);
  draw(this.cfg.plazaTrigger,this.saved.plazaTriggered?'#969da2':'#d9ff82','PLAZA');draw(this.cfg.statue.bounds,'#ff808b','STATUE BASE');draw(this.cfg.trapGate.worldBounds,this.map().dynamicBlocks.length?'#ff6f79':'#969da2','A');draw(this.map().gate.worldBounds,s.gateOpen?'#969da2':'#ff6f79','B');
  const range=(p,r,color,label)=>{c.strokeStyle=color;c.lineWidth=5;c.beginPath();c.arc(p.x,p.y,r,0,Math.PI*2);c.stroke();c.fillStyle=color;c.font='35px monospace';c.fillText(label,p.x,p.y-r-10)};draw(this.cfg.statue.interactionArea,this.solo()&&!this.saved.hintRead?'#ffe585':'#7fe7e2','STATUE_INTERACT');for(const t of this.cfg.blueTorches)range(t.standWorld,t.interactionRadius,this.solo()&&this.saved.hintRead&&!this.saved.trueQuestionDone&&!this.saved.falseFound.includes(t.id)?'#8bc8ff':'#969da2',String(t.id));
  for(const chest of this.treasures.chests())for(const p of chest.interactionPoints)range(p,chest.interactionDistance,this.treasures.opened(chest)||this.solo()?'#969da2':'#ffdf80',chest.id);
  range(this.solo()?this.actor('bird'):this.cfg.captiveBirdWorld,this.cfg.rescueRadius,this.saved.stage==='return'?'#ffc2cf':'#969da2','BIRD / RESCUE');range(this.map().spawnWorld,30,'#a6f8ec','SPAWN');
  if(this.motion){c.strokeStyle='#ffef9a';c.lineWidth=7;for(const move of this.motion.moves){const p=this.actor(move.id);c.beginPath();c.moveTo(p.x,p.y);for(const point of move.route.slice(move.index))c.lineTo(point.world.x,point.world.y);c.stroke()}}
  c.save();c.setTransform(1,0,0,1,0,0);c.fillStyle='rgba(12,24,30,.9)';c.fillRect(8,8,Math.min(480,this.renderer.canvas.width-16),42);c.fillStyle='#e6e6cf';c.font='13px monospace';c.textAlign='left';c.fillText('D '+this.saved.stage+' / fog '+this.fogSettings().opacity.toFixed(3)+' / A '+this.saved.trapOpen.toFixed(2),15,33);c.restore();
 }
 publicSnapshot(dev=false){const value=structuredClone(this.saved);if(!dev)delete value.trueTorch;return {...value,solo:this.solo(),fogOpacity:this.fogSettings().opacity,lastFailure:this.lastFailure}}
};
// Separate the existing atlas into runtime body/fire planes. No PNG is rewritten.
XBDungeonD.prepareBlueImages=async(images,data,onProgress=()=>{})=>{
 const key='scenery-D-blue-lamps',im=images[key];if(!im)throw Error('Missing lamp_blue.png');if(im.blueGroups)return;const cfg=data.dungeonD,W=im.width,H=im.height,body=cfg.blueBody,groups=cfg.blueTorches.map(t=>({id:t.id,body:{width:W,height:H,worldTiles:[]},fire:{width:W,height:H,worldTiles:[]}})),cv=document.createElement('canvas');cv.width=cv.height=1024;const c=cv.getContext('2d',{willReadFrequently:true});let done=0,lastYield=performance.now();const total=Math.ceil(W/1024)*Math.ceil(H/1024);
 for(let y=0;y<H;y+=1024)for(let x=0;x<W;x+=1024){const width=Math.min(1024,W-x),height=Math.min(1024,H-y);c.clearRect(0,0,1024,1024);c.drawImage(im,x,y,width,height,0,0,width,height);const input=c.getImageData(0,0,width,height).data,pieces=new Map();
  for(let py=0;py<height;py++)for(let px=0;px<width;px++){const i=(py*width+px)*4;if(!input[i+3])continue;const wx=x+px,wy=y+py;let nearest=0,distance=Infinity;for(let n=0;n<cfg.blueTorches.length;n++){const t=cfg.blueTorches[n],d=(wx-t.x)**2+(wy-t.y)**2;if(d<distance){nearest=n;distance=d}}const t=cfg.blueTorches[nearest],isBody=wx>=t.x+body.left&&wx<t.x+body.left+body.width&&wy>=t.y+body.top&&wy<t.y+body.top+body.height&&input[i]>body.minRed&&input[i+1]>body.minGreen&&input[i+2]-input[i]<body.maxBlueMinusRed,k=nearest*2+(isBody?0:1);let piece=pieces.get(k);if(!piece){piece={pixels:new Uint8ClampedArray(width*height*4),left:width,top:height,right:0,bottom:0};pieces.set(k,piece)}for(let j=0;j<4;j++)piece.pixels[i+j]=input[i+j];piece.left=Math.min(piece.left,px);piece.top=Math.min(piece.top,py);piece.right=Math.max(piece.right,px+1);piece.bottom=Math.max(piece.bottom,py+1)}
  for(const [k,p]of pieces){c.clearRect(0,0,1024,1024);c.putImageData(new ImageData(p.pixels,width,height),0,0);const w=p.right-p.left,h=p.bottom-p.top;let source;if(typeof createImageBitmap==='function')source=await createImageBitmap(cv,p.left,p.top,w,h);else{source=document.createElement('canvas');source.width=w;source.height=h;source.getContext('2d').drawImage(cv,p.left,p.top,w,h,0,0,w,h)}const group=groups[Math.floor(k/2)],plane=k%2?'fire':'body';group[plane].worldTiles.push({x:x+p.left,y:y+p.top,width:w,height:h,source})}
  onProgress(++done,total);if(performance.now()-lastYield>35){await new Promise(resolve=>requestAnimationFrame(resolve));lastYield=performance.now()}
 }if(groups.some(g=>!g.fire.worldTiles.length)){for(const g of groups)for(const plane of [g.fire,g.body])for(const t of plane.worldTiles)t.source.close?.();throw Error('Incomplete blue flame layer')}
 images[key]={width:W,height:H,blueGroups:groups,worldTiles:groups.flatMap(g=>[...g.body.worldTiles,...g.fire.worldTiles])};cv.width=cv.height=1;
};
