/* Event state machine. Data lives in data/*.json, loaded via runtime-data.js offline. */
(async()=>{
  'use strict';
  const D=await window.XB_SOURCE_READY,E=window.XBEngine,C=D.characters;
  // Optional developer comparison links; defaults remain in characters.json.
  document.body.dataset.buildVersion=D.manifest.version;document.title='X鳥迷宮 v'+D.manifest.version+'｜ふたり、迷宮。';document.querySelectorAll('[data-build-version]:not(body),.version').forEach(el=>el.textContent='v'+D.manifest.version);
  const previewParams=new URLSearchParams(location.search);
  const development=window.XB_DEV_MODE===true||previewParams.get('dev')==='1';
  if([1,1.5,1.75,2].includes(Number(previewParams.get('hallScale'))))C.rendering.hallScale=Number(previewParams.get('hallScale'));
  if([150,180,220].includes(Number(previewParams.get('frameMs'))))C.animation.frameMs=Number(previewParams.get('frameMs'));
  if(['0','1'].includes(previewParams.get('integerPixels')))C.rendering.integerPixels=previewParams.get('integerPixels')==='1';
  let m=D.regions.HUB,progress={},T=m.tileSize,selectedLeader=D.events.initialLeader,maskOn=true;
  const $=id=>document.getElementById(id),overlay=$('overlay');
  const paths={...D.assets,ex:C.characters.ex.image,ex2:C.characters.ex.unmaskedImage,bird:C.characters.bird.image};
  for(const [id,c]of Object.entries(C.characters))for(const [pose,spec]of Object.entries(c.specialSprites||{}))for(const [field,suffix]of [['image',''],['unmaskedImage','-unmasked']])if(spec[field])paths['pose-'+id+'-'+pose+suffix]={path:spec[field],optional:true};
  for(const a of D.achievements.achievements)if(a.icon)paths['achievement-'+a.id]={path:a.icon,optional:true};
  for(const [id,region] of Object.entries(D.regions))if(region.status==='active'){
    for(const prop of region.props||[])paths['prop-'+id+'-'+prop.id]=prop.image;for(const gate of region.extraGates||[])paths['extra-gate-'+id+'-'+gate.id]=gate.image;
    paths['ground-'+id]=region.background.image;if(region.gate?.image)paths['gate-'+id]=region.gate.image;for(const chest of D.treasures.scenes[id]?.chests||[])paths['chest-'+id+'-'+chest.id]=chest.image;
    for(const stage of region.quizStages)if(stage.markerImage)paths['quiz-'+id+'-'+stage.stageId]={path:stage.markerImage,optional:true};
    for(const layer of region.foregroundLayers||[])paths['scenery-'+id+'-'+layer.id]={path:layer.image,optional:true};
    if(region.foreground?.image)paths['foreground-'+id]={path:region.foreground.image,optional:true};
  }
  const sceneKey=key=>key.match(/^(?:ground|gate|extra-gate|prop|chest|quiz|scenery|foreground)-([A-Z]+)(?:-|$)/)?.[1];
  const initialPaths=Object.fromEntries(Object.entries(paths).filter(([key])=>!sceneKey(key)||sceneKey(key)==='HUB'));
  const images=await XBLoading.retry(()=>E.loadImages(initialPaths,(n,total)=>XBLoading.progress(15+60*n/total,'素材 '+n+' / '+total)),'読み込み中…');
  const loadedRegions=new Set(),regionLoads=new Map();
  function validateRegion(region){
    const im=images['ground-'+region.id],b=region.background;
    for(const image of [...(region.props||[]).map(p=>images['prop-'+region.id+'-'+p.id]),...(region.extraGates||[]).map(g=>images['extra-gate-'+region.id+'-'+g.id]),images['gate-'+region.id],...(D.treasures.scenes[region.id]?.chests||[]).map(ch=>images['chest-'+region.id+'-'+ch.id]),...region.quizStages.map(q=>images['quiz-'+region.id+'-'+q.stageId]),...(region.foregroundLayers||[]).map(l=>images['scenery-'+region.id+'-'+l.id])].filter(Boolean))if(image.width!==region.worldWidth||image.height!==region.worldHeight)throw Error(region.id+' overlay dimensions must match the unmodified scene PNG.');
    const fg=images['foreground-'+region.id];if(fg&&(fg.width!==region.worldWidth||fg.height!==region.worldHeight))images['foreground-'+region.id]=null;
    if(im.width!==b.expectedWidth||im.height!==b.expectedHeight)throw Error(region.id+' background dimensions do not match scene settings');
  }
  function releaseRegion(id){if(id==='HUB'||id===m.id||!loadedRegions.has(id))return;for(const key of Object.keys(images))if(sceneKey(key)===id){for(const tile of images[key]?.worldTiles||[])tile.source.close?.();delete images[key]}loadedRegions.delete(id);regionLoads.delete(id);E.releaseNavigation?.(D.regions[id]);record('region-resources-released',{id})}
  async function prepareRegion(id,initial=false){
    if(loadedRegions.has(id))return;if(regionLoads.has(id))return regionLoads.get(id);
    const pending=(async()=>{
      if(!initial){const own=Object.fromEntries(Object.entries(paths).filter(([key])=>sceneKey(key)===id));Object.assign(images,await E.loadImages(own,(n,total)=>XBLoading.progress(65*n/total,'素材 '+n+' / '+total)))}
      XBLoading.progress(75,'地図を準備中');await XBLoading.paint();validateRegion(D.regions[id]);E.prepareMap(D.regions[id]);
      XBLoading.progress(82,'表示を準備中');await XBLoading.paint();
      if(id==='D')await XBDungeonD.prepareBlueImages(images,D,(n,total)=>XBLoading.progress(82+7*n/total,'青い炎を準備中 '+n+' / '+total));
      await E.prepareWorldImages(images,{...D,regions:{[id]:D.regions[id]}},(n,total)=>XBLoading.progress(89+9*n/total,'表示を準備中 '+n+' / '+total));loadedRegions.add(id);
    })();regionLoads.set(id,pending);try{await pending}catch(error){regionLoads.delete(id);throw error}
  }
  for(const [id,c]of Object.entries(C.characters)){const im=images[id],still=im.width===c.frameWidth&&im.height===c.frameHeight;if(!still&&(im.width!==c.frameWidth*c.framesPerDirection||im.height!==(Math.max(...Object.values(c.rows))+1)*c.frameHeight))throw Error(c.name+' sprite dimensions do not match animation settings')}
  if(images.ex2.width!==images.ex.width||images.ex2.height!==images.ex.height)throw Error('ex2.png dimensions must match ex.png');
  await prepareRegion('HUB',true);
  const renderer=new E.Renderer($('game'),m,images,C);renderer.fog=new XBFog(D,renderer);
  const persistent=new XBProgress.Store(D,development),progressView=new XBProgress.View(persistent,renderer);
  let developmentPaused=development&&window.XB_TEST_PAUSED===true,backgroundPaused=document.hidden,activePlaySeconds=0;
  const partySpace=new E.PartySpacing();renderer.partySpace=partySpace;
  let followerTrail,companions=null,treasures=null,dungeon=null,cooperation=null,pendingLeaderSwitch=false,lastLeaderControlKey=null;
  let state,dialogue=[],afterDialogue=null,dialogueOptions=null,keys=[],touchDir=null,lastTime=0,timers=[],session=0,infoReturn=null,hallProgress=null,hallProgressAttempt=null;
  const dirs={up:[0,-1,3],down:[0,1,0],left:[-1,0,1],right:[1,0,2]};
  const log=[],debugTrace=[];
  function record(event,detail={}){log.push({event,time:performance.now(),...detail});if(log.length>500)log.shift()}
  const camera=renderer.cameraDirector=new XBCamera({renderer,state:()=>state,record,config:D.camera});
  camera.onLock=()=>{if(state){cancelContactStep(true);clearInput();stopActors();companions?.clearIdle()}};camera.onUnlock=()=>{clearInput();$('cameraSkip').hidden=true};
  $('cameraSkip').onclick=()=>camera.skip();
  const sound=new XBSound(record,D.sounds);progressView.sound=sound;addEventListener('pointerdown',()=>sound.unlock(true),{passive:true});addEventListener('keydown',()=>sound.unlock(true));
  function later(fn,ms){timers.push({fn,remaining:ms/1000,token:session})}
  function tickTimers(dt){const due=[];for(const task of timers){task.remaining-=dt;if(task.remaining<=0)due.push(task)}timers=timers.filter(task=>task.remaining>0);for(const task of due)if(task.token===session)task.fn()}
  function person(id,p){return {id,...E.center(p),dir:0,moving:false,animationMs:0,frame:C.characters[id].idleFrame}}
  function resetTrail(seed=null,fit=false){partySpace.reset();
    followerTrail=new E.FollowerTrail(m,state.leader,state.follower,renderer.normalFollowDistance(m),state.gateOpen,seed);
    if(fit&&m.id!=='HUB'){
      const p=followerTrail.plan(m,state.follower,state.leader,state.follower.id,state.gateOpen,Infinity).at(-1);
      state.follower.x=p.x;state.follower.y=p.y;
    }
    state.trail=followerTrail.points.map(p=>({...p}));
  }
  function clearInput(){keys=[];touchDir=null;window.XBMobileUI?.clearTouch();document.querySelectorAll('[data-dir]').forEach(b=>b.classList.remove('active'))}
  function close(){if(state){state.speaker=null;state.expression=null}overlay.className='overlay';overlay.innerHTML='';clearInput();syncCommunication()}
  function show(html,type=''){clearInput();overlay.className='overlay open '+type;overlay.innerHTML=html;const button=overlay.querySelector('button:not(:disabled)');button?.focus({preventScroll:true})}
  function card(content){return '<div class="card">'+content+'</div>'}
  function partyReady(){return !companions?.blocksParty()&&!cooperation?.partyRejoining()}
  function partyIndependent(){return companions?.independent()||dungeon?.solo()||cooperation?.independent()}
  function reset(title=false){camera.cancel(true);
    hallProgress=null;hallProgressAttempt=null;
    if(state&&['loading','load-error'].includes(state.phase)){XBLoading.begin('大広間へ戻る');XBLoading.finish()}
    const resumeC=cooperation?.shouldResume(),resumeD=dungeon?.shouldResume();if(dungeon?.active())dungeon.capture();
    companions?.sceneReset();treasures?.cancelContinuation();
    session++;pendingLeaderSwitch=false;timers=[];clearInput();dialogue=[];afterDialogue=null;infoReturn=null;
    $('areaTag').classList.remove('show');$('toast').classList.remove('show');
    selectedLeader=D.events.initialLeader;
    progress=Object.fromEntries(Object.entries(D.regions).filter(([id,r])=>id!=='HUB'&&r.status==='active').map(([id,r])=>[id,{gateOpen:false,chosen:null,completed:false}]));
    m=D.regions.HUB;T=m.tileSize;renderer.setRegion(m);
    state={region:'HUB',phase:title?'title':'explore',leader:person(selectedLeader,m.spawn),follower:person(selectedLeader==='ex'?'bird':'ex',m.followerSpawn),trail:[E.center(m.spawn),E.center(m.followerSpawn)],step:null,chosen:null,gateOpen:false,autoPath:[],maskOn};
    resetTrail();$('fade').classList.remove('active');updateHUD();record('reset',{title});
    close();if(!title&&resumeC){enterRegion('C',null,null,{resume:true});return}if(!title&&resumeD){enterRegion('D',null,null,{resume:true});return}if(title)titleScreen();else{toast('方向キー / WASD で移動');$('game').focus({preventScroll:true})}
  }
  function updateHUD(){
    if($('location').textContent!==m.name)$('location').textContent=m.name;const companionText=C.characters[state.leader.id].name+' → '+C.characters[state.follower.id].name;if($('companions').textContent!==companionText)$('companions').textContent=companionText;
    $('mode').hidden=true;syncCommunication();progressView.setRegion(m.id);renderer.layoutHUD();
  }
  function enterRegion(id,arrival=null,followerArrival=null,options={}){
    if(id!=='C'&&cooperation?.memoryReturnLocked()){cooperation.blocksMemoryReturn({y:975});return false}
    if(!loadedRegions.has(id)){
      const token=session;state.phase='loading';close();XBLoading.begin('迷宮 '+id+' を読み込み中');
      return prepareRegion(id).then(()=>{if(token!==session)return false;const result=enterRegion(id,arrival,followerArrival,options);XBLoading.finish();return result}).catch(error=>{if(token===session){state.phase='load-error';XBLoading.fail('読み込みに失敗しました。',()=>enterRegion(id,arrival,followerArrival,options))}return false});
    }

    if(dungeon?.active()&&id!=='D')dungeon.onLeave();if(cooperation?.active()&&id!=='C')cooperation.onLeave();
    if(!partyReady()){companions.blockExit();return false}
    if(!D.regions[id]||D.regions[id].status!=='active')throw Error('未実装のエリア：'+id);
    if(D.regions[id].choice)progress[id]={gateOpen:false,chosen:null,completed:false};
    else if(id!=='HUB')progress[id].chosen=D.regions[id].storyGate?null:selectedLeader;
    if(id!=='HUB'&&D.regions[id].gate?.persistent)progress[id].gateOpen=persistent.gateUnlocked(id);
    hallProgress=null;hallProgressAttempt=null;
    const oldRegion=m.id;treasures?.cancelContinuation();m=D.regions[id];T=m.tileSize;renderer.setRegion(m);renderer.quizFloorCache.clear();if(oldRegion!==id)releaseRegion(oldRegion);
    const p=arrival||m.spawn,f=followerArrival||m.followerSpawn,leaderId=selectedLeader;
    state={region:id,phase:'explore',leader:person(leaderId,p),follower:person(leaderId==='ex'?'bird':'ex',f),trail:[E.center(p),E.center(f)],step:null,chosen:id==='HUB'||m.choice||m.storyGate?null:selectedLeader,branchStarted:false,choicePassed:[],quizPassed:m.quizStages.filter(q=>q.persistent&&persistent.value.worldProgress.solvedPuzzles[id+':'+q.stageId]).map(q=>q.stageId),gateOpen:id==='HUB'?false:progress[id].gateOpen,autoPath:[],maskOn};
    if(!m.storyGate&&m.gate?.persistent&&!state.gateOpen&&m.quizStages.length&&m.quizStages.every(q=>state.quizPassed.includes(q.stageId)))state.pendingGateOpening=true;
    resetTrail(null,id!=='C');if(id!=='HUB'){state.leader.dir=m.spawnDirection??3;state.follower.dir=m.spawnDirection??3}
    companions?.sceneReset();
    close();dungeon?.onEnter(id,options);cooperation?.onEnter(id,options);updateHUD();record('region-enter',{id,leader:state.leader.id});area(m.name);
  }
  function travel(id,arrival=null,followerArrival=null){
    if(!dungeon?.canLeave()){toast('先にバードを救出してください。');return false}
    if(!partyReady()){companions.blockExit();return false}
    state.phase='transition';close();$('fade').classList.add('active');record('travel',{from:m.id,to:id});
    later(()=>{enterRegion(id,arrival,followerArrival);requestAnimationFrame(()=>requestAnimationFrame(()=>$('fade').classList.remove('active')))},450);return true;
  }
  function backToHall(center=false){
    const p=D.regions.HUB.portals.find(p=>p.id===m.id);
    return travel('HUB',center?null:p?.arrival,center?null:p?.followerArrival);
  }
  function titleScreen(){
    show('<div class="card title-card"><p class="label">XBIRD MAZE / 03</p><h2>ふたり、迷宮。</h2><p class="subtitle">八つの通路。その先には？<br>大広間から、迷宮 A・B・C・D を探索しよう。</p><button class="primary" id="start">探索をはじめる</button><p class="title-note">方向キー / WASD ・ スマートフォンは方向ボタン<br>非公式ファンゲーム / Prototype v'+D.manifest.version+'</p></div>','title');
    $('start').onclick=()=>{if(cooperation?.shouldResume()){close();enterRegion('C',null,null,{resume:true});return}if(dungeon?.shouldResume()){close();enterRegion('D',null,null,{resume:true});record('D-continue');return}close();state.phase='explore';record('start');const intro=()=>talk(D.dialogue.intro,()=>{state.phase='explore';area(m.name)});if(XBMobileUI.mobile()&&!persistent.value.worldProgress.mobileIntroDone){persistent.value.worldProgress.mobileIntroDone=true;persistent.commit();camera.setPlayerZoom(2);camera.zoom=1;camera.play('mobile-hall-intro',[camera.place({x:1500,y:1500},1,.01),camera.hold(.7),camera.focus(()=>camera.home(),2,1.2,{label:'mobile-intro-zoom'})],intro);camera.zoom=1;state.phase='intro-camera'}else intro()};
  }
  function area(text){$('areaTag').firstChild.textContent=text+' ';$('areaTag').classList.add('show');later(()=>$('areaTag').classList.remove('show'),2500)}
  function toast(text){$('toast').textContent=text;$('toast').classList.add('show');later(()=>$('toast').classList.remove('show'),2300)}
  function talk(lines,done,options={}){dialogueOptions={...options,lineIndex:0};companions?.clearIdle();companions?.wakeSleep();companions?.endApproach();companions?.bubbles.clear();state.phase='dialogue';dialogue=lines.map(l=>[...l]);afterDialogue=done;nextLine()}
  function nextLine(){
    if(state.phase!=='dialogue')return;if(window.XBMobileUI?.advanceDialogue())return;
    sound.play('dialogue');
    if(!dialogue.length){finishDialogue();return}
    const [speaker,text,direction]=dialogue.shift();dialogueOptions?.onLine?.(dialogueOptions.lineIndex++);state.expression=direction?.expression||null;if(direction?.facePartner){const actor=[state.leader,state.follower].find(p=>C.characters[p.id].name===speaker),other=actor===state.leader?state.follower:state.leader;if(actor){const dx=other.x-actor.x,dy=other.y-actor.y;actor.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);record('dialogue-face-partner',{actor:actor.id,dir:actor.dir,partner:other.id})}}state.speaker=speaker==='エクス'?'ex':speaker==='バード'?'bird':null;
    show(card((speaker?'<div class="speaker" data-name="'+speaker+'">'+speaker+'</div>':'')+'<p class="dialogue-text"></p><div class="dialogue-actions"><button class="next" id="next">次へ ▸</button>'+ (dialogueOptions?.skippable?'<button id="skipStory" type="button">SKIP</button>':'')+'</div>'),'dialogue');
    overlay.querySelector('.dialogue-text').textContent=text;window.XBMobileUI?.showDialogue(text);overlay.querySelector('.dialogue-text').dataset.expression=state.expression||'';$('next').onclick=nextLine;if($('skipStory')){$('skipStory').onclick=finishDialogue;$('skipStory').onkeydown=e=>{if(e.key===' '&&!e.repeat){e.preventDefault();e.stopPropagation();finishDialogue()}}}record('line',{speaker,text});communicationKey='';syncCommunication();
  }
  function finishDialogue(){if(state.phase!=='dialogue')return;dialogue=[];dialogueOptions=null;close();const cb=afterDialogue;afterDialogue=null;cb?.()}
  let communicationKey='';
  function syncCommunication(){if(!state)return;const speaker=state.phase==='dialogue'?state.speaker||null:state.phase==='explore'?companions?.speakingActor()||null:null,target=speaker||state.follower.id,key=[state.phase,speaker,state.leader.id,state.follower.id].join(':');if(key===communicationKey)return;communicationKey=key;document.body.dataset.speaker=speaker||'';

    for(const button of [$('interactButton'),$('touchAction'),$('next')].filter(Boolean)){button.dataset.actor=target;button.dataset.speaker=speaker||'';button.classList.remove('is-speaking');}
    $('interactionLabel').textContent=state.phase==='dialogue'?'次へ Space':'会話 Space';
    document.querySelectorAll('.portrait.is-speaking').forEach(p=>p.classList.remove('is-speaking'));
  }
  function updateLeaderControl(){
    const button=$('leaderSwitch');if(!button)return;
    const enabled=(m.id==='HUB'||!state.chosen||cooperation?.permitsSwitch())&&state.phase==='explore'&&(!companions?.blocksParty()||cooperation?.permitsSwitch())&&!dungeon?.locksLeader()&&!cooperation?.locksLeader();
    const key=[m.id,state.leader.id,state.follower.id,enabled,!!partyIndependent(),!!companions?.isHeld()].join(':');
    if(key===lastLeaderControlKey)return;
    lastLeaderControlKey=key;
    button.disabled=!enabled;
    const label=enabled?'先頭を交代。現在：'+C.characters[state.leader.id].name:'先頭固定：'+C.characters[state.leader.id].name;
    if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
    const status=companions?.isHeld()?'待機中':companions?.detached?'離隊中':enabled?'交代':'固定';if($('leaderStatus').textContent!==status)$('leaderStatus').textContent=status;
  }
  function applyLeader(id,source){
    if(cooperation?.blocksLeaderChange(source))return false;
    if(companions?.blocksParty()&&!cooperation?.permitsSwitch())return false;
    if(cooperation?.permitsSwitch()){cooperation.assigned=null;companions.setHeld(false)}companions?.wakeSleep();companions?.endApproach();
    if(state.leader.id!==id){
      const reverse=followerTrail.points.slice().reverse().map(p=>({...p}));
      [state.leader,state.follower]=[state.follower,state.leader];
      selectedLeader=id;stopActors();if(!dungeon?.solo())resetTrail(reverse);
    }
    selectedLeader=id;cooperation?.leaderChanged();updateHUD();record('leader-change',{id,source});
  }
  function switchLeader(){
    if(camera.active||(m.id!=='HUB'&&state.chosen&&!cooperation?.permitsSwitch())||state.phase!=='explore'||(companions?.blocksParty()&&!cooperation?.permitsSwitch())||dungeon?.locksLeader()||cooperation?.locksLeader())return false;
    if(state.step){pendingLeaderSwitch=!pendingLeaderSwitch;return true}
    applyLeader(state.follower.id,'free');return true;
  }
  function choose(){
    state.phase='choice';record('choice');
    show(card('<p class="label">CROSSROADS</p><p class="dialogue-text">'+D.dialogue.choice+'</p><div class="options"><button id="chooseBird"><small>01</small>バード</button><button id="chooseEx"><small>02</small>エクス</button></div>'));
    $('chooseBird').onclick=()=>select('bird');$('chooseEx').onclick=()=>select('ex');
  }
  function select(id){
    if(state.phase!=='choice'||m.id==='HUB'||!C.characters[id])return false;
    if(state.choiceGroup){state.choiceDecisions||={};state.choiceDecisions[state.choiceGroup]=id;state.choiceGroup=null}state.chosen=id;progress[m.id].chosen=id;applyLeader(id,'story');
    record('selected',{id});beginLeaderEvent();return true;
  }
  function beginLeaderEvent(){
    const id=state.leader.id;state.chosen=id;progress[m.id].chosen=id;
    record('leader-event',{id,region:m.id});
    talk(id==='bird'?D.dialogue.birdStart:D.dialogue.exStart,()=>{
      if(id==='bird'){state.phase='explore';return}
      const chest=treasures.chests().find(ch=>ch.id===m.exLeadChestId&&!treasures.opened(ch));
      if(chest){
        const routes=chest.interactionPoints.map(p=>E.worldRoute(m,state.leader,[p],state.gateOpen,[state.leader.id,state.follower.id],{startDirection:state.leader.dir})).filter(p=>p.length).sort((a,b)=>E.routeDistance(m,state.leader,a)-E.routeDistance(m,state.leader,b));
        if(!routes.length){record('auto-chest-unreachable',{chest:chest.id});state.phase='explore';return}
        state.autoEvent={stage:'chest',chestId:chest.id};state.autoPath=routes[0];state.phase='auto';record('auto-chest-start',{chest:chest.id,routeMode:routes[0].mode});return;
      }
      autoQuizRoute();
    });
  }
  function autoQuizRoute(){
    state.autoPath=[];
    const target=m.autoQuizStageId?m.quizStages.find(stage=>stage.stageId===m.autoQuizStageId&&!(state.quizPassed||[]).includes(stage.stageId)):m.quizStages.find(stage=>!(state.quizPassed||[]).includes(stage.stageId));
    if(!target){state.autoEvent=null;state.phase='explore';record('auto-quiz-skipped',{region:m.id,reason:'target already solved'});return}
    const approach=target?.autoApproach,party=[state.leader.id,state.follower.id];
    const route=approach?E.worldRoute(m,state.leader,[...approach.viaWorld,approach.destinationWorld],state.gateOpen,party,{startDirection:state.leader.dir}):target&&E.pathfind(m,E.tile(state.leader,m),target,state.gateOpen,party).slice(1);
    if(!route?.length)throw Error('自動ルートが通行不能です');
    state.autoEvent={stage:'quiz',stageId:target.stageId,targetWorld:approach?.destinationWorld};state.autoPath=route;state.phase='auto';record('auto-start',{from:E.tile(state.leader,m),target:{x:target.x,y:target.y},targetWorld:approach?.destinationWorld,pathLength:state.autoPath.length,routeMode:route.mode});
  }
  function autoChestArrival(){
    const chest=treasures.chests().find(ch=>ch.id===state.autoEvent.chestId);
    if(!chest||treasures.opened(chest)){autoQuizRoute();return}
    state.autoEvent.stage='receipt';record('auto-chest-arrived',{chest:chest.id});
    talk([['エクス',D.collectibleDialogue.discovery]],()=>{
      state.phase='auto';
      if(!treasures.open(chest,autoQuizRoute)){state.autoEvent=null;state.phase='explore';record('auto-chest-open-failed',{chest:chest.id})}
    });
  }
  function questionCard(q,auto,label){return card('<p class="label">'+label+'</p><p class="dialogue-text">'+q.question+'</p><div class="options">'+q.options.map((a,i)=>'<button data-answer="'+i+'" '+(auto?'disabled':'')+'><small>0'+(i+1)+'</small>'+a+'</button>').join('')+'</div>')}
  function quiz(){
    if(m.id==='D'&&dungeon.solo()){dungeon.dialogue('questionBlocked',()=>{state.phase='explore'});return}
    state.autoEvent=null;
    state.quizFreeBefore??=state.chosen===null;state.chosen=state.leader.id;state.phase='quiz';const q=D.quiz.find(q=>q.id===(state.quizStage||m.quiz).id&&q.region===m.id);if(!q)throw Error('問答データが見つかりません。');state.quizAutoAnswer=state.chosen==='ex'&&q.exAutoWrong===true&&!state.quizStage?.manualAnswer;record('quiz',{chosen:state.chosen,stage:state.quizStage?.stageId});
    show(questionCard(q,state.quizAutoAnswer,'QUESTION / '+String(m.quizStages.indexOf(state.quizStage)+1).padStart(2,'0')));
    if(state.quizAutoAnswer){
      later(()=>{
        if(state.phase!=='quiz')return;
        overlay.querySelector('[data-answer="'+q.exAnswerIndex+'"]').classList.add('selected');record('ex-answer',{answer:q.exAnswerIndex});persistent.quizResult('ex',q.exAnswerIndex===q.correctIndex);
        later(()=>{if(q.exAnswerIndex===q.correctIndex)passQuiz();else{sound.play('quiz-wrong');talk(q.autoWrongDialogue||state.quizStage?.autoWrongDialogue||[['SYSTEM','不正解！ スタート地点に戻ります。']],()=>returnStart(!!state.quizStage?.immediateReturnAfterWrong))}},D.events.exAnswerDisplayMs);
      },D.events.exQuizPauseMs);
    }else overlay.querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>answer(Number(b.dataset.answer),q));
  }
  function answer(index,q){
    if(state.phase!=='quiz'||state.quizAutoAnswer)return;
    record('bird-answer',{answer:index,correct:index===q.correctIndex});persistent.quizResult(state.chosen,index===q.correctIndex);
    if(index===q.correctIndex)passQuiz();
    else{sound.play('quiz-wrong');talk(D.dialogue.birdWrong,quiz)}
  }
  function passQuiz(){
    sound.play('quiz-correct');
    const stage=state.quizStage||m.quizStages[0];state.quizPassed||=[];if(!state.quizPassed.includes(stage.stageId))state.quizPassed.push(stage.stageId);
    if(stage.persistent)persistent.solvePuzzle(m.id,stage.stageId);record('quiz-passed',{region:m.id,stage:stage.stageId});
    if(state.quizFreeBefore){state.chosen=null;state.quizFreeBefore=null}
    const complete=m.quizStages.every(q=>state.quizPassed.includes(q.stageId)),resume=()=>state.leader.id==='ex'&&state.autoPath.length?'auto':'explore';
    if(m.storyGate){talk(stage.correctDialogue||D.dialogue.birdCorrect,()=>{state.phase='explore';dungeon.checkExit()});return}
    if(complete&&m.gate?.image&&!state.gateOpen){talk(stage.correctDialogue||D.dialogue.birdCorrect,()=>startGateOpening(resume()));return}
    state.gateOpen=state.gateOpen||complete;progress[m.id].gateOpen=state.gateOpen;
    talk(stage.correctDialogue||D.dialogue.birdCorrect,()=>{state.phase=resume();record(state.gateOpen?'gate-open':'quiz-stage-clear',{region:m.id,stage:stage.stageId})});
  }
  function startGateOpening(resume='explore',cinematicReady=false){if(m.id==='D'&&!cinematicReady)return dungeon.openExitCinematic(resume);if(['A','B','C'].includes(m.id)&&!cinematicReady)return openSharedExit(resume);if(state.gateOpen||state.gateOpening)return false;clearInput();sound.play('gate-rise');state.gateOpening={elapsed:0,duration:m.gate.animationSeconds||1.4,resume};state.phase='gate-opening';record('gate-opening',{region:m.id});return true}
  function openSharedExit(resume){if(state.gateOpen||state.gateOpening||camera.active)return false;const g=m.gate,b=g.imageBounds,base=D.camera.regions.D.exitGate,p=m.id==='C'?{...base,shake:{...base.shake,...D.cooperationC.finalGateShake}}:{...base,shake:{...base.shake,...D.camera.regions[m.id]?.exitGateShake}},duration=D.regions.D.gate.animationSeconds,focus={x:b.x+b.width/2,y:b.y+b.height/2};state.phase='gate-camera';clearInput();stopActors();return camera.play(m.id+'-exit-gate',XBGateCamera.steps({camera,config:p,focus,duration,cue:k=>{if(!camera.skipping)sound.play(m.id==='C'&&k==='mechanism'?D.cooperationC.finalGateSound:k)},start:()=>startGateOpening(resume,true),update:t=>{if(state.gateOpening)state.gateOpening.elapsed=t*duration},open:completeGateOpening}),()=>{state.phase=resume;clearInput();cooperation?.gateOpened()})}
  function completeGateOpening(){const animation=state.gateOpening;if(!animation)return;state.gateOpen=true;progress[m.id].gateOpen=true;if(m.gate.persistent)persistent.unlockGate(m.id);state.phase=animation.resume;state.gateOpening=null;record('gate-open',{region:m.id})}
  function returnStart(immediate=false){
    // v0.1: Ex's wrong answer restarts this maze, then offers the story choice again.
    // Keep the current party identity and mask while clearing only this attempt.
    const id=m.id;record('return-start',{region:id});progress[id]={gateOpen:false,chosen:null,completed:false};
    if(immediate){enterRegion(id);record('immediate-respawn',{region:id});return}
    state.phase='fade';close();$('fade').classList.add('active');
    later(()=>{enterRegion(id);$('fade').classList.remove('active')},650);
  }
  function clearGame(){
    if(!partyReady()){companions.blockExit();return false}if(dungeon?.clear())return;
    sound.play('clear');
    if(!progress[m.id].completed)persistent.complete(m.id,maskOn);
    progress[m.id].completed=true;talk(D.dialogue.clear,()=>{record('clear',{region:m.id});showClear()})
  }
  function showClear(){
    state.phase='clear';show(card('<p class="label">REGION '+m.id+' COMPLETE</p><h2>迷宮 '+m.id+'、突破。</h2><p>出口にたどり着いた！<br>大広間へ戻って、別の通路も探してみよう。</p><div class="options"><button id="returnHall">大広間へ戻る</button><button id="continueExplore">探索を続ける</button></div>'),'clear');$('returnHall').onclick=()=>{if(backToHall()===false){close();state.phase='explore';if(cooperation.active())cooperation.exitConsumed=false}};$('continueExplore').onclick=()=>{close();state.phase='explore'};
  }
  function near(a,b,r){if(b.triggerWorld)return b.triggerMode==='feet-point'?E.contains(b.triggerWorld,a.x,a.y):E.overlap(E.footRect(m,a.x,a.y,a.id),b.triggerWorld);const p=E.center(b);return Math.hypot(a.x-p.x,a.y-p.y)<=r*T}
  function quizReady(p,stage){
    if(state.phase==='auto'&&state.autoEvent?.stage==='quiz'&&stage.autoApproach){
      const target=stage.autoApproach.destinationWorld;
      return state.autoEvent.stageId===stage.stageId&&!state.step&&!state.autoPath.length&&Math.hypot(p.x-target.x,p.y-target.y)<=stage.autoApproach.arrivalTolerance;
    }
    return near(p,stage,stage.radius);
  }
  function events(){
    if(cooperation?.events())return;
    if(!['explore','auto'].includes(state.phase))return;
    const p=state.leader;if(dungeon?.events())return;if(treasures?.resumePending())return;
    if(state.pendingGateOpening){state.pendingGateOpening=false;startGateOpening();return}
    const choice=(m.choices||[]).find((q,i)=>E.choiceEnabled(m,q,state)&&!(state.choicePassed||[]).includes(q.id||String(i))&&near(p,q,q.radius));
    if(state.phase==='explore'&&!companions?.blocksParty())for(const link of m.navigationLinks||[])if(state.lastMoveDir===2&&E.contains(link.trigger,p.x,p.y)){transferLink(link);return}
    if(companions?.blocksParty()){
      if(choice){if(!state.pendingBranch)record('branch-waiting-party',{region:m.id,held:companions.isHeld(),detached:!!companions.detached});state.pendingBranch=true;companions.blockExit()}
      if(state.chosen&&m.quizStages.some(stage=>!(state.quizPassed||[]).includes(stage.stageId)&&near(p,stage,stage.radius)))companions.blockExit();
      if(m.portals.some(portal=>E.contains(portal.trigger,p.x,p.y))||(m.exit&&state.gateOpen&&near(p,m.exit,m.exit.radius)))companions.blockExit();
      return;
    }
    const final=D.exploration.finalExit,trigger=final.trigger;
    const saved=persistent.snapshot(),pendingEnding=D.exploration.hiddenEnding.enabled&&saved.hiddenEndingUnlocked&&!saved.counters.hiddenEndings;
    if(final.enabled&&trigger?.region===m.id&&saved.finalUnlocked&&near(p,trigger,trigger.radius||1)&&(!saved.escaped||pendingEnding)){
      talk(final.dialogue,()=>{persistent.escape();if(D.exploration.hiddenEnding.enabled&&persistent.snapshot().hiddenEndingUnlocked)talk(D.exploration.hiddenEnding.dialogue,()=>{persistent.ending();state.phase='explore'});else state.phase='explore'});return;
    }
    if(state.phase==='explore'&&choice){
      state.pendingBranch=false;state.choiceGroup=choice.disabledAfterQuizStageId||null;
      state.branchStarted=true;state.choicePassed||=[];state.choicePassed.push(choice.id||String(m.choices.indexOf(choice)));record('branch',{choice:choice.id||'0',feet:{x:p.x,y:p.y}});talk(D.dialogue.branch,choose);return;
    }
    if(state.phase==='auto'&&state.autoEvent?.stage==='chest'&&!state.autoPath.length&&!state.step){autoChestArrival();return}
    for(const stage of m.quizStages)if((state.chosen||stage.manualAnswer||m.storyGate)&&!(state.quizPassed||[]).includes(stage.stageId)&&(state.phase!=='auto'||state.autoEvent?.stageId===stage.stageId)&&quizReady(p,stage)){state.quizStage=stage;quiz();return}
    if(m.exit&&state.gateOpen&&!progress[m.id].completed&&near(p,m.exit,m.exit.radius)){clearGame();return}
    for(const portal of m.portals){
      const entryDir={north:3,south:0,west:1,east:2}[portal.direction];
      if(state.lastMoveDir!==entryDir||!E.contains(portal.trigger,p.x,p.y))continue;
      if(!portal.enabled){
        record('reserved',{id:portal.id});talk([['SYSTEM','迷宮 '+portal.id+' は準備中です。\n今は A・B・C・D を探索できます。']],()=>{enterRegion('HUB',portal.arrival,portal.followerArrival)});return;
      }
      if(m.id!=='HUB'&&portal.destination==='HUB')continue;
      travel(portal.destination);return;
    }
  }
  function transferLink(link){
    if(!partyReady()){companions.blockExit();return false}
    const phase=state.phase,leader=state.leader.id,follower=state.follower.id;
    for(const [actor,p]of [[state.leader,link.arrivalWorld],[state.follower,link.followerArrivalWorld]]){if(!E.allowed(m,p.x,p.y,actor.id,state.gateOpen))throw Error('Blocked internal passage arrival: '+link.id);Object.assign(actor,p,{dir:link.arrivalDirection,moving:false,animationMs:0,frame:C.characters[actor.id].idleFrame})}
    state.step=null;state.lastMoveDir=link.arrivalDirection;renderer.cameraSnap=true;resetTrail([{...link.followerArrivalWorld},{...link.arrivalWorld}]);companions.clearIdle();companions.bubbles.clear();if(phase==='explore')clearInput();record('internal-transfer',{id:link.id,leader,follower,arrival:{...link.arrivalWorld}});return true;
  }
  function stepTo(dest){
    const from=E.tile(state.leader),to=dest.world||E.center(dest);
    if(cooperation?.blocksMemoryReturn(to)||cooperation?.blocksSplitLane(to))return false;
    if(dest.world){if(state.phase!=='auto'||(Math.abs(to.x-state.leader.x)>1e-7&&Math.abs(to.y-state.leader.y)>1e-7)||Math.hypot(to.x-state.leader.x,to.y-state.leader.y)<1e-7)return false}
    else if(!E.walkable(m,dest.x,dest.y,state.gateOpen)||Math.abs(from.x-dest.x)+Math.abs(from.y-dest.y)!==1)return false;
    if(!E.allowed(m,to.x,to.y,state.leader.id,state.gateOpen))return false;
    const dx=dest.world?to.x-state.leader.x:dest.x-from.x,dy=dest.world?to.y-state.leader.y:dest.y-from.y;const dir=dx>0?2:dx<0?1:dy>0?0:3;
    const leadFrom={x:state.leader.x,y:state.leader.y},followFrom={x:state.follower.x,y:state.follower.y};
    const leadTo={...to},leadPath=[leadFrom],gridFrom=E.center(from);
    if(!dest.world&&Math.abs(leadFrom.x-leadTo.x)>1e-7&&Math.abs(leadFrom.y-leadTo.y)>1e-7)leadPath.push(gridFrom);
    leadPath.push(leadTo);
    for(let i=1;i<leadPath.length;i++)for(const actor of [state.leader,state.follower])
      if(!E.segmentAllowed(m,leadPath[i-1],leadPath[i],actor.id,state.gateOpen))return false;
    if(cooperation?.holdsIdleFollow()){cooperation.completionStanceHeld=false;resetTrail()}
    const distance=leadPath.slice(1).reduce((n,p,i)=>n+Math.hypot(p.x-leadPath[i].x,p.y-leadPath[i].y),0);
    if(!partyIndependent())for(const via of leadPath.slice(1,-1))followerTrail.plan(m,followFrom,via,state.follower.id,state.gateOpen,0);
    const followPath=partyIndependent()?[followFrom]:followerTrail.plan(m,followFrom,leadTo,state.follower.id,state.gateOpen,distance);
    state.trail=followerTrail.points.map(p=>({...p}));state.leader.dir=dir;
    const followTo=followPath.at(-1);
    state.step={elapsed:0,duration:m.movement.stepSeconds*distance/T,leadFrom,leadTo,leadPath,followFrom,followTo,followPath};
    return true;
  }
  function stopActors(){for(const p of partyIndependent()?[state.leader]:[state.leader,state.follower])E.animate(p,0,false,C)}
  // A short return-to-hall presentation uses existing routes and movement speed.
  // It never marks the optional progress conversation read or starts it automatically.
  function prepareHallProgress(){
    if(m.id!=='HUB'||state.phase!=='explore'||state.step||companions.blocksParty()||companions.approach||companions.idleSleep)return false;
    const event=persistent.unreadDialogue();if(!event||hallProgressAttempt===event.id)return false;
    hallProgressAttempt=event.id;const lead=state.leader,follow=state.follower;
    const scale=renderer.canvas.width/m.worldWidth,a=renderer.actorMetrics(lead,scale),b=renderer.actorMetrics(follow,scale),box=renderer.canvas.getBoundingClientRect();
    const gap=Math.max(E.partyGap(m,lead,follow)*1.4,((a.width+b.width)/2+6*renderer.canvas.width/Math.max(1,box.width))/scale);
    const candidates=[-1,1].map(sign=>({x:lead.x+sign*gap,y:lead.y})).filter(p=>E.allowed(m,p.x,p.y,follow.id,state.gateOpen)&&!m.portals.some(q=>E.contains(q.trigger,p.x,p.y))).map(target=>({target,path:E.worldRoute(m,follow,[target],state.gateOpen,[follow.id],{allowLinks:false,avoidActors:[lead],preferShortRoutes:true})})).filter(p=>p.path.length||Math.hypot(p.target.x-follow.x,p.target.y-follow.y)<1e-5);
    const length=p=>p.path.reduce((n,node,i)=>n+Math.hypot(node.world.x-(i?p.path[i-1].world.x:follow.x),node.world.y-(i?p.path[i-1].world.y:follow.y)),0);
    candidates.sort((a,b)=>length(a)-length(b));if(!candidates.length){record('hall-progress-position-unavailable',{id:event.id});return false}
    hallProgress={id:event.id,gap,path:candidates[0].path.map(n=>n.world),ready:false,read:false};
    state.phase='hall-progress-position';clearInput();companions.clearIdle();companions.bubbles.clear();stopActors();record('hall-progress-position',{id:event.id,gap});return true;
  }
  function advanceHallProgress(dt){
    const pose=hallProgress,p=state.follower;let budget=m.tileSize/m.movement.stepSeconds*dt;
    while(pose.path.length&&budget>1e-8){const to=pose.path[0],dx=to.x-p.x,dy=to.y-p.y,d=Math.hypot(dx,dy),step=Math.min(d,budget),next=d?{x:p.x+dx*step/d,y:p.y+dy*step/d}:{...to};
      if(!E.segmentAllowed(m,p,next,p.id,state.gateOpen)||!E.partySeparated(m,{...p,...next},state.leader)){hallProgress=null;state.phase='explore';resetTrail();stopActors();return}
      Object.assign(p,next);if(d)p.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);E.animate(p,step/(m.tileSize/m.movement.stepSeconds),d>0,C);budget-=step;if(d<=step+1e-7)pose.path.shift();
    }
    if(!pose.path.length){pose.ready=true;state.phase='explore';resetTrail();followerTrail.gap=pose.gap;const ex=[state.leader,state.follower].find(p=>p.id==='ex');ex.dir=0;stopActors();clearInput();record('hall-progress-ready',{id:pose.id,ex:{x:ex.x,y:ex.y}})}
  }
  function releaseHallProgress(){if(!hallProgress)return;hallProgress=null;resetTrail()}
  function followAt(points,fraction){
    const lengths=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.y-points[i].y));
    let d=lengths.reduce((a,b)=>a+b,0)*fraction;
    for(let i=0;i<lengths.length;i++){
      if(d<=lengths[i]||i===lengths.length-1){const a=points[i],b=points[i+1],q=lengths[i]?d/lengths[i]:1;return {x:a.x+(b.x-a.x)*q,y:a.y+(b.y-a.y)*q,dir:Math.abs(b.x-a.x)>Math.abs(b.y-a.y)?(b.x>a.x?2:1):(b.y>a.y?0:3)}}
      d-=lengths[i];
    }return points[0];
  }
  function cancelContactStep(force=false){if(!state.step||(!force&&!state.step.spacingLeaderBlocked))return false;const step=state.step;if(!partyIndependent()){const end=followerTrail.points.at(-1);if(end&&Math.hypot(end.x-step.leadTo.x,end.y-step.leadTo.y)<1e-5)Object.assign(end,{x:state.leader.x,y:state.leader.y});followerTrail.reconnect(m,state.follower,state.follower.id,state.gateOpen)}state.step=null;return true}
  function update(dt){
    camera.tick(dt);$('cameraSkip').hidden=!camera.active;
    companions?.prepareFrame();
    if(state.phase==='explore'&&state.step?.followOnly&&(touchDir||keys.length))cancelContactStep(true);
    if(state.phase==='explore'&&state.step?.spacingLeaderBlocked){const direction=touchDir||keys.at(-1),step=state.step,dx=step.leadTo.x-step.leadFrom.x,dy=step.leadTo.y-step.leadFrom.y,current=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');if(!direction||direction!==current)cancelContactStep()}
    if(cooperation?.update(dt))return;if(dungeon?.update(dt))return;if(camera.active){stopActors();return;}
    if(state.phase==='hall-progress-position'){advanceHallProgress(dt);return}
    if(hallProgress?.ready&&state.phase==='explore'){
      if(keys.length||touchDir||state.step||companions.blocksParty()||companions.approach||companions.idleSleep)releaseHallProgress();
      else{followerTrail.gap=hallProgress.gap;if(!hallProgress.read)[state.leader,state.follower].find(p=>p.id==='ex').dir=0}
    }
    if(prepareHallProgress()){advanceHallProgress(dt);return}
    if(state.phase==='gate-opening'){stopActors();const animation=state.gateOpening;animation.elapsed=Math.min(animation.duration,animation.elapsed+dt);if(animation.elapsed>=animation.duration){completeGateOpening()}return}
    if(!['explore','auto'].includes(state.phase)){stopActors();return}
    // Consume wall-clock time, including the remainder after a tile boundary.
    // A 60 Hz and a 144 Hz display advance the same route and animation clocks.
    let remaining=dt,guard=0;
    while(remaining>1e-8&&guard++<100){
      if(!state.step){
        events();if(!['explore','auto'].includes(state.phase)){stopActors();return}
        let dest;
        if(state.phase==='auto')dest=state.autoPath.shift();
        else{const direction=touchDir||keys.at(-1);if(direction){const [dx,dy]=dirs[direction],p=E.tile(state.leader);state.leader.dir=dirs[direction][2];dest={x:p.x+dx,y:p.y+dy}}}
        if(!dest){
          if(state.phase==='auto'){state.phase='explore';stopActors();return}
          if(state.phase==='explore'&&!partyIndependent()&&!cooperation?.holdsIdleFollow()&&followerTrail.length>followerTrail.gap+1e-6){
            partySpace.reset();const from={x:state.follower.x,y:state.follower.y};followerTrail.clearPartner(m,from,state.leader,state.follower.id,state.gateOpen);const path=followerTrail.plan(m,from,state.leader,state.follower.id,state.gateOpen,T);
            const distance=path.slice(1).reduce((n,p,i)=>n+Math.hypot(p.x-path[i].x,p.y-path[i].y),0);
            if(distance>1e-6){const lead={x:state.leader.x,y:state.leader.y};state.step={elapsed:0,duration:m.movement.stepSeconds*distance/T,leadFrom:lead,leadTo:lead,followFrom:from,followTo:path.at(-1),followPath:path,followOnly:true};}
            else{stopActors();return}
          }else{stopActors();return}
        }
        if(dest?.linkId){const link=m.navigationLinks.find(l=>l.id===dest.linkId);if(!link||!transferLink(link))return;continue}
        if(dest&&!stepTo(dest)){
          stopActors();
          if(state.phase==='auto'){record('auto-blocked');state.autoPath=[];talk([['SYSTEM','通路を確認してください。']],returnStart)}
          return;
        }
      }
      const s=state.step,used=Math.min(remaining,s.duration-s.elapsed);s.elapsed+=used;remaining-=used;
      let t=Math.min(1,s.elapsed/s.duration);const target=followAt(s.followPath,t);
      const actors=[[state.leader,followAt(s.leadPath||[s.leadFrom,s.leadTo],t)]];if(!partyIndependent())actors.push([state.follower,target]);
      const prior=Object.fromEntries([state.leader,state.follower].map(p=>[p.id,{x:p.x,y:p.y}]));
      const spacing=partySpace.resolve(m,state,Object.fromEntries(actors.map(([p,to])=>[p.id,to])),used,{fixed:companions?.isHeld()||companions?.detached?.state==='sleeping'||dungeon?.solo()||cooperation?.active()&&cooperation.memoryActive?[state.follower.id]:[]});
      s.spacingLeaderBlocked=spacing.leaderFraction<.999999;if(spacing.leaderFraction<1){s.elapsed=Math.max(0,s.elapsed-used*(1-spacing.leaderFraction));t=s.elapsed/s.duration}
      if(spacing.adjusted)s.spacingAdjusted=true;
      for(const [p,to]of actors){const dx=p.x-prior[p.id].x,dy=p.y-prior[p.id].y,moving=Math.hypot(dx,dy)>1e-7;if(moving)p.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);E.animate(p,used,moving,C)}
      if(t>=1-1e-8){
        // Finish on the exact breadcrumb endpoints before planning the next step.
        if(!partyIndependent())followerTrail.reconnect(m,state.follower,state.follower.id,state.gateOpen);
        const last=s.leadPath?.at(-2)||s.leadFrom,lx=s.leadTo.x-last.x,ly=s.leadTo.y-last.y;if(lx||ly)state.lastMoveDir=Math.abs(lx)>Math.abs(ly)?(lx>0?2:1):(ly>0?0:3);
        state.step=null;
        if(s.followHoldAdjusted&&!partyIndependent())resetTrail();
        if(pendingLeaderSwitch){pendingLeaderSwitch=false;if((m.id==='HUB'||!state.chosen||cooperation?.permitsSwitch())&&state.phase==='explore'&&(!companions?.blocksParty()||cooperation?.permitsSwitch()))applyLeader(state.follower.id,'free')}
        events();if(!['explore','auto'].includes(state.phase)){stopActors();return}}
    }
    if(!state.step&&state.phase!=='auto'&&!touchDir&&!keys.length)stopActors();
  }
  function frame(now){const dt=Math.min(.1,Math.max(0,(now-lastTime)/1000||0));lastTime=now;if(backgroundPaused||document.hidden){requestAnimationFrame(frame);return}if(!developmentPaused){activePlaySeconds+=dt;tickTimers(dt);update(dt);if(!dungeon?.suspendsCompanions()&&!cooperation?.suspendsCompanions()&&!camera.active)companions.tick(dt,!!(keys.length||touchDir));treasures.tick(dt,dungeon?.suspendsCompanions()||!!camera.active);dungeon?.postFrame(dt);cooperation?.postFrame(dt);}syncCommunication();renderer.draw(state,now);companions.layout();camera.layoutParty();progressView.markers();updateLeaderControl();
    if(renderer.debug){
      const r=renderer,box=r.canvas.getBoundingClientRect();
      const actor=p=>{const a=r.actorMetrics(p);return {id:p.id,x:p.x,y:p.y,dir:p.dir,frame:p.frame,moving:p.moving,pixelX:Math.round((p.x-r.camera.x)*r.viewScale-a.width/2),pixelY:Math.round((p.y-r.camera.y)*r.viewScale-a.foot),width:a.width,height:a.height,allowed:E.allowed(m,p.x,p.y,p.id,state.gateOpen)}};
      debugTrace.push({time:now,dt,region:m.id,phase:state.phase,leader:actor(state.leader),follower:actor(state.follower),camera:{...r.camera},canvas:[r.canvas.width,r.canvas.height],bounds:[box.left,box.top,box.width,box.height],scale:r.viewScale,step:state.step?{elapsed:state.step.elapsed,duration:state.step.duration}:null});
      if(debugTrace.length>1800)debugTrace.shift();
    }
    requestAnimationFrame(frame)}
  function action(){
    if(state.phase==='explore')cancelContactStep();
    if(dungeon?.action())return;if(cooperation?.action())return;
    if(state.phase==='explore'){interact();return}
    if(state.phase==='dialogue')nextLine();else if(state.phase==='title')$('start')?.click();else if(state.phase==='clear')$('returnHall')?.click();
  }
  function facing(point){const p=state.leader,dx=point.x-p.x,dy=point.y-p.y,n=Math.hypot(dx,dy),v=[[0,1],[-1,0],[1,0],[0,-1]][p.dir];return n>1e-6&&(dx*v[0]+dy*v[1])/n>=D.events.interactionPrompts.facingCosine}
  function reachablePoint(points,radius){return points.map(point=>({point,distance:Math.hypot(point.x-state.leader.x,point.y-state.leader.y)})).filter(p=>p.distance<=radius&&['bird','ex'].every(id=>E.segmentAllowed(m,state.leader,p.point,id,state.gateOpen))).sort((a,b)=>a.distance-b.distance)[0]||null}
  function interactionTarget(presentation=true){
    if(camera.active||state.phase!=='explore'||(companions.isHeld()&&!cooperation?.active())||(!presentation&&state.step))return null;
    const out=[],partner=state.follower,range=Math.min(E.interactionDistance(m,D.progressDialogue.interactionDistanceWorld),renderer.followDistance(m)*D.events.interactionPrompts.partnerFollowFraction),distance=Math.hypot(state.leader.x-partner.x,state.leader.y-partner.y),partnerNear=distance<=range&&facing(partner)&&['bird','ex'].every(id=>E.segmentAllowed(m,state.leader,partner,id,state.gateOpen));
    const coopTarget=cooperation?.interactionTarget();if(coopTarget)out.push(coopTarget);if(cooperation?.suspendsCompanions()&&!coopTarget)return null;
    if(companions.detached&&partnerNear&&companions.canRescue(presentation))out.push({id:'partner-retrieve',type:'retrieve',kind:'dialogue',priority:90,distance,actorId:partner.id});
    if(dungeon.active()&&dungeon.solo()){
      const d=dungeon.saved,cfg=D.dungeonD;
      if(d.stage==='solo-hint'&&dungeon.statueNear())out.push({id:'D-statue-hint',type:'dungeon',kind:'important',priority:100,distance:0,anchor:cfg.statue.exclamationWorld});
      if(d.stage==='torch-search')for(const torch of cfg.blueTorches)if(!d.falseFound.includes(torch.id)&&!d.extinguishedTorches.includes(torch.id)){const near=dungeon.near(torch.standWorld,torch.interactionRadius)?{distance:Math.hypot(state.leader.x-torch.standWorld.x,state.leader.y-torch.standWorld.y)}:null;if(near)out.push({id:'D-blue-'+torch.id,type:'dungeon',torchId:torch.id,kind:'object',priority:60,distance:near.distance,anchor:{x:torch.x,y:torch.y-30}})}
      if(d.stage==='return'&&reachablePoint([dungeon.actor('bird')],cfg.rescueRadius)&&facing(dungeon.actor('bird')))out.push({id:'D-rescue',type:'dungeon',kind:'important',priority:100,distance:0,actorId:'bird'});
    }
    for(const object of D.interactionObjects.scenes[m.id]?.investigations||[]){const statue=object.interactionAreaRef==='dungeonD.statue.interactionArea'&&dungeon.active(),near=statue?(dungeon.statueNear()?{distance:0}:null):reachablePoint(object.interactionPoints,object.interactionDistance);if(!near||(!statue&&!facing(object.faceWorld)))continue;const special=object.specialEvent==='D-statue-hint'&&dungeon.active()&&dungeon.solo()&&dungeon.saved.stage==='solo-hint';if(!special)out.push({id:'investigate:'+object.id,objectId:object.id,type:'investigate',kind:'object',priority:object.priority||50,distance:near.distance,anchor:object.markerWorld,object})}
    if(!treasures.interactionsBlocked?.())for(const chest of treasures.chests()){
      if(treasures.opened(chest)||(chest.kind==='story'&&(companions.blocksParty()||(chest.requiresRescue&&!dungeon.saved.rescued))))continue;
      const near=reachablePoint(chest.interactionPoints,chest.interactionDistance),b=chest.bounds;
      if(near)out.push({id:'chest:'+treasures.key(chest),type:'chest',kind:'object',priority:50,distance:near.distance,anchor:{x:b.x+b.width+6,y:b.y+b.height+6},chest});
    }
    const event=m.id==='HUB'?persistent.unreadDialogue():null,posed=event&&hallProgress?.ready&&hallProgress.id===event.id&&distance<=hallProgress.gap+1e-5&&['bird','ex'].every(id=>E.segmentAllowed(m,state.leader,partner,id,state.gateOpen));
    if(!companions.detached&&!dungeon.solo()&&(partnerNear||posed)){out.push({id:event?'partner-event:'+event.id:'partner-talk',type:'partner',kind:event?'important':'dialogue',priority:event?100:10,distance,actorId:event?'ex':partner.id,event})}
    return out.sort((a,b)=>b.priority-a.priority||a.distance-b.distance||a.id.localeCompare(b.id))[0]||null;
  }
  function canInteract(presentation=false){return !!interactionTarget(presentation)}
  function interact(){
    let target=interactionTarget(true);if(!target)return false;
    cancelContactStep(true);clearInput();target=interactionTarget(false);if(!target)return false;
    record('interaction',{id:target.id,type:target.type});
    if(target.type==='cooperation')return cooperation.interact(target);if(target.type==='retrieve')return companions.rescue();
    if(target.type==='dungeon')return dungeon.interact(target);
    if(target.type==='chest')return target.chest.kind==='story'?dungeon.interact(target):treasures.open(target.chest);
    if(target.type==='investigate'){if(target.object.interactionAreaRef==='dungeonD.statue.interactionArea')dungeon.face(state.leader.id,target.object.faceWorld);talk([['',target.object.text]],()=>{state.phase='explore';companions.activity(false)});return true}
    companions.wakeSleep();companions.endApproach();companions.conversation=null;companions.bubbles.clear();companions.facePair();talk(target.event?.lines||D.progressDialogue.ordinary,()=>{if(target.event){persistent.readDialogue(target.event.id);if(hallProgress)hallProgress.read=true}state.phase='explore';companions.activity();});return true;
  }
  const keyMap={ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right'};
  addEventListener('keydown',e=>{
    if(cooperation?.confirmationKey(e.key,e.repeat)){e.preventDefault();return}
    companions.activity(false);
    if(/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)&&e.key!=='Escape')return;
    if(e.key===' '){e.preventDefault();if(e.repeat)return}
    if(e.key.toLowerCase()==='e'&&!e.repeat){e.preventDefault();action();return}
    if(e.key==='F2'&&!e.repeat){e.preventDefault();toggleDebug();return}
    const direction=keyMap[e.key]||keyMap[e.key.toLowerCase()];
    if(direction){e.preventDefault();companions.activity(true);if(!keys.includes(direction))keys.push(direction);return}
    if((e.key===' ')&&!e.repeat){e.preventDefault();if(infoReturn){($('closeInfo')||$('closeFeatures'))?.click();return}if(['choice','quiz'].includes(state.phase)){overlay.querySelector('button:focus:not(:disabled)')?.click()}else action()}
    if(!e.repeat&&['1','2','3'].includes(e.key)){
      const index=Number(e.key)-1;if(state.phase==='choice')overlay.querySelectorAll('.options button')[index]?.click();
      if(state.phase==='quiz'&&!state.quizAutoAnswer)overlay.querySelectorAll('[data-answer]')[index]?.click();
    }
    if(e.key==='Escape'&&infoReturn)($('closeInfo')||$('closeFeatures'))?.click();
  });
  addEventListener('keyup',e=>{const direction=keyMap[e.key]||keyMap[e.key.toLowerCase()];keys=keys.filter(k=>k!==direction)});
  function pauseBackground(value){backgroundPaused=!!value;clearInput();lastTime=performance.now();if(value){cancelContactStep(true);sound.audio?.suspend?.().catch(()=>{})}else if(sound.audio?.state==='suspended')sound.audio.resume().catch(()=>{});record(value?'background-pause':'background-resume')}
  addEventListener('blur',()=>pauseBackground(true));addEventListener('focus',()=>pauseBackground(document.hidden));document.addEventListener('visibilitychange',()=>pauseBackground(document.hidden));addEventListener('pagehide',()=>pauseBackground(true));addEventListener('pageshow',()=>pauseBackground(document.hidden));
  XBMobileUI.install(dir=>{touchDir=dir},()=>companions.activity(true));
  $('zoomToggle').onclick=()=>{if(!camera.active){camera.setPlayerZoom(camera.preferredZoom===2?1:2);clearInput()}};
  $('touchAction').onclick=()=>{companions.activity();action()};
  document.addEventListener('pointerdown',()=>companions.activity(),{passive:true});
  $('interactButton').onclick=()=>{companions.activity();action()};
  function toggleDebug(){const on=renderer.toggleDebug();document.body.dataset.debug=String(on);$('debug').setAttribute('aria-pressed',String(on));$('debug').textContent=on?'判定 ON':'判定';$('debugSave').hidden=!on;}
  $('debug').onclick=toggleDebug;
  $('debugSave').onclick=()=>{
    const data={version:D.manifest.version,userAgent:navigator.userAgent,viewport:[innerWidth,innerHeight,devicePixelRatio],events:log,frames:debugTrace};
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='XBird_Maze_movement_debug.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  function confirmRestart(newRun=false){if(camera.active||!['title','explore','clear'].includes(state.phase))return;const back=state.phase;cancelContactStep(true);state.phase='new-game-confirm';show(card('<h2>はじめから</h2><p>現在の進行状況が失われます。<br>本当にはじめからやり直しますか？</p><div class="options"><button id="cancelNewGame">キャンセル</button><button id="confirmNewGame">はじめから</button></div>'),'info');$('cancelNewGame').onclick=()=>{close();state.phase=back;if(back==='title')titleScreen();if(back==='clear')showClear()};$('confirmNewGame').onclick=()=>{if(newRun){persistent.startNewRun();dungeon.onNewRun();cooperation.onNewRun();treasures.effects.clear();treasures.noticed.clear()}reset(newRun);record(newRun?'new-game':'restart')};}
  $('restart').onclick=()=>confirmRestart(false);
  $('newGame').onclick=()=>confirmRestart(true);
  $('leaderSwitch').onclick=switchLeader;
  $('maskToggle').onclick=()=>{
    companions.activity();
    maskOn=!maskOn;state.maskOn=maskOn;
    $('maskToggle').textContent=maskOn?'仮面を外す':'仮面をつける';
    $('maskToggle').setAttribute('aria-pressed',String(!maskOn));
    record('mask-change',{maskOn});
  };
  function info(credits=false){
    if(camera.active||(state.phase.startsWith('d-')||state.phase.startsWith('c-'))||['transition','fade','quiz','dialogue','choice','new-game-confirm','loading','load-error'].includes(state.phase))return;
    if(state.phase!=='info')infoReturn=state.phase;state.phase='info';
    show(card('<p class="label">'+(credits?'CREDITS':'HOW TO PLAY')+'</p><div class="info-text">'+(credits?
      '<p>BEYBLADE X 非公式ファンゲーム<br>Prototype v'+D.manifest.version+' / 2026.12</p><p>大広間背景・バード：原作者</p><p>Dungeon tileset by Kao</p><p><a href="https://kaopxl.itch.io/free-pixel-dungeon-tileset-32x32" target="_blank" rel="noopener">Kao · Dungeon Tileset ↗</a></p><p class="small">大広間は提供原画をそのまま使用しています。エクス・迷宮A/Bは原型素材です。第三者素材の再配布・再販売は禁止です。</p><p class="small">台詞は二創ゲーム用の暫定台詞で、アニメの原文ではありません。BEYBLADE X の権利は各権利者に帰属します。</p>':
      '<p>大広間から迷宮 A・B・C・D に入れます。<br>E～H は準備中のエリアです。</p><p>パソコン：方向キー / WASD で移動<br>スマートフォン：画面下の方向ボタン<br>会話 Space / 次へ / 決定<br>選択：ボタンを押す / 1・2・3<br>判定表示：F2 / 右上の「判定」</p><p>大広間と迷宮の物語選択前は、左下の名前欄で先頭を交代できます。物語で先頭を選んだ後は固定されます。エクスは自動回答、バードは手動回答です。</p><p>バードが先頭で待っていると、エクスが自由に行動することがあります。近づいて Space / 決定で呼び戻してください。離隊中は場面の移動と先頭交代ができません。<br>実績は画面下の「実績」、探索状況は右上で確認できます。実績と探索記録は同じブラウザーに保存されます。</p><p class="small">地図は保存済みのテスト用です。迷宮の入口は閉じています。脱出条件を満たし、正式な出口から大広間へ戻ってください。</p>')+'</div><button class="next" id="closeInfo">閉じる ▸</button>'),'info');
    $('closeInfo').onclick=()=>{const back=infoReturn&&infoReturn!=='info'?infoReturn:'explore';infoReturn=null;state.phase=back;close();$('game').focus({preventScroll:true});if(back==='title')titleScreen();if(back==='clear')showClear()};
  }
  $('help').onclick=()=>info();$('credits').onclick=()=>info(true);
  function featurePanel(html){if(camera.active||(state.phase.startsWith('d-')||state.phase.startsWith('c-'))||['transition','fade','quiz','dialogue','choice','new-game-confirm','loading','load-error'].includes(state.phase))return false;if(state.phase!=='info')infoReturn=state.phase;state.phase='info';show(card(html+'<button class="next" id="closeFeatures">閉じる ▸</button>'),'info');$('closeFeatures').onclick=()=>{const back=infoReturn&&infoReturn!=='info'?infoReturn:'explore';infoReturn=null;state.phase=back;close();$('game').focus({preventScroll:true});if(back==='title')titleScreen();if(back==='clear')showClear()};return true}
  $('viewSettings').onclick=()=>{if(featurePanel(camera.panel())){camera.bindPanel();$('generalPrompts').closest('label').style.display='none'}};
  $('soundSettings').onclick=()=>{if(featurePanel(sound.panel()))sound.bindPanel()};
  document.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&!b.disabled&&!b.dataset.sfx&&!b.hasAttribute('data-answer')&&!['next','touchAction','interactButton'].includes(b.id))sound.play('confirm')},{capture:true});
  $('achievements').onclick=()=>featurePanel(progressView.listHTML());
  companions=new XBCompanions({data:D,engine:E,renderer,state:()=>state,map:()=>m,talk,rejoin:()=>{state.phase='explore';resetTrail();updateHUD()},record,store:persistent,dev:development});renderer.companion=companions;companions.canInteract=canInteract;companions.onHoldChange=held=>{if(state?.step){const p={x:state.follower.x,y:state.follower.y};Object.assign(state.step,{followFrom:p,followTo:p,followPath:[p],followHoldAdjusted:true})}if(!held)resetTrail()};
  treasures=new XBTreasures({data:D,engine:E,state:()=>state,map:()=>m,companions,store:persistent,talk,record});renderer.treasures=treasures;treasures.renderer=renderer;treasures.sound=sound;
  companions.partyMove=(actor,to,dt)=>partySpace.resolve(m,state,{[actor.id]:to},dt,{priority:state.leader.id,secondaryBudget:Math.hypot(to.x-actor.x,to.y-actor.y),fixed:companions.isHeld()?[state.follower.id]:[]});
  dungeon=new XBDungeonD({data:D,E,renderer,store:persistent,state:()=>state,map:()=>m,companions,treasures,talk,show,close,card,record,clearInput,toast,sound,leader:applyLeader,resetTrail,questionCard,startGateOpening,completeGateOpening,complete:()=>{sound.play('clear');if(!persistent.value.completed.D)persistent.complete('D',maskOn);progress.D.completed=true;record('clear',{region:'D'})},backHall:()=>backToHall()});
  dungeon.partyMove=(actor,to,dt,options={})=>partySpace.resolve(m,state,{[actor.id]:to},dt,{priority:actor.id,fixed:options.fixedPartner?[actor.id==='bird'?'ex':'bird']:(dungeon.solo()?['bird']:[])});
  cooperation=new XBCooperationC({data:D,E,renderer,store:persistent,state:()=>state,map:()=>m,companions,treasures,talk,show,close,card,record,clearInput,sound,toast,leader:applyLeader,resetTrail,startGateOpening,complete:clearGame,canExit:partyReady});
  const oldFogDynamic=renderer.fog.dynamicSettings;renderer.fog.dynamicSettings=id=>({...oldFogDynamic?.(id),...cooperation.fogSettings(id)});
  treasures.interactionsBlocked=()=>dungeon.chestsBlocked();companions.getInteractionTarget=interactionTarget;
  addEventListener('resize',()=>{renderer.resize();if(followerTrail)followerTrail.gap=renderer.normalFollowDistance(m)});
  // Read-only diagnostics + explicit prototype verification helpers. Not part of the player UI.
  window.XBird={camera,getCameraState:()=>camera.snapshot(),getInteractionTarget:()=>{const t=interactionTarget(true);return t?{id:t.id,type:t.type,kind:t.kind,actorId:t.actorId||null,objectId:t.objectId||null}:null},version:D.manifest.version,getRuntimeState:()=>({paused:backgroundPaused||document.hidden,activePlaySeconds,pendingTimers:timers.length,timersRemaining:timers.map(t=>t.remaining)}),getEventZones:()=>structuredClone({region:m.id,choice:m.choice?{mode:m.choice.triggerMode,trigger:m.choice.triggerWorld}:null,choices:(m.choices||[]).map(q=>({id:q.id,mode:q.triggerMode,trigger:q.triggerWorld,enabled:E.choiceEnabled(m,q,state),disabledAfterQuizStageId:q.disabledAfterQuizStageId||null})),links:m.navigationLinks||[],quizzes:m.quizStages.map(q=>({id:q.stageId,trigger:q.triggerWorld}))}),getState:()=>JSON.parse(JSON.stringify(state)),sound,getLoadingState:()=>XBLoading.snapshot(),getLoadedRegions:()=>[...loadedRegions],getLog:()=>log.slice(),data:D,engine:E,renderer,
    findPath:dest=>E.pathfind(m,E.tile(state.leader),dest,state.gateOpen),
    exportMap:()=>renderer.preview(state),getProgress:()=>JSON.parse(JSON.stringify(progress)),getDebugTrace:()=>structuredClone(debugTrace),getDungeonDState:()=>dungeon.publicSnapshot(development),getPersistentProgress:()=>{const p=persistent.snapshot();if(!development&&p.worldProgress.dungeonD)delete p.worldProgress.dungeonD.trueTorch;return p},getCooperationState:()=>cooperation.snapshot(),getCompanionState:()=>companions.snapshot(),getCommunicationState:()=>({speaker:document.body.dataset.speaker||null,leader:state.leader.id,follower:state.follower.id}),setCompanionWaiting:value=>dungeon?.suspendsCompanions()?false:companions.setHeld(value),
    portalTarget:id=>{const p=m.portals.find(p=>p.id===id),q={x:p.trigger.x+p.trigger.width/2,y:p.trigger.y+p.trigger.height/2};const target=E.tile(q);if(E.walkable(m,target.x,target.y,state.gateOpen))return target;throw Error('入口中心不可達：'+id)},ready:true};
  if(development)XBDevelopment.install({runtimeStep:dt=>{if(backgroundPaused||document.hidden)return false;activePlaySeconds+=dt;tickTimers(dt);update(dt);return true},setPaused:value=>developmentPaused=!!value,dungeon,cooperation,data:D,companions,treasures,persistent,renderer,progressView,featurePanel,state:()=>state,applyLeader,update,updateLeaderControl,toast,changeScene:id=>{if(D.regions[id]?.status!=='active'||(id!=='D'&&!dungeon.canLeave()))return false;companions.sceneReset();selectedLeader='bird';return enterRegion(id)}});
  reset(true);lastTime=performance.now();requestAnimationFrame(frame);XBLoading.finish();
})().catch(e=>{window.XBLoading?.fail('読み込みに失敗しました。',()=>location.reload());const o=document.getElementById('overlay');o.className='overlay open info';o.textContent=e.message;console.error(e)});
