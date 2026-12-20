/* v0.4.3 companion state machine. Idle, conversation and routes share engine collision. */
window.XBCompanions=class {
 constructor({data,engine,renderer,state,map,talk,rejoin,record,store,dev=false}){
  Object.assign(this,{data,E:engine,renderer,getState:state,getMap:map,talk,onRejoin:rejoin,record,store,dev});
  this.cfg=structuredClone(data.companions);this.random=Math.random;this.clock=0;this.detached=null;this.bubbles=new Map();this.recent={};this.elements={};this.lastControl='';this.test={fast:false,always:false,behavior:null,sleepVariant:null};
  for(const id of ['ex','bird']){const el=document.createElement('div');el.className='speech-bubble';el.hidden=true;el.setAttribute('aria-hidden','true');document.getElementById('ambientLayer').append(el);this.elements[id]=el}
  this.initialize?.();this.resetIdle();
 }
 range(a){return Array.isArray(a)?a[0]+this.random()*(a[1]-a[0]):a}
 timing(){const c=this.cfg;return this.test.fast?{first:[c.developer.fastIdleSeconds,c.developer.fastIdleSeconds],repeat:c.developer.fastRepeatSeconds,depart:c.developer.fastDepartureSeconds,retry:c.developer.fastRetrySeconds}:{first:c.idle.firstSeconds,repeat:c.idle.repeatSeconds,depart:c.departure.afterSeconds,retry:c.departure.retrySeconds}}
 resetIdle(){this.idle=0;this.actionIdle=0;this.idleCount=0;const t=this.timing();this.nextSpeech=this.range(t.first);this.nextRoll=t.depart;this.nextApproach=this.range(this.cfg.approach.afterSeconds);this.clearIdle();this.wakeSleep();this.endApproach()}
 activity(movement=false){this.idle=0;this.idleCount=0;this.nextSpeech=this.range(this.timing().first);this.clearIdle();if(movement){this.actionIdle=0;this.nextRoll=this.timing().depart;this.nextApproach=this.range(this.cfg.approach.afterSeconds);this.wakeSleep();this.endApproach()}}
 sceneReset(){this.detached=null;this.conversation=null;this.bubbles.clear();this.externalHold=false;this.blockedUntil=0;this.wakeSleep();this.endApproach();this.resetIdle();for(const el of Object.values(this.elements))el.hidden=true;this.lastControl=''}
 line(id,lines){const recent=this.recent[id]||[],choices=lines.filter(l=>!recent.includes(l)),pool=choices.length?choices:lines;if(!pool.length)return '';const text=pool[Math.floor(this.random()*pool.length)];this.recent[id]=[...recent,text].slice(-this.cfg.idle.recentLineCount);return text}
 say(id,text,kind='action',seconds=null){if(text){const speaking=!['sleep','idle-sleep','music'].includes(kind)&&!/^(Zzz|[♪…\s。]+$)/.test(text);const facing=id==='ex'&&speaking&&(['idle','linked','response','warning','return'].includes(kind)||(kind==='action'&&this.approach))?this.facePartner():null;this.bubbles.set(id,{text,kind,speaking,facing,startedAt:this.clock,until:seconds===Infinity?Infinity:this.clock+this.range(seconds??this.cfg.idle.bubbleSeconds)});this.record('ambient-line',{actor:id,text,kind,speaking,duration:seconds===Infinity?null:this.bubbles.get(id).until-this.clock})}}
 suspend(){if(this.detached||this.approach||this.idleSleep)this.E.animate(this.getState().follower,0,false,this.data.characters)}
 safeTile(m,p){const c=this.E.center(p,m);return this.E.walkable(m,p.x,p.y,this.getState().gateOpen)&&['ex','bird'].every(id=>this.E.allowed(m,c.x,c.y,id,this.getState().gateOpen))&&(m.id==='G'||!m.portals.some(q=>this.E.overlap(this.E.footRect(m,c.x,c.y,'bird'),q.trigger)))}
 graph(){const m=this.getMap(),s=this.getState(),E=this.E,start=E.tile(s.follower,m),key=p=>p.x+','+p.y;if(!this.safeTile(m,start))return null;const limit=m.id==='G'&&this.detached?.gKey?1200:this.cfg.departure.searchTiles[m.id]??this.cfg.departure.searchTiles.default,nodes=new Map(),q=[{...start,d:0,parent:null}];nodes.set(key(start),q[0]);for(let i=0;i<q.length;i++){const a=q[i];if(a.d>=limit)continue;for(const [dx,dy]of [[0,-1],[1,0],[0,1],[-1,0]]){const b={x:a.x+dx,y:a.y+dy,d:a.d+1,parent:a};if(nodes.has(key(b))||!this.safeTile(m,b)||!this.segmentSafe(E.center(a,m),E.center(b,m)))continue;nodes.set(key(b),b);q.push(b)}}return (m.id==='E'&&this.detached?.eWarped||nodes.has(key(E.tile(s.leader,m))))?{nodes,all:q,start,key}:null}
 route(g,node){const result=this._base_route(g,node);return result&&result.slice(1).every((p,i)=>this.segmentSafe(result[i],p))?result:null}
 candidates(g,includeIntuition=true){const m=this.getMap(),E=this.E,s=this.getState(),scene=this.data.interactionObjects.scenes[m.id]||{},out=Object.fromEntries(Object.keys(this.cfg.behaviors).map(id=>[id,[]]));for(const n of g.all){if(!n.d)continue;const walls=this.wallSides(n);if(n.d>=2){out.wander.push({node:n});out.dash.push({node:n})}if(walls.length)out.wall.push({node:n,dir:walls[0].dir});if(walls.some(a=>walls.some(b=>a.dx*b.dx+a.dy*b.dy===0))){out.sleep.push({node:n,dir:walls[0].dir});out.corner.push({node:n,dir:walls[0].dir})};if(this.birdDistance(n)>=.7&&this.birdDistance(n)<=Math.max(2,this.E.partyGap(m,s.leader,s.follower)/m.tileSize*1.6)&&this.E.partySeparated(m,s.leader,{...s.follower,...E.center(n,m)})&&this.segmentSafe(E.center(n,m),s.leader))out.approach.push({node:n})}
  const fixtures=(m.collision.blocked||[]).filter(f=>f.fixture&&(!f.room||f.room===this.renderer.cooperation?.saved.room));
  const lamps=fixtures.map(f=>{
   const x=f.x+f.width/2,y=f.y+f.height/2;
   const authored=(scene.lamps||[]).filter(p=>Math.hypot(p.x-x,p.y-y)<130).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
   return {x,y,id:authored?.id||f.id,standWorld:authored?.standWorld};
  });
  if(m.id==='HUB'&&!this.renderer.ending?.open){const north=scene.lamps?.find(l=>l.id==='north');if(north)lamps.push(north)}
  for(const lamp of lamps){
   const distance=n=>{const p=E.center(n,m);return Math.hypot(p.x-lamp.x,p.y-lamp.y)};
   const min=m.tileSize*1.15;
   let node=lamp.standWorld&&g.nodes.get(g.key(E.tile(lamp.standWorld,m)));
   if(!node?.d||distance(node)<min){
    const near=g.all.filter(n=>n.d>0&&distance(n)>=min&&distance(n)<=Math.max(130,m.tileSize*4));
    node=near.sort((a,b)=>Math.abs(distance(a)-2*m.tileSize)-Math.abs(distance(b)-2*m.tileSize))[0];
   }
   if(node?.d){const p=E.center(node,m),dx=lamp.x-p.x,dy=lamp.y-p.y;out.lamp.push({node,dir:Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3),object:lamp.id||'Lamp',lookAt:{x:lamp.x,y:lamp.y}})}}
  for(const [kind,list]of Object.entries(scene.destinations||{}))for(const p of list){const node=g.nodes.get(g.key(E.tile(p,m)));if(node&&out[kind])out[kind].push({node,dir:p.dir??0})}if(g.all.length>8)out.circuit=this.farPool(out.wander).slice(0,1);
  if(includeIntuition)this.loadIntuition(g,out);for(const [kind,list]of Object.entries(out))if(Array.isArray(list))out[kind]=list.filter(t=>this.E.partySeparated(m,s.leader,{...s.follower,...E.center(t.node,m)}));return out;
 }
 loadIntuition(g,out){
  if(out.intuitionLoaded)return;
  Object.defineProperty(out,'intuitionLoaded',{value:true});
  const m=this.getMap(),E=this.E,s=this.getState();
  if(m.id==='HUB'||!m.exit||this.store.value.completed[m.id])return;
  const future=E.pathfind(m,g.start,m.exit,true,'ex');
  const close=future.map(t=>g.nodes.get(g.key(t))).filter(Boolean);
  if(!close.length)return;
  const closest=close.slice().reverse().find(n=>Math.hypot(n.x-m.exit.x,n.y-m.exit.y)>=1.5)||close.at(-1);
  const path=E.pathfind(m,closest,m.exit,s.gateOpen,'bird');
  const foundExit=path.length>0&&path.length-1<=this.cfg.behaviors.intuition.exitNearTiles;
  const node=foundExit?this.exitMeetingStand(close,closest):closest;
  if(node)out.intuition=[{node,dir:foundExit?0:3,foundExit,object:'EXIT '+m.id}];
 }
 exitMeetingStand(route,nearest){
  const m=this.getMap(),E=this.E,s=this.getState(),exit=m.exit;
  const reach=E.interactionDistance(m,this.cfg.departure.interactionDistanceWorld);
  const outside=p=>exit.triggerWorld?!E.overlap(E.footRect(m,p.x,p.y,'bird'),exit.triggerWorld):
    Math.hypot(p.x-E.center(exit,m).x,p.y-E.center(exit,m).y)>exit.radius*m.tileSize;
  for(let i=route.indexOf(nearest);i>=1;i--){
   const node=route[i],p=E.center(node,m);
   if(!outside(p)||p.y<m.tileSize*2)continue;
   // Approach from the route used to discover the exit, before its trigger.
   for(let j=i-1;j>=0&&i-j<=Math.ceil(reach/m.tileSize);j--){
    const q=E.center(route[j],m),distance=Math.hypot(q.x-p.x,q.y-p.y);
    if(distance>reach||!outside(q)||!E.partySeparated(m,{id:'bird',...q},{id:'ex',...p}))continue;
    if(this.segmentSafe(q,p))return node;
   }
  }
  return null;
 }
 waitingAtFoundExit(){
  const d=this.detached;
  return d?.kind==='intuition'&&d.state==='waiting'&&d.arrived&&d.completedTarget&&d.target.foundExit;
 }

 weighted(ids,weights=null){if(!ids.length)return null;const m=this.getMap(),recent=this.recentKinds.slice(-this.cfg.departure.recentBehaviorCount).filter(id=>this.clock-(this.recentKindTimes[id]??-Infinity)<this.cfg.departure.recentBehaviorSeconds),weight=id=>(weights?.[id]??this.cfg.behaviors[id]?.[m.id==='HUB'?'hallWeight':'mazeWeight']??0)*(weights||id==='follow'||!recent.includes(id)?1:this.cfg.departure.recentBehaviorFactor),total=ids.reduce((n,id)=>n+weight(id),0);if(total<=0)return null;let roll=this.random()*total;for(const id of ids){roll-=weight(id);if(roll<0)return id}return ids.at(-1)}
 depart(force=null,options={}){
 const s=this.getState();if(force==='approach')return this.startApproach(options);
 if(this.isHeld()||this.detached||this.approach||this.idleSleep||s.phase!=='explore'||s.leader.id!=='bird'||s.follower.id!=='ex'||s.step)return {ok:false,reason:'現在の状態では自由行動を開始できません。'};
 const planned=this.selectPlan(force,false);if(!planned.ok||planned.kind==='follow')return planned;
 const {kind,legs}=planned;this.tripSerial++;const d=this.detached={kind,legs,legIndex:0,route:legs[0].route,index:1,target:legs[0].target,state:'announcing',arrived:false,completedTarget:false,reuniting:false,naturalG:this.getMap().id==='G'&&!force&&!options.testing&&!this.test.always,testing:!!options.testing,trip:this.tripSerial,history:[],nextAction:Infinity,nextMusic:this.clock+this.range(this.cfg.notes.firstCheckSeconds),sprintRemaining:0,speedMultiplier:1};
 this.clearIdle();s.follower.pose='observe';s.follower.poseTimeMs=0;this.bubbles.delete('ex');
 const announce=!options.skipWarning&&!force&&this.random()<this.cfg.conversation.warningProbability&&this.comboReady('departure');
 if(announce){this.record('companion-warning',{kind});this.rememberCombo('departure');this.beginConversation(this.data.idleInteractions.departureWarning,'departure',()=>{if(this.detached===d)this.startDeparture()})}else this.startDeparture();return {ok:true,kind,announcing:announce};
}
 canRescue(presentation=false){return !this.isHeld()&&this.detached?.state!=='announcing'&&this._base_canRescue(presentation)}
 rescue(){if(!this.canRescue())return false;this.conversation=null;this.facePair();this.detached.state='reuniting';return this._base_rescue()}
 blockExit(transition=false){
  if(transition&&this.waitingAtFoundExit()&&this.canRescue(true))return;
  if(transition&&this.transitionBlocked){this.transitionBlocked();return}
  if(this.clock<(this.blockedUntil||0))return;
  this.blockedUntil=this.clock+4;
  // The cleared C exit also waits for a following partner to physically catch up.
  const catchingUp=!this.blocksParty()&&this.getState().region==='C';
  if(catchingUp)this.say(this.getState().leader.id,this.cfg.catchingUpLine,'blocked');
  else this.say('bird',this.isHeld()?this.cfg.mechanismWaitingLine:this.cfg.blockedExitLine,'blocked');
  this.record('companion-exit-blocked',{catchingUp})
 }
 move(dt){if(this.detached?.state==='chasing'){this.renderer.mazeG.moveHunt(dt,this.detached);return}if(this.detached?.state==='proximity'){this.moveDistanceApproach(dt);return}if(this.detached?.state==='returning'){this.moveReturn(dt);return}const d=this.detached||this.approach;if(!d||d.reuniting||d.state==='announcing')return;const p=this.getState().follower,m=this.getMap(),E=this.E,C=this.data.characters;let remaining=dt,guard=0;
 while(remaining>1e-8&&guard++<200){
  if(d.state==='observing'||d.state==='pausing'||d.state==='chain-wait'){
   const field=d.state==='observing'?'observeRemaining':'pauseRemaining',used=Math.min(remaining,d[field]);d[field]-=used;remaining-=used;p.poseTimeMs=(p.poseTimeMs||0)+used*1000;E.animate(p,0,false,C);if(d[field]>1e-8)break;
   if(d.state==='chain-wait'){if(!this.continueTrip())break;continue}
   if(d.legIndex+1<d.legs.length){this.startLeg(d.legIndex+1);continue}
   this.finishBehavior();continue;
  }
  if(d.state!=='traveling'){E.animate(p,0,false,C);p.poseTimeMs=(p.poseTimeMs||0)+remaining*1000;if(d.kind==='approach')this.faceBird();break}
  const to=d.route[d.index];if(!to){this.arrive();continue}const dx=to.x-p.x,dy=to.y-p.y,distance=Math.hypot(dx,dy);if(distance<1e-7){d.index++;continue}
  const sprint=d.sprintRemaining>1e-8,mult=sprint?d.sprintMultiplier:d.kind==='circuit'?this.cfg.motion.runMultiplier:this.cfg.motion.normalMultiplier,speed=m.tileSize/m.movement.stepSeconds*mult,used=Math.min(remaining,distance/speed,sprint?d.sprintRemaining:Infinity),q=used*speed/distance,next={x:p.x+dx*q,y:p.y+dy*q};d.speedMultiplier=mult;
  if(!this.segmentSafe(p,next)){d.state='blocked';d.arrived=true;d.completedTarget=false;d.target.foundExit=false;this.failureReason='Movement segment rejected by collision/portal boundary';E.animate(p,0,false,C);this.record('companion-route-blocked');break}
  p.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);const before={x:p.x,y:p.y};this.partyMove(p,next,used);const constrained=Math.hypot(p.x-next.x,p.y-next.y)>1e-6;const rate=sprint?this.cfg.motion.sprintAnimationRate:d.kind==='circuit'?this.cfg.motion.runAnimationRate:1;E.animate(p,used*rate,Math.hypot(p.x-before.x,p.y-before.y)>1e-7,C);p.poseTimeMs=(p.poseTimeMs||0)+used*rate*1000;remaining-=used;if(sprint)d.sprintRemaining=Math.max(0,d.sprintRemaining-used);if(constrained)this.avoidPartner(d);if(Math.hypot(p.x-to.x,p.y-to.y)<1e-6){d.index++;if(d.index>=d.route.length)this.arrive()}
 }this.actionBubbles();
}
 tick(dt,input=false){const s=this.getState();if(document.hidden||s.phase!=='explore'||this.isHeld()){this.clearIdle();this.suspend();return}this.clock+=dt;
 const moving=input||s.leader.moving||(s.step&&!s.step.followOnly);
 if(moving){this.activity(true);this.checkDistanceApproach()}else{this.idle+=dt;this.actionIdle+=dt}
 for(const [id,b]of this.bubbles)if(this.clock>=b.until)this.bubbles.delete(id);
 this.tickDetachedSleep(dt);
 if(this.idleSleep){if(this.clock>=this.idleSleep.until)this.wakeSleep();else this.saySleep()}
 const birdBubble=this.bubbles.get('bird');if(this.detached&&birdBubble&&this.data.idleLines.birdDetached.includes(birdBubble.text)&&(this.getMap().id==='HUB'||Math.hypot(s.leader.x-s.follower.x,s.leader.y-s.follower.y)<=this.distanceView()*this.cfg.detachedIdle.minimumDistanceViewportFraction))this.bubbles.delete('bird');this.advanceConversation();this.advanceQuestion();if(this.detached?.state==='announcing'&&!this.conversation)this.startDeparture();
 if(!this.detached&&!this.approach&&!this.idleSleep&&!this.conversation&&!s.step&&this.actionIdle>=this.nextRoll){
  this.nextRoll=this.actionIdle+this.range(this.timing().retry);
  if(s.leader.id==='bird'){const result=this.depart(this.test.behavior);this.lastRoll={mode:'direct-weight',success:result.ok,at:this.clock,idle:this.actionIdle,result:result.kind||result.reason,started:!!this.detached};this.record('companion-roll',this.lastRoll)}
 }
 if(!this.detached&&!this.approach&&!this.idleSleep&&!this.conversation&&!s.step&&s.leader.id==='bird'&&this.actionIdle>=this.nextApproach){this.nextApproach=this.actionIdle+this.range(this.cfg.approach.retrySeconds);if(this.random()<this.cfg.approach.probability)this.startApproach()}
 if(!this.question&&!this.conversation&&!this.approach&&this.idle>=this.nextSpeech){const id=this.detached||this.idleSleep?'bird':this.random()<.5?'ex':'bird';this.idleSpeech(id);this.idleCount++;this.nextSpeech=this.idle+this.range(this.timing().repeat)}
 this.move(dt);if(this.approach?.state==='waiting'&&this.clock>=this.approach.until)this.endApproach();
}
 layout(){const s=this.getState(),r=this.renderer,box=r.canvas.getBoundingClientRect(),factor=box.width/r.canvas.width,visible=s.phase==='explore'&&!this.isHeld()&&!r.cameraDirector?.active;for(const id of ['ex','bird']){const el=this.elements[id],b=this.bubbles.get(id),p=[s.leader,s.follower].find(p=>p.id===id);const reacting=(s.phase==='construction-reaction'||s.region==='E'&&s.phase==='dialogue')&&b?.kind==='reaction'||s.phase==='dialogue'&&b?.kind==='party-block';if((!visible&&!reacting)||!b||!p){if(!el.hidden)el.hidden=true;continue}const a=r.actorMetrics(p),x=(p.x-r.camera.x)*r.viewScale*factor,y=((p.y-r.camera.y)*r.viewScale-a.foot)*factor;const remote=x<0||x>box.width||y>box.height||y+a.height*factor<0;
  if(remote&&!r.cooperation?.splitActive){el.hidden=true;continue}
  const text=remote?this.data.characters.characters[id].name+' 「'+b.text+'」':b.text;
  if(el.textContent!==text)el.textContent=text;
  el.classList.toggle('remote-line',remote);if(el.hidden)el.hidden=false;const fading=b.until-this.clock<.25;if(el.classList.contains('fading')!==fading)el.classList.toggle('fading',fading);const z=id===s.leader.id?'2':'1';if(el.style.zIndex!==z)el.style.zIndex=z;const left=remote?(box.width-el.offsetWidth)/2:Math.max(8,Math.min(box.width-el.offsetWidth-8,x-el.offsetWidth/2)),top=remote?Math.max(52,box.height*.22):Math.max(8,Math.min(box.height-el.offsetHeight-8,y-el.offsetHeight-9)),transform='translate('+Math.round(left)+'px,'+Math.round(top)+'px)';if(el.style.transform!==transform)el.style.transform=transform}
  const activeTarget=this.getInteractionTarget?.(true),enabled=['dialogue','title','clear','d-note'].includes(s.phase)||!!activeTarget,glow=activeTarget?.action==='memoryConfirm'||activeTarget?.type==='taiyaki'||activeTarget?.type==='construction'||activeTarget?.action==='switch'&&!!activeTarget.plate&&!this.detached&&this.E.contains(activeTarget.plate.trigger,s.leader.x,s.leader.y),key=[s.phase,!!this.detached,enabled,glow].join(':'),button=document.getElementById('interactButton'),hint=document.getElementById('companionHint');if(key!==this.lastControl){this.lastControl=key;button.hidden=false;button.disabled=!enabled;for(const el of [button,document.getElementById('touchAction')])el.classList.toggle('coop-ready',glow);document.getElementById('touchAction').disabled=!enabled;button.setAttribute('aria-label','会話 Space / 決定');hint.hidden=!this.detached||s.phase!=='explore';hint.textContent='エクスに近づいて Space / 決定で呼び戻す'}
   this.renderInteractionPrompt(activeTarget,visible,box,factor);

 }
  renderInteractionPrompt(target,visible,box,factor){
   if(!this.interactionHint){const el=this.interactionHint=document.createElement('div');el.className='speech-bubble new-dialogue interaction-prompt';el.setAttribute('aria-hidden','true');el.hidden=true;document.getElementById('ambientLayer').append(el)}
   const el=this.interactionHint,r=this.renderer,s=this.getState(),cfg=this.data.events.interactionPrompts,persistent=r.dungeon?.notice();
   if(visible&&this.detached?.hunt?.pause>0){
    const p=s.follower,a=r.actorMetrics(p);
    const lift=7*Math.sin(this.detached.hunt.pause*Math.PI*2);
    target={id:'G-blue-notice',kind:'important',persistent:true,anchor:{x:p.x,y:p.y-(a.foot+lift/factor)/r.viewScale}};
    this.pendingPrompt=null;
   }else if(persistent){target={id:'D-statue-hint',kind:'important',anchor:persistent,persistent:true};this.pendingPrompt=null}
   else if(!visible||!target||((cfg.generalEnabled===false||r.cameraDirector?.settings.generalPrompts===false)&&target.kind!=='important')){el.hidden=true;this.pendingPrompt=null;return}
   const now=performance.now()/1000;if(!target.persistent&&target.kind!=='important'){if(this.pendingPrompt?.id!==target.id)this.pendingPrompt={id:target.id,since:now};if(now-this.pendingPrompt.since<(cfg.appearanceDelaySeconds||0)){el.hidden=true;return}}
   let x,y;if(target.actorId){const actor=[s.leader,s.follower].find(p=>p.id===target.actorId);if(!actor||this.bubbles.has(actor.id)){el.hidden=true;return}const metrics=r.actorMetrics(actor);x=(actor.x-r.camera.x)*r.viewScale*factor;y=((actor.y-r.camera.y)*r.viewScale-metrics.foot)*factor;if(target.kind!=='important'){x+=metrics.width*factor/2+4;y-=3}}
   else if(!target.anchor){el.hidden=true;return}else{x=(target.anchor.x-r.camera.x)*r.viewScale*factor;y=(target.anchor.y-r.camera.y)*r.viewScale*factor}
   const glyph={important:'！',dialogue:'…',object:'▼'}[target.kind];if(el.textContent!==glyph)el.textContent=glyph;el.dataset.target=target.id;el.dataset.kind=target.kind;
   if(x<0||x>box.width||y<0||y>box.height){el.hidden=true;return}el.hidden=false;
   if(target.kind==='important')this.placeNotice(el,x,y,box);
   else{const scale=cfg.generalScale||1/3,w=el.offsetWidth*scale,h=el.offsetHeight*scale,left=Math.max(2,Math.min(box.width-w-2,x)),top=Math.max(2,Math.min(box.height-h-2,target.actorId?y-h:y));const transform='translate('+Math.round(left)+'px,'+Math.round(top)+'px) scale('+scale+')';if(el.style.transform!==transform)el.style.transform=transform}
   if(!target.persistent){const a=el.getBoundingClientRect();for(const bubble of Object.values(this.elements))if(!bubble.hidden){const b=bubble.getBoundingClientRect();if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top){el.hidden=true;break}}}
  }
  debugText(){const s=this.snapshot(),d=s.detached;return ['エクス：'+(d?.label||(s.idleSleep?'待機睡眠':'通常の追従')),'状態：'+(d?.state||'attached'),'目標：'+(d?d.object+' ('+Math.round(d.destination.x)+', '+Math.round(d.destination.y)+')':'—'),'経路：'+(d?.path.length||0)+'点','次の抽選：'+s.nextRollIn.toFixed(1)+'秒'+(this.detached?'（離隊中は連続探索）':''),'直近の抽選：'+JSON.stringify(s.lastRoll),'連続行動：'+s.chainHistory.map(h=>h.trip+':'+h.kind).join(' → '),'経路検索：'+(s.failureReason||'正常'),'実行回数：'+JSON.stringify(s.executionCounts),'睡眠クールダウン：'+s.sleepCooldownRemaining.toFixed(1)+'秒 / 自動合流 '+s.autoReturns+'回'].join('\n')}
 placeNotice(mark,x,y,box){mark.hidden=x<0||x>box.width||y<0||y>box.height;if(mark.hidden)return;const transform='translate('+Math.round(Math.max(8,Math.min(box.width-40,x-18)))+'px,'+Math.round(Math.max(8,y-45))+'px)';if(mark.style.transform!==transform)mark.style.transform=transform}

 snapshot(){const d=this.detached||this.approach,m=this.getMap();return {sleepCooldownRemaining:Math.max(0,this.sleepReadyAt-this.clock),recentKinds:this.recentKinds.slice(),recentDestinations:this.recentTargets.slice(),autoReturns:this.autoReturns,question:this.question?{...this.question}:null,speakingActor:this.speakingActor(),actionIdleSeconds:this.actionIdle,nextRollIn:Math.max(0,this.nextRoll-this.actionIdle),lastRoll:this.lastRoll,chainHistory:this.chainHistory.slice(),executionCounts:{...this.executionCounts},failureReason:this.failureReason,idleSleep:this.idleSleep?{...this.idleSleep,remaining:Math.max(0,this.idleSleep.until-this.clock)}:null,attachedApproach:!!this.approach,idleSeconds:this.idle,nextSpeech:this.nextSpeech,nextRoll:this.nextRoll,held:this.isHeld(),test:{...this.test},conversation:this.conversation?{kind:this.conversation.kind,index:this.conversation.index,nextAt:this.conversation.nextAt}:null,lastDecision:this.lastDecision,detached:d?{kind:d.kind,label:this.cfg.behaviors[d.kind].label,state:d.state,arrived:d.arrived,reuniting:d.reuniting,destination:d.state==='proximity'&&d.proximityGoal?{...d.proximityGoal}:this.E.center(d.target.node,m),object:d.state==='proximity'?'バード付近':d.target.object||d.kind,foundExit:!!d.target.foundExit,speedMultiplier:d.speedMultiplier,observeRemaining:d.observeRemaining||0,path:[{x:this.getState().follower.x,y:this.getState().follower.y},...d.route.slice(d.index)].map(p=>({...p})),plannedPath:d.legs.slice(d.legIndex).flatMap((leg,i)=>leg.route.slice(i?1:0)).map(p=>({...p}))}:null,bubbles:[...this.bubbles].map(([actor,b])=>({actor,...b}))}}
 initialize(){this.conversation=null;this.question=null;this.linkCounts={};this.comboTimes={};this.externalHold=false;this.lastNoteAt=-Infinity;this.lastDecision=null;this.wasHeld=false;this.approach=null;this.idleSleep=null;this.lastRoll=null;this.tripSerial=0;this.executionCounts={};this.chainHistory=[];this.failureReason=null;this.recentKinds=[];this.recentKindTimes={};this.recentTargets=[];this.sleepReadyAt=0;this.autoReturns=0;this.returnRandom=Math.random;this.lastReturnMessageAt=-Infinity}
 choose(list){return list[Math.min(list.length-1,Math.floor(this.random()*list.length))]}
 clearIdle(){for(const [id,b]of this.bubbles)if(['idle','linked','question','response','warning'].includes(b.kind))this.bubbles.delete(id);this.conversation=null;this.question=null}
 comboReady(id){return this.clock-(this.comboTimes[id]??-Infinity)>=(this.data.idleInteractions.rules.minimumComboGapSeconds||0)}
 rememberCombo(id){this.comboTimes[id]=this.clock}
 responseOnly(id,text){return this.data.idleInteractions.rules.responseOnly.some(([actor,line])=>actor===id&&line===text)}
 isHeld(){const s=this.getState();return this.externalHold||s?.cooperation?.waiting===true||s?.follower?.waitingForMechanism===true}
 setHeld(value){this.externalHold=!!value;if(value){this.wakeSleep();this.endApproach();this.clearIdle()}this.prepareFrame()}
 independent(){return this.blocksParty()||!!this.approach||!!(this.idleSleep&&this.getState()?.follower.id==='ex')}
 prepareFrame(){const held=this.isHeld();if(held!==this.wasHeld){this.wasHeld=held;this.onHoldChange?.(held);if(held)this.E.animate(this.getState().follower,0,false,this.data.characters)}}
 beginConversation(steps,kind='idle',done=null){this.clearIdle();this.conversation={steps:steps.map(s=>[...s]),index:0,kind,done,region:this.getMap().id,leader:this.getState().leader.id,nextAt:this.clock};this.advanceConversation()}
 advanceConversation(){const c=this.conversation;if(!c)return;if(c.region!==this.getMap().id||c.leader!==this.getState().leader.id){this.clearIdle();return}if(this.clock<c.nextAt)return;if(c.index>=c.steps.length){this.conversation=null;c.done?.();return}for(const [id,b]of this.bubbles)if(['linked','warning'].includes(b.kind))this.bubbles.delete(id);const [id,text]=c.steps[c.index++];this.say(id,text,c.kind==='departure'?'warning':'linked');c.nextAt=this.bubbles.get(id).until+this.range(this.cfg.conversation.gapSeconds)}
 idleSpeech(id,text=null){if(text&&this.responseOnly(id,text))return false;if(this.detached&&id==='bird'){this.clearIdle();const s=this.getState();if(this.getMap().id!=='HUB'&&s.phase==='explore'&&s.leader.id==='bird'&&!this.isHeld()&&!this.renderer.dungeon?.suspendsCompanions()&&Math.hypot(s.leader.x-s.follower.x,s.leader.y-s.follower.y)>this.distanceView()*this.cfg.detachedIdle.minimumDistanceViewportFraction)this.say('bird',this.line('bird-detached',this.data.idleLines.birdDetached),'idle');return}if(this.idleSleep&&id==='ex')return;const listening=this.data.idleInteractions.listening;if(id==='bird'&&((text&&listening.triggerLines.includes(text))||(!text&&this.exBusy()&&this.random()<listening.busyQuestionProbability))){this.askEx();return}if(!text&&id==='ex'){if(!this.detached&&this.canSleep()&&this.random()<this.cfg.idleSleep.probability){this.startSleep();return}text=this.line(id,this.data.idleLines[id].filter(t=>t!==this.cfg.idleSleep.text&&!this.responseOnly(id,t)))}text??=this.line(id,this.data.idleLines[id].filter(t=>!this.responseOnly(id,t)));if(!text)return;if(id==='bird'&&listening.triggerLines.includes(text)){this.askEx();return}if(!this.detached){if(id==='ex'&&text===this.cfg.idleSleep.text){this.startSleep();return}const key=id+':'+text,n=(this.linkCounts[key]||0)+1;this.linkCounts[key]=n;const link=this.data.idleInteractions.links.find(l=>l.actor===id&&l.text===text&&(!l.onOccurrence||l.onOccurrence===n));if(link){if(!this.comboReady(link.id))return;this.rememberCombo(link.id);const reply=link.replyChoices?this.choose(link.replyChoices):link.reply;this.beginConversation([[id,text],...(reply||[])]);return}}this.say(id,text,'idle')}
 segmentSafe(a,b){if(this.renderer.cooperation?.allowsAmbientSegment(a,b)===false)return false;const m=this.getMap(),E=this.E;if(!['ex','bird'].every(id=>E.segmentAllowed(m,a,b,id,this.getState().gateOpen)))return false;const count=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/(m.tileSize/4)));for(let i=0;i<=count;i++){const x=a.x+(b.x-a.x)*i/count,y=a.y+(b.y-a.y)*i/count;if(m.id!=='G'&&[...m.portals,...(m.navigationLinks||[])].some(p=>E.overlap(E.footRect(m,x,y,'bird'),p.trigger)))return false}return true}
 _base_route(graph,node){const E=this.E,m=this.getMap(),s=this.getState(),out=[];for(let n=node;n;n=n.parent)out.push(E.center(n,m));out.reverse();out.unshift({x:s.follower.x,y:s.follower.y});
  const route=out.filter((p,i,a)=>!i||Math.hypot(p.x-a[i-1].x,p.y-a[i-1].y)>1e-6);
  if(route.length<2||route.slice(1).some((p,i)=>!['ex','bird'].every(id=>E.segmentAllowed(m,route[i],p,id,s.gateOpen))))return null;return route;
 }
 connect(g,a,b){const m=this.getMap(),E=this.E,raw=E.pathfind(m,a,b,this.getState().gateOpen,'ex');if(raw.length&&raw.every(p=>g.nodes.has(g.key(p)))&&raw.slice(1).every((p,i)=>this.segmentSafe(E.center(raw[i],m),E.center(p,m))))return raw.map(p=>E.center(p,m));const q=[a],seen=new Map([[g.key(a),null]]);for(let i=0;i<q.length;i++){const p=q[i];if(g.key(p)===g.key(b)){const out=[];let n=p;while(n){out.push(E.center(n,m));n=seen.get(g.key(n))}return out.reverse()}for(const [dx,dy]of [[0,-1],[1,0],[0,1],[-1,0]]){const n=g.nodes.get(g.key({x:p.x+dx,y:p.y+dy}));if(n&&!seen.has(g.key(n))&&this.segmentSafe(E.center(p,m),E.center(n,m))){seen.set(g.key(n),p);q.push(n)}}}return null}
 wallSides(n){const m=this.getMap(),E=this.E,out=[];for(const [dx,dy,dir]of [[0,-1,3],[1,0,2],[0,1,0],[-1,0,1]]){const p=E.center({x:n.x+dx,y:n.y+dy},m);if(!E.walkable(m,n.x+dx,n.y+dy,true)||!['ex','bird'].every(id=>E.allowed(m,p.x,p.y,id,true)))out.push({dx,dy,dir})}return out}
 birdDistance(n){const p=this.E.center(n,this.getMap()),b=this.getState().leader;return Math.hypot(p.x-b.x,p.y-b.y)/this.getMap().tileSize}
 farPool(list){if(!list.length)return [];const r=this.cfg.ranges,id=this.getMap().id,minBird=r.minimumBirdTiles[id]??r.minimumBirdTiles.default,minTravel=r.minimumTravelTiles[id]??r.minimumTravelTiles.default,far=list.filter(p=>p.node.d>=minTravel&&this.birdDistance(p.node)>=minBird),pool=(far.length?far:list).slice();pool.sort((a,b)=>(this.birdDistance(b.node)+b.node.d*.35)-(this.birdDistance(a.node)+a.node.d*.35));return pool.slice(0,Math.max(1,Math.ceil(pool.length*r.farPoolFraction)))}
 wallRoute(g,from,dir){const tangent=dir===0||dir===3?[1,0]:[0,1],count=Math.round(this.range(this.cfg.ranges.wallFollowTiles)),options=[];for(const sign of [-1,1]){const route=[this.E.center(from,this.getMap())];let node=from;for(let i=0;i<count;i++){const next=g.nodes.get(g.key({x:node.x+tangent[0]*sign,y:node.y+tangent[1]*sign}));if(!next||!this.wallSides(next).some(w=>w.dir===dir)||!this.segmentSafe(route.at(-1),this.E.center(next,this.getMap())))break;node=next;route.push(this.E.center(node,this.getMap()))}if(route.length>1)options.push({route,node})}return this.choose(options)}
 circuitPlan(g){const m=this.getMap(),scene=this.data.interactionObjects.scenes[m.id]||{};let points=(scene.circuitWaypoints||[]).map(p=>g.nodes.get(g.key(this.E.tile(p,m)))).filter(Boolean);if(!points.length){const pool=this.farPool(g.all.filter(n=>n.d>2).map(node=>({node}))).map(p=>p.node);points=[];for(const [sx,sy]of [[-1,-1],[1,-1],[1,1],[-1,1]]){const n=pool.slice().sort((a,b)=>(b.x*sx+b.y*sy)-(a.x*sx+a.y*sy))[0];if(n&&!points.some(p=>g.key(p)===g.key(n)))points.push(n)}}if(points.length<2)return null;if(this.random()<.5)points.reverse();const first=this.choose(points),offset=points.indexOf(first);points=[...points.slice(offset),...points.slice(0,offset)];const route=this.route(g,first);if(!route)return null;for(let i=1;i<=points.length;i++){const path=this.connect(g,points[i-1],points[i%points.length]);if(!path)return null;route.push(...path.slice(1))}return [{route,target:{node:first,object:m.id==='HUB'?'HUB perimeter loop':'Reachable route loop'},hold:0}]}
 plan(kind,g,choices){if(kind==='circuit')return this.circuitPlan(g);if(kind==='sleep')return this.sleepPlan(g,choices);const pool=kind==='approach'?choices[kind]:this.targetPool(kind,choices[kind]);let target=this.choose(pool);if(!target)return null;let route=this.route(g,target.node);if(!route){for(const p of pool){route=this.route(g,p.node);if(route){target=p;break}}}if(!route)return null;const observing=['wall','lamp','corner'].includes(kind),legs=[{route,target,hold:observing?this.range(this.cfg.behaviors[kind].observeSeconds):0}];if(kind==='wall'){let node=target.node;const observations=Math.round(this.range(this.cfg.ranges.wallObservations));for(let i=1;i<observations;i++){const follow=this.wallRoute(g,node,target.dir);if(!follow)break;node=follow.node;legs.push({route:follow.route,target:{node,dir:target.dir,object:'Wall'},hold:this.range(this.cfg.behaviors.wall.observeSeconds)})}}return legs}
 startDeparture(){const d=this.detached;if(!d)return;d.explorationSeconds=0;this.record('companion-depart',{trip:d.trip,kind:d.kind,destination:this.E.center(d.target.node,this.getMap()),foundExit:!!d.target.foundExit});this.countBehavior();this.startLeg(0)}
 startLeg(index){const d=this.detached||this.approach,leg=d.legs[index];Object.assign(d,{legIndex:index,route:leg.route,index:1,target:leg.target,state:'traveling',arrived:false,completedTarget:false,observeRemaining:0,nextAction:Infinity});const burst=d.kind==='dash'||(d.kind!=='approach'&&this.random()<this.cfg.motion.sprintChancePerLeg);d.sprintRemaining=burst?this.range(this.cfg.motion.sprintSeconds):0;d.sprintMultiplier=burst?this.range(this.cfg.motion.sprintMultiplier):1;this.rememberTarget(leg.target.node);const p=this.getState().follower;p.pose='wander';p.poseTimeMs=0;this.record('companion-leg',{kind:d.kind,index,destination:this.E.center(d.target.node,this.getMap()),sprintMultiplier:d.sprintMultiplier})}
 arrive(){const d=this.detached||this.approach,p=this.getState().follower,leg=d.legs[d.legIndex];d.arrived=true;d.completedTarget=true;d.observeRemaining=leg.hold;d.sprintRemaining=0;d.speedMultiplier=1;d.pauseRemaining=this.range(this.cfg.departure.wanderPauseSeconds);d.nextAction=this.clock;d.spoken=false;p.dir=d.target.dir??p.dir;this.E.animate(p,0,false,this.data.characters);p.pose=d.kind==='sleep'?'sleep':'observe';p.poseTimeMs=0;
 if(d.kind==='sleep'){d.state='sleeping';d.sleepUntil=this.clock+this.range(this.cfg.sleep.seconds);this.markSleep(d.target.sleepVariant||'corner')}else if(leg.hold>0)d.state='observing';else if(d.kind==='wander')d.state='pausing';else this.finishBehavior();
 this.record('companion-arrive',{kind:d.kind,x:p.x,y:p.y,observeSeconds:leg.hold,state:d.state});
}
 facePair(){const s=this.getState();for(const p of [s.leader,s.follower]){const other=p===s.leader?s.follower:s.leader,dx=other.x-p.x,dy=other.y-p.y;if(dx||dy)p.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3)}}
 facePartner(){const s=this.getState(),ex=[s.leader,s.follower].find(p=>p.id==='ex'),bird=[s.leader,s.follower].find(p=>p.id==='bird');if(ex.moving)return null;const dx=bird.x-ex.x,dy=bird.y-ex.y;if(dx||dy)ex.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);return ex.dir}
 faceBird(){const fixed=this.bubbles.get('ex')?.facing;if(fixed!=null){this.getState().follower.dir=fixed;return}const s=this.getState(),dx=s.leader.x-s.follower.x,dy=s.leader.y-s.follower.y;if(dx||dy)s.follower.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3)}
 _base_canRescue(presentation=false){const d=this.detached,s=this.getState(),m=this.getMap();if(!d||d.reuniting||s.phase!=='explore'||(!presentation&&s.step))return false;const reach=this.E.interactionDistance(m,this.cfg.departure.interactionDistanceWorld);
  return Math.hypot(s.leader.x-s.follower.x,s.leader.y-s.follower.y)<=reach&&['bird','ex'].every(id=>this.E.segmentAllowed(m,s.leader,s.follower,id,s.gateOpen));
 }
 _base_rescue(){if(this.getMap().id==='E'&&this.renderer.mazeE.travelProgress.pending)return false;if(!this.canRescue())return false;const d=this.detached,s=this.getState(),sleep=d.kind==='sleep'&&d.arrived&&d.completedTarget,intuition=d.kind==='intuition'&&!this.store.value.completed[this.getMap().id],lines=sleep?this.data.reunion.sleep:intuition?this.data.reunion.intuition:this.data.reunion.normal[Math.floor(this.random()*this.data.reunion.normal.length)];
  d.reuniting=true;this.E.animate(s.follower,0,false,this.data.characters);this.bubbles.clear();
  if(sleep)this.sleepReadyAt=Math.max(this.sleepReadyAt,this.clock+this.cfg.sleep.cooldownSeconds);
  this.talk(lines,()=>{if(sleep)this.sleepReadyAt=Math.max(this.sleepReadyAt,this.clock+this.cfg.sleep.cooldownSeconds);this.store.rescue({sleep,intuitionExit:intuition&&d.arrived&&d.target.foundExit});delete s.follower.pose;delete s.follower.poseTimeMs;this.detached=null;this.resumeAutonomy();this.onRejoin();this.announceReturn(d);this.record('companion-rejoin',{kind:d.kind,sleep,intuitionExit:!!(intuition&&d.arrived&&d.target.foundExit)})});return true;
 }
 cancelTest(){if(!this.detached)return;const p=this.getState().follower;delete p.pose;delete p.poseTimeMs;this.detached=null;this.conversation=null;this.bubbles.clear();this.resetIdle();this.onRejoin();this.record('companion-test-cancel')}
 actionBubbles(){const d=this.detached||this.approach;if(!d||['announcing','reuniting','blocked'].includes(d.state))return;if(d.state==='sleeping'){if(this.bubbles.get('ex')?.text!==this.cfg.behaviors.sleep.lines[0])this.say('ex',this.cfg.behaviors.sleep.lines[0],'sleep',Infinity);return}if(['wall','lamp','approach'].includes(d.kind)&&d.state!=='traveling'&&this.clock>=d.nextAction){if(d.kind!=='approach'||!d.spoken)this.say('ex',this.line('action-'+d.kind,this.cfg.behaviors[d.kind].lines));d.spoken=true;d.nextAction=this.clock+this.range(this.cfg.departure.actionBubbleRepeatSeconds)}if(['wander','dash','circuit','intuition'].includes(d.kind)&&this.clock>=d.nextMusic){d.nextMusic=this.clock+this.range(this.cfg.notes.repeatCheckSeconds);if(this.clock-this.lastNoteAt>=this.cfg.notes.minimumGapSeconds&&this.random()<this.cfg.notes.probability){this.say('ex','♪','music',this.cfg.notes.seconds);this.lastNoteAt=this.clock}}}
 blocksParty(){return !!this.detached||this.isHeld()}
 startSleep(force=false){if(!force&&!this.canSleep())return false;this.clearIdle();const p=[this.getState().leader,this.getState().follower].find(p=>p.id==='ex');this.idleSleep={until:this.clock+this.range(this.cfg.idleSleep.seconds)};this.markSleep('idle');p.pose=this.cfg.idleSleep.pose;p.poseTimeMs=0;this.E.animate(p,0,false,this.data.characters);this.onHoldChange?.(true);this.saySleep();this.record('companion-idle-sleep',{seconds:this.idleSleep.until-this.clock});return true}
 saySleep(){if(this.bubbles.get('ex')?.kind!=='idle-sleep')this.say('ex',this.cfg.idleSleep.text,'idle-sleep',Infinity)}
 wakeSleep(){if(!this.idleSleep)return;this.sleepReadyAt=Math.max(this.sleepReadyAt,this.clock+this.cfg.sleep.cooldownSeconds);this.idleSleep=null;const s=this.getState?.(),p=s&&[s.leader,s.follower].find(p=>p.id==='ex');if(p){delete p.pose;delete p.poseTimeMs}if(this.bubbles.get('ex')?.kind==='idle-sleep')this.bubbles.delete('ex');this.nextSpeech=this.idle+this.range(this.timing().repeat);this.onHoldChange?.(false)}
 startApproach(options={}){const s=this.getState();if(this.detached||this.approach||this.idleSleep||this.isHeld()||s.phase!=='explore'||s.step||s.leader.id!=='bird')return {ok:false,reason:'近距離会話はバードの待機中のみです。'};const g=this.graph(),choices=g&&this.candidates(g),legs=g&&this.plan('approach',g,choices);if(!legs)return {ok:false,reason:'安全な近距離の目的地がありません。'};this.clearIdle();this.approach={kind:'approach',legs,target:legs[0].target,route:legs[0].route,index:1,legIndex:0,testing:!!options.testing,nextAction:Infinity,nextMusic:Infinity};this.onHoldChange?.(true);this.startLeg(0);this.executionCounts.approach=(this.executionCounts.approach||0)+1;this.record('companion-approach');return {ok:true,kind:'approach',attached:true}}
 endApproach(){if(!this.approach)return;this.approach=null;const p=this.getState?.()?.follower;if(p){delete p.pose;delete p.poseTimeMs;this.E.animate(p,0,false,this.data.characters)}this.bubbles.delete('ex');this.onHoldChange?.(false)}
 selectPlan(force=null,chain=false){
  const field=this.getMap().id==='HUB'?'hallWeight':'mazeWeight';let ids=Object.keys(this.cfg.behaviors).filter(id=>(this.cfg.behaviors[id][field]||0)>0&&(!chain||id!=='follow')&&(!this.test.always||id!=='follow')&&(id!=='sleep'||this.canSleep(true)));const previous=this.recentKinds.at(-1),avoidPrevious=!!previous;if(!force&&avoidPrevious&&ids.some(id=>id!==previous))ids=ids.filter(id=>id!==previous);if(force)ids=[force];if(!force){
   if(!chain&&!this.test.always){
    const weights=Object.values(this.cfg.behaviors);
    const total=weights.reduce((n,b)=>n+(b[field]||0),0);
    if(this.random()<(this.cfg.behaviors.follow[field]||0)/total)return {ok:true,kind:'follow'};
   }
   ids=Object.keys(this.cfg.generalWeights).filter(id=>(id!=='sleep'||this.canSleep(true))&&(!avoidPrevious||id!==previous));
  }
  let kind=force||this.weighted(ids,this.cfg.generalWeights);if(kind==='follow'){this.lastDecision={kind,reason:'Retain normal following'};return {ok:true,kind}}const g=this.graph();if(!g){this.failureReason='No shared reachable component for both actors';return {ok:false,reason:this.failureReason}}const choices=this.candidates(g,false),failures=[];while(ids.length){if(kind==='follow'){this.lastDecision={kind,reason:'Retain normal following',failures};return {ok:true,kind}}let actual=kind;if(['wander','intuition'].includes(kind))this.loadIntuition(g,choices);if(!force&&kind==='wander'&&this.getMap().id!=='HUB'&&choices.intuition.length&&this.random()<this.cfg.hiddenIntuition.mazeExplorationProbability)actual='intuition';const legs=choices[actual]?.length&&this.plan(actual,g,choices);this.lastDecision={kind:actual,category:kind,candidates:Object.fromEntries(Object.entries(choices).map(([id,a])=>[id,a.length])),reason:legs?'ready':'no reachable plan',failures};if(legs){this.failureReason=failures.length?failures.join('; '):null;return {ok:true,kind:actual,category:kind,legs}}failures.push(actual+': no collision-safe destination/route');ids=ids.filter(id=>id!==kind);if(force)break;kind=this.weighted(ids,this.cfg.generalWeights)}if(chain&&!force&&avoidPrevious&&choices[previous]?.length&&(previous!=='sleep'||this.canSleep(true))){const legs=this.plan(previous,g,choices);if(legs){this.failureReason='Only previous behavior remains reachable; repeat avoidance relaxed';return {ok:true,kind:previous,legs}}}this.failureReason=failures.join('; ')||'No valid behavior in this reachable area';return {ok:false,reason:this.failureReason}}
 countBehavior(){const d=this.detached;this.executionCounts[d.kind]=(this.executionCounts[d.kind]||0)+1;d.history.push(d.kind);const category=d.kind==='intuition'?'wander':d.kind;this.recentKinds.push(category);this.recentKindTimes[category]=this.clock;this.recentKinds=this.recentKinds.slice(-8);this.chainHistory.push({trip:d.trip,kind:d.kind,at:this.clock});if(this.chainHistory.length>100)this.chainHistory.shift();this.store.seeBehavior(this.cfg.behaviors[d.kind].parent||d.kind)}
 finishBehavior(){const d=this.detached||this.approach;if(d===this.approach){d.state='waiting';d.until=this.clock+this.range(this.cfg.approach.holdSeconds);this.faceBird();return}if(d.kind==='circuit'){this.beginReturn();return}if(d.kind==='sleep'||(d.kind==='intuition'&&d.target.foundExit)){d.state=d.kind==='sleep'?'sleeping':'waiting';return}d.state='chain-wait';d.pauseRemaining=this.range(this.cfg.departure.chainPauseSeconds)}
 continueTrip(){const d=this.detached,result=this.selectPlan(null,true);if(!result.ok){d.state='chain-wait';d.pauseRemaining=this.range(this.cfg.departure.chainPauseSeconds);this.record('companion-chain-plan-failed',{reason:result.reason});return false}Object.assign(d,{kind:result.kind,legs:result.legs,nextMusic:this.clock+this.range(this.cfg.notes.firstCheckSeconds)});this.bubbles.delete('ex');this.countBehavior();this.record('companion-chain',{trip:d.trip,kind:d.kind});this.startLeg(0);return true}
 canSleep(general=false){
  const d=this.detached;
  return this.clock>=this.sleepReadyAt&&!this.idleSleep&&!this.isHeld()&&this.getState().phase==='explore'&&
   !['sleeping','chasing','returning','reuniting','announcing'].includes(d?.state)&&
   (!general||!!d&&(d.explorationSeconds||0)>=this.cfg.sleep.minimumExplorationSeconds);
 }
 tickDetachedSleep(dt){
  const d=this.detached;if(!d||d.reuniting)return;
  if(d.state==='sleeping'){
   if(this.clock<d.sleepUntil)return;
   delete d.sleepUntil;delete this.getState().follower.pose;delete this.getState().follower.poseTimeMs;
   this.bubbles.delete('ex');this.sleepReadyAt=this.clock+this.cfg.sleep.cooldownSeconds;
   d.state='chain-wait';d.pauseRemaining=0;d.kind='wander';d.arrived=false;d.completedTarget=false;
   this.record('companion-natural-wake',{trip:d.trip});
  }else if(['traveling','observing','pausing','chain-wait'].includes(d.state))d.explorationSeconds=(d.explorationSeconds||0)+dt;
 }
 markSleep(variant){this.sleepReadyAt=this.clock+this.cfg.sleep.cooldownSeconds;this.record('companion-fell-asleep',{variant,cooldown:this.sleepReadyAt-this.clock})}
 announceReturn(trip){if(trip.gKey||this.getMap().id==='E'&&this.renderer.mazeE.travelProgress.pending)return;
  if(!trip.autoReturned||trip.returnMessageChecked)return;trip.returnMessageChecked=true;
  const message=this.data.idleInteractions.returnMessage;
  if(this.clock-this.lastReturnMessageAt<message.cooldownSeconds){this.record('companion-return-roll',{trip:trip.trip,shown:false,reason:'cooldown'});return}
  const roll=this.returnRandom(),shown=roll<message.probability;this.record('companion-return-roll',{trip:trip.trip,roll,probability:message.probability,shown});
  if(!shown)return;trip.returnAnnounced=true;this.lastReturnMessageAt=this.clock;this.say('ex',message.text,'return',message.seconds);this.record('companion-return-message',{trip:trip.trip});
 }
 resumeAutonomy(){this.resetIdle();this.nextRoll=this.test.fast?this.timing().depart:this.range(this.cfg.departure.rejoinSeconds);this.record('companion-autonomy-resumed',{nextRollIn:this.nextRoll,sleepCooldown:Math.max(0,this.sleepReadyAt-this.clock)})}
 rememberTarget(node){const p=this.E.center(node,this.getMap());this.recentTargets.push({region:this.getMap().id,x:p.x,y:p.y,at:this.clock});this.recentTargets=this.recentTargets.slice(-this.cfg.ranges.recentDestinationCount)}
 freshTargets(list){const m=this.getMap(),radius=(this.cfg.ranges.recentDestinationTiles[m.id]??this.cfg.ranges.recentDestinationTiles.default)*m.tileSize,old=this.recentTargets.filter(p=>p.region===m.id&&this.clock-p.at<this.cfg.ranges.recentDestinationSeconds),fresh=list.filter(p=>{const q=this.E.center(p.node,m);return !old.some(a=>Math.hypot(q.x-a.x,q.y-a.y)<radius)});if(fresh.length)return fresh;const last=old.at(-1),different=last?list.filter(p=>{const q=this.E.center(p.node,m);return Math.hypot(q.x-last.x,q.y-last.y)>=radius}):list;return different.length?different:list}
 targetPool(kind,list){if(kind==='wander'){const r=this.cfg.ranges.explorationTiles[this.getMap().id]??this.cfg.ranges.explorationTiles.default,near=list.filter(p=>p.node.d>=r[0]&&p.node.d<=r[1]*(this.random()<.5?2:1));return this.freshTargets(near.length?near:list)}return this.freshTargets(['corner','sleep'].includes(kind)?list:this.farPool(list))}
 sleepPlan(g,choices){const m=this.getMap(),E=this.E,s=this.getState(),c=this.cfg.sleep,mode=this.test.sleepVariant||this.weighted(Object.keys(c.variants),c.variants);let target,route;
  if(mode==='behind'){const vector=[[0,1],[-1,0],[1,0],[0,-1]][s.leader.dir],behind=[{node:g.start},...choices.wander].filter(p=>{const q=E.center(p.node,m),dx=(q.x-s.leader.x)/m.tileSize,dy=(q.y-s.leader.y)/m.tileSize,d=Math.hypot(dx,dy);return this.E.partySeparated(m,s.leader,{...s.follower,...q})&&d>=c.behindDistanceTiles[0]&&d<=c.behindDistanceTiles[1]&&dx*vector[0]+dy*vector[1]<0&&this.segmentSafe(q,s.leader)});target=this.choose(this.freshTargets(behind));if(target){route=target.node.d?this.route(g,target.node):[{x:s.follower.x,y:s.follower.y}];target={...target,sleepVariant:'behind'}}}
  if(mode==='route'){target=this.choose(this.targetPool('wander',choices.wander));route=target&&this.route(g,target.node);if(route?.length>2){route=route.slice(0,Math.max(2,Math.floor(route.length*this.range(c.routeFraction))));target={node:g.nodes.get(g.key(E.tile(route.at(-1),m))),sleepVariant:'route'}}}
  if(!route){target=this.choose(this.targetPool('sleep',choices.sleep));route=target&&this.route(g,target.node);if(target)target={...target,sleepVariant:'corner'}}
  return route?[{route,target,hold:0}]:null;
 }
 beginReturn(){const d=this.detached;d.state='returning';d.returnGoal=null;d.returnRepathAt=0;d.route=[];d.index=0;this.bubbles.delete('ex');this.record('companion-return-start',{trip:d.trip})}
 moveReturn(dt){if(this.renderer.mazeE?.returnNPC(dt))return;const d=this.detached,s=this.getState(),m=this.getMap(),E=this.E,p=s.follower;if(!d||d.state!=='returning')return;const join=this.renderer.followDistance(m)+m.tileSize*.25;
  if(Math.hypot(p.x-s.leader.x,p.y-s.leader.y)<=join&&this.segmentSafe(p,s.leader)){this.E.animate(p,0,false,this.data.characters);delete p.pose;delete p.poseTimeMs;d.autoReturned=true;this.detached=null;this.autoReturns++;this.resumeAutonomy();this.onRejoin();this.announceReturn(d);this.record('companion-auto-return',{trip:d.trip});return}
  const birdTile=E.tile(s.leader,m),key=birdTile.x+','+birdTile.y;if(this.clock>=d.returnRepathAt&&(key!==d.returnGoal||d.index>=d.route.length)){const g=this.graph(),target=g?.nodes.get(g.key(birdTile)),route=target&&this.route(g,target);d.returnRepathAt=this.clock+(route?this.cfg.return.repathSeconds:this.cfg.return.retrySeconds);if(!route){this.failureReason='Return target temporarily blocked; retrying without teleport';E.animate(p,0,false,this.data.characters);return}d.route=route;d.index=1;d.target={node:target,object:'バード'};d.returnGoal=key;this.failureReason=null}
  let remaining=dt,guard=0;while(remaining>1e-8&&d.index<d.route.length&&guard++<100){const to=d.route[d.index],dx=to.x-p.x,dy=to.y-p.y,dist=Math.hypot(dx,dy),speed=m.tileSize/m.movement.stepSeconds*this.cfg.motion.runMultiplier;if(dist<1e-7){d.index++;continue}const used=Math.min(remaining,dist/speed),f=used*speed/dist,next={x:p.x+dx*f,y:p.y+dy*f};if(!this.segmentSafe(p,next)){d.route=[];d.index=0;d.returnGoal=null;break}p.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);this.partyMove(p,next,used);if(Math.hypot(p.x-next.x,p.y-next.y)>1e-6){d.returnGoal=null;d.returnRepathAt=this.clock+this.cfg.return.retrySeconds;this.avoidPartner(d)}d.speedMultiplier=this.cfg.motion.runMultiplier;E.animate(p,used*this.cfg.motion.runAnimationRate,true,this.data.characters);remaining-=used;if(Math.hypot(p.x-to.x,p.y-to.y)<1e-6)d.index++}if(!d.route.length)E.animate(p,0,false,this.data.characters);
 }
 distanceView(){return Math.min(this.renderer.canvas.width,this.renderer.canvas.height)/this.renderer.viewScale}
 checkDistanceApproach(){const d=this.detached,s=this.getState(),c=this.cfg.distanceApproach;if(this.getMap().id==='E'&&d?.eWarped)return;if(!c.enabled||!d||d.reuniting||['announcing','returning','proximity','chasing'].includes(d.state)||this.isHeld()||s.leader.id!=='bird'||s.phase!=='explore'||this.renderer.dungeon?.suspendsCompanions())return;
  if(Math.hypot(s.follower.x-s.leader.x,s.follower.y-s.leader.y)<=this.distanceView()*c.startViewportFraction)return;
  d.proximityPrevious={state:d.state,kind:d.kind};d.state='proximity';d.route=[];d.index=0;d.proximityRepathAt=0;d.proximityGoal=null;this.bubbles.delete('ex');delete s.follower.pose;delete s.follower.poseTimeMs;this.clearIdle();this.record('companion-distance-start',{trip:d.trip,kind:d.kind});
 }
 moveDistanceApproach(dt){const d=this.detached,s=this.getState(),m=this.getMap(),E=this.E,c=this.cfg.distanceApproach,p=s.follower,stop=Math.max(this.renderer.followDistance(m)*1.5,this.distanceView()*c.stopViewportFraction);
  if(Math.hypot(p.x-s.leader.x,p.y-s.leader.y)<=stop&&this.segmentSafe(p,s.leader)){E.animate(p,0,false,this.data.characters);const sleeping=d.proximityPrevious?.state==='sleeping';d.state=sleeping?'sleeping':'chain-wait';d.pauseRemaining=this.range(c.resumeExplorationSeconds);d.route=[];d.index=0;d.proximityPrevious=null;if(sleeping){p.pose='sleep';this.actionBubbles()}this.record('companion-distance-stop',{trip:d.trip,detached:true});return}
  if(this.clock>=d.proximityRepathAt&&(!d.proximityGoal||Math.hypot(s.leader.x-d.proximityGoal.x,s.leader.y-d.proximityGoal.y)>=c.targetChangeWorld||d.index>=d.route.length)){
   const raw=E.worldRoute(m,p,[{x:s.leader.x,y:s.leader.y}],s.gateOpen,['ex','bird'],{startDirection:p.dir,allowLinks:false}),route=[{x:p.x,y:p.y},...raw.map(n=>n.world)];
   const valid=raw.length&&route.slice(1).every((to,i)=>this.segmentSafe(route[i],to));d.proximityRepathAt=this.clock+(valid?c.repathSeconds:c.retrySeconds);d.proximityGoal={x:s.leader.x,y:s.leader.y};
   if(!valid){this.failureReason='Distance approach has no safe route; retrying without teleport';d.route=[];d.index=0;E.animate(p,0,false,this.data.characters);return}d.route=route;d.index=1;this.failureReason=null;this.record('companion-distance-route',{points:route.length,trip:d.trip});
  }
  let left=dt,guard=0;while(left>1e-8&&d.index<d.route.length&&guard++<100){const to=d.route[d.index],dx=to.x-p.x,dy=to.y-p.y,dist=Math.hypot(dx,dy),speed=m.tileSize/m.movement.stepSeconds;if(dist<1e-7){d.index++;continue}const used=Math.min(left,dist/speed),f=used*speed/dist,next={x:p.x+dx*f,y:p.y+dy*f};if(!this.segmentSafe(p,next)){d.route=[];d.index=0;d.proximityGoal=null;break}p.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);this.partyMove(p,next,used);if(Math.hypot(p.x-next.x,p.y-next.y)>1e-6){d.returnGoal=null;d.returnRepathAt=this.clock+this.cfg.return.retrySeconds;this.avoidPartner(d)}d.speedMultiplier=1;E.animate(p,used,true,this.data.characters);left-=used;if(Math.hypot(p.x-to.x,p.y-to.y)<1e-6)d.index++}if(d.index>=d.route.length)E.animate(p,0,false,this.data.characters);
 }
 avoidPartner(d){if(this.clock<(d.avoidAt||0))return;d.avoidAt=this.clock+this.data.events.partySpacing.repathSeconds;const m=this.getMap(),s=this.getState(),p=s.follower,E=this.E,goal=d.state==='proximity'?d.proximityGoal:d.state==='returning'?s.leader:E.center(d.target.node,m);if(!goal||!E.partySeparated(m,s.leader,{...p,...goal}))return;const route=E.worldRoute(m,p,[goal],s.gateOpen,[p.id],{allowLinks:false,avoidActors:[s.leader]});if(route.length){d.route=[{x:p.x,y:p.y},...route.map(n=>n.world)];d.index=1;this.record('companion-partner-detour',{points:d.route.length})}}
 exBusy(){const d=this.detached;return !!this.idleSleep||!!d&&(d.kind==='sleep'||d.kind==='corner'||d.state==='traveling'||d.state==='observing'||d.state==='returning')}
 exCanReply(){return !this.exBusy()&&!this.detached&&!this.isHeld()}
 askEx(){if(!this.comboReady('directionQuestion'))return false;this.clearIdle();this.rememberCombo('directionQuestion');const q=this.data.idleInteractions.listening;this.question={stage:'direction',region:this.getMap().id,leader:this.getState().leader.id,askedAt:this.clock,deadline:this.clock+this.range(q.waitSeconds),replyAt:this.clock+this.range(q.replyDelaySeconds),willReply:this.exCanReply()&&this.random()<q.awakeReplyProbability};this.say('bird',q.question,'question');this.record('companion-question',{deadline:this.question.deadline});return true}
 respondToQuestion(){const q=this.question;if(!q||!this.exCanReply())return false;const cfg=this.data.idleInteractions.listening,text=q.stage==='followup'?cfg.reply:this.choose(cfg.directionReplies);if(!text)return false;this.bubbles.delete('bird');this.say('ex',text,'response');this.question=null;this.record('companion-question-response',{branch:q.stage});return true}
 advanceQuestion(){const q=this.question;if(!q)return;const s=this.getState();if(q.region!==this.getMap().id||q.leader!==s.leader.id){this.clearIdle();return}if(q.stage==='followup'){if(this.clock>=q.replyAt){if(!this.respondToQuestion())this.question=null}return}if(q.willReply&&this.clock>=q.replyAt){q.willReply=false;if(this.respondToQuestion())return}if(this.clock>=q.deadline){if(!this.idleSleep&&this.detached?.state!=='sleeping')this.bubbles.delete('ex');this.say('bird',this.data.idleInteractions.listening.followUp,'question');q.stage='followup';q.replyAt=this.clock+this.range(this.data.idleInteractions.listening.replyDelaySeconds);this.record('companion-question-unanswered')}}
 speakingActor(){const s=this.getState(),b=[...this.bubbles].filter(([id,a])=>a.speaking&&a.until>this.clock);b.sort((a,b)=>b[1].startedAt-a[1].startedAt||(a[0]===s.leader.id?-1:1));return b[0]?.[0]||null}
};
