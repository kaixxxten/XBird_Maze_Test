/* Durable exploration/achievement data. Attempt state stays in game.js. */
window.XBProgress=(()=>{
 const copy=x=>structuredClone(x),integer=n=>Number.isFinite(n)?Math.max(0,Math.min(1000000,Math.floor(n))):0;
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function dungeonState(data,raw){
  if(!data.dungeonD)return null;const candidates=data.dungeonD.trueCandidates,r=raw&&typeof raw==='object'?raw:{};
  let trueTorch=candidates.includes(r.trueTorch)?r.trueTorch:null;
  if(trueTorch===null){const n=new Uint32Array(1);crypto.getRandomValues(n);trueTorch=candidates[n[0]%candidates.length]}
  const state={schema:1,runId:typeof r.runId==='string'?r.runId:crypto.randomUUID(),stage:'dormant',location:'HUB',plazaTriggered:false,plazaDone:false,trapTriggered:false,trapOpen:1,fogElapsed:0,hintRead:false,trueQuestionDone:false,rescued:false,followupDone:false,clearSceneDone:false,trueTorch,falseFound:[],pending:null,checkpoint:null,movedSinceRescue:0,...r};
  state.extinguishedTorches=[...new Set((Array.isArray(r.extinguishedTorches)?r.extinguishedTorches:[...(r.falseFound||[]).filter(id=>r.stage!=='fake-dialogue'||id!==(r.falseFound||[]).at(-1)),...(r.trueQuestionDone&&r.trapOpen===1?[trueTorch]:[])]).filter(id=>Number.isInteger(id)&&id>=1&&id<=6))];
  const legacy=!!raw&&!Object.hasOwn(r,'litTorches');state.litTorches=[...new Set((Array.isArray(r.litTorches)?r.litTorches:legacy&&r.trapTriggered?[1,2,3,4,5,6]:[]).filter(id=>Number.isInteger(id)&&id>=1&&id<=6))];state.ignitionDone=r.ignitionDone===true||(legacy&&r.trapTriggered===true);state.statueCameraDone=r.statueCameraDone===true||(legacy&&r.plazaDone===true);state.noticeCameraDone=r.noticeCameraDone===true||(legacy&&r.soloStarted===true);
  // A completed ignition cannot have missing unexamined flames, even in a partial old save.
  if(state.ignitionDone||state.trapTriggered&&['solo-hint','hint-dialogue','torch-search','fake-dialogue','rescue-quiz','return'].includes(state.stage)){
   state.ignitionDone=true;
   for(const {id} of data.dungeonD.blueTorches)if(!state.litTorches.includes(id)&&!state.extinguishedTorches.includes(id))state.litTorches.push(id);
  }
  state.trueTorch=trueTorch;state.falseFound=[...new Set((Array.isArray(r.falseFound)?r.falseFound:[]).filter(n=>Number.isInteger(n)&&n>=1&&n<=6&&n!==trueTorch))];state.trapOpen=Math.max(0,Math.min(1,Number(state.trapOpen)||0));state.fogElapsed=Math.max(0,Math.min(data.dungeonD.fog.transitionSeconds,Number(state.fogElapsed)||0));return state;
 }
  function cooperationState(raw){
   const r=raw&&typeof raw==='object'?raw:{},ids=['attack','balance','defense','stamina'],legacy=(r.schema||1)<2;
   const s={schema:4,room:[1,2,3,4].includes(r.room)?r.room:1,location:r.location==='C'?'C':'HUB',arrivalCue:['ex','bird'].includes(r.arrivalCue)?r.arrivalCue:null,checkpoint:r.checkpoint&&Array.isArray(r.checkpoint.actors)?{leader:r.checkpoint.leader==='ex'?'ex':'bird',actors:r.checkpoint.actors.filter(p=>['ex','bird'].includes(p.id)&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=2700&&p.y>=0&&p.y<=3900).map(p=>({id:p.id,x:p.x,y:p.y,dir:[0,1,2,3].includes(p.dir)?p.dir:0}))}:null};
   for(const id of ['introDone','tutorialDone','room1Open','room2Open','splitIntroDone','reunionDone','hintsShown','hintSceneDone','firstWrongDone','realizationDone','solved','successSceneDone','clearDone','waitCueDone','memoryIntroDone','memoryNeedsRetry','memoryControlGuideDone','memoryCompletePending'])s[id]=r[id]===true;
   s.splitPlanDone=r.splitPlanDone===true||r.splitIntroDone===true;s.phaseOneSolved=r.phaseOneSolved===true||s.solved;
   s.crossGates={left:r.crossGates?.left===true||(legacy&&s.room2Open),right:r.crossGates?.right===true||(legacy&&s.room2Open)};
   s.crossPlates={left:r.crossPlates?.left===true||(legacy&&s.room2Open),right:r.crossPlates?.right===true||(legacy&&s.room2Open)};s.room2Open=s.crossGates.left&&s.crossGates.right;
   s.routeOrder=[...new Set((Array.isArray(r.routeOrder)?r.routeOrder:[]).filter(id=>['ex','bird'].includes(id)))].slice(0,2);s.routeOrderInferred=r.routeOrderInferred===true;if(s.routeOrder.length<2&&(s.reunionDone||s.hintSceneDone||s.firstWrongDone||s.phaseOneSolved)){s.routeOrder.push(...['ex','bird'].filter(id=>!s.routeOrder.includes(id)));s.routeOrderInferred=true}
   s.fallCount=Math.max(integer(r.fallCount),s.firstWrongDone?1:0);s.lastFallLeader=['ex','bird'].includes(r.lastFallLeader)?r.lastFallLeader:null;s.thirdFallSceneDone=r.thirdFallSceneDone===true;s.thirdFallPendingLeader=!s.thirdFallSceneDone&&['ex','bird'].includes(r.thirdFallPendingLeader)?r.thirdFallPendingLeader:null;s.pendingFall=r.pendingFall&&Number.isInteger(r.pendingFall.count)&&r.pendingFall.count===s.fallCount&&['ex','bird'].includes(r.pendingFall.leader)?{count:s.fallCount,leader:r.pendingFall.leader,first:r.pendingFall.first===true}:null;
   // A round is an answer within one challenge. Only awarded tiers advance the challenge.
   const progressive=(r.schema||1)>=4;
   if(!s.phaseOneSolved){s.memoryCompletePending=false;s.memoryNeedsRetry=false;s.memoryIntroDone=false;s.memoryControlGuideDone=false}
   s.memoryCompletedTiers=s.solved||s.memoryCompletePending?3:s.phaseOneSolved?Math.min(2,integer(r.memoryCompletedTiers)):0;
   s.memoryTier=Math.min(3,s.memoryCompletedTiers+1);
   const sequence=r.memorySequence,valid=s.phaseOneSolved&&!s.memoryNeedsRetry&&progressive&&Array.isArray(sequence)&&sequence.length===s.memoryTier&&sequence.every(pair=>Array.isArray(pair)&&pair.length===2&&pair[0]!==pair[1]&&pair.every(id=>ids.includes(id)))&&(sequence.length===1||!sequence.every(pair=>pair.join()===sequence[0].join()));
   if(r.memoryFailureReasons&&typeof r.memoryFailureReasons==='object')s.memoryFailureReasons={actor:r.memoryFailureReasons.actor===true,plate:r.memoryFailureReasons.plate===true};s.memoryAchievementTracked=r.memoryAchievementTracked===true;s.memoryAchievementFailed=r.memoryAchievementFailed===true;
   s.memorySequence=valid?sequence.map(p=>p.slice()):[];s.memoryRound=s.solved||s.memoryCompletePending?3:valid&&integer(r.memoryRound)<s.memoryTier?integer(r.memoryRound):0;s.memoryAttempt=integer(r.memoryAttempt);return s;
  }

  const sushiChests=['A:sushi-1','E:sushi','G:sushi'];
  const sushiCount=opened=>sushiChests.filter(key=>opened[key]===true).length;

  class Store{
  constructor(data,dev=false){this.data=data;this.key=data.achievements.storageKey+(dev?'.development':'');this.development=dev;this.unlockKey=this.key+'.unlocked.v1';this.durableUnlocks={};this.worldKey=this.key+'.world.v1';this.dungeonKey=this.key+'.dungeon-D.v1';this.gOutcomeKey=this.key+'.g-outcome.v1';this.listeners=[];this.notifiers=[];this.storageAvailable=true;
   let saved=null;try{saved=JSON.parse(localStorage.getItem(this.key)||'null');const world=JSON.parse(localStorage.getItem(this.worldKey)||'null');if(world)saved={...saved,worldProgress:world};const dungeon=JSON.parse(localStorage.getItem(this.dungeonKey)||'null');if(dungeon)saved={...saved,worldProgress:{...saved?.worldProgress,dungeonD:dungeon}}}catch{this.storageAvailable=false}this.value=this.sanitize(saved);this.commit(false);
  }
  sanitize(raw){const ids=this.data.exploration.regionIds,valid=this.data.achievements.behaviorIds,r=raw&&typeof raw==='object'?raw:{};
   const counters={};for(const id of ['rescues','wakes','exWrongStreak','unmaskedClears','escapes','intuitionRescues','hiddenEndings'])counters[id]=integer(r.counters?.[id]);
   const world=this.sanitizeWorld(r.worldProgress),flags=world.playedEvents;
   if(r.completed?.A===true||world.gates.A)world.solvedPuzzles['A:0']=true;
   if(this.data.exploration.finalExit.enabled&&!r.worldProgress?.playedEvents?.['v52:layout']){
    if(flags.northStairs||r.escaped===true||['A','B','C','D'].every(id=>r.completed?.[id]===true))flags['v52:legacyUnlock']=true;
    if(r.escaped===true)flags.northStairs=true;
   }
   if(r.completed?.G===true&&!flags['G:afterFirstEscape']&&!flags['G:beforeFirstEscape'])flags['G:clearOrderUnknown']=true;
   if(!this.development&&this.data.exploration.finalExit.enabled){
    const outcome=this.readGOutcomes()[world.dungeonD?.runId];
    if(outcome==='played')flags.allClearScene=flags['E:escapeScene']=true;
    if(outcome==='before')flags['G:beforeFirstEscape']=true;
    if(outcome==='unknown')flags['G:clearOrderUnknown']=true;
   }
   return {schema:1,worldProgress:world,readDialogues:Object.fromEntries((this.data.progressDialogue?.stages||[]).filter(d=>r.readDialogues?.[d.id]===true).map(d=>[d.id,true])),completed:Object.fromEntries(ids.filter(id=>r.completed?.[id]===true).map(id=>[id,true])),counters,seenBehaviors:[...new Set((Array.isArray(r.seenBehaviors)?r.seenBehaviors:[]).filter(id=>valid.includes(id)))],unlocked:this.sanitizeUnlocks(r.unlocked),escaped:r.escaped===true,collapsed:typeof r.collapsed==='boolean'?r.collapsed:null};
  }
  sanitizeWorld(raw){const r=raw&&typeof raw==='object'?raw:{},flags=value=>Object.fromEntries(Object.entries(value||{}).filter(([k,v])=>v===true&&/^[A-Za-z0-9_.:-]{1,120}$/.test(k))),items=Object.fromEntries(Object.keys(this.data.treasures?.items||{}).map(k=>[k,integer(r.items?.[k])])),playedEvents=flags(r.playedEvents),pendingEvents=flags(r.pendingEvents),openedChests=flags(r.openedChests);
   if(r.mazeG?.sushi===true)openedChests['G:sushi']=true;
   playedEvents['v52:layout']=true;for(const [id,item]of Object.entries(this.data.treasures?.items||{})){const e=item.thresholdEvent;if(!e)continue;const count=id==='ankoCreamSushi'?sushiCount(openedChests):items[id];
    if(count>=e.count&&!playedEvents[e.id])pendingEvents[e.id]=true;
    else if(id==='ankoCreamSushi')delete pendingEvents[e.id]}for(const id of Object.keys(playedEvents))delete pendingEvents[id];return {mazeEProgress:{player:integer(r.mazeEProgress?.player),npc:integer(r.mazeEProgress?.npc),pending:r.mazeEProgress?.pending===true,watched:r.mazeEProgress?.watched===true,trophy:r.mazeEProgress?.trophy===true},mazeG:XBMazeG.restore(r.mazeG),mobileIntroDone:r.mobileIntroDone===true,cooperationC:cooperationState(r.cooperationC),dungeonD:dungeonState(this.data,r.dungeonD),solvedPuzzles:flags(r.solvedPuzzles),gates:flags(r.gates),openedChests,items,playedEvents,pendingEvents,testSequence:integer(r.testSequence)}}
  readGOutcomes(){
   try{
    const history=JSON.parse(localStorage.getItem(this.gOutcomeKey)||'null');
    if(history&&typeof history==='object'&&!Array.isArray(history))return history;
   }catch{}
   return {};
  }
  rememberGOutcome(){
   if(this.development||!this.data.exploration.finalExit.enabled)return;
   const {dungeonD,playedEvents:flags}=this.value.worldProgress,runId=dungeonD?.runId;
   if(typeof runId!=='string'||!/^[0-9a-f-]{36}$/i.test(runId))return;
   const status=flags.allClearScene||flags['E:escapeScene']?'played':
     flags['G:beforeFirstEscape']?'before':flags['G:clearOrderUnknown']?'unknown':null;
   if(!status||this.lastGOutcome?.runId===runId&&this.lastGOutcome.status===status)return;
   // Changing slots cannot undo a completed film or grant eligibility retroactively.
   const history=this.readGOutcomes(),previous=history[runId];
   const outcome=previous==='played'||status==='played'?'played':previous==='before'||status==='before'?'before':'unknown';
   if(previous!==outcome)localStorage.setItem(this.gOutcomeKey,JSON.stringify({...history,[runId]:outcome}));
   this.lastGOutcome={runId,status};
  }
  solvePuzzle(region,stage){const key=region+':'+stage;if(this.value.worldProgress.solvedPuzzles[key])return;this.value.worldProgress.solvedPuzzles[key]=true;this.commit()}
  saveDungeon(state){this.value.worldProgress.dungeonD=state;this.commit()}
  startNewRun(){const counters=this.value.counters;this.value={...this.value,worldProgress:this.sanitizeWorld(null),completed:{},readDialogues:{},escaped:false};counters.exWrongStreak=0;this.commit()}
  openEmpty(key){if(this.value.worldProgress.openedChests[key])return false;this.value.worldProgress.openedChests[key]=true;this.commit();return true}
  gateUnlocked(id){return this.value.worldProgress.gates[id]===true}
  unlockGate(id){if(this.gateUnlocked(id))return;this.value.worldProgress.gates[id]=true;this.commit()}
  collect(key,item,quantity=1){
   const w=this.value.worldProgress,def=this.data.treasures.items[item];
   if(!def||w.openedChests[key]||quantity<1)return false;
   const sushi=item==='ankoCreamSushi'&&sushiChests.includes(key);
   const recorded=w.items[item]||0,before=sushi?sushiCount(w.openedChests):recorded;
   w.openedChests[key]=true;w.items[item]=integer(recorded+quantity);
   const count=sushi?sushiCount(w.openedChests):w.items[item],e=def.thresholdEvent;
   let event=null;
   if(e&&before<e.count&&count>=e.count&&!w.playedEvents[e.id]&&!w.pendingEvents[e.id]&&
      (item!=='ankoCreamSushi'||sushi||this.development&&key.startsWith('_test.'))){
    w.pendingEvents[e.id]=true;event=e.id;
   }
   this.commit();return {key,item,quantity,count,event};
  }
  finishCollectionEvent(id){if(!this.value.worldProgress.pendingEvents[id])return;delete this.value.worldProgress.pendingEvents[id];this.value.worldProgress.playedEvents[id]=true;this.commit()}
  testCollect(item){if(!this.development)return false;const key='_test.'+(++this.value.worldProgress.testSequence);return this.collect(key,item,1)}
  snapshot(){
   const s=copy(this.value),cfg=this.data.exploration;
   const count=(cfg.displayRegionIds||cfg.regionIds).filter(id=>s.completed[id]).length;
   const explored=Object.fromEntries(['A','B','C','D','E','F','G','H'].map(id=>[id,
    id!=='F'&&id!=='H'&&s.completed[id]===true]));
   const primary=cfg.phaseOneRegionIds.filter(id=>s.completed[id]).length;
   const legacyUnlock=cfg.finalExit.enabled&&s.worldProgress.playedEvents['v52:legacyUnlock']===true;
   const secondWaveUnlocked=legacyUnlock||primary>0&&primary===cfg.phaseOneRegionIds.length;
   return {...s,count,explored,primary,secondWaveUnlocked,finalUnlocked:secondWaveUnlocked&&cfg.finalExit.enabled,
    allFormalCleared:['A','B','C','D','E','G'].every(id=>s.completed[id]===true),
    hiddenEndingUnlocked:count>=cfg.totalRegions,storageAvailable:this.storageAvailable};
  }
  unreadDialogue(nearCenter=false){const s=this.value,count=(this.data.exploration.displayRegionIds||this.data.exploration.regionIds).filter(id=>s.completed[id]).length;return (this.data.progressDialogue?.stages||[]).find(d=>(!d.requiresEvent||nearCenter&&!s.escaped&&s.worldProgress.playedEvents[d.requiresEvent])&&count>=d.minimumClears&&!(d.unlessAllCleared?.every(id=>s.completed[id]))&&(d.requiresRegions||[]).every(id=>s.completed[id])&&(!d.maximumClears||count<=d.maximumClears)&&!s.readDialogues[d.id]&&(d.requiresRead||[]).every(id=>s.readDialogues[id]))||null}
  readDialogue(id){if(!(this.data.progressDialogue?.stages||[]).some(d=>d.id===id)||this.value.readDialogues[id])return;this.value.readDialogues[id]=true;this.commit()}
  subscribe(fn){this.listeners.push(fn)}
  onUnlock(fn){this.notifiers.push(fn)}
  sanitizeUnlocks(raw){
   return Object.fromEntries(this.data.achievements.achievements.filter(a=>typeof raw?.[a.id]==='string').map(a=>[a.id,raw[a.id]]));
  }
  syncUnlocks(){
   // The separate record is authoritative for trophies, regardless of the loaded slot.
   let stored={};
   try{stored=this.sanitizeUnlocks(JSON.parse(localStorage.getItem(this.unlockKey)||'null'))}catch{}
   this.durableUnlocks={...this.value.unlocked,...this.durableUnlocks,...stored};
   this.value.unlocked={...this.durableUnlocks};
   return stored;
  }
  eventAchievement(counter){
   const w=this.value.worldProgress;
   if(counter==='teleportAddict')return w.playedEvents['E:teleportAddict']?1:0;
   if(counter==='aSushiComplete')return sushiCount(w.openedChests)===sushiChests.length&&w.playedEvents['sushi-third']?1:0;
   if(counter==='memoryPerfect')return w.playedEvents['C-memory-perfect']?1:0;
   if(counter==='rescueBird')return w.dungeonD?.rescued?1:0;
   if(counter==='constructionBoth')return w.playedEvents['construction:F:complete']&&w.playedEvents['construction:H:complete']?1:0;
   return this.value.counters[counter]||0;
  }
  commit(notify=true){const stored=this.syncUnlocks(),newly=[];for(const a of this.data.achievements.achievements){const c=a.condition,n=c.counter==='taiyaki'?XBMazeG.ids.filter(id=>this.value.worldProgress.mazeG.caught[id]).length:c.counter==='behaviors'?this.value.seenBehaviors.length:this.eventAchievement(c.counter);if(a.enabled&&!this.value.unlocked[a.id]&&n>=c.atLeast){this.value.unlocked[a.id]=new Date().toISOString();newly.push(a)}}
   this.durableUnlocks={...this.value.unlocked};
   try{if(Object.keys(this.durableUnlocks).some(id=>stored[id]!==this.durableUnlocks[id]))localStorage.setItem(this.unlockKey,JSON.stringify(this.durableUnlocks));
   if(this.value.worldProgress.dungeonD)localStorage.setItem(this.dungeonKey,JSON.stringify(this.value.worldProgress.dungeonD));localStorage.setItem(this.worldKey,JSON.stringify(this.value.worldProgress));localStorage.setItem(this.key,JSON.stringify(this.value));this.rememberGOutcome();this.storageAvailable=true}catch{this.storageAvailable=false}
   for(const fn of this.listeners)fn(this.snapshot());if(notify)for(const a of newly)for(const fn of this.notifiers)fn(a);return newly;
  }
  seeBehavior(id){if(!this.data.achievements.behaviorIds.includes(id)||this.value.seenBehaviors.includes(id))return;this.value.seenBehaviors.push(id);this.commit()}
  rescue({sleep=false,intuitionExit=false}={}){this.value.counters.rescues++;if(sleep)this.value.counters.wakes++;if(intuitionExit)this.value.counters.intuitionRescues++;this.commit()}
  quizResult(actor,correct){if(actor==='ex')this.value.counters.exWrongStreak=correct?0:this.value.counters.exWrongStreak+1;else if(this.data.achievements.streakResetOnOtherActor)this.value.counters.exWrongStreak=0;this.commit()}
  complete(id,maskOn,{allowPending=false}={}){if(this.value.completed[id]||!this.data.exploration.regionIds.includes(id)||(!allowPending&&!this.data.exploration.regions[id]?.implemented))return false;this.value.completed[id]=true;
   if(!allowPending&&(id==='C'||id==='G')&&!this.value.escaped&&this.snapshot().allFormalCleared)
    this.value.worldProgress.playedEvents['hallFinalHint:from:'+id]=true;
   if(id==='G'){
    const flags=this.value.worldProgress.playedEvents;
    if(!flags['G:afterFirstEscape']&&!flags['G:beforeFirstEscape']&&!flags['G:clearOrderUnknown']){
     const after=this.value.escaped&&flags.staffFinished;
     flags[after?'G:afterFirstEscape':'G:beforeFirstEscape']=true;
    }
   }
   if(!maskOn)this.value.counters.unmaskedClears++;this.commit();return true}
  escape(){if(!this.snapshot().finalUnlocked||this.value.escaped)return false;this.value.escaped=true;this.value.counters.escapes++;this.commit();return true}
  ending(){if(!this.snapshot().hiddenEndingUnlocked||this.value.counters.hiddenEndings)return false;this.value.counters.hiddenEndings++;this.commit();return true}
  collapse(value){if(this.value.collapsed===value)return;this.value.collapsed=value;this.commit()}
  grantForTest(id){this.syncUnlocks();const a=this.data.achievements.achievements.find(a=>a.id===id);if(!a||this.value.unlocked[id])return false;this.value.unlocked[id]=new Date().toISOString();this.commit();for(const fn of this.notifiers)fn(a);return true}
 }
 class View{
  constructor(store,renderer){this.store=store;this.renderer=renderer;this.queue=[];this.notifying=false;this.markerKey='';this.uiKey='';
   document.body.dataset.debug=String(!!renderer.debug);this.tracker=document.getElementById('questTracker');this.body=document.getElementById('questBody');
   this.regionId=renderer.map.id;this.sessionCollapsed=store.data.exploration.tracker.startCollapsed!==false;document.getElementById('questToggle').onclick=()=>{this.sessionCollapsed=!this.sessionCollapsed;this.render()};
   store.subscribe(()=>this.render());store.onUnlock(a=>{this.queue.push(a);this.nextNotice()});this.render();
  }
  setRegion(id){if(this.regionId===id)return;this.regionId=id;this.render()}
  entrance(id){return this.store.data.regions[id]?.hallPortal?.id||id}
  render(){const s=this.store.snapshot(),cfg=this.store.data.exploration,d=s.worldProgress.dungeonD,q=s.worldProgress.cooperationC,key=JSON.stringify({region:this.regionId,explored:s.explored,completed:s.completed,solvedPuzzles:s.worldProgress.solvedPuzzles,gates:s.worldProgress.gates,escaped:s.escaped,collapsed:this.sessionCollapsed,D:this.regionId==='D'?{trap:d.trapTriggered,hint:d.hintRead,open:d.trapOpen===1,rescued:d.rescued}:null,C:this.regionId==='C'?[q.room1Open,q.room2Open,q.reunionDone,q.hintSceneDone,q.phaseOneSolved,q.memoryTier,q.memoryRound,q.solved]:null,storageAvailable:s.storageAvailable});if(key===this.uiKey)return;this.uiKey=key;
   const construction=this.regionId==='F'||this.regionId==='H';
   const visible=this.regionId==='HUB'||cfg.regionIds.includes(this.regionId),title=construction?'迷宮'+this.regionId+'探索':this.regionId==='HUB'?cfg.title:(cfg.tracker.titleTemplate||'迷宮{region}からの脱出').replaceAll('{region}',this.entrance(this.regionId));
   this.collapsed=this.sessionCollapsed;this.tracker.hidden=!visible;this.tracker.setAttribute('aria-label',title);this.tracker.dataset.collapsed=String(this.collapsed);document.body.dataset.questExpanded=String(visible&&!this.collapsed);
   const toggle=document.getElementById('questToggle');toggle.textContent=(this.collapsed?'▸ ':'▾ ')+title;toggle.setAttribute('aria-expanded',String(!this.collapsed));this.body.hidden=this.collapsed||!visible;
   const ids=Object.keys(s.explored).sort((a,b)=>this.entrance(a).localeCompare(this.entrance(b)));
   const count=ids.filter(id=>s.explored[id]).length;
   const exploration='<div id="questExploration"><div class="exploration-count">'+escape(cfg.tasks.exploration)+'（'+count+'/8）</div><div class="region-dots">'+ids.map(id=>'<span class="'+(s.explored[id]?'complete':'')+'" aria-label="'+this.entrance(id)+(s.explored[id]?' 探索済み':'')+'">'+this.entrance(id)+'</span>').join('')+'</div></div>';
   if(construction)this.body.innerHTML=exploration;
   else if(this.regionId==='C'){const q=s.worldProgress.cooperationC,rows=[['第1室：２人の機関',q.room1Open],['第2室：交差する機関',q.room2Open&&q.reunionDone],['第3室：床のヒント',q.hintSceneDone],['第4室：印の答え',q.phaseOneSolved]];if(q.phaseOneSolved)rows.push(['チャレンジ：'+q.memoryTier+' / 3',q.solved],['解答：'+q.memoryRound+' / '+q.memoryTier,q.solved]);this.body.innerHTML=rows.map(([text,done])=>'<div class="quest-row"><span>'+(done?'✓ ':'◇ ')+escape(text)+'</span></div>').join('')+exploration}
   else if(this.regionId==='D'){const stages=this.store.data.regions.D.quizStages,n=stages.filter(q=>s.worldProgress.solvedPuzzles['D:'+q.stageId]).length;let lines=[];if(d.rescued)lines.push('✓ バード救出完了');else if(d.trapTriggered){if(d.trapOpen===1&&d.trueQuestionDone)lines.push('バードのところへ戻る');else{if(d.hintRead)lines.push('正しい青い炎を探す');lines.push('バードを救出する')}}if(n===4&&d.rescued)lines.push('出口へ向かおう！');this.body.innerHTML='<div class="quest-row'+(n===4?' complete':'')+'"><span>'+(n===4?'✓ ':'')+'謎解き：'+n+' / 4</span></div>'+lines.map(text=>'<div class="quest-row"><span>'+escape(text)+'</span></div>').join('')+exploration}
   else {
   const rows=[[cfg.tracker.compactLabels?.clear||cfg.tasks.clear,s.primary,cfg.requiredClearCount],[cfg.tracker.compactLabels?.unlock||cfg.tasks.unlock,s.finalUnlocked?1:0,1],[cfg.tracker.compactLabels?.escape||cfg.tasks.escape,s.escaped?1:0,1]];
   const stages=this.store.data.regions[this.regionId]?.quizStages||[];if(this.regionId!=='HUB')rows.splice(0,rows.length,...stages.map((stage,i)=>['第'+(i+1)+'問',(s.worldProgress.solvedPuzzles[this.regionId+':'+stage.stageId]||(stages.length===1&&s.worldProgress.gates[this.regionId]))?1:0,1]),['出口の柵を開く',s.worldProgress.gates[this.regionId]?1:0,1],['迷宮から脱出',s.completed[this.regionId]?1:0,1]);
   if(this.regionId==='E')rows.splice(0,rows.length,['迷宮から脱出',s.completed.E?1:0,1]);
   this.body.innerHTML=(XBOnline.developer||this.regionId!=='HUB'?rows:rows.slice(0,1)).map(([text,n,total])=>'<div class="quest-row'+(n===total?' complete':'')+'"><span>'+(n===total?'✓ ':'◇ ')+escape(text)+'</span><span>('+n+'/'+total+')</span></div>').join('')+exploration;
   }
   document.getElementById('saveWarning').hidden=s.storageAvailable&&!this.store.autoSaveError;this.renderer.layoutHUD();
  }
  icon(a){const image=this.renderer.images['achievement-'+a.id];return image?'<img alt="" src="'+escape(image.src)+'">':'<span aria-hidden="true">◆</span>'}
  listHTML(){const s=this.store.snapshot(),active=this.store.data.achievements.achievements.filter(a=>a.enabled),count=active.filter(a=>s.unlocked[a.id]).length;return '<p class="label">ACHIEVEMENTS</p><h2 class="achievement-title">実績 '+count+' / '+active.length+'</h2><div class="achievement-list">'+this.store.data.achievements.achievements.filter(a=>a.enabled).map(a=>s.unlocked[a.id]?'<article class="achievement unlocked">'+this.icon(a)+'<div><strong>'+escape(a.name||'？？？')+'</strong><p>'+escape(a.description||'')+'</p></div></article>':'<article class="achievement locked"><span aria-hidden="true">?</span><div><strong>？？？</strong><p>'+escape(a.hint||'')+'</p></div></article>').join('')+'</div>'}
  nextNotice(){if(this.notifying||!this.queue.length)return;this.notifying=true;this.sound?.play('achievement');const a=this.queue.shift(),el=document.getElementById('achievementNotice');el.innerHTML=this.icon(a)+'<div><small>隠し実績解除！</small><strong>'+escape(a.name||'？？？')+'</strong></div>';el.classList.add('show');
   setTimeout(()=>{el.classList.remove('show');setTimeout(()=>{el.replaceChildren();this.notifying=false;this.nextNotice()},1000)},this.store.data.achievements.notificationSeconds*1000);
  }
  markers(){
   const r=this.renderer,m=r.map,cv=r.canvas,done=this.store.value.completed;
   const key=m.id+':'+Object.keys(done).join(',');
   if(this.markerKey!==key){
    const layer=document.getElementById('clearMarkers');layer.replaceChildren();this.markersByPortal=[];this.markerKey=key;
    if(m.id==='HUB')for(const p of m.portals)if(done[p.destination]){
     const el=document.createElement('span');el.className='clear-marker';el.textContent='✓ CLEAR';layer.append(el);
     this.markersByPortal.push({el,x:p.trigger.x+p.trigger.width/2,y:p.trigger.y+p.trigger.height/2});
    }
   }
   for(const {el,x,y} of this.markersByPortal){
    const left=(x-r.camera.x)*r.viewScale*100/cv.width+'%',top=(y-r.camera.y)*r.viewScale*100/cv.height+'%';
    const pos=left+top;if(el.dataset.position!==pos){el.dataset.position=pos;el.style.left=left;el.style.top=top}
   }
  }
 }
 return {Store,View};
})();
