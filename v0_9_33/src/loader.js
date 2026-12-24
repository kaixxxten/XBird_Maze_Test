/* Every development reload reads classified JSON and PNG files; no generated data copy. */
(()=>{
 const root=new URL('../',document.currentScript.src);window.XB_ROOT=root;window.XB_RELOAD="0.9.70-online27";window.XB_WEB_IMAGES=new Set(["assets/03_Map/maze_hall_stairs_up.png", "assets/02_Tilese/prototype/glow.png", "assets/03_Map/item_anko_cream_sushi.png", "assets/03_Map/maze_A_chest.png", "assets/03_Map/maze_B_chest.png", "assets/03_Map/maze_D_chest_normal.png", "assets/03_Map/maze_D_chest_sushi.png", "assets/03_Map/maze_C2_chest.png", "assets/03_Map/maze_G_chest_sushi.png", "assets/03_Map/maze_G_chest_normal.png", "assets/03_Map/maze_E_chest_sushi.png", "assets/04_Character/ex.png", "assets/04_Character/ex2.png", "assets/04_Character/bird.png", "assets/03_Map/HUB.png", "assets/03_Map/HUB_Foreground.png", "assets/03_Map/maze_A_question.png", "assets/03_Map/maze_A_gate.png", "assets/03_Map/maze_A_lamp.png", "assets/03_Map/maze_A_bg.png", "assets/03_Map/maze_B_question.png", "assets/03_Map/maze_B_gate.png", "assets/03_Map/maze_B_lamp.png", "assets/03_Map/maze_B_bg.png", "assets/03_Map/maze_C4_gate.png", "assets/03_Map/maze_C_lamp.png", "assets/03_Map/C_runtime/maze_C1_switch_left.png", "assets/03_Map/C_runtime/maze_C1_switch_right.png", "assets/03_Map/C_runtime/maze_C2_switch_left.png", "assets/03_Map/C_runtime/maze_C2_switch_right.png", "assets/03_Map/C_runtime/maze_C4_switch_attack.png", "assets/03_Map/C_runtime/maze_C4_switch_balance.png", "assets/03_Map/C_runtime/maze_C4_switch_defense.png", "assets/03_Map/C_runtime/maze_C4_switch_stamina.png", "assets/03_Map/C_runtime/maze_C1_gate_left.png", "assets/03_Map/C_runtime/maze_C1_gate_right.png", "assets/03_Map/C_runtime/maze_C2_gate_left.png", "assets/03_Map/C_runtime/maze_C2_gate_right.png", "assets/03_Map/C_runtime/maze_C3_hint_01.png", "assets/03_Map/C_runtime/maze_C3_hint_02.png", "assets/03_Map/C_runtime/maze_C3_hint_03.png", "assets/03_Map/C_runtime/maze_C3_hint_04.png", "assets/03_Map/maze_C_bg.png", "assets/03_Map/maze_D_question.png", "assets/03_Map/maze_D_gate_exit.png", "assets/03_Map/maze_D_lamp.png", "assets/03_Map/lamp_blue.png", "assets/03_Map/maze_D_statue.png", "assets/03_Map/maze_D_gate_trap.png", "assets/03_Map/maze_D_bg.png", "assets/03_Map/maze_E_lamp.png", "assets/03_Map/maze_E_switch_01.png", "assets/03_Map/maze_E_switch_02.png", "assets/03_Map/maze_E_gate_01.png", "assets/03_Map/maze_E_gate_02.png", "assets/03_Map/maze_E_gate_03.png", "assets/03_Map/maze_E_wall_fake.png", "assets/03_Map/maze_E_wall_true.png", "assets/03_Map/maze_E_question.png", "assets/03_Map/maze_E.png", "assets/03_Map/maze_F.png", "assets/03_Map/maze_G_question.png", "assets/03_Map/maze_G_gate_exit.png", "assets/03_Map/maze_G_lamp.png", "assets/03_Map/maze_G_taiyaki_anko.png", "assets/03_Map/maze_G_taiyaki_custard.png", "assets/03_Map/maze_G_taiyaki_blue.png", "assets/03_Map/maze_G_gate_chest.png", "assets/03_Map/maze_G_bg.png", "assets/03_Map/maze_H.png"]);
 async function loadSources(){
  if(location.protocol==='file:'&&!window.XB_PACK_FILES)throw Error('開発版は「起動_開発版.cmd」で開いてください。単独で遊ぶ場合は10_OutputのHTMLを使用してください。');
  async function read(path){
   if(window.XB_PACK_FILES?.[path])return structuredClone(window.XB_PACK_FILES[path]);
   const url=new URL(path,root);url.searchParams.set('_reload',window.XB_RELOAD);const controller=new AbortController(),deadline=setTimeout(()=>controller.abort(),15000);try{const r=await fetch(url,{cache:'default',signal:controller.signal});
   if(!r.ok)throw Error('設定を読み込めません：'+path+' ('+r.status+')');return await r.json()}finally{clearTimeout(deadline)}
  }
  const manifest=await read('data/project.json');
  const [sounds,camera,dungeonD,cooperationC,world,characters,assets,events,quiz,dialogue,companions,achievements,exploration,treasures,fog,mazeG,construction]=await Promise.all(
   ['sound','camera','dungeonD','cooperationC','world','characters','assets','events','quiz','dialogue','companions','achievements','exploration','treasures','fog','mazeG','construction'].map(k=>manifest[k]?read(manifest[k]):null));
  if(manifest.audio)sounds.media=await read(manifest.audio);
  const texts=Promise.all([cooperationC?.dialogueFile,dungeonD?.dialogueFile,companions.idleLinesFile,companions.reunionFile,companions.objectsFile,companions.interactionsFile,companions.progressDialogueFile,treasures.dialogueFile].map(path=>path?read(path):null));
  const regions={};
  const maps=Promise.all(Object.entries(world.regions).map(async([id,entry])=>{
   const m=await read(entry.file);regions[id]=m;if(m.status!=='active')return;
   if(m.foreground===undefined)m.foreground={image:'assets/03_Map/'+id+'_Foreground.png'};
   m.tileSize=m.navigation.cellSize;m.width=m.worldWidth/m.tileSize;m.height=m.worldHeight/m.tileSize;
   if(!Number.isInteger(m.width)||!Number.isInteger(m.height))throw Error('場景尺寸必須能整除導航格：'+id);
   const [collision,geometry,event]=await Promise.all([m.collisionFile,m.portalFile,m.eventFile].map(read));
   m.collision=collision;m.gate=collision.gate||null;
   for(const k of ['choice','quiz','exit','autoRoute','exLeadChestId','autoQuizStageId','storyGate','exitDialogue'])m[k]=event[k]??null;
   m.choices=event.choices?.length?event.choices:m.choice?[m.choice]:[];
   for(const choice of m.choices)if(choice.corridorSpan){
    const corridor=collision.walkable?.find(s=>s.id===choice.corridorSpan.walkableId),trigger=choice.triggerWorld,axis=choice.corridorSpan.axis||'x';
    if(corridor?.type!=='rect'||!trigger||!['x','y'].includes(axis))throw Error('Invalid full-width choice corridor: '+id);
    const other=axis==='x'?'y':'x',extent=other==='x'?'width':'height';
    if(trigger[other]<corridor[other]||trigger[other]+trigger[extent]>corridor[other]+corridor[extent])throw Error('Choice extends outside corridor: '+id);
    choice.triggerWorld={...trigger,[axis]:corridor[axis],[axis==='x'?'width':'height']:corridor[axis==='x'?'width':'height']};choice.triggerMode='feet-point';
   }
   m.choice=m.choices[0]||null;
   const configured=exploration.regions[id]?.quizStages||[];
   m.quizStages=(event.quizStages?.length?event.quizStages:configured.length?configured:m.quiz?[m.quiz]:[]).map((q,i)=>({...q,stageId:q.stageId||String(i)}));
   if(configured.length&&configured.length!==exploration.regions[id].requiredQuestionCount)throw Error('問答數量與關卡設定不一致：'+id);
   const cell=p=>({x:Math.floor(p.x/m.tileSize),y:Math.floor(p.y/m.tileSize)});
   m.spawn=cell(m.spawnWorld);m.followerSpawn=cell(m.followerSpawnWorld);
   m.portals=geometry.portals.map(p=>{const c=event.connections.find(c=>c.id===p.id);if(!c)throw Error('入口連接設定不存在：'+id+'/'+p.id);return {...p,...c,
     ...(c.arrivalWorld?{arrival:cell(c.arrivalWorld),followerArrival:cell(c.followerArrivalWorld)}:{})}});
   if(collision.type==='grid'){m.rows=collision.rows;if(m.rows.length!==m.height||m.rows.some(r=>r.length!==m.width))throw Error('碰撞格尺寸不一致：'+id)}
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
 window.XB_SOURCE_READY=window.XBLoading?.retry?XBLoading.retry(loadSources):loadSources();
 window.XB_SOURCE_READY.catch(e=>{window.XBLoading?.fail(e.message);const el=document.getElementById('overlay');if(el){el.className='overlay open info';el.textContent=e.message}console.error(e)});
})();
