/* Event state machine. Data lives in data/*.json, loaded via runtime-data.js offline. */
(async()=>{
  'use strict';
  const D=await window.XB_SOURCE_READY,E=window.XBEngine,C=D.characters;
  // Optional developer comparison links; defaults remain in characters.json.
  document.body.dataset.buildVersion=D.manifest.version;document.title='X鳥迷宮 v'+D.manifest.version+'｜ふたり、迷宮。';document.querySelectorAll('[data-build-version]:not(body)').forEach(el=>el.textContent='v'+D.manifest.version);
  let m=D.regions.HUB,progress={},T=m.tileSize,selectedLeader=D.events.initialLeader,maskOn=true,session=0;
  const $=id=>document.getElementById(id),overlay=$('overlay');
  const paths={...D.assets,ex:C.characters.ex.image,ex2:C.characters.ex.unmaskedImage,bird:C.characters.bird.image};
  for(const [id,c]of Object.entries(C.characters))for(const [pose,spec]of Object.entries(c.specialSprites||{}))for(const [field,suffix]of [['image',''],['unmaskedImage','-unmasked']])if(spec[field])paths['pose-'+id+'-'+pose+suffix]={path:spec[field],optional:true};
  for(const a of D.achievements.achievements)if(a.icon)paths['achievement-'+a.id]={path:a.icon,optional:true};
  for(const [id,region] of Object.entries(D.regions))if(region.status==='active'){
    for(const prop of region.props||[])paths['prop-'+id+'-'+prop.id]=prop.image;for(const gate of region.extraGates||[])paths['extra-gate-'+id+'-'+gate.id]=gate.image;
    paths['ground-'+id]=region.background.image;if(region.gate?.image)paths['gate-'+id]=region.gate.image;for(const chest of D.treasures.scenes[id]?.chests||[])paths['chest-'+id+'-'+chest.id]=chest.image;
    for(const stage of region.quizStages)if(stage.markerImage)paths['quiz-'+id+'-'+stage.stageId]={path:stage.markerImage,optional:id!=='G'};
    for(const layer of region.foregroundLayers||[])paths['scenery-'+id+'-'+layer.id]={path:layer.image,optional:!(id==='D'&&layer.id==='blue-lamps')};
    if(region.foreground?.image)paths['foreground-'+id]={path:region.foreground.image,optional:true};
  }
  const sceneKey=key=>key.match(/^(?:ground|gate|extra-gate|prop|chest|quiz|scenery|foreground)-([A-Z]+)(?:-|$)/)?.[1];
  if(D.treasures.items.ankoCreamSushi.image)paths['item-sushi']=D.treasures.items.ankoCreamSushi.image;
  const initialPaths=Object.fromEntries(Object.entries(paths).filter(([key])=>!sceneKey(key)||sceneKey(key)==='HUB'));
  const bootImages=E.imageLoadScope('HUB');
  const images=await XBLoading.retry(()=>E.loadImages(initialPaths,(n,total)=>XBLoading.progress(15+60*n/total,'素材 '+n+' / '+total),bootImages),'読み込み中…');
  bootImages.cache.clear();bootImages.failed.clear();
  const loadedRegions=new Set(),regionLoads=new Map(),regionScopes=new Map();let entryRequest=null;
  const displayRegion=id=>D.regions[id]?.hallPortal?.id||id;
  const loadCancelled=()=>new DOMException('Scene load superseded','AbortError');
  function validateRegion(region,images){
    const im=images['ground-'+region.id],b=region.background;
    for(const image of [...(region.props||[]).map(p=>images['prop-'+region.id+'-'+p.id]),...(region.extraGates||[]).map(g=>images['extra-gate-'+region.id+'-'+g.id]),images['gate-'+region.id],...(D.treasures.scenes[region.id]?.chests||[]).map(ch=>images['chest-'+region.id+'-'+ch.id]),...region.quizStages.map(q=>images['quiz-'+region.id+'-'+q.stageId]),...(region.foregroundLayers||[]).map(l=>images['scenery-'+region.id+'-'+l.id])].filter(Boolean))if(image.width!==region.worldWidth||image.height!==region.worldHeight)throw Error(region.id+' overlay dimensions must match the unmodified scene PNG.');
    const fg=images['foreground-'+region.id];if(fg&&(fg.width!==region.worldWidth||fg.height!==region.worldHeight))images['foreground-'+region.id]=null;
    if(im.width!==b.expectedWidth||im.height!==b.expectedHeight)throw Error(region.id+' background dimensions do not match scene settings');
  }
  function disposeImages(images){
    for(const image of Object.values(images))for(const tile of image?.worldTiles||[])tile.source.close?.();
  }
  function discardRegionScope(id,scope){
    disposeImages(scope.images);scope.images={};scope.cache.clear();scope.failed.clear();
    if(regionScopes.get(id)===scope)regionScopes.delete(id);
  }
  function releaseRegion(id){
    if(id==='HUB'||id===m.id||regionLoads.has(id)||!loadedRegions.has(id)&&!regionScopes.has(id))return;
    const scope=regionScopes.get(id);if(scope)discardRegionScope(id,scope);
    for(const key of Object.keys(images))if(sceneKey(key)===id){disposeImages({[key]:images[key]});delete images[key]}
    loadedRegions.delete(id);E.releaseNavigation?.(D.regions[id]);record('region-resources-released',{id})
  }
  function cancelRegionWork(){
    for(const [id,work] of regionLoads)if(work.token!==session){
      regionLoads.delete(id);work.controller.abort(loadCancelled());
    }
    for(const [id,scope] of regionScopes)if(scope.token!==session)discardRegionScope(id,scope);
    for(const id of loadedRegions)releaseRegion(id);
  }
  function prepareRegion(id,initial=false){
    if(loadedRegions.has(id))return Promise.resolve();
    const prior=regionLoads.get(id);
    if(prior?.token===session)return prior.pending;
    if(prior)prior.controller.abort(loadCancelled());
    // Only a retry in the same session can reuse a partially prepared scene.
    for(const other of regionScopes.keys())if(other!==id&&!regionLoads.has(other))releaseRegion(other);
    let scope=regionScopes.get(id);
    if(scope&&scope.token!==session){discardRegionScope(id,scope);scope=null}
    if(!scope){scope={...E.imageLoadScope(displayRegion(id)),token:session,images:{}};regionScopes.set(id,scope)}
    const controller=new AbortController(),{signal}=controller,work={token:session,controller,pending:null};
    regionLoads.set(id,work);
    const staged=scope.images,region=D.regions[id],regionData={...D,regions:{[id]:region}};
    let stage='prepare-display',resource=null;
    function check(){
      if(signal.aborted)throw signal.reason;
      if(work.token!==session||regionLoads.get(id)!==work)throw loadCancelled();
    }
    const timeout=()=>XBLoading.error('INIT_ERROR',{region:displayRegion(id),resource,stage});
    work.pending=XBLoading.monitor(async ping=>{
      const report=(percent,label)=>{check();ping();XBLoading.progress(percent,label)};
      check();
      if(initial){for(const [key,image] of Object.entries(images))if(sceneKey(key)===id)staged[key]=image}
      else{
        const own=Object.fromEntries(Object.entries(paths).filter(([key])=>sceneKey(key)===id));
        if(id!=='D'){
          // Keep the existing one-PNG groups and share each question image decode.
          const groups=new Map();
          for(const [key,spec] of Object.entries(own)){
            const path=spec.path||spec;if(!groups.has(path))groups.set(path,{});
            groups.get(path)[key]=spec;
          }
          let done=0;
          for(const group of groups.values()){
            if(!Object.keys(group).every(key=>Object.hasOwn(staged,key))){
              resource=Object.values(group)[0]?.path||Object.values(group)[0];stage='prepare-display';
              const part=await E.loadImages(group,()=>{check();ping()},scope,signal);
              check();
              if(id==='C')for(const prop of region.props){
                const key='prop-C-'+prop.id,image=part[key];
                if(!image||!prop.cropped)continue;
                const bounds=prop.bounds;
                if(image.width!==bounds.width||image.height!==bounds.height)throw Error('C overlay dimensions: '+prop.id);
                part[key]={width:region.worldWidth,height:region.worldHeight,worldTiles:[{...bounds,source:image}]};
              }
              try{await E.prepareWorldImages(part,regionData,()=>{check();ping()},signal);check()}
              catch(error){disposeImages(part);throw error}
              Object.assign(staged,part);scope.cache.clear();
            }
            report(65*++done/groups.size,'素材 '+done+' / '+groups.size);
          }
        }else{
          const missing=Object.fromEntries(Object.entries(own).filter(([key])=>!Object.hasOwn(staged,key)));
          const part=await E.loadImages(missing,(n,total)=>report(65*n/total,'素材 '+n+' / '+total),scope,signal);
          check();Object.assign(staged,part);scope.cache.clear();
        }
      }
      resource=null;stage='validate';report(75,'地図を準備中');validateRegion(region,staged);
      stage='prepare-map';E.prepareMap(region);
      if(id==='D'){
        stage='prepare-blue';resource=paths['scenery-D-blue-lamps']?.path;
        report(82,'青い炎を準備中');
        await XBDungeonD.prepareBlueImages(staged,D,(n,total)=>report(82+7*n/total,'青い炎を準備中 '+n+' / '+total),signal);
        check();
      }
      stage='prepare-display';resource=null;report(89,'表示を準備中');
      await E.prepareWorldImages(staged,regionData,(n,total)=>report(89+9*n/total,'表示を準備中 '+n+' / '+total),signal);
      check();Object.assign(images,staged);loadedRegions.add(id);regionScopes.delete(id);
    },controller,timeout).catch(error=>{
      if(initial||signal.aborted||work.token!==session||stage==='validate')discardRegionScope(id,scope);
      if(error?.name==='AbortError'||work.token!==session)throw loadCancelled();
      throw XBLoading.normalize(error,{region:displayRegion(id),resource,stage});
    }).finally(()=>{if(regionLoads.get(id)===work)regionLoads.delete(id)});
    return work.pending;
  }
  for(const [id,c]of Object.entries(C.characters)){const im=images[id],still=im.width===c.frameWidth&&im.height===c.frameHeight;if(!still&&(im.width!==c.frameWidth*c.framesPerDirection||im.height!==(Math.max(...Object.values(c.rows))+1)*c.frameHeight))throw XBLoading.error('ASSET_ERROR',{region:'HUB',resource:paths[id],stage:'validate'})}
  if(images.ex2.width!==images.ex.width||images.ex2.height!==images.ex.height)throw XBLoading.error('ASSET_ERROR',{region:'HUB',resource:paths.ex2,stage:'validate'});
  await prepareRegion('HUB',true);
  const renderer=new E.Renderer($('game'),m,images,C);renderer.fog=new XBFog(D,renderer);
  const persistent=new XBProgress.Store(D),progressView=new XBProgress.View(persistent,renderer);
  if(!persistent.storageAvailable)$('saveWarning').textContent='記録を保存できません。[STORAGE_UNAVAILABLE]';
  let backgroundPaused=document.hidden,activePlaySeconds=0;
  const partySpace=new E.PartySpacing();renderer.partySpace=partySpace;
  let followerTrail,companions=null,treasures=null,dungeon=null,cooperation=null,pendingLeaderSwitch=false,lastLeaderControlKey=null;
  let state,dialogue=[],afterDialogue=null,dialogueOptions=null,keys=[],touchDir=null,lastTime=0,timers=[],infoReturn=null,hallProgress=null,hallProgressAttempt=null;
  const dirs={up:[0,-1,3],down:[0,1,0],left:[-1,0,1],right:[1,0,2]};
  const log=[];
  function record(event,detail={}){log.push({event,time:performance.now(),...detail});if(log.length>500)log.shift()}
  const camera=renderer.cameraDirector=new XBCamera({renderer,state:()=>state,record,config:D.camera});
  const screenWake=new XBScreenWake(camera.settings.preventSleep);
  camera.onLock=()=>{if(state){cancelContactStep(true);clearInput();stopActors();companions?.clearIdle()}};camera.onUnlock=()=>{clearInput();$('cameraSkip').hidden=true};
  $('cameraSkip').onclick=()=>camera.skip();
  const sound=new XBSound(record,D.sounds);progressView.sound=sound;addEventListener('pointerdown',()=>sound.unlock(true),{passive:true});addEventListener('keydown',()=>sound.unlock(true));
  function later(fn,ms,cosmetic=false){timers.push({fn,remaining:ms/1000,token:session,cosmetic})}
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
  let boundaryWait=null,cancelledBoundary=null;
  function cancelBoundary(){
    if(boundaryWait&&boundaryWait.state===state&&boundaryWait.inside())cancelledBoundary=boundaryWait;
    boundaryWait=null;
  }
  function clearInput(){cancelBoundary();keys=[];touchDir=null;window.XBMobileUI?.clearTouch();document.querySelectorAll('[data-dir]').forEach(b=>b.classList.remove('active'))}
  function close(){if(state){state.speaker=null;state.expression=null}overlay.className='overlay';overlay.innerHTML='';sound?.stopText();clearInput();syncCommunication()}
  function show(html,type=''){clearInput();overlay.className='overlay open '+type+(!type&&['choice','quiz','c-command','c-memory-confirm'].includes(state.phase)?' shared-dialogue':'');overlay.innerHTML=html;const button=overlay.querySelector('button:not(:disabled)');button?.focus({preventScroll:true})}
  function card(content){return '<div class="card">'+content+'</div>'}
  let partyBlockNotice=null;
  function partyBlockArea(){
    const p=state.leader;
    if(m.id==='C'&&cooperation.saved.room===2)return {type:'rect',x:0,y:0,width:m.worldWidth,height:1560};
    const areas=[...(m.portals||[]).map(q=>q.trigger),m.exit?.triggerWorld,
      m.id==='HUB'?D.exploration.finalExit.trigger:null].filter(Boolean);
    const area=areas.find(q=>E.contains(q,p.x,p.y));
    if(area)return {...area};
    if(m.spawnWorld&&Math.abs(p.x-m.spawnWorld.x)<=95&&Math.abs(p.y-m.spawnWorld.y)<=95)
      return {type:'rect',x:m.spawnWorld.x-95,y:m.spawnWorld.y-95,width:190,height:190};
    return {type:'rect',x:p.x-90,y:p.y-90,width:180,height:180};
  }
  function blockedPartyDialogue(){
    const p=state.leader;
    if(partyBlockNotice&&partyBlockNotice.region===m.id&&E.contains(partyBlockNotice.area,p.x,p.y))return;
    partyBlockNotice={region:m.id,area:partyBlockArea()};
    const name=C.characters[p.id].name,text=p.id==='bird'?'先にエクスと合流しないと！':'先にバードと合流しないと！';
    // Let an attached follower catch up while the notice is visible.
    if(!partyIndependent()&&!cooperation?.partyRejoining()){
      companions.say(p.id,text,'party-block',3);return;
    }
    state.step=null;clearInput();
    talk([[name,text]],()=>{companions.bubbles.delete(p.id);state.phase='explore';clearInput()});
    companions.say(p.id,'！','party-block',Infinity);
  }
  function partyReady(){return !companions?.blocksParty()&&!cooperation?.partyRejoining()}
  function partyAtTransition(){
    const {leader,follower,gateOpen}=state;
    return !partySeparatedForTransition()&&followerTrail.together(m,follower,leader,follower.id,gateOpen,followerTrail.gap+m.tileSize);
  }
  function partySeparatedForTransition(){
    return companions?.blocksParty()||partyIndependent()||cooperation?.transitionBlocked();
  }
  const moveInput=()=>touchDir||keys.at(-1);
  function activeBoundaryWait(){
    if(boundaryWait&&(boundaryWait.state!==state||boundaryWait.leader!==state.leader.id||
       !['explore','auto'].includes(state.phase)||!boundaryWait.inside()))boundaryWait=null;
    return boundaryWait;
  }
  function transitionCheck(inside){
    if(cancelledBoundary&&(cancelledBoundary.state!==state||!cancelledBoundary.inside()))cancelledBoundary=null;
    if(inside&&(cancelledBoundary||state.step&&!state.step.followOnly))return false;
    if(partySeparatedForTransition()){boundaryWait=null;companions.blockExit(true);return false}
    const wait=activeBoundaryWait(),direction=moveInput();
    if(inside&&wait&&direction&&direction!==wait.approach)return false;
    if(partyAtTransition()){boundaryWait=null;return true}
    if(inside&&!wait)boundaryWait={state,leader:state.leader.id,inside,approach:direction||['down','left','right','up'][state.lastMoveDir??state.leader.dir]};
    return false;
  }
  function partyIndependent(){return companions?.independent()||dungeon?.solo()||cooperation?.independent()}
  function reset(title=false){camera.cancel(true);
    hallProgress=null;hallProgressAttempt=null;
    if(state&&['loading','load-error'].includes(state.phase)){XBLoading.begin('大広間へ戻る');XBLoading.finish()}
    const resumeC=cooperation?.shouldResume(),resumeD=dungeon?.shouldResume();if(dungeon?.active())dungeon.capture();
    companions?.sceneReset();treasures?.cancelContinuation();
    session++;cancelRegionWork();pendingLeaderSwitch=false;timers=[];clearInput();dialogue=[];afterDialogue=null;infoReturn=null;
    $('areaTag').classList.remove('show');$('toast').classList.remove('show');
    selectedLeader=D.events.initialLeader;
    progress=Object.fromEntries(Object.entries(D.regions).filter(([id,r])=>id!=='HUB'&&r.status==='active').map(([id,r])=>[id,{gateOpen:false,chosen:null,completed:false}]));
    const previous=m.id;m=D.regions.HUB;T=m.tileSize;renderer.setRegion(m);
    if(previous!=='HUB'&&(title||!resumeC&&!resumeD))releaseRegion(previous);
    state={region:'HUB',phase:title?'title':'explore',leader:person(selectedLeader,m.spawn),follower:person(selectedLeader==='ex'?'bird':'ex',m.followerSpawn),trail:[E.center(m.spawn),E.center(m.followerSpawn)],step:null,chosen:null,gateOpen:false,autoPath:[],maskOn};
    cooperation?.onNewRun();mazeG.onEnter('HUB');resetTrail();$('fade').classList.remove('active');updateHUD();record('reset',{title});
    close();if(!title&&resumeC){enterRegion('C',null,null,{resume:true});return}if(!title&&resumeD){enterRegion('D',null,null,{resume:true});return}if(title)titleScreen();else{toast('方向キー / WASD で移動');$('game').focus({preventScroll:true})}
  }
  function updateHUD(){
    if($('location').textContent!==m.name)$('location').textContent=m.name;const companionText=C.characters[state.leader.id].name+' → '+C.characters[state.follower.id].name;if($('companions').textContent!==companionText)$('companions').textContent=companionText;
    $('mode').hidden=true;syncCommunication();progressView.setRegion(m.id);renderer.layoutHUD();
  }
  function enterRegion(id,arrival=null,followerArrival=null,options={},preparation=null){
    if(id!=='C'&&cooperation?.memoryReturnLocked()){cooperation.blocksMemoryReturn({y:975});return false}
    if(entryRequest?.token===session)return entryRequest.pending;
    const enter=()=>{
      try{return applyRegion(id,arrival,followerArrival,options)}
      catch(error){
        state.phase='load-error';
        XBLoading.fail(XBLoading.normalize(error,{region:displayRegion(id),stage:'scene-init'}),()=>location.reload());
        return false;
      }
    };
    if(loadedRegions.has(id))return enter();
    const token=session,previousPhase=state.phase;
    state.phase='loading';close();const loading=XBLoading.begin(D.regions[id].name+' を読み込み中');
    const request={token,pending:null};entryRequest=request;
    request.pending=(preparation||prepareRegion(id)).then(()=>{
      if(token!==session)return false;
      const result=enter();
      if(state.phase!=='load-error'){
        if(result===false&&state.phase==='loading'){state.phase=previousPhase==='title'?'title':'explore';if(state.phase==='title')titleScreen()}
        XBLoading.finish(loading);
      }
      return result;
    },error=>{
      if(token===session){
        const failure=XBLoading.normalize(error,{region:displayRegion(id),stage:'prepare-display'});
        record('region-load-error',failure.xbLoad);state.phase='load-error';
        XBLoading.fail(failure,()=>enterRegion(id,arrival,followerArrival,options));
      }
      return false;
    }).finally(()=>{if(entryRequest===request)entryRequest=null});
    return request.pending;
  }
  function applyRegion(id,arrival,followerArrival,options){
    if(options.partyTransition?!partyAtTransition():!partyReady()){if(partySeparatedForTransition())companions.blockExit(true);return false}
    if(dungeon?.active()&&id!=='D')dungeon.onLeave();if(cooperation?.active()&&id!=='C')cooperation.onLeave();
    if(!D.regions[id]||D.regions[id].status!=='active')throw Error('未実装のエリア：'+id);
    if(D.regions[id].choice)progress[id]={gateOpen:false,chosen:null,completed:false};
    else if(id!=='HUB')progress[id].chosen=D.regions[id].storyGate?null:selectedLeader;
    if(id!=='HUB'&&D.regions[id].gate?.persistent)progress[id].gateOpen=persistent.gateUnlocked(id);
    hallProgress=null;hallProgressAttempt=null;
    lastAutoAt=-Infinity;const oldRegion=m.id;if(oldRegion==='E'&&id!=='E')mazeE.leave();if(oldRegion==='G'&&id!=='G')mazeG.leave();treasures?.cancelContinuation();m=D.regions[id];T=m.tileSize;renderer.setRegion(m);renderer.quizFloorCache.clear();if(oldRegion!==id)releaseRegion(oldRegion);
    const allClearArrival=id==='HUB'&&ending.allClearReady()?options.allClearArrival:null;
    if(allClearArrival)selectedLeader='ex';
    const p=arrival||m.spawn,f=followerArrival||m.followerSpawn,leaderId=selectedLeader;
    state={region:id,phase:allClearArrival?'all-clear-arrival':'explore',leader:person(leaderId,p),follower:person(leaderId==='ex'?'bird':'ex',f),trail:[E.center(p),E.center(f)],step:null,chosen:id==='HUB'||id==='G'||m.construction||m.choice||m.storyGate?null:selectedLeader,branchStarted:false,choicePassed:[],quizPassed:m.quizStages.filter(q=>q.persistent&&persistent.value.worldProgress.solvedPuzzles[id+':'+q.stageId]).map(q=>q.stageId),gateOpen:id==='HUB'?false:progress[id].gateOpen,autoPath:[],maskOn};
    if(allClearArrival)state.allClearArrival=allClearArrival;
    if(!m.storyGate&&m.gate?.persistent&&!state.gateOpen&&m.quizStages.length&&m.quizStages.every(q=>state.quizPassed.includes(q.stageId)))state.pendingGateOpening=true;
    resetTrail(null,id!=='C');if(id!=='HUB'){state.leader.dir=m.spawnDirection??3;state.follower.dir=m.spawnDirection??3}
    if(id==='HUB'&&arrival&&['C','E'].includes(D.regions[oldRegion].hallPortal?.id)){
      state.leader.dir=state.follower.dir=D.regions[oldRegion].hallPortal.id==='C'?2:1;
    }
    companions?.sceneReset();
    if(id==='HUB'&&oldRegion!=='HUB'&&persistent.value.worldProgress.playedEvents['hallFinalHint:from:'+oldRegion]&&
       !persistent.value.worldProgress.playedEvents['hallFinalHint:arrived']){
      persistent.value.worldProgress.playedEvents['hallFinalHint:arrived']=true;
      persistent.commit();
    }
    close();dungeon?.onEnter(id,options);cooperation?.onEnter(id,options);mazeG.onEnter(id);if(id==='E')mazeE.enter();updateHUD();record('region-enter',{id,leader:state.leader.id});area(m.name);
  }
  function travel(id,arrival=null,followerArrival=null,options={}){
    if(!dungeon?.canLeave()){toast('先にバードを救出してください。');return false}
    if(!transitionCheck())return false;
    state.phase='transition';close();$('fade').classList.add('active');record('travel',{from:m.id,to:id});
    // Start the same deduplicated request during the fade. enterRegion owns retry UI.
    const preparation=loadedRegions.has(id)?null:prepareRegion(id);preparation?.catch(()=>{});
    const travelSession=session;later(async()=>{const moved=await enterRegion(id,arrival,followerArrival,{...options,partyTransition:true},preparation);if(session!==travelSession)return;if(moved===false&&['loading','transition'].includes(state.phase)){state.phase='explore';clearInput();updateHUD()}requestAnimationFrame(()=>requestAnimationFrame(()=>{if(session===travelSession)$('fade').classList.remove('active')}))},450);return true;
  }
  function backToHall(fromClear=false){
    if(!transitionCheck())return false;
    const p=m.hallPortal;
    if(fromClear&&['C','G'].includes(m.id)&&ending.allClearReady()){
      // Arrive from the same portal with Ex already ahead; no visible actor swap.
      const gap=renderer.normalFollowDistance(D.regions.HUB)/D.regions.HUB.tileSize;
      const lead={x:p.arrival.x+gap*Math.sign(p.followerArrival.x-p.arrival.x),y:p.arrival.y+gap*Math.sign(p.followerArrival.y-p.arrival.y)};
      return travel('HUB',lead,p.arrival,{allClearArrival:m.id});
    }
    return travel('HUB',p?.arrival,p?.followerArrival);
  }
  function titleScreen(){
    show('<div class="card title-card"><h2>ふたり、迷宮。</h2><p class="subtitle">八つの通路。その先には？<br>大広間から、迷宮 A・B・C・D を探索しよう。</p><button class="primary" id="start">探索をはじめる</button><p class="title-note">方向キー / WASD ・ スマートフォンは方向ボタン</p><span class="title-sound-note">♪ サウンドON推奨</span></div>','title');
    $('start').onclick=async()=>{XBMobileUI.startFullscreen();if(await resumeAuto())return;syncVisibility();if(cooperation?.shouldResume()){close();enterRegion('C',null,null,{resume:true});return}if(dungeon?.shouldResume()){close();enterRegion('D',null,null,{resume:true});record('D-continue');return}close();state.phase='explore';record('start');const intro=()=>talk(D.dialogue.intro,()=>{state.phase='explore';area(m.name)});if(XBMobileUI.mobile()&&!persistent.value.worldProgress.mobileIntroDone){camera.setPlayerZoom(2);camera.zoom=1;camera.play('mobile-hall-intro',[camera.place({x:1500,y:1500},1,.01),camera.hold(.7),camera.focus(()=>camera.home(),2,1.2,{label:'mobile-intro-zoom'})],()=>{persistent.value.worldProgress.mobileIntroDone=true;persistent.commit();intro()});camera.zoom=1;state.phase='intro-camera'}else intro()};
  }
  function area(text){$('areaTag').firstChild.textContent=text+' ';$('areaTag').classList.add('show');later(()=>$('areaTag').classList.remove('show'),2500,true)}
  function toast(text){$('toast').textContent=text;$('toast').classList.add('show');later(()=>$('toast').classList.remove('show'),2300,true)}
  function talk(lines,done,options={}){dialogueOptions={...options,lineIndex:0};companions?.clearIdle();companions?.wakeSleep();companions?.endApproach();companions?.bubbles.clear();state.phase='dialogue';dialogue=lines.map(l=>[...l]);afterDialogue=done;nextLine()}
  function nextLine(){
    if(state.phase!=='dialogue')return;if(window.XBMobileUI?.advanceDialogue())return;

    if(!dialogue.length){finishDialogue();return}
    const [speaker,text,direction]=dialogue.shift();dialogueOptions?.onLine?.(dialogueOptions.lineIndex++);state.expression=direction?.expression||null;if(direction?.facePartner){const actor=[state.leader,state.follower].find(p=>C.characters[p.id].name===speaker),other=actor===state.leader?state.follower:state.leader;if(actor){const dx=other.x-actor.x,dy=other.y-actor.y;actor.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);record('dialogue-face-partner',{actor:actor.id,dir:actor.dir,partner:other.id})}}state.speaker=speaker==='エクス'?'ex':speaker==='バード'?'bird':null;
    if(!overlay.classList.contains('dialogue')){
      show(card('<div class="speaker"></div><p class="dialogue-text"></p><div class="dialogue-actions"><button class="next" id="next">次へ ▸</button><button id="skipStory" type="button">SKIP</button></div>'),'dialogue');
    }
    const name=overlay.querySelector('.speaker');name.textContent=speaker==='SYSTEM'?'謎の声':speaker;name.dataset.name=speaker;
    const chestDialogue=m.id==='G'&&['math','sushi','normal'].includes(mazeG.g.pending);
    $('skipStory').hidden=chestDialogue||!dialogueOptions?.skippable;$('skipStory').disabled=chestDialogue;
    const textNode=overlay.querySelector('.dialogue-text');textNode.classList.toggle('g-promo',m.id==='G'&&direction?.layout==='g-promo');textNode.textContent=text;window.XBMobileUI?.showDialogue(text);overlay.querySelector('.dialogue-text').dataset.expression=state.expression||'';$('next').onclick=nextLine;if($('skipStory')){$('skipStory').onclick=()=>{if(!chestDialogue)finishDialogue()};$('skipStory').onkeydown=e=>{if(e.key===' '&&!e.repeat){e.preventDefault();e.stopPropagation();if(!chestDialogue)finishDialogue()}}}record('line',{speaker,text});communicationKey='';syncCommunication();
  }
  function finishDialogue(){if(state.phase!=='dialogue')return;dialogue=[];dialogueOptions=null;close();const cb=afterDialogue;afterDialogue=null;cb?.()}
  let communicationKey='';
  function syncCommunication(){if(!state)return;const speaker=state.phase==='dialogue'?state.speaker||null:state.phase==='explore'?companions?.speakingActor()||null:null,target=speaker||state.follower.id,decide=cooperation?.memoryStage==='input'&&cooperation.readyMemoryPair(),key=[state.phase,speaker,state.leader.id,state.follower.id,decide].join(':');if(key===communicationKey)return;communicationKey=key;document.body.dataset.speaker=speaker||'';

    for(const button of [$('interactButton'),$('touchAction'),$('next')].filter(Boolean)){button.dataset.actor=target;button.dataset.speaker=speaker||'';button.classList.remove('is-speaking');}
    $('interactionLabel').textContent=decide?'決定':state.phase==='dialogue'?'次へ':'会話';
    $('touchAction').querySelector('.touch-label').textContent=decide?'決定':'会話';
    $('touchAction').setAttribute('aria-label',decide?'決定':'会話を進める');
    document.querySelectorAll('.portrait.is-speaking').forEach(p=>p.classList.remove('is-speaking'));
  }
  function updateLeaderControl(){
    const button=$('leaderSwitch');if(!button)return;
    const enabled=(m.id==='HUB'||m.id==='E'||!state.chosen||cooperation?.permitsSwitch())&&state.phase==='explore'&&(!companions?.blocksParty()||cooperation?.permitsSwitch())&&!dungeon?.locksLeader()&&!cooperation?.locksLeader();
    const hint=enabled&&!!cooperation?.memorySwitchHint();
    const operation=enabled&&cooperation?.memoryStage==='input'&&cooperation.permitsSwitch();
    const status=companions?.isHeld()?'待機中':companions?.detached?'離隊中':enabled?'交代':'固定';
    const key=[m.id,state.leader.id,state.follower.id,enabled,!!partyIndependent(),!!companions?.isHeld(),hint,operation,status].join(':');
    if(key===lastLeaderControlKey)return;
    lastLeaderControlKey=key;
    button.disabled=!enabled;
    button.classList.toggle('coop-ready',hint);
    button.title=operation?'操作キャラクターを交代':'大広間で先頭を交代';
    const label=operation?'操作キャラクターを交代':enabled?'先頭を交代。現在：'+C.characters[state.leader.id].name:'先頭固定：'+C.characters[state.leader.id].name;
    if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
    if($('leaderStatus').textContent!==status)$('leaderStatus').textContent=status;
  }
  function applyLeader(id,source){
    if(cooperation?.blocksLeaderChange(source))return false;
    if(companions?.blocksParty()&&!cooperation?.permitsSwitch())return false;
    if(cooperation?.permitsSwitch()){cooperation.assigned=null;companions.setHeld(false)}companions?.wakeSleep();companions?.endApproach();
    if(state.leader.id!==id){
      cancelBoundary();
      const reverse=followerTrail.points.slice().reverse().map(p=>({...p}));
      [state.leader,state.follower]=[state.follower,state.leader];
      selectedLeader=id;stopActors();if(!dungeon?.solo())resetTrail(reverse);
    }
    selectedLeader=id;cooperation?.leaderChanged();updateHUD();record('leader-change',{id,source});
  }
  function switchLeader(){
    if(camera.active||(!['HUB','E'].includes(m.id)&&state.chosen&&!cooperation?.permitsSwitch())||state.phase!=='explore'||(companions?.blocksParty()&&!cooperation?.permitsSwitch())||dungeon?.locksLeader()||cooperation?.locksLeader())return false;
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
    if(m.id==='A')state.leader.dir=0;
    talk([['エクス',D.collectibleDialogue.discovery]],()=>{
      state.phase='auto';
      if(!treasures.open(chest,autoQuizRoute)){state.autoEvent=null;state.phase='explore';record('auto-chest-open-failed',{chest:chest.id})}
    });
  }
  function questionCard(q,auto,label){return card('<p class="label">'+label+'</p><p class="dialogue-text quiz-question" data-question-type="'+(q.questionType||'choice')+'">'+q.question.replace(/\n[\t ]*\n+/g,'\n')+'</p><div class="options">'+q.options.map((a,i)=>'<button data-answer="'+i+'" '+(auto?'disabled':'')+'><small>0'+(i+1)+'</small>'+a+'</button>').join('')+'</div>')}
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
  function startGateOpening(resume='explore',cinematicReady=false){if(m.id==='D'&&!cinematicReady)return dungeon.openExitCinematic(resume);if(['A','B','C','G'].includes(m.id)&&!cinematicReady)return openSharedExit(resume);if(state.gateOpen||state.gateOpening)return false;clearInput();sound.play('gate-rise');state.gateOpening={elapsed:0,duration:m.gate.animationSeconds||1.4,resume};state.phase='gate-opening';record('gate-opening',{region:m.id});return true}
  function openSharedExit(resume){if(state.gateOpen||state.gateOpening||camera.active)return false;const g=m.gate,b=g.imageBounds,p=D.camera.regions.D.exitGate,duration=D.regions.D.gate.animationSeconds,focus={x:b.x+b.width/2,y:b.y+b.height/2};state.phase='gate-camera';clearInput();stopActors();return camera.play(m.id+'-exit-gate',XBGateCamera.steps({camera,config:p,focus,duration,cue:k=>{if(!camera.skipping)sound.play(k)},start:()=>startGateOpening(resume,true),update:t=>{if(state.gateOpening)state.gateOpening.elapsed=t*duration},open:completeGateOpening}),()=>{state.phase=resume;clearInput();cooperation?.gateOpened()})}
  function completeGateOpening(){const animation=state.gateOpening;if(!animation)return;state.gateOpen=true;progress[m.id].gateOpen=true;if(m.gate.persistent)persistent.unlockGate(m.id);state.phase=animation.resume;state.gateOpening=null;record('gate-open',{region:m.id})}
  function returnStart(immediate=false){
    // v0.1: Ex's wrong answer restarts this maze, then offers the story choice again.
    // Keep the current party identity and mask while clearing only this attempt.
    sound.stopSE();sound.play('return-fail');const id=m.id;record('return-start',{region:id});progress[id]={gateOpen:false,chosen:null,completed:false};
    if(immediate){enterRegion(id);record('immediate-respawn',{region:id});return}
    state.phase='fade';close();$('fade').classList.add('active');
    later(()=>{enterRegion(id);$('fade').classList.remove('active')},650);
  }
  function clearGame(){
    if(!transitionCheck())return false;
    if(m.id==='E'&&mazeE.exit())return;
    if(persistent.value.completed[m.id]){record('exit-revisit',{region:m.id});showClear();return}
    if(dungeon?.clear())return;
    sound.play('clear');
    persistent.complete(m.id,maskOn);
    progress[m.id].completed=true;talk(D.dialogue.clear,()=>{record('clear',{region:m.id});showClear()})
  }
  function showClear(){
    state.phase='clear';show(card('<p class="label">REGION '+(m.hallPortal?.id||m.id)+' COMPLETE</p><h2>迷宮 '+(m.hallPortal?.id||m.id)+'、突破。</h2><p>出口にたどり着いた！'+(persistent.snapshot().allFormalCleared?'':'<br>大広間へ戻って、別の通路も探してみよう。')+'</p><div class="options"><button id="returnHall">大広間へ戻る</button><button id="continueExplore">探索を続ける</button></div>'),'clear');$('returnHall').onclick=()=>{if(backToHall(true)===false){close();state.phase='explore';state.exitConsumed=false;if(cooperation.active())cooperation.exitConsumed=false}};$('continueExplore').onclick=()=>{close();state.phase='explore'};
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
    if(m.id==='HUB'&&ending.exit())return;
    if(state.phase==='explore'&&m.spawnWorld&&persistent.value.completed[m.id]){
      const dx=state.leader.x-m.spawnWorld.x,dy=state.leader.y-m.spawnWorld.y;
      // Start inside the entrance without transferring. Arm after leaving or walking outward.
      const near=Math.abs(dx)<=95&&Math.abs(dy)<=95;
      const outward=[3,2,1,0][m.spawnDirection??3];
      if(!near)state.entranceConsumed=false;
      if(near&&!state.entranceConsumed&&state.lastMoveDir===outward){
        if(!transitionCheck(()=>Math.abs(state.leader.x-m.spawnWorld.x)<=95&&Math.abs(state.leader.y-m.spawnWorld.y)<=95))return;
        state.entranceConsumed=true;backToHall();return;
      }
    }
    if(state.phase==='explore'&&construction.routeEvent())return;
    if(m.id==='E'&&mazeE.event())return;
    if(cooperation?.events())return;
    if(!['explore','auto'].includes(state.phase))return;
    const p=state.leader;if(dungeon?.events())return;if(treasures?.resumePending())return;
    if(state.pendingGateOpening){state.pendingGateOpening=false;startGateOpening();return}
    const choice=(m.choices||[]).find((q,i)=>E.choiceEnabled(m,q,state)&&!(state.choicePassed||[]).includes(q.id||String(i))&&near(p,q,q.radius));
    if(state.phase==='explore'&&!companions?.blocksParty())for(const link of m.navigationLinks||[])if(state.lastMoveDir===2&&E.contains(link.trigger,p.x,p.y)){transferLink(link);return}
    if(companions?.blocksParty()){
      if(choice){if(!state.pendingBranch)record('branch-waiting-party',{region:m.id,held:companions.isHeld(),detached:!!companions.detached});state.pendingBranch=true;companions.blockExit()}
      if(state.chosen&&m.quizStages.some(stage=>!(state.quizPassed||[]).includes(stage.stageId)&&near(p,stage,stage.radius)))companions.blockExit();
      if(m.portals.some(portal=>E.contains(portal.trigger,p.x,p.y))||(m.exit&&state.gateOpen&&near(p,m.exit,m.exit.radius)))companions.blockExit(true);
      return;
    }

    if(state.phase==='explore'&&choice){
      state.pendingBranch=false;state.choiceGroup=choice.disabledAfterQuizStageId||null;
      state.branchStarted=true;state.choicePassed||=[];state.choicePassed.push(choice.id||String(m.choices.indexOf(choice)));record('branch',{choice:choice.id||'0',feet:{x:p.x,y:p.y}});talk(D.dialogue.branch,choose);return;
    }
    if(state.phase==='auto'&&state.autoEvent?.stage==='chest'&&!state.autoPath.length&&!state.step){autoChestArrival();return}
    for(const stage of m.quizStages)if((state.chosen||stage.manualAnswer||m.storyGate)&&!(state.quizPassed||[]).includes(stage.stageId)&&(state.phase!=='auto'||state.autoEvent?.stageId===stage.stageId)&&quizReady(p,stage)){state.quizStage=stage;quiz();return}
    if(m.exit&&state.gateOpen){
      if(!near(p,m.exit,m.exit.radius))state.exitConsumed=false;
      else if(!state.exitConsumed){
        if(!transitionCheck(()=>near(state.leader,m.exit,m.exit.radius)))return;
        state.exitConsumed=true;clearGame();return;
      }
    }
    for(const portal of m.portals){
      const entryDir={north:3,south:0,west:1,east:2}[portal.direction];
      if(state.lastMoveDir!==entryDir||!E.contains(portal.trigger,p.x,p.y))continue;
      if(!transitionCheck(()=>E.contains(portal.trigger,state.leader.x,state.leader.y)))return;
      if(m.id==='HUB'&&D.exploration.secondWaveRegionIds.includes(portal.destination)&&!persistent.snapshot().secondWaveUnlocked){
        talk([['SYSTEM','A・B・C・D のクリアが必要です。']],()=>enterRegion('HUB',portal.arrival,portal.followerArrival));return;
      }
      if(!portal.enabled){
        record('reserved',{id:portal.id});talk([['SYSTEM','迷宮 '+portal.id+' は準備中です。\n迷宮 A・B・C・D・E・G を探索できます。']],()=>{enterRegion('HUB',portal.arrival,portal.followerArrival)});return;
      }
      if(m.id!=='HUB'&&portal.destination==='HUB'){
          if(m.construction){backToHall();return}
          continue;
        }
      travel(portal.destination);return;
    }
  }
  function transferLink(link){
    if(!transitionCheck(()=>E.contains(link.trigger,state.leader.x,state.leader.y)))return false;
    const phase=state.phase,leader=state.leader.id,follower=state.follower.id;
    for(const [actor,p]of [[state.leader,link.arrivalWorld],[state.follower,link.followerArrivalWorld]]){if(!E.allowed(m,p.x,p.y,actor.id,state.gateOpen))throw Error('Blocked internal passage arrival: '+link.id);Object.assign(actor,p,{dir:link.arrivalDirection,moving:false,animationMs:0,frame:C.characters[actor.id].idleFrame})}
    state.step=null;state.lastMoveDir=link.arrivalDirection;renderer.cameraSnap=true;resetTrail([{...link.followerArrivalWorld},{...link.arrivalWorld}]);companions.clearIdle();companions.bubbles.clear();if(phase==='explore')clearInput();record('internal-transfer',{id:link.id,leader,follower,arrival:{...link.arrivalWorld}});return true;
  }
  function stepTo(dest){
    const from=E.tile(state.leader);
    if(m.id==='G'&&state.phase==='explore')dest=mazeG.passage(from,dest);
    const to=dest.world||E.center(dest);
    if(m.id==='HUB'&&ending.blocksStairWalk(state.leader,to))return false;
    if(cooperation?.blocksMemoryReturn(to)||cooperation?.blocksSplitLane(to))return false;
    if(dest.world){if(state.phase!=='auto'||(Math.abs(to.x-state.leader.x)>1e-7&&Math.abs(to.y-state.leader.y)>1e-7)||Math.hypot(to.x-state.leader.x,to.y-state.leader.y)<1e-7)return false}
    else if(!E.walkable(m,dest.x,dest.y,state.gateOpen)||Math.abs(from.x-dest.x)+Math.abs(from.y-dest.y)!==1)return false;
    if(!E.allowed(m,to.x,to.y,state.leader.id,state.gateOpen))return false;
    const dx=dest.world?to.x-state.leader.x:dest.x-from.x,dy=dest.world?to.y-state.leader.y:dest.y-from.y;const dir=dx>0?2:dx<0?1:dy>0?0:3;
    const leadFrom={x:state.leader.x,y:state.leader.y},followFrom={x:state.follower.x,y:state.follower.y};
    const leadTo={...to},leadPath=[leadFrom],gridFrom=E.center(from);
    if(!dest.world&&Math.abs(leadFrom.x-leadTo.x)>1e-7&&Math.abs(leadFrom.y-leadTo.y)>1e-7)leadPath.push(gridFrom);
    leadPath.push(leadTo);
    // During the second-room split the other actor never walks this path.
    const routeActors=cooperation.active()&&cooperation.splitActive&&cooperation.saved.room===2?[state.leader]:[state.leader,state.follower];
    for(let i=1;i<leadPath.length;i++)for(const actor of routeActors)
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
  function hallDialogue(){
    if(m.id!=='HUB')return null;
    const p=state.leader,nearCenter=Math.hypot(p.x-m.worldWidth/2,p.y-m.worldHeight/2)<=m.tileSize*10;
    return persistent.unreadDialogue(nearCenter);
  }
  function prepareHallProgress(){
    if(m.id!=='HUB'||state.phase!=='explore'||state.step||companions.blocksParty()||companions.approach||companions.idleSleep)return false;
    const event=hallDialogue();if(!event||hallProgressAttempt===event.id)return false;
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
    if(partyBlockNotice&&(partyBlockNotice.region!==m.id||!E.contains(partyBlockNotice.area,state.leader.x,state.leader.y)))partyBlockNotice=null;
    camera.tick(dt);$('cameraSkip').hidden=!camera.active;
    if(ending.update())return;
    companions?.prepareFrame();
    if(cancelledBoundary&&(cancelledBoundary.state!==state||!cancelledBoundary.inside()))cancelledBoundary=null;
    const waiting=activeBoundaryWait(),input=moveInput();
    if(state.phase==='explore'&&state.step?.followOnly&&input&&(!waiting||input!==waiting.approach))cancelContactStep(true);
    if(state.phase==='explore'&&state.step?.spacingLeaderBlocked){const direction=touchDir||keys.at(-1),step=state.step,dx=step.leadTo.x-step.leadFrom.x,dy=step.leadTo.y-step.leadFrom.y,current=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');if(!direction||direction!==current)cancelContactStep()}
    if(m.id==='E')mazeE.tick(dt);
    if(m.id==='G'&&mazeG.tick(dt))return;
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
        if(state.phase==='auto'&&(!activeBoundaryWait()||state.autoPath[0]?.linkId)){
          dest=state.autoPath[0];
          if(dest?.linkId){
            const link=m.navigationLinks.find(l=>l.id===dest.linkId);
            if(!link)return;
            if(transferLink(link)){state.autoPath.shift();continue}
            if(!activeBoundaryWait())return;
            dest=null;
          }else state.autoPath.shift();
        }
        else if(state.phase==='explore'){const direction=moveInput(),wait=activeBoundaryWait();if(direction&&(!wait||direction!==wait.approach)){const [dx,dy]=dirs[direction],p=E.tile(state.leader);state.leader.dir=dirs[direction][2];dest={x:p.x+dx,y:p.y+dy}}}
        if(!dest){
          const catchingUp=!!activeBoundaryWait();
          if(state.phase==='auto'&&!catchingUp){state.phase='explore';stopActors();return}
          if((catchingUp||state.phase==='explore')&&!partyIndependent()&&(catchingUp||!cooperation?.holdsIdleFollow())&&(catchingUp||followerTrail.length>followerTrail.gap+1e-6||
              Math.hypot(state.leader.x-state.follower.x,state.leader.y-state.follower.y)>followerTrail.gap+1e-6)){
            partySpace.reset();const from={x:state.follower.x,y:state.follower.y};followerTrail.clearPartner(m,from,state.leader,state.follower.id,state.gateOpen);const path=followerTrail.plan(m,from,state.leader,state.follower.id,state.gateOpen,T);
            const distance=path.slice(1).reduce((n,p,i)=>n+Math.hypot(p.x-path[i].x,p.y-path[i].y),0);
            if(distance>1e-6){const lead={x:state.leader.x,y:state.leader.y};state.step={elapsed:0,duration:m.movement.stepSeconds*distance/T,leadFrom:lead,leadTo:lead,followFrom:from,followTo:path.at(-1),followPath:path,followOnly:true};}
            else{stopActors();return}
          }else{stopActors();return}
        }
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
      const spacing=partySpace.resolve(m,state,Object.fromEntries(actors.map(([p,to])=>[p.id,to])),used,{fixed:companions?.isHeld()||['sleeping','observing','pausing','chain-wait'].includes(companions?.detached?.state)||dungeon?.solo()||cooperation?.active()&&cooperation.memoryActive?[state.follower.id]:[]});
      s.spacingLeaderBlocked=spacing.leaderFraction<.999999;if(spacing.leaderFraction<1){s.elapsed=Math.max(0,s.elapsed-used*(1-spacing.leaderFraction));t=s.elapsed/s.duration}
      if(spacing.adjusted)s.spacingAdjusted=true;
      for(const [p,to]of actors){const dx=p.x-prior[p.id].x,dy=p.y-prior[p.id].y,moving=Math.hypot(dx,dy)>1e-7;if(moving)p.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);E.animate(p,used,moving,C)}
      if(t>=1-1e-8){
        // Finish on the exact breadcrumb endpoints before planning the next step.
        if(!partyIndependent())followerTrail.reconnect(m,state.follower,state.follower.id,state.gateOpen);
        const last=s.leadPath?.at(-2)||s.leadFrom,lx=s.leadTo.x-last.x,ly=s.leadTo.y-last.y;if(lx||ly)state.lastMoveDir=Math.abs(lx)>Math.abs(ly)?(lx>0?2:1):(ly>0?0:3);
        state.step=null;activeBoundaryWait();
        if(s.followHoldAdjusted&&!partyIndependent())resetTrail();
        if(pendingLeaderSwitch){pendingLeaderSwitch=false;if((m.id==='HUB'||m.id==='E'||!state.chosen||cooperation?.permitsSwitch())&&state.phase==='explore'&&(!companions?.blocksParty()||cooperation?.permitsSwitch()))applyLeader(state.follower.id,'free')}
        events();if(!['explore','auto'].includes(state.phase)){stopActors();return}}
    }
    if(!state.step&&state.phase!=='auto'&&!touchDir&&!keys.length)stopActors();
  }
  // Isolated Android D-trap render cap: leave the rAF update clock and all event/save work untouched.
  const dTrapAndroidChromium=/\bAndroid\b/.test(navigator.userAgent||'')&&/\b(?:Chrome|Chromium)\//.test(navigator.userAgent||'');
  let dTrapPaintFilm=null,dTrapPaintDue=0,dTrapPaintWidth=0,dTrapPaintHeight=0;
  function resetDTrapPaint(){dTrapPaintFilm=null;dTrapPaintDue=0}
  function drawDTrapFrame(now){
    const a=camera.active,label=a?.steps[a.index]?.label;
    if(!dTrapAndroidChromium||m.id!=='D'||state.phase!=='d-camera'||a?.owner!=='D-trap-and-flames'||!['trap-focus','trap-fall','trap-impact-hold','mechanism-and-fog'].includes(label)){resetDTrapPaint();return true}
    const cv=renderer.canvas;
    if(dTrapPaintFilm!==a||dTrapPaintWidth!==cv.width||dTrapPaintHeight!==cv.height){
      dTrapPaintFilm=a;dTrapPaintWidth=cv.width;dTrapPaintHeight=cv.height;dTrapPaintDue=now+1000/60;return true;
    }
    // Small timestamp tolerance for native refresh jitter; no accumulated catch-up paints.
    // At a stable 90 Hz, use evenly spaced 45 Hz rather than alternating 11/22 ms.
    if(now+.75<dTrapPaintDue)return false;
    dTrapPaintDue=Math.max(now,dTrapPaintDue)+1000/60;return true;
  }
  function frame(now){const dt=Math.min(.1,Math.max(0,(now-lastTime)/1000||0));lastTime=now;if(backgroundPaused||document.hidden||XBMobileUI.rotateNeeded()||records.open){resetDTrapPaint();requestAnimationFrame(frame);return}if(!ending.roll)sound.scene(state.phase==='info'&&infoReturn==='title'?{...state,phase:'title'}:state);if(ending.roll){resetDTrapPaint();itemDisplay.hide();ending.advance(dt);requestAnimationFrame(frame);return}{if(!ending.replay)activePlaySeconds+=dt;tickTimers(dt);update(dt);if(!dungeon?.suspendsCompanions()&&!cooperation?.suspendsCompanions()&&!camera.active&&!(m.id==='E'&&mazeE.warp?.npc))companions.tick(dt,!!(keys.length||touchDir));treasures.tick(dt,dungeon?.suspendsCompanions()||!!camera.active);dungeon?.postFrame(dt);cooperation?.postFrame(dt);}if(activePlaySeconds-lastAutoAt>=10)saveAuto();itemDisplay.sync();syncCommunication();if(drawDTrapFrame(now))renderer.draw(state,now);companions.layout();camera.layoutParty();progressView.markers();updateLeaderControl();
    requestAnimationFrame(frame)}
  function action(){
    if(state.phase==='explore')cancelContactStep();
    if(dungeon?.action())return;if(cooperation?.action())return;
    if(state.phase==='explore'){interact();return}
    if(state.phase==='dialogue')nextLine();else if(state.phase==='title')$('start')?.click();else if(state.phase==='clear')$('returnHall')?.click();
  }
  function facing(point){const p=state.leader,dx=point.x-p.x,dy=point.y-p.y,n=Math.hypot(dx,dy),v=[[0,1],[-1,0],[1,0],[0,-1]][p.dir];return n>1e-6&&(dx*v[0]+dy*v[1])/n>=D.events.interactionPrompts.facingCosine}
  function reachablePoint(points,radius){return points.map(point=>({point,distance:Math.hypot(point.x-state.leader.x,point.y-state.leader.y)})).filter(p=>p.distance<=radius&&['bird','ex'].every(id=>E.segmentAllowed(m,state.leader,p.point,id,state.gateOpen))).sort((a,b)=>a.distance-b.distance)[0]||null}
  let talkPartner=null,talkMap=null;
  function interactionTarget(presentation=true){
    if(camera.active||state.phase!=='explore'||(companions.isHeld()&&!cooperation?.active())||(!presentation&&state.step))return null;
    const out=[],partner=state.follower,range=Math.min(E.interactionDistance(m,D.progressDialogue.interactionDistanceWorld),renderer.followDistance(m)*D.events.interactionPrompts.partnerFollowFraction),distance=Math.hypot(state.leader.x-partner.x,state.leader.y-partner.y),partnerNear=distance<=range&&facing(partner)&&['bird','ex'].every(id=>E.segmentAllowed(m,state.leader,partner,id,state.gateOpen));
    if(m.id==='G'){
      if(mazeG.g.pending)return null;
      const fish=mazeG.target();if(fish)out.push(fish);
    }
    const constructionTarget=construction.target();if(constructionTarget)out.push(constructionTarget);
    const coopTarget=cooperation?.interactionTarget();if(coopTarget)out.push(coopTarget);if(cooperation?.suspendsCompanions()&&!coopTarget)return null;
    if(companions.detached&&(partnerNear||companions.waitingAtFoundExit())&&companions.canRescue(presentation))out.push({id:'partner-retrieve',type:'retrieve',kind:'dialogue',priority:90,distance,actorId:partner.id});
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
    const gap=renderer.normalFollowDistance(m);
    const ordinaryRange=gap*(talkPartner===partner&&talkMap===m?1.5:1.25);
    const facingEachOther=()=>{
      const a=state.leader,b=partner,n=Math.hypot(b.x-a.x,b.y-a.y);
      const directions=[[0,1],[-1,0],[1,0],[0,-1]],u=directions[a.dir],v=directions[b.dir],cos=D.events.interactionPrompts.facingCosine;
      return n>1e-6&&((b.x-a.x)*u[0]+(b.y-a.y)*u[1])/n>=cos&&
        ((a.x-b.x)*v[0]+(a.y-b.y)*v[1])/n>=cos;
    };
    const ordinaryNear=(companions.idleSleep||facingEachOther())&&!companions.detached&&!dungeon.solo()&&distance<=ordinaryRange&&
      ['bird','ex'].every(id=>E.segmentAllowed(m,state.leader,partner,id,state.gateOpen));
    talkPartner=ordinaryNear?partner:null;talkMap=m;
    const event=hallDialogue(),posed=event&&hallProgress?.ready&&hallProgress.id===event.id&&distance<=hallProgress.gap+1e-5&&['bird','ex'].every(id=>E.segmentAllowed(m,state.leader,partner,id,state.gateOpen));
    if(!companions.detached&&!dungeon.solo()&&(event?(partnerNear||posed):ordinaryNear)){out.push({id:event?'partner-event:'+event.id:'partner-talk',type:'partner',kind:event?'important':'dialogue',priority:event?100:10,distance,actorId:event?'ex':partner.id,event})}
    return out.sort((a,b)=>b.priority-a.priority||a.distance-b.distance||a.id.localeCompare(b.id))[0]||null;
  }
  function canInteract(presentation=false){return !!interactionTarget(presentation)}
  function interact(){
    let target=interactionTarget(true);if(!target)return false;
    cancelContactStep(true);clearInput();const current=interactionTarget(false);if(!current||current.id!==target.id)return false;target=current;
    record('interaction',{id:target.id,type:target.type});
    if(m.id==='G'&&['taiyaki','chest'].includes(target.type))return mazeG.interact(target);
    if(target.type==='cooperation')return cooperation.interact(target);if(target.type==='retrieve')return companions.rescue();
    if(target.type==='construction')return construction.inspect();
    if(target.type==='dungeon')return dungeon.interact(target);
    if(m.id==='E'&&target.type==='chest')return mazeE.chest(target.chest);
    if(target.type==='chest')return target.chest.kind==='story'?dungeon.interact(target):treasures.open(target.chest);
    if(target.type==='investigate'){if(target.object.interactionAreaRef==='dungeonD.statue.interactionArea')dungeon.face(state.leader.id,target.object.faceWorld);talk([['',target.object.text]],()=>{state.phase='explore';companions.activity(false)});return true}
    companions.wakeSleep();companions.endApproach();companions.conversation=null;companions.bubbles.clear();companions.facePair();talk(target.event?.lines||D.progressDialogue.ordinary,()=>{if(target.event){persistent.readDialogue(target.event.id);if(hallProgress)hallProgress.read=true}state.phase='explore';companions.activity();});return true;
  }
  const keyMap={ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right'};
  function menuKey(e){
    const panel=document.querySelector('dialog[open]')||(overlay.classList.contains('open')?overlay:null);
    if(!panel||e.isComposing||e.altKey||e.metaKey||e.ctrlKey)return false;
    if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return false;
    if(state.phase==='c-memory-confirm')return false;
    const confirm=e.key==='Enter'||e.key===' ';
    if(!confirm&&!e.key.startsWith('Arrow'))return false;
    const buttons=Array.from(panel.querySelectorAll('button:not(:disabled),summary,a[href]')).filter(b=>b.getClientRects().length);
    const current=buttons.includes(document.activeElement)?document.activeElement:buttons[0];
    e.preventDefault();
    if(!current||e.repeat)return true;
    if(confirm){current.click();return true}
    const vertical=e.key==='ArrowUp'||e.key==='ArrowDown',sign=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;
    const origin=current.getBoundingClientRect();
    let nearest=null,best=Infinity;
    for(const button of buttons){
      const r=button.getBoundingClientRect(),dx=r.left+r.width/2-origin.left-origin.width/2,dy=r.top+r.height/2-origin.top-origin.height/2;
      const forward=(vertical?dy:dx)*sign,cross=Math.abs(vertical?dx:dy);
      if(forward<=1||(!vertical&&cross>Math.max(r.height,origin.height)/2))continue;
      const score=forward+2*cross;if(score<best){best=score;nearest=button}
    }
    (nearest||current).focus();return true;
  }
  addEventListener('keydown',e=>{
    if(e.defaultPrevented)return;
    if(menuKey(e))return;
    if(state.phase==='explore'&&!records.open&&(e.key==='Enter'||e.key===' ')&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.isComposing&&
       !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)){
      e.preventDefault();if(!e.repeat)action();return;
    }
    if((e.key==='Enter'||e.key===' ')&&e.target.closest?.('button,summary,a[href]')&&!overlay.contains(e.target)){
      if(e.repeat)e.preventDefault();
      return;
    }
    if(records.open)return;
    if(ending.roll||state.phase==='final-film')return;
    if(state?.phase==='g-code'){if(e.key==='Escape')$('gCancel')?.click();return}
    if(cooperation?.confirmationKey(e.key,e.repeat)){e.preventDefault();return}
    companions.activity(false);
    if(/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)&&e.key!=='Escape')return;
    if(e.key===' '){e.preventDefault();if(e.repeat)return}
    if(e.key.toLowerCase()==='e'&&!e.repeat){e.preventDefault();action();return}
    const direction=keyMap[e.key]||keyMap[e.key.toLowerCase()];
    if(direction){e.preventDefault();if(direction==='up'&&!e.repeat&&ending.requestNorth())return;companions.activity(true);if(!keys.includes(direction))keys.push(direction);return}
    if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();if(infoReturn){($('closeInfo')||$('closeFeatures'))?.click();return}if(['choice','quiz'].includes(state.phase)){overlay.querySelector('button:focus:not(:disabled)')?.click()}else action()}
    if(!e.repeat&&['1','2','3'].includes(e.key)){
      const index=Number(e.key)-1;if(state.phase==='choice')overlay.querySelectorAll('.options button')[index]?.click();
      if(state.phase==='quiz'&&!state.quizAutoAnswer)overlay.querySelectorAll('[data-answer]')[index]?.click();
    }
    if(e.key==='Escape'&&infoReturn)($('closeInfo')||$('closeFeatures'))?.click();
  });
  addEventListener('keyup',e=>{const direction=keyMap[e.key]||keyMap[e.key.toLowerCase()];keys=keys.filter(k=>k!==direction)});
  function pauseBackground(value){backgroundPaused=!!value;sound.pauseAudio(value);ending.pause(value);renderer.mazeG?.pauseClock(value);clearInput();lastTime=performance.now();if(value){cancelContactStep(true);sound.audio?.suspend?.().catch(()=>{})}else if(sound.audio?.state==='suspended')sound.audio.resume().catch(()=>{});record(value?'background-pause':'background-resume')}
  // A narrow desktop window can be visible beside another app. Layout width
  // is not a device test. Mobile browsers may blur before reporting hidden.
  function pauseOnBlur(){
    const nav=window.navigator;
    if(nav?.userAgentData?.mobile||/Android|iPhone|iPod|iPad/i.test(nav?.userAgent||''))return true;
    if(nav?.platform==='MacIntel'&&nav.maxTouchPoints>1)return true;
    return !/Win|Mac|Linux x86/i.test(nav?.platform||'')&&matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-hover:hover)').matches;
  }
  addEventListener('blur',()=>{
    if(document.hidden||pauseOnBlur())pauseBackground(true);
    else clearInput();
  });
  const syncVisibility=()=>pauseBackground(document.hidden);
  addEventListener('focus',syncVisibility);
  document.addEventListener('visibilitychange',syncVisibility);
  addEventListener('pagehide',()=>pauseBackground(true));
  addEventListener('pageshow',syncVisibility);
  XBMobileUI.install(dir=>{if(dir==='up'&&ending.requestNorth())return;touchDir=dir},()=>companions.activity(true));
  $('zoomToggle').onclick=()=>{if(!camera.active){camera.setPlayerZoom((camera.isMobile()?camera.preferredZoom:camera.desktopZoom??1)===2?1:2);clearInput()}};
  $('touchAction').onclick=()=>{companions.activity();action()};
  document.addEventListener('pointerdown',()=>{if(backgroundPaused&&!document.hidden)syncVisibility();companions.activity()},{passive:true});
  $('interactButton').onclick=()=>{companions.activity();action()};
  function confirmRestart(newRun=false){if(camera.active||!['title','explore','clear'].includes(state.phase))return;const back=state.phase;cancelContactStep(true);state.phase='new-game-confirm';show(card('<h2>はじめから</h2><p>現在の進行状況が失われます。<br>本当にはじめからやり直しますか？</p><div class="options"><button id="cancelNewGame">キャンセル</button><button id="confirmNewGame">はじめから</button></div>'),'info');$('cancelNewGame').onclick=()=>{close();state.phase=back;if(back==='title')titleScreen();if(back==='clear')showClear()};$('confirmNewGame').onclick=()=>{if(newRun){try{localStorage.removeItem(autoKey)}catch{}persistent.startNewRun();dungeon.onNewRun();cooperation.onNewRun();treasures.effects.clear();treasures.noticed.clear()}reset(newRun);record(newRun?'new-game':'restart')};}
  function restartFromCurrentProgress(){
    if(camera.active||!['title','explore','clear'].includes(state.phase)){
      if(window.confirm('現在の進行記録から再開しますか？'))location.reload();
      return;
    }
    confirmRestart(false);
  }
  $('leaderSwitch').onclick=switchLeader;
  $('maskToggle').onclick=()=>{
    companions.activity();
    maskOn=!maskOn;state.maskOn=maskOn;
    $('maskToggle').textContent=maskOn?'仮面を外す':'仮面をつける';
    $('maskToggle').setAttribute('aria-pressed',String(!maskOn));
    record('mask-change',{maskOn});
  };
  function creditsContent(){
    const roll=D.exploration.finalExit.staffRoll;
    const link=(url,label)=>'<a target="_blank" rel="noopener" href="'+url+'">'+label+'</a>';
    const sources=Object.values(D.sounds.media.tracks).filter(t=>t.path&&t.page);
    const pages=[...new Map(sources.map(t=>[t.page,t])).values()];
    const names=title=>roll.sections.find(s=>s.title===title)?.names||[];
    return '<div class="credits-compact"><b>ふたり、迷宮。</b><p>Prototype v'+D.manifest.version+' / 2026.12</p><p>企画・制作<br>転<br>X（Twitter） '+link('https://x.com/kaixxxten','@kaixxxten')+'</p><p>プログラム開発協力<br>AI</p><p>BGM<br>'+names('BGM').join(' / ')+'</p><p>効果音<br>'+names('効果音').join(' / ')+'</p><details><summary>素材・ライセンス情報</summary>'+
      pages.map(t=>'<p>'+link(t.page,t.name)+' · '+link(t.terms,t.credit||t.author)+(t===D.sounds.media.tracks.nes?' · '+link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')+' · 原曲変更なし':t===D.sounds.media.tracks.curious?' · '+link(t.licenseURL,'CC0（取得時の記録）'):'')+'</p>').join('')+
      '<p>'+link('THIRD_PARTY_NOTICES.txt','素材ライセンス・クレジット一覧')+'</p></details><p>'+roll.disclaimer.replace('\n','<br>')+'</p></div>';
  }
  function info(credits=false){
    if(camera.active||(state.phase.startsWith('d-')||state.phase.startsWith('c-'))||['transition','fade','quiz','g-code','dialogue','choice','new-game-confirm','loading','load-error'].includes(state.phase))return;
    if(state.phase!=='info')infoReturn=state.phase;state.phase='info';
    show(card('<p class="label">'+(credits?'CREDITS':'HOW TO PLAY')+'</p><div class="info-text">'+(credits?
      creditsContent():
      '<p>'+'大広間から迷宮 A・B・C・D に入れます。<br>A・B・C・D をクリアすると E～H が開放されます。'+'</p><p>パソコン：方向キー / WASD で移動<br>スマートフォン：画面下の方向ボタン<br>会話・決定：Enter / Space<br>選択：方向キー（クイズは 1・2・3 も可）</p><p>大広間と迷宮の物語選択前は、左下の名前欄で先頭を交代できます。物語で先頭を選んだ後は固定されます。</p><p>バードが先頭で待っていると、エクスが自由に行動することがあります。近づいて Space / 決定で呼び戻してください。離隊中は場面の移動と先頭交代ができません。<br>実績は画面下の「実績」、探索状況は右上で確認できます。実績と探索記録は同じブラウザーに保存されます。</p><p class="small">迷宮の脱出条件を満たして出口へ進んでください。</p>')+(credits?'':'<p>ゲームの再スタートや新しいゲームは、画面下の「設定」から行えます。</p>')+'</div><button class="next" id="closeInfo">閉じる ▸</button>'),'info');
    $('closeInfo').onclick=()=>{const back=infoReturn&&infoReturn!=='info'?infoReturn:'explore';infoReturn=null;state.phase=back;close();$('game').focus({preventScroll:true});if(back==='title')titleScreen();if(back==='clear')showClear()};
  }
  $('help').onclick=()=>info();$('credits').onclick=()=>info(true);
  function featurePanel(html){if(camera.active||(state.phase.startsWith('d-')||state.phase.startsWith('c-'))||['transition','fade','quiz','g-code','dialogue','choice','new-game-confirm','loading','load-error'].includes(state.phase))return false;if(state.phase!=='info')infoReturn=state.phase;state.phase='info';show(card(html+'<button class="next" id="closeFeatures">閉じる ▸</button>'),'info');$('closeFeatures').onclick=closeFeaturePanel;return true}
  function closeFeaturePanel(){const back=infoReturn&&infoReturn!=='info'?infoReturn:'explore';infoReturn=null;state.phase=back;close();$('game').focus({preventScroll:true});if(back==='title')titleScreen();if(back==='clear')showClear()}
  $('settings').onclick=()=>{
    const commands='<h2 class="achievement-title">ゲーム設定</h2><div class="settings-actions"><button id="restart">はじめから</button><button id="newGame">新しいゲーム</button></div>';
    if(featurePanel('<div class="settings-content">'+camera.panel(screenWake.panel())+sound.panel()+commands+'</div>')){
      $('restart').onclick=()=>{closeFeaturePanel();restartFromCurrentProgress()};
      $('newGame').onclick=()=>{closeFeaturePanel();confirmRestart(true)};
      camera.bindPanel();$('generalPrompts').closest('label').style.display='none';sound.bindPanel();
      screenWake.bindPanel(preventSleep=>camera.configure({...camera.settings,preventSleep}));
    }
  };
  document.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&!b.disabled&&!b.dataset.sfx&&!b.hasAttribute('data-answer')&&!['next','touchAction','interactButton'].includes(b.id))sound.play('confirm')},{capture:true});
  $('achievements').onclick=()=>featurePanel(progressView.listHTML());
  companions=new XBCompanions({data:D,engine:E,renderer,state:()=>state,map:()=>m,talk,rejoin:()=>{state.phase='explore';resetTrail();updateHUD()},record,store:persistent});renderer.companion=companions;companions.transitionBlocked=blockedPartyDialogue;companions.canInteract=canInteract;companions.onHoldChange=held=>{if(state?.step){const p={x:state.follower.x,y:state.follower.y};Object.assign(state.step,{followFrom:p,followTo:p,followPath:[p],followHoldAdjusted:true})}if(!held)resetTrail()};
  treasures=new XBTreasures({data:D,engine:E,state:()=>state,map:()=>m,companions,store:persistent,talk,record});renderer.treasures=treasures;treasures.renderer=renderer;treasures.sound=sound;
  companions.partyMove=(actor,to,dt)=>partySpace.resolve(m,state,{[actor.id]:to},dt,{priority:state.leader.id,secondaryBudget:Math.hypot(to.x-actor.x,to.y-actor.y),fixed:companions.isHeld()?[state.follower.id]:[]});
  dungeon=new XBDungeonD({data:D,E,renderer,store:persistent,state:()=>state,map:()=>m,companions,treasures,talk,show,close,card,record,clearInput,toast,sound,leader:applyLeader,resetTrail,questionCard,startGateOpening,completeGateOpening,complete:()=>{sound.play('clear');if(!persistent.value.completed.D)persistent.complete('D',maskOn);progress.D.completed=true;record('clear',{region:'D'})},showClear});
  dungeon.partyMove=(actor,to,dt,options={})=>partySpace.resolve(m,state,{[actor.id]:to},dt,{priority:actor.id,fixed:options.fixedPartner?[actor.id==='bird'?'ex':'bird']:(dungeon.solo()?['bird']:[])});
  cooperation=new XBCooperationC({data:D,E,renderer,store:persistent,state:()=>state,map:()=>m,companions,treasures,talk,show,close,card,record,clearInput,sound,toast,leader:applyLeader,resetTrail,startGateOpening,complete:clearGame,canExit:transitionCheck});
  const mazeG=renderer.mazeG=new XBMazeG({data:D,E,renderer,store:persistent,state:()=>state,map:()=>m,companions,treasures,talk,show,close,card,record,clearInput,sound,camera,startGateOpening,
    paused:()=>backgroundPaused||document.hidden,manualTime:()=>false,
    returnToArrow:()=>{
      clearInput();pendingLeaderSwitch=false;state.step=null;state.autoPath=[];state.exitConsumed=false;state.lastMoveDir=null;
      companions.sceneReset();state.leader=person(state.leader.id,m.spawn);state.follower=person(state.follower.id,m.followerSpawn);
      state.leader.dir=state.follower.dir=m.spawnDirection;resetTrail(null,true);renderer.cameraSnap=true;
      record('G-timeout-return',{leader:state.leader.id});
    }});
  const oldFogDynamic=renderer.fog.dynamicSettings;renderer.fog.dynamicSettings=id=>({...oldFogDynamic?.(id),...cooperation.fogSettings(id)});
  treasures.interactionsBlocked=()=>dungeon.chestsBlocked();companions.getInteractionTarget=interactionTarget;
  let surfaceUpdatePending=false;
  const updateSurface=()=>{if(surfaceUpdatePending)return;surfaceUpdatePending=true;requestAnimationFrame(()=>{
    surfaceUpdatePending=false;
    const change=XBMobileUI.updateViewport();
    if(!change)return;
    if(change.widthChanged){clearInput();renderer.cameraSnap=true;renderer.followCamera=null}
    renderer.resize();
    if(followerTrail)followerTrail.gap=renderer.normalFollowDistance(m);
    XBMobileUI.reflowDialogue();
  })};
  addEventListener('resize',updateSurface);document.addEventListener('fullscreenchange',updateSurface);
  window.visualViewport?.addEventListener('resize',updateSurface);updateSurface();

  const mazeE=renderer.mazeE=new XBMazeE({state:()=>state,map:()=>m,renderer,store:persistent,companions,camera,sound,talk,clearInput,resetTrail,ready:partyReady,card,show,close,questionCard,later,lead:applyLeader,treasures,finishDialogue,
    completeExit:()=>{if(!persistent.value.completed.E){sound.play('clear');persistent.complete('E',maskOn)}progress.E.completed=true;record('clear',{region:'E'})},
    showClear});
  const construction=new XBConstruction({data:D,E,map:()=>m,state:()=>state,store:persistent,companions,partyReady,stopActors,clearInput,record,talk,later});
  const ending=renderer.ending=new XBEnding({E,C,renderer,camera,sound,store:persistent,hub:D.regions.HUB,cfg:D.exploration.finalExit,state:()=>state,partyReady,transitionCheck,companions,clearInput,stopActors,talk,show,close,card,reset,resetTrail,saveAllClear:()=>saveAuto(true)});
  const itemDisplay=renderer.itemDisplay=new XBItemDisplay({renderer,select:()=>{if(state.phase!=='dialogue')return null;if(m.id==='G'&&mazeG.g.pending==='ex'&&mazeG.g.keySource==='ex')return 'blue';if(m.id==='G'&&mazeG.g.pending==='sushi')return 'sushi';return treasures.displayItem||null}});
  const companionFields=['clock','detached','approach','idleSleep','sleepReadyAt','tripSerial','recentKinds','recentKindTimes','recentTargets','idle','actionIdle','idleCount','nextSpeech','nextRoll','nextApproach','externalHold','autoReturns','lastReturnMessageAt','lastNoteAt','blockedUntil'];
  const subset=(obj,fields)=>Object.fromEntries(fields.filter(k=>Object.hasOwn(obj,k)).map(k=>[k,structuredClone(obj[k])]));
  const controllerReferences=new Set(['data','E','engine','C','renderer','store','cfg','lines','config','hub','companions','treasures','sound','camera','elements','test','frames','fishMap']);
  function controllerSnapshot(controller){
    const saved={};
    for(const [key,value] of Object.entries(controller)){
      if(controllerReferences.has(key)||typeof value==='function')continue;
      try{saved[key]=structuredClone(value)}catch{/* DOM and callbacks belong to live presentation. */}
    }
    return saved;
  }
  function restoreController(controller,saved){
    for(const key of Object.keys(controller)){
      if(Object.hasOwn(saved,key)||controllerReferences.has(key)||typeof controller[key]==='function')continue;
      try{structuredClone(controller[key])}catch{continue}
      delete controller[key];
    }
    Object.assign(controller,structuredClone(saved));
  }
  function saveable(){
    const cStable=!cooperation.active()||(!cooperation.memoryActive||cooperation.memoryStage==='input')&&!cooperation.darkFade&&!cooperation.splitStory&&!cooperation.pendingArrival;
    return state.phase==='explore'&&!camera.active&&!ending.roll&&!state.autoEvent&&!state.gateOpening&&!state.pendingGateOpening&&
      !state.step&&!timers.some(t=>!t.cosmetic)&&!(hallProgress&&!hallProgress.ready)&&!companions.conversation&&!companions.detached?.reuniting&&
      !cooperation.motion&&!cooperation.fall&&!cooperation.roomGate&&!cooperation.sequence&&!cooperation.memoryFilm&&!dungeon.motion&&cStable&&
      !(m.id==='G'&&(mazeG.g.pending||companions.detached?.state==='chasing'))&&!(m.id==='E'&&mazeE.warp);
  }
  function captureRecord(){
    if(!saveable())throw Error('Unstable state');
    const value=structuredClone(persistent.value);
    if(m.id==='C'||m.id==='D'){
      const run=value.worldProgress[m.id==='C'?'cooperationC':'dungeonD'];
      run.checkpoint={leader:state.leader.id,actors:[state.leader,state.follower].map(p=>subset(p,['id','x','y','dir']))};
    }
    return {version:D.manifest.version,value,state:structuredClone(state),progress:structuredClone(progress),maskOn,selectedLeader,
      companion:subset(companions,companionFields),trail:structuredClone(followerTrail.points),activePlaySeconds,
      coop:subset(cooperation,['assigned','npc','splitActive','memoryActive','memoryStage','waitAt','clock','releaseMemoryPlates','answerPress','confirmDeclinedKey']),
      fish:m.id==='G'?mazeG.saveFish():null,warpLatch:m.id==='E'?{...mazeE.latches}:null,
      layout:{region:m.id,width:m.worldWidth,height:m.worldHeight,tileSize:T,collision:structuredClone(m.collision),rows:m.rows.slice()},
      runtime:{schema:1,companion:controllerSnapshot(companions),cooperation:m.id==='C'?controllerSnapshot(cooperation):null,dungeon:m.id==='D'?controllerSnapshot(dungeon):null}};
  }
  function validRecord(g){
    if(!g||typeof g!=='object')return false;
    const s=g.state,map=D.regions[s?.region],point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<=map.worldWidth&&p.y<=map.worldHeight;
    const version=/^0\.9\.(\d+)$/.exec(g.version||'');
    if(!map||map.status!=='active'||!version||Number(version[1])>Number(D.manifest.version.split('.').at(-1)))return false;
    if(s.phase!=='explore'||s.step||s.autoPath?.length||s.autoEvent||s.gateOpening||s.pendingGateOpening||!['ex','bird'].includes(s.leader?.id)||s.follower?.id!==(s.leader.id==='ex'?'bird':'ex'))return false;
    if(![s.leader,s.follower].every(point)||g.selectedLeader!==s.leader.id||typeof g.maskOn!=='boolean'||!Number.isFinite(g.activePlaySeconds)||g.activePlaySeconds<0)return false;
    if(!Array.isArray(g.trail)||!g.trail.length||g.trail.length>100000||!g.trail.every(point)||!g.progress||typeof g.progress!=='object')return false;
    const v=g.value,w=v?.worldProgress;
    if(v?.schema!==1||!w||!v.completed||!v.counters||!v.unlocked||!Array.isArray(v.seenBehaviors))return false;
    for(const flags of [v.completed,w.playedEvents,w.solvedPuzzles,w.openedChests,w.gates])if(!flags||typeof flags!=='object'||Array.isArray(flags)||!Object.values(flags).every(x=>typeof x==='boolean'))return false;
    if(!Object.values(v.counters).every(n=>Number.isSafeInteger(n)&&n>=0)||!w.items||!Object.values(w.items).every(n=>Number.isSafeInteger(n)&&n>=0))return false;
    if(!g.companion||!g.coop||!w.cooperationC||!w.dungeonD||!w.mazeG)return false;
    const l=g.layout;
    if(l){
      if(l.region!==s.region||l.width!==map.worldWidth||l.height!==map.worldHeight||l.tileSize!==map.tileSize)return false;
      if(!Array.isArray(l.rows)||l.rows.length!==map.height||!l.rows.every(row=>typeof row==='string'&&row.length===map.width&&/^[.#]+$/.test(row)))return false;
      const collision=l.collision;
      if(!collision||!['grid','shapes',undefined].includes(collision.type))return false;
      if(collision.type!=='grid'){
        const shape=b=>b?.type==='rect'?[b.x,b.y,b.width,b.height].every(Number.isFinite)&&b.width>0&&b.height>0:
          b?.type==='polygon'&&Array.isArray(b.points)&&b.points.length>=3&&b.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite));
        if(!Array.isArray(collision.walkable)||!Array.isArray(collision.blocked)||![...collision.walkable,...collision.blocked].every(shape))return false;
      }else if(!Array.isArray(collision.rows)||collision.rows.join()!==l.rows.join())return false;
    }
    if(g.runtime&&(g.runtime.schema!==1||!g.runtime.companion||s.region==='C'&&!g.runtime.cooperation||s.region==='D'&&!g.runtime.dungeon))return false;
    return true;
  }
  async function restoreRecord(g){
    if(!validRecord(g))throw Error('Invalid record');
    const restored=persistent.sanitize(g.value),id=g.state.region,target=D.regions[id];
    // Loading/decode and structural checks precede any change to live progress.
    const token=session;
    await prepareRegion(id);
    if(token!==session)throw loadCancelled();
    const previous={m,state,progress,maskOn,selectedLeader,activePlaySeconds,session,timers,dialogue,dialogueOptions,afterDialogue,infoReturn,hallProgress,hallProgressAttempt,pendingLeaderSwitch,value:persistent.value,
      trail:structuredClone(followerTrail.points),companion:controllerSnapshot(companions),coop:controllerSnapshot(cooperation),dungeon:controllerSnapshot(dungeon),maze:controllerSnapshot(mazeG),
      e:controllerSnapshot(mazeE),layout:{collision:target.collision,rows:target.rows,dynamicBlocks:target.dynamicBlocks},overlay:{className:overlay.className,html:overlay.innerHTML}};
    const originalCommit=persistent.commit;
    persistent.commit=()=>[];
    try{
      clearInput();session++;timers=[];dialogue=[];dialogueOptions=null;afterDialogue=null;infoReturn=null;pendingLeaderSwitch=false;hallProgress=null;hallProgressAttempt=null;
      persistent.value=restored;state=structuredClone(g.state);progress=structuredClone(g.progress);maskOn=g.maskOn;selectedLeader=g.selectedLeader;
      m=target;T=m.tileSize;
      if(id==='A'&&restored.worldProgress.solvedPuzzles['A:0']&&!(state.quizPassed||=[]).includes('0'))state.quizPassed.push('0');
      const legacyLayout=g.layout&&Number(g.version.split('.').at(-1))<35;
      const oldMap=legacyLayout?{...m,collision:g.layout.collision,rows:g.layout.rows}:null;
      const sameLayout=g.layout&&!legacyLayout&&m.rows?.length===g.layout.rows.length&&
       m.rows.every((row,i)=>row===g.layout.rows[i])&&JSON.stringify(m.collision)===JSON.stringify(g.layout.collision);
      // Hall geometry is unchanged in v52. Its only dynamic passage follows the restored flags.
      if(id==='HUB')ending.sync(persistent.snapshot());
      if(id!=='HUB'&&g.layout&&!sameLayout){
       const authored=m.collision;
       m.collision=structuredClone(g.layout.collision);m.rows=g.layout.rows.slice();E.releaseNavigation(m);
       if(id==='A'){
        const edge=m.collision.walkable?.find(r=>r.id==='chest-corridor'&&r.x===300&&r.y===920&&r.width===1485&&r.height===265);
        if(edge){edge.y=900;edge.height=300;m.rows=null}
       }
       if(legacyLayout&&m.collision.type!=='grid'){
        const fixtures=(authored.blocked||[]).filter(b=>b.fixture||b.id==='sushi-base');
        const ids=new Set(fixtures.map(b=>b.id));
        m.collision.blocked=[...(m.collision.blocked||[]).filter(b=>!ids.has(b.id)),...fixtures];
        if(id==='H')m.collision.walkable=structuredClone(authored.walkable);
        m.rows=null;
       }
      }
      renderer.setRegion(m);companions.sceneReset();dungeon.onNewRun();cooperation.onNewRun();
      if(g.runtime){
        restoreController(companions,g.runtime.companion);
        if(id==='C'){restoreController(cooperation,g.runtime.cooperation);cooperation.updateBlocks()}
        if(id==='D'){restoreController(dungeon,g.runtime.dungeon);dungeon.updateBlocks()}
      }else{
        // v0.9.26 records predate controller snapshots. Recover stable state
        // directly, avoiding entry scripts that can replay or leave timers.
        Object.assign(companions,structuredClone(g.companion));
        if(id==='C'){Object.assign(cooperation,structuredClone(g.coop));cooperation.updateBlocks();cooperation.resumeCrossGates();cooperation.resetRoomTracking()}
        if(id==='D')dungeon.updateBlocks();
      }
      if(id==='HUB'){
        cooperation.saved.location='HUB';
        companions.setHeld(false);
      }
      if(id==='C')cooperation.recoverSplitBoundary();
      mazeG.onEnter(id);
      if(id==='G'&&g.fish)mazeG.restoreFish(g.fish);
      if(id==='E'){mazeE.enter();Object.assign(mazeE.latches,g.warpLatch)}
      let adjusted=false;
      if(oldMap){
       for(const actor of [state.leader,state.follower]){
        if(E.allowed(m,actor.x,actor.y,actor.id,state.gateOpen))continue;
        if(!E.allowed(oldMap,actor.x,actor.y,actor.id,state.gateOpen))throw Error('Invalid saved position');
        const other=actor===state.leader?state.follower:state.leader,candidates=[];
        for(let dx=-120;dx<=120;dx+=6)for(let dy=-120;dy<=120;dy+=6){
         const p={x:actor.x+dx,y:actor.y+dy};
         if(E.partySeparated(m,{...actor,...p},other)&&E.allowed(m,p.x,p.y,actor.id,state.gateOpen)&&
            E.segmentAllowed(oldMap,actor,p,actor.id,state.gateOpen))candidates.push(p);
        }
        candidates.sort((a,b)=>Math.hypot(a.x-actor.x,a.y-actor.y)-Math.hypot(b.x-actor.x,b.y-actor.y));
        if(!candidates.length)throw Error('No safe saved position');
        Object.assign(actor,candidates[0]);adjusted=true;
       }
      }
      if(![state.leader,state.follower].every(p=>E.allowed(m,p.x,p.y,p.id,state.gateOpen)))throw Error('Invalid actor position');
      resetTrail(adjusted?null:g.trail);activePlaySeconds=g.activePlaySeconds;clearInput();
    }catch(error){
      Object.assign(target,previous.layout);E.releaseNavigation(target);
      m=previous.m;T=m.tileSize;state=previous.state;progress=previous.progress;maskOn=previous.maskOn;selectedLeader=previous.selectedLeader;
      activePlaySeconds=previous.activePlaySeconds;session=previous.session;timers=previous.timers;dialogue=previous.dialogue;dialogueOptions=previous.dialogueOptions;afterDialogue=previous.afterDialogue;infoReturn=previous.infoReturn;hallProgress=previous.hallProgress;hallProgressAttempt=previous.hallProgressAttempt;pendingLeaderSwitch=previous.pendingLeaderSwitch;persistent.value=previous.value;
      if(id==='HUB')ending.sync(persistent.snapshot());
      renderer.setRegion(m);restoreController(companions,previous.companion);restoreController(cooperation,previous.coop);restoreController(dungeon,previous.dungeon);restoreController(mazeG,previous.maze);restoreController(mazeE,previous.e);
      resetTrail(previous.trail);overlay.className=previous.overlay.className;overlay.innerHTML=previous.overlay.html;
      if(state.phase==='title')titleScreen();
      clearInput();throw error;
    }finally{persistent.commit=originalCommit}
    cancelRegionWork();
    if(id==='HUB')ending.syncExitLatch(true);
    treasures.cancelContinuation();treasures.effects.clear();treasures.noticed.clear();renderer.cameraSnap=true;renderer.followCamera=null;
    close();$('fade').classList.remove('active');$('areaTag').classList.remove('show');persistent.commit(false);updateHUD();updateLeaderControl();clearInput();saveAuto(true);
    if(previous.m.id!==id)releaseRegion(previous.m.id);
  }
  const records=new XBRecords({store:persistent,valid:validRecord,regionName:id=>D.regions[id].name,clearInput,toast,
    prepareOpen:()=>{if(state.phase==='explore'&&state.step?.followOnly)cancelContactStep(true)},
    available:()=>state.phase==='title'||state.phase==='explore'&&!camera.active&&!ending.roll&&!state.step&&!state.autoEvent&&!state.gateOpening&&!state.pendingGateOpening,canSave:saveable,capture:captureRecord,restore:restoreRecord});
  const autoKey=persistent.key+'.auto.v1';
  let lastAutoAt=-Infinity,autoPending=false,autoWrites=0;
  function saveAuto(force=false){
    if(ending.replay||autoPending||records.open&&!force||!saveable())return;
    try{
      const game=captureRecord(),raw=XBRecords.stringify({schema:2,namespace:persistent.key,at:Date.now(),game,checksum:XBRecords.checksum(game)});
      records.decode(raw);
      localStorage.setItem(autoKey,raw);autoWrites++;
      lastAutoAt=activePlaySeconds;
      if(persistent.autoSaveError){persistent.autoSaveError=null;$('saveWarning').hidden=persistent.storageAvailable}

    }catch(error){
      lastAutoAt=activePlaySeconds;
      persistent.autoSaveError=XBRecords.failureCode(error);
      $('saveWarning').textContent='自動記録を保存できません。['+persistent.autoSaveError+']';
      $('saveWarning').hidden=false;
    }
  }
  async function resumeAuto(){
    if(autoPending||records.busy)return true;
    let entry=null;try{entry=records.decode(localStorage.getItem(autoKey))}catch{toast('自動記録を読み込めません。既存の記録は保持されています。')}
    if(!entry)return false;
    autoPending=true;
    const token=session,previousPhase=state.phase;
    state.phase='loading';
    const loading=XBLoading.begin('自動記録を読み込み中');
    let retry=false;
    try{await restoreRecord(entry.game);return true}
    catch(error){
      if(token!==session||error?.name==='AbortError')return true;
      state.phase=previousPhase;
      if(error?.xbLoad){
        retry=true;XBLoading.fail(error,resumeAuto);return true;
      }
      toast('自動記録を読み込めません。記録メニューからロードしてください。');return false;
    }finally{
      autoPending=false;
      if(!retry)XBLoading.finish(loading);
    }
  }
  persistent.subscribe(()=>{const generation=autoWrites;queueMicrotask(()=>{if(autoWrites===generation)saveAuto()})});
  addEventListener('pagehide',()=>saveAuto());

  reset(true);lastTime=performance.now();requestAnimationFrame(frame);XBLoading.finish();
})().catch(e=>{window.XBLoading?.fail(XBLoading.normalize(e,{stage:'boot'}),()=>location.reload())});
