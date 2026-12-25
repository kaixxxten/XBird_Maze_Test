/* Load release data and resources relative to this script. */
(()=>{
 const root=new URL('../',document.currentScript.src);window.XB_ROOT=root;window.XB_RELOAD="0.9.75-release-prep2";window.XB_WEB_IMAGES=new Set(["assets/03_Map/maze_hall_stairs_up.png", "assets/03_Map/effects/lamp_glow.png", "assets/03_Map/item_anko_cream_sushi.png", "assets/03_Map/maze_A_chest.png", "assets/03_Map/maze_B_chest.png", "assets/03_Map/maze_D_chest_normal.png", "assets/03_Map/maze_D_chest_sushi.png", "assets/03_Map/maze_C2_chest.png", "assets/03_Map/maze_G_chest_sushi.png", "assets/03_Map/maze_G_chest_normal.png", "assets/03_Map/maze_E_chest_sushi.png", "assets/04_Character/ex.png", "assets/04_Character/ex2.png", "assets/04_Character/bird.png", "assets/03_Map/HUB.png", "assets/03_Map/HUB_Foreground.png", "assets/03_Map/maze_A_question.png", "assets/03_Map/maze_A_gate.png", "assets/03_Map/maze_A_lamp.png", "assets/03_Map/maze_A_bg.png", "assets/03_Map/maze_B_question.png", "assets/03_Map/maze_B_gate.png", "assets/03_Map/maze_B_lamp.png", "assets/03_Map/maze_B_bg.png", "assets/03_Map/maze_C4_gate.png", "assets/03_Map/maze_C_lamp.png", "assets/03_Map/C_runtime/maze_C1_switch_left.png", "assets/03_Map/C_runtime/maze_C1_switch_right.png", "assets/03_Map/C_runtime/maze_C2_switch_left.png", "assets/03_Map/C_runtime/maze_C2_switch_right.png", "assets/03_Map/C_runtime/maze_C4_switch_attack.png", "assets/03_Map/C_runtime/maze_C4_switch_balance.png", "assets/03_Map/C_runtime/maze_C4_switch_defense.png", "assets/03_Map/C_runtime/maze_C4_switch_stamina.png", "assets/03_Map/C_runtime/maze_C1_gate_left.png", "assets/03_Map/C_runtime/maze_C1_gate_right.png", "assets/03_Map/C_runtime/maze_C2_gate_left.png", "assets/03_Map/C_runtime/maze_C2_gate_right.png", "assets/03_Map/C_runtime/maze_C3_hint_01.png", "assets/03_Map/C_runtime/maze_C3_hint_02.png", "assets/03_Map/C_runtime/maze_C3_hint_03.png", "assets/03_Map/C_runtime/maze_C3_hint_04.png", "assets/03_Map/maze_C_bg.png", "assets/03_Map/maze_D_question.png", "assets/03_Map/maze_D_gate_exit.png", "assets/03_Map/maze_D_lamp.png", "assets/03_Map/lamp_blue.png", "assets/03_Map/maze_D_statue.png", "assets/03_Map/maze_D_gate_trap.png", "assets/03_Map/maze_D_bg.png", "assets/03_Map/maze_E_lamp.png", "assets/03_Map/maze_E_switch_01.png", "assets/03_Map/maze_E_switch_02.png", "assets/03_Map/maze_E_gate_01.png", "assets/03_Map/maze_E_gate_02.png", "assets/03_Map/maze_E_gate_03.png", "assets/03_Map/maze_E_wall_fake.png", "assets/03_Map/maze_E_wall_true.png", "assets/03_Map/maze_E_question.png", "assets/03_Map/maze_E.png", "assets/03_Map/maze_F.png", "assets/03_Map/maze_G_question.png", "assets/03_Map/maze_G_gate_exit.png", "assets/03_Map/maze_G_lamp.png", "assets/03_Map/maze_G_taiyaki_anko.png", "assets/03_Map/maze_G_taiyaki_custard.png", "assets/03_Map/maze_G_taiyaki_blue.png", "assets/03_Map/maze_G_gate_chest.png", "assets/03_Map/maze_G_bg.png", "assets/03_Map/maze_H.png"]);
 window.XB_IMAGE_INFO=Object.freeze({"assets/03_Map/maze_hall_stairs_up.png":[3000,3000,206062],"assets/03_Map/effects/lamp_glow.png":[192,192,880],"assets/03_Map/item_anko_cream_sushi.png":[397,424,58857],"assets/03_Map/maze_A_chest.png":[2700,2700,103961],"assets/03_Map/maze_B_chest.png":[3900,3900,130855],"assets/03_Map/maze_D_chest_normal.png":[5100,5100,176645],"assets/03_Map/maze_D_chest_sushi.png":[5100,5100,183318],"assets/03_Map/maze_C2_chest.png":[2700,3900,91237],"assets/03_Map/maze_G_chest_sushi.png":[3900,3900,137710],"assets/03_Map/maze_G_chest_normal.png":[3900,3900,130414],"assets/03_Map/maze_E_chest_sushi.png":[2700,2700,103958],"assets/04_Character/ex.png":[96,128,5091],"assets/04_Character/ex2.png":[96,128,5395],"assets/04_Character/bird.png":[96,128,5459],"assets/03_Map/HUB.png":[3000,3000,3906101],"assets/03_Map/HUB_Foreground.png":[3000,3000,228483],"assets/03_Map/maze_A_question.png":[2700,2700,62683],"assets/03_Map/maze_A_gate.png":[2700,2700,56961],"assets/03_Map/maze_A_lamp.png":[2700,2700,973800],"assets/03_Map/maze_A_bg.png":[2700,2700,3474292],"assets/03_Map/maze_B_question.png":[3900,3900,122363],"assets/03_Map/maze_B_gate.png":[3900,3900,89879],"assets/03_Map/maze_B_lamp.png":[3900,3900,1898038],"assets/03_Map/maze_B_bg.png":[3900,3900,7769700],"assets/03_Map/maze_C4_gate.png":[2700,3900,63532],"assets/03_Map/maze_C_lamp.png":[2700,3900,2192247],"assets/03_Map/C_runtime/maze_C1_switch_left.png":[341,342,86689],"assets/03_Map/C_runtime/maze_C1_switch_right.png":[338,345,88472],"assets/03_Map/C_runtime/maze_C2_switch_left.png":[139,142,29603],"assets/03_Map/C_runtime/maze_C2_switch_right.png":[142,141,33582],"assets/03_Map/C_runtime/maze_C4_switch_attack.png":[248,246,53958],"assets/03_Map/C_runtime/maze_C4_switch_balance.png":[246,252,54996],"assets/03_Map/C_runtime/maze_C4_switch_defense.png":[246,248,53290],"assets/03_Map/C_runtime/maze_C4_switch_stamina.png":[256,249,55025],"assets/03_Map/C_runtime/maze_C1_gate_left.png":[197,179,8673],"assets/03_Map/C_runtime/maze_C1_gate_right.png":[201,166,7806],"assets/03_Map/C_runtime/maze_C2_gate_left.png":[192,170,7634],"assets/03_Map/C_runtime/maze_C2_gate_right.png":[196,171,7838],"assets/03_Map/C_runtime/maze_C3_hint_01.png":[2419,361,147396],"assets/03_Map/C_runtime/maze_C3_hint_02.png":[647,91,26175],"assets/03_Map/C_runtime/maze_C3_hint_03.png":[777,91,35328],"assets/03_Map/C_runtime/maze_C3_hint_04.png":[491,87,22177],"assets/03_Map/maze_C_bg.png":[2700,3900,5038462],"assets/03_Map/maze_D_question.png":[5100,5100,221102],"assets/03_Map/maze_D_gate_exit.png":[5100,5100,138117],"assets/03_Map/maze_D_lamp.png":[5100,5100,3260736],"assets/03_Map/lamp_blue.png":[5100,5100,2023496],"assets/03_Map/maze_D_statue.png":[5100,5100,1497607],"assets/03_Map/maze_D_gate_trap.png":[5100,5100,136029],"assets/03_Map/maze_D_bg.png":[5100,5100,14360684],"assets/03_Map/maze_E_lamp.png":[2700,2700,1251915],"assets/03_Map/maze_E_switch_01.png":[2700,2700,78702],"assets/03_Map/maze_E_switch_02.png":[2700,2700,74452],"assets/03_Map/maze_E_gate_01.png":[2700,2700,54936],"assets/03_Map/maze_E_gate_02.png":[2700,2700,55577],"assets/03_Map/maze_E_gate_03.png":[2700,2700,56481],"assets/03_Map/maze_E_wall_fake.png":[2700,2700,125595],"assets/03_Map/maze_E_wall_true.png":[2700,2700,220309],"assets/03_Map/maze_E_question.png":[2700,2700,67640],"assets/03_Map/maze_E.png":[2700,2700,4278135],"assets/03_Map/maze_F.png":[3000,4200,2035951],"assets/03_Map/maze_G_question.png":[3900,3900,112772],"assets/03_Map/maze_G_gate_exit.png":[3900,3900,86496],"assets/03_Map/maze_G_lamp.png":[3900,3900,3672192],"assets/03_Map/maze_G_taiyaki_anko.png":[3900,3900,104994],"assets/03_Map/maze_G_taiyaki_custard.png":[3900,3900,107441],"assets/03_Map/maze_G_taiyaki_blue.png":[3900,3900,109603],"assets/03_Map/maze_G_gate_chest.png":[3900,3900,87564],"assets/03_Map/maze_G_bg.png":[3900,3900,9153914],"assets/03_Map/maze_H.png":[3000,5500,2530679]});
 const configCache=new Map(),failedConfigs=new Set();let retrySequence=0;
 const publicRegion=id=>id==='C'?'E':id==='E'?'C':id;
 async function loadSources(){
  if(location.protocol==='file:')throw Error('HTTP(S) でゲームを開いてください。');
  async function read(path,region='GLOBAL'){
   if(configCache.has(path))return JSON.parse(await configCache.get(path));
   const fresh=failedConfigs.has(path),url=new URL(path,root);url.searchParams.set('_reload',window.XB_RELOAD);
   if(fresh)url.searchParams.set('_retry',Date.now().toString(36)+'-'+(++retrySequence));
   const controller=new AbortController();let timedOut=false,stage='fetch',http=null;
   const deadline=setTimeout(()=>{timedOut=true;controller.abort()},15000);
   const pending=(async()=>{
    try{
     const response=await fetch(url,{cache:fresh?'reload':'default',signal:controller.signal});http=response.status;
     if(!response.ok){stage='http';throw Error('http')}
     stage='body';const raw=await response.text();stage='parse';JSON.parse(raw);failedConfigs.delete(path);return raw;
    }catch(e){failedConfigs.add(path);throw XBLoading.error(timedOut?'CONFIG_TIMEOUT':'CONFIG_ERROR',{region,resource:path,stage,http,attempt:1})}
    finally{clearTimeout(deadline)}
   })();
   configCache.set(path,pending);
   try{return JSON.parse(await pending)}catch(e){if(configCache.get(path)===pending)configCache.delete(path);throw e}
  }
  const manifest=await read('data/project.json');
  const [sounds,camera,dungeonD,cooperationC,world,characters,assets,events,quiz,dialogue,companions,achievements,exploration,treasures,fog,mazeG,construction]=await Promise.all(
   ['sound','camera','dungeonD','cooperationC','world','characters','assets','events','quiz','dialogue','companions','achievements','exploration','treasures','fog','mazeG','construction'].map(k=>manifest[k]?read(manifest[k]):null));
  if(manifest.audio)sounds.media=await read(manifest.audio);
  const texts=Promise.all([cooperationC?.dialogueFile,dungeonD?.dialogueFile,companions.idleLinesFile,companions.reunionFile,companions.objectsFile,companions.interactionsFile,companions.progressDialogueFile,treasures.dialogueFile].map(path=>path?read(path):null));
  const regions={};
  const maps=Promise.all(Object.entries(world.regions).map(async([id,entry])=>{
   const m=await read(entry.file,publicRegion(id));regions[id]=m;if(m.status!=='active')return;
   if(m.foreground===undefined)m.foreground={image:'assets/03_Map/'+id+'_Foreground.png'};
   m.tileSize=m.navigation.cellSize;m.width=m.worldWidth/m.tileSize;m.height=m.worldHeight/m.tileSize;
   if(!Number.isInteger(m.width)||!Number.isInteger(m.height))throw XBLoading.error('CONFIG_ERROR',{region:publicRegion(id),resource:entry.file,stage:'validate'});
   const [collision,geometry,event]=await Promise.all([m.collisionFile,m.portalFile,m.eventFile].map(path=>read(path,publicRegion(id))));
   m.collision=collision;m.gate=collision.gate||null;
   for(const k of ['choice','quiz','exit','autoRoute','exLeadChestId','autoQuizStageId','storyGate','exitDialogue'])m[k]=event[k]??null;
   m.choices=event.choices?.length?event.choices:m.choice?[m.choice]:[];
   for(const choice of m.choices)if(choice.corridorSpan){
    const corridor=collision.walkable?.find(s=>s.id===choice.corridorSpan.walkableId),trigger=choice.triggerWorld,axis=choice.corridorSpan.axis||'x';
    if(corridor?.type!=='rect'||!trigger||!['x','y'].includes(axis))throw XBLoading.error('CONFIG_ERROR',{region:publicRegion(id),resource:m.eventFile,stage:'validate'});
    const other=axis==='x'?'y':'x',extent=other==='x'?'width':'height';
    if(trigger[other]<corridor[other]||trigger[other]+trigger[extent]>corridor[other]+corridor[extent])throw XBLoading.error('CONFIG_ERROR',{region:publicRegion(id),resource:m.eventFile,stage:'validate'});
    choice.triggerWorld={...trigger,[axis]:corridor[axis],[axis==='x'?'width':'height']:corridor[axis==='x'?'width':'height']};choice.triggerMode='feet-point';
   }
   m.choice=m.choices[0]||null;
   const configured=exploration.regions[id]?.quizStages||[];
   m.quizStages=(event.quizStages?.length?event.quizStages:configured.length?configured:m.quiz?[m.quiz]:[]).map((q,i)=>({...q,stageId:q.stageId||String(i)}));
   if(configured.length&&configured.length!==exploration.regions[id].requiredQuestionCount)throw XBLoading.error('CONFIG_ERROR',{region:publicRegion(id),resource:m.eventFile,stage:'validate'});
   const cell=p=>({x:Math.floor(p.x/m.tileSize),y:Math.floor(p.y/m.tileSize)});
   m.spawn=cell(m.spawnWorld);m.followerSpawn=cell(m.followerSpawnWorld);
   m.portals=geometry.portals.map(p=>{const c=event.connections.find(c=>c.id===p.id);if(!c)throw XBLoading.error('CONFIG_ERROR',{region:publicRegion(id),resource:m.eventFile,stage:'validate'});return {...p,...c,
     ...(c.arrivalWorld?{arrival:cell(c.arrivalWorld),followerArrival:cell(c.followerArrivalWorld)}:{})}});
   if(collision.type==='grid'){m.rows=collision.rows;if(m.rows.length!==m.height||m.rows.some(r=>r.length!==m.width))throw XBLoading.error('CONFIG_ERROR',{region:publicRegion(id),resource:m.collisionFile,stage:'validate'})}
  }));
  const [[cooperationDialogue,dungeonDialogue,idleLines,reunion,interactionObjects,idleInteractions,progressDialogue,collectibleDialogue]]=await Promise.all([texts,maps]);
  for(const portal of regions.HUB.portals){
   const region=regions[portal.destination];
   region.hallPortal=portal;
   if(portal.id!==region.id)region.name=region.name.replace(/ [CE]$/, ' '+portal.id);
  }
  function resolveMovement(m,seen=new Set()){
    if(!m.movement.reference)return;
    if(seen.has(m.id))throw Error('Movement reference cycle: '+m.id);seen.add(m.id);
    const reference=regions[m.movement.reference];if(!reference||reference.status!=='active')throw Error('Unknown movement reference: '+m.movement.reference);
    resolveMovement(reference,seen);
    const speed=reference.tileSize/reference.movement.stepSeconds*(m.movement.preserveWorldUnits?1:m.worldWidth/reference.worldWidth);
    if(!(speed>0))throw Error('Invalid movement reference speed: '+m.id);
    m.movement.stepSeconds=m.tileSize/speed;
  }
  for(const m of Object.values(regions))if(m.status==='active')resolveMovement(m);
  window.XBLoading?.progress(15,'設定を確認しました');
  return window.XB_DATA=window.XBOnline.configure({manifest,sounds,camera,world,characters,assets,events,quiz,dialogue,regions,companions,achievements,exploration,idleLines,reunion,interactionObjects,idleInteractions,progressDialogue,treasures,collectibleDialogue,fog,mazeG,construction,dungeonD,dungeonDialogue,cooperationC,cooperationDialogue});
 }
  async function attemptSources(){
   try{const result=await loadSources();configCache.clear();failedConfigs.clear();return result}
   catch(e){
    await Promise.allSettled([...configCache.values()]);
    const failure=XBLoading.normalize(e,{code:'CONFIG_ERROR',stage:'validate'});
    if(failure.xbLoad.stage==='validate'){
     const path=failure.xbLoad.resource;
     if(path){configCache.delete(path);failedConfigs.add(path)}
     else configCache.clear();
    }
    throw failure
   }
  }
  window.XB_SOURCE_READY=XBLoading.retry(attemptSources);
  window.XB_SOURCE_READY.catch(e=>XBLoading.fail(e,()=>location.reload()));
})();
