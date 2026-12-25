/* G keeps shared puzzle, chest, clear and gate records in the standard store.
   Only the hunt and resumable story cursor need region-specific save data. */
window.XBMazeG=class {
 static ids=['anko1','anko2','anko3','anko4','custard1','custard2','custard3','custard4','blue'];
 static collection(caught){
  const count=kind=>this.ids.filter(id=>id.startsWith(kind)&&caught[id]).length;
  const key=Number(!!caught.blue),red=count('anko'),orange=count('custard');
  return {ready:key===1&&red>=2&&orange>=3,
   text:'収集状況：'+(key?'カギ':'？の魚')+' '+key+'/1、赤 '+red+'/2、オレンジ '+orange+'/3'};
 }
 static restore(raw){
  const r=raw||{},caught=Object.fromEntries(this.ids.filter(id=>r.caught?.[id]===true).map(id=>[id,true]));
  const g={caught,keySource:caught.blue?(r.keySource==='ex'?'ex':'player'):null,
   pending:['intro','seen','anko','custard','flavors','blue','mint','ex','math','sushi','gate','normal','blink','blinkSecond','timeout','hunter','rejoin','bringKey'].includes(r.pending)?r.pending:null,
   line:Number.isInteger(r.line)&&r.line>=0?r.line:0};
  for(const key of ['password','spawned','seen','flavors','autoDone','math','sushi','promoDone','blinkSeen','hunterDone'])g[key]=r[key]===true;
  for(const kind of ['anko','custard'])g[kind]=Object.keys(caught).some(id=>id.startsWith(kind));
  // Existing sessions with a spawned school retain their unrestricted movement.
  g.exploreSeconds=Number.isFinite(r.exploreSeconds)?Math.max(0,Math.min(60,r.exploreSeconds)):(g.spawned?60:0);
  g.collectionAnnounced=r.collectionAnnounced??this.collection(caught).ready;
  g.collectionAnnounced=g.collectionAnnounced===true;
  g.blinks=Math.max(0,Math.min(2,Number.isInteger(r.blinks)?r.blinks:0));
  g.blinkCooldown=Math.min(15,Math.max(0,Number(r.blinkCooldown)||0));
  return g;
 }
 constructor(api){Object.assign(this,api);this.random=()=>Math.random();this.frames=new Map();this.fish=[]}
 get g(){return this.store.value.worldProgress.mazeG}
 get sideOpen(){return this.store.gateUnlocked('G-chest')}
 onEnter(id){
  this.stopClock();this.flash=null;this.huntCool=0;this.lastTrip=null;this.noticed=false;this.contactLatched=false;
  this.frames.clear();this.fish=[];this.nodes=[];this.rise=0;this.time=0;
  if(id!=='G')return;
  this.gate=this.map().extraGates[0];this.map().dynamicBlocks=this.sideOpen?[]:[this.gate.worldBounds];
  // Flying sprites need the actual grille, not the extra body clearance
  // required for a character whose world position is at their feet.
  this.fishMap={...this.map(),dynamicBlocks:this.sideOpen?[]:[this.gate.imageBounds]};
  if(this.g.spawned)this.spawn();
  if(!this.g.pending&&this.followUp())this.checkpoint(this.followUp());
 }
 leave(){this.store.commit(false)}
 checkpoint(pending){
  this.g.pending=pending;this.g.line=0;this.store.commit();
 }
 followUp(){
  const g=this.g;
  if(g.anko&&g.custard&&!g.flavors)return 'flavors';
  if(!g.hunterDone&&XBMazeG.ids.every(id=>g.caught[id]))return 'hunter';
  return null;
 }
 resume(){
  const g=this.g,k=g.pending;
  if(!k)return false;
  if(k==='gate')return this.openGate();
  if(k==='bringKey'){if(this.companions.detached)return false;return this.play('ex')}
  if(k==='rejoin'){
   if(this.companions.detached)return false;
   g.autoDone=true;this.checkpoint(this.followUp());return this.resume();
  }
  const lines=this.data.mazeG[k].slice();
  const capture=['anko','custard','blue','ex'].includes(k);
  const completeLine=capture&&XBMazeG.collection(g.caught).ready&&!g.collectionAnnounced;
  if(capture){
   const progress=XBMazeG.collection(g.caught).text+(completeLine?'\n\nすべて集まった！':'');
   if(k==='anko'||k==='custard')lines[0]=[lines[0][0],lines[0][1]+'\n\n'+progress];
   else lines.push(['SYSTEM',progress]);
  }
  const i=Math.min(g.line,lines.length-1);
  this.record('G-story',{stage:k,line:i});
  this.talk(lines.slice(i),()=>{
   this.state().phase='explore';
   let next=null;
   switch(k){
    case 'intro':g.spawned=true;this.spawn();break;
    case 'seen':g.seen=true;break;
    case 'anko':case 'custard':if(g.anko&&g.custard&&!g.flavors)next='flavors';break;
    case 'flavors':g.flavors=true;break;
    case 'blue':this.sound.play('item');next='mint';break;
    case 'ex':
     if(this.companions.detached){this.companions.beginReturn();this.checkpoint('rejoin');return}
     g.autoDone=true;break;
    case 'blink':g.blinkSeen=true;break;
    case 'timeout':
     this.checkpoint(null);this.clearInput();this.state().phase='fade';this.fadeTime=0;
     document.getElementById('fade').classList.add('active');return;
    case 'hunter':g.hunterDone=true;break;
    case 'math':this.openChest('sushi');return;
    case 'sushi':next='gate';break;
    case 'normal':g.promoDone=true;break;
   }
   this.checkpoint(next||this.followUp());next=g.pending;
   if(next)this.resume();else this.companions.activity(false);
  },{onLine:n=>{
   const line=i+n,items=this.store.value.worldProgress.items;
   if(completeLine&&line===lines.length-1){g.collectionAnnounced=true;this.store.commit(false)}
   if(k==='hunter'&&line===3&&!items.taiyakiTicket){
    items.taiyakiTicket=1;this.sound.play('g-ticket');this.record('G-ticket',{quantity:1});
   }
   if(g.line!==line){g.line=line;this.store.commit()}
  }});
  return true;
 }
 play(k){this.checkpoint(k);return this.resume()}
 openChest(id){
  const key='G:'+id,sushi=id==='sushi';
  if(this.store.value.worldProgress.openedChests[key]||(!sushi&&!this.sideOpen))return false;
  this.g.pending=id;this.g.line=0;
  if(sushi){this.g.sushi=true;this.store.collect(key,'ankoCreamSushi',1)}else this.store.openEmpty(key);
  this.sound.play('chest-open');this.treasures.effects.set(key,{at:this.treasures.time});
  this.record('chest-opened',{key});return this.resume();
 }
 openGate(){
  if(this.sideOpen){this.checkpoint(null);return false}
  const c=this.camera,b=this.gate.imageBounds,focus={x:b.x+b.width/2,y:b.y+b.height/2};
  this.state().phase='gate-camera';this.clearInput();
  return c.play('G-chest-gate',XBGateCamera.steps({camera:c,config:this.data.camera.regions.D.exitGate,focus,
   duration:this.gate.animationSeconds,cue:k=>{if(!c.skipping)this.sound.play(k)},
   start:()=>{if(!c.skipping)this.sound.play('gate-rise')},update:t=>this.rise=t,
   open:()=>{this.map().dynamicBlocks=[];this.fishMap.dynamicBlocks=[];this.g.pending=null;this.store.unlockGate('G-chest');this.record('gate-open',{region:'G-chest'})}
  }),()=>{this.state().phase='explore';this.clearInput();this.treasures.resumePending()});
 }
 interact(t){
  if(this.g.pending)return false;
  if(t.type==='taiyaki')return this.capture(t.fish,false);
  if(t.chest.id==='normal')return this.openChest('normal');
  if(this.g.sushi||this.sideOpen||this.store.value.worldProgress.openedChests['G:sushi'])return false;
  // Finish a previously accepted calculation even if it predates the new requirements.
  if(this.g.math)return this.play('math');
  if(!this.g.password)return this.code('password');
  const collection=XBMazeG.collection(this.g.caught);
  if(!collection.ready){
   this.talk([['SYSTEM',this.data.mazeG.intro[2][1]+'\n\n'+collection.text]],()=>{this.state().phase='explore'});return true;
  }
  if(this.companions.blocksParty()){this.companions.blockExit();return false}
  return this.code('math');
 }
 code(k){
  const a=this.data.mazeG.codes[k],answer=a.at(-1),$=id=>document.getElementById(id);
  const timed=k==='math';
  this.state().phase='g-code';this.stopClock();
  const lines=a.slice(0,-1).map(t=>'<span>'+t+'</span>').join('');
  this.show(this.card('<form id="gCode"><p class="label">迷宮 G ／ 宝箱 '+(timed?'<strong id="gTime" role="timer">20</strong>':'')+'</p><label for="gDigits">'+lines+'</label><input id="gDigits" type="text" inputmode="numeric" autocomplete="off" maxlength="'+answer.length+'" required><div id="gError" role="status"></div><div class="options"><button type="submit">決定</button><button type="button" id="gCancel">キャンセル</button></div></form>'),'g-code');
  const input=$('gDigits'),form=$('gCode'),panel=$('overlay'),view=window.visualViewport;
  if(!timed){input.placeholder=this.data.mazeG.passwordHint;input.setAttribute('aria-description',input.placeholder);form.classList.add('password')}
  const layout=()=>{
   if(!form.isConnected)return;
   const h=view?.height||innerHeight;
   panel.style.setProperty('--g-height',h+'px');panel.style.setProperty('--g-top',(view?.offsetTop||0)+'px');
   form.classList.toggle('compact',h<370);
   const label=form.querySelector('label');
   label.style.fontSize=Math.min(h<370?13:17,(label.clientWidth-3)/Math.max(...a.slice(0,-1).map(t=>t.length)))+'px';
   if(input.getBoundingClientRect().bottom>h+(view?.offsetTop||0)-8)input.scrollIntoView({block:'center'});
  };
  this.cleanup=()=>{view?.removeEventListener('resize',layout);view?.removeEventListener('scroll',layout);removeEventListener('resize',layout)};
  view?.addEventListener('resize',layout);view?.addEventListener('scroll',layout);addEventListener('resize',layout);
  input.oninput=()=>{$('gError').textContent='';input.value=input.value.normalize('NFKC').replace(/\D/g,'')};
  const valid=()=>form.isConnected&&this.state().phase==='g-code'&&!this.paused()&&!this.clockStep(0);
  $('gCancel').onclick=()=>{if(valid()){this.stopClock();this.close();this.state().phase='explore'}};
  form.onsubmit=e=>{
   e.preventDefault();if(!valid())return;
   if(input.value!==answer){this.sound.play('quiz-wrong');$('gError').textContent='不正解！ もう一度入力しよう。';input.focus();input.select();return}
   this.stopClock();this.close();this.g[k]=true;this.sound.play(k==='password'?'mechanism':'quiz-correct');this.play(k==='password'?'intro':'math');
  };
  layout();input.focus({preventScroll:true});
  // Start after layout and the first paint. A closed form cannot arm a later one.
  if(timed)requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(form.isConnected){layout();this.clock={left:20,last:performance.now(),display:20};this.record('G-clock-start')}
  }));
  return true;
 }
 stopClock(){this.clock=null;this.cleanup?.();this.cleanup=null}
 pauseClock(paused){if(this.clock)this.clock.last=paused?null:performance.now()}
 clockStep(dt){
  const t=this.clock;if(!t||this.paused())return false;
  const now=performance.now();
  t.left-=this.manualTime()?dt:Math.max(0,now-(t.last??now))/1000;t.last=now;
  const sec=Math.max(0,Math.ceil(t.left-1e-7));
  if(sec!==t.display){
   t.display=sec;const el=document.getElementById('gTime');el.textContent=sec;
   if(sec<=5&&sec>0){el.classList.add('urgent');this.sound.play('g-count');this.record('G-count',{sec})}
  }
  if(sec>0)return false;
  this.stopClock();this.close();this.play('timeout');return true;
 }
 light(a){return {x:a.x,y:a.y-this.renderer.actorMetrics(a).height/this.renderer.viewScale*.45}}
 // Draw only terrain tiles that could be exposed by the unchanged opaque G fog.
 // The extra device-pixel margin covers raster rounding and fractional camera origins.
 terrainVisibility(state){
  const r=this.renderer,cfg=r.fog?.settings('G'),scale=r.viewScale;
  if(!r.fog?.ctx||r.fog.ctx.isContextLost?.()||r.ctx.isContextLost?.()||!cfg?.enabled||!cfg.partyOnly||cfg.opacity!==1||(cfg.color||this.data.fog.color)!=='#000000'||
     r.cameraDirector?.active||r.cameraDirector?.light||r.cooperation?.memoryLights()?.length||
     !Number.isFinite(scale)||scale<=0||!Number.isFinite(cfg.radiusX)||!Number.isFinite(cfg.radiusY)||cfg.radiusX<=0||cfg.radiusY<=0)return null;
  const margin=4/scale,rx=cfg.radiusX+margin,ry=cfg.radiusY+margin;
  const lights=[state.leader,state.follower].map(a=>this.light(a));
  if(!lights.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))return null;
  return b=>lights.some(p=>b.x<=p.x+rx&&b.x+b.width>=p.x-rx&&b.y<=p.y+ry&&b.y+b.height>=p.y-ry);
 }
 illuminated(f){
  const cfg=this.data.fog.regions.G,s=this.state();
  return [s.leader,s.follower].some(a=>{const p=this.light(a);return Math.hypot((p.x-f.x)/cfg.radiusX,(p.y-f.y)/cfg.radiusY)<.91});
 }
 visible(f){
  const r=this.renderer;
  return this.illuminated(f)&&r.visible({x:f.x-24,y:f.y-18,width:48,height:36});
 }
 near(a,f,radius){
  return Math.hypot(a.x-f.x,a.y-f.y)<radius&&this.E.segmentAllowed(this.fishMap,a,f,a.id,this.state().gateOpen);
 }
 target(){
  if(!this.g.seen||this.g.pending)return null;
  const a=this.state().leader;
  let best=null;
  for(const f of this.fish)if(this.visible(f)&&this.near(a,f,matchMedia('(pointer:coarse)').matches?148:118)){
   const distance=Math.hypot(a.x-f.x,a.y-f.y);
   if(!best||distance<best.distance)best={id:'fish-'+f.id,type:'taiyaki',kind:'object',priority:80,fish:f,distance,anchor:{x:f.x,y:f.y-50}};
  }
  return best;
 }
 capture(f,auto){
  const g=this.g;
  if(!this.fish.includes(f)||g.caught[f.id]||g.pending)return false;
  if(!auto){
   if(this.target()?.fish!==f)return false;
   if(f.kind==='blue')this.endHunt(this.companions.detached,'player');
   if(f.kind==='blue'&&g.blinks<2)return this.blink(f);
  }
  this.fish.splice(this.fish.indexOf(f),1);g.caught[f.id]=true;
  this.record('G-caught',{id:f.id,auto});
  if(f.kind==='blue'){
   g.keySource=auto?'ex':'player';
   if(auto){this.companions.detached.gKey=true;this.checkpoint('bringKey');this.companions.beginReturn();return true}
  }else{g[f.kind]=true;this.sound.play('item')}
  return this.play(f.kind);
 }
 // Build the connected road centre graph once. Sweep both sides of every
 // edge using the same collision geometry as the player, including gates.
 roads(){
  const m=this.fishMap,nodes=new Map(),key=(x,y)=>x+','+y;
  const fits=(a,b)=>[-65,0,65].every(offset=>{
   const p=a.x===b.x?{x:offset,y:0}:{x:0,y:offset};
   return this.E.segmentAllowed(m,{x:a.x+p.x,y:a.y+p.y},{x:b.x+p.x,y:b.y+p.y},'bird',false);
  });
  for(let y=390;y<=3510;y+=260)for(let x=390;x<=3510;x+=260){
   if(!this.E.allowed(m,x,y,'bird',false))continue;
   const n={x,y,links:[]};nodes.set(key(x,y),n);
   for(const prev of [nodes.get(key(x-260,y)),nodes.get(key(x,y-260))]){
    if(prev&&fits(prev,n)){prev.links.push(n);n.links.push(prev)}
   }
  }
  const seen=new Set([nodes.get(key(3510,3510))]);
  for(const n of seen)for(const link of n.links)seen.add(link);
  return [...seen];
 }
 sitePool(radius){
  const s=this.state(),chests=this.data.treasures.scenes.G.chests;
  return this.nodes.filter(n=>[s.leader,s.follower].every(a=>Math.hypot(n.x-a.x,n.y-a.y)>=radius)&&
   chests.every(({bounds:b})=>!this.E.overlap({x:n.x-70,y:n.y-70,width:140,height:140},b)));
 }
 saveFish(){
  const point=n=>({x:n.x,y:n.y});
  return this.fish.map(({to,from,history,...fish})=>({...fish,to:point(to),from:from?point(from):null,history:history.map(point)}));
 }
 restoreFish(saved){
  const nodes=new Map(this.nodes.map(n=>[n.x+','+n.y,n]));
  const resolve=p=>{
   const node=p&&nodes.get(p.x+','+p.y);
   if(!node)throw Error('Invalid fish route');
   return node;
  };
  const ids=new Set();
  this.fish=saved.map(f=>{
   if(!XBMazeG.ids.includes(f.id)||ids.has(f.id)||this.g.caught[f.id]||
      !Number.isFinite(f.x)||!Number.isFinite(f.y)||!Array.isArray(f.history))throw Error('Invalid fish record');
   ids.add(f.id);
   return {...f,to:resolve(f.to),from:f.from?resolve(f.from):null,history:f.history.map(resolve)};
  });
 }
 place(id,n){
  return {id,kind:id.replace(/[0-9]/g,''),x:n.x,y:n.y,to:n,history:[],phase:this.random()*6.28,face:1,angle:0,wait:0,flee:0,cool:0,close:false};
 }
 spawn(){
  this.nodes=this.roads();this.fish=[];
  const sites=this.sitePool(650),ids=XBMazeG.ids.filter(id=>!this.g.caught[id]);
  // Randomize flavours separately from spatial coverage. Pick from the
  // widest open gaps, keeping a hard floor on pairwise distance.
  for(let i=ids.length-1;i>0;i--){
   const j=Math.floor(this.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]];
  }
  // Reserve the rare blue fish before distributing the other eight.
  if(ids.includes('blue'))ids.unshift(ids.splice(ids.indexOf('blue'),1)[0]);
  for(const id of ids){
   const spawn=this.map().spawnWorld,player=this.state().leader;
   const clearance=n=>Math.min(Math.hypot(n.x-spawn.x,n.y-spawn.y),Math.hypot(n.x-player.x,n.y-player.y));
   const distant=id==='blue'?sites.filter(n=>clearance(n)>=1200):sites;
   const pool=distant.length?distant:[sites.reduce((best,n)=>clearance(n)>clearance(best)?n:best)];
   const ranked=pool.map(n=>({n,dist:Math.min(...this.fish.map(f=>Math.hypot(f.x-n.x,f.y-n.y)),5500)}))
    .filter(p=>p.dist>=600).sort((a,b)=>b.dist-a.dist);
   const choices=ranked.filter(p=>p.dist>=ranked[0].dist*.84);
   this.fish.push(this.place(id,choices[Math.floor(this.random()*choices.length)].n));
  }
  this.record('G-fish-active',{count:this.fish.length,sites:this.nodes.length});
 }
 blink(f){
  const g=this.g,sites=this.sitePool(900).filter(n=>Math.hypot(n.x-f.x,n.y-f.y)>800);
  if(!sites.length)return false;
  const flash=this.flash={x:f.x,y:f.y,left:.18},soundDeadline=performance.now()+50;
  this.sound.play('g-blink',{cachedOnly:true,valid:()=>this.flash===flash&&performance.now()<=soundDeadline&&this.sound.audio?.state==='running'});
  const n=sites[Math.floor(this.random()*sites.length)];
  Object.assign(f,this.place(f.id,n),{encounter:null,from:null});
  g.blinks++;g.blinkCooldown=15;this.record('G-blink',{count:g.blinks,x:f.x,y:f.y});
  if(g.blinks===2)this.play('blinkSecond');else if(!g.blinkSeen)this.play('blink');else this.store.commit();
  return true;
 }
 swim(f,dt,a,speed){
  const dist=Math.hypot(f.x-a.x,f.y-a.y);
  f.wait=Math.max(0,f.wait-dt);f.cool=Math.max(0,f.cool-dt);f.flee=Math.max(0,f.flee-dt);
  if(dist>505)f.close=false;
  if(!f.close&&dist<370&&this.near(a,f,370)){
   f.close=true;
   // One avoidance decision per approach, and never bounce at a dead end.
   if(!f.cool){
    const sprint=this.random()<.30;
    if(f.from&&f.from.links.length>1&&Math.hypot(f.to.x-a.x,f.to.y-a.y)<dist&&
       (sprint||this.random()<.78))[f.to,f.from]=[f.from,f.to];
    if(sprint){
     f.wait=0;f.flee=1+this.random();f.cool=f.flee+5;
     this.record('G-flee',{id:f.id,seconds:f.flee});
    }
   }
  }
  f.phase+=dt*(f.wait?2.4:f.flee?19:9);
  if(f.wait)return;
  let budget=dt*speed*(f.flee?1.30*1.5:.65*1.3);
  while(budget>0){
   const dx=f.to.x-f.x,dy=f.to.y-f.y,d=Math.hypot(dx,dy);
   if(d<.001){
    const n=f.to;let pool=n.links.filter(v=>!f.history.includes(v));
    if(!pool.length)pool=n.links.filter(v=>v!==f.from);
    if(!pool.length)pool=n.links;
    f.history.push(n);if(f.history.length>7)f.history.shift();
    const weight=v=>Math.hypot(v.x-a.x,v.y-a.y)-(v.links.length===1?420:0);
    const avoid=f.flee||(dist<560&&this.random()<.80);
    if(avoid&&n.links.length>2)pool=n.links.filter(v=>v!==f.from);
    if(f.kind==='blue'&&this.g.exploreSeconds<60&&dist<1200){
     // Keep moving on the original graph. Prefer edges that lead away from the player.
     const distance=v=>Math.hypot(v.x-a.x,v.y-a.y);
     const away=n.links.filter(v=>distance(v)>=distance(n));
     const fresh=away.filter(v=>!f.history.includes(v));
     pool=fresh.length?fresh:away;
     f.to=pool.length?pool[Math.floor(this.random()*pool.length)]:
      n.links.reduce((u,v)=>distance(u)>distance(v)?u:v);
    }else f.to=avoid?pool.reduce((u,v)=>weight(u)>weight(v)?u:v):pool[Math.floor(this.random()*pool.length)];
    const pause=f.from&&!f.flee&&this.random()<.13;f.from=n;
    if(pause){f.wait=2+this.random()*3;break}
    continue;
   }
   const step=Math.min(d,budget);f.x+=dx*step/d;f.y+=dy*step/d;budget-=step;
   const face=dx?-Math.sign(dx):Math.sign(f.face)||1;
   f.face+=Math.max(-dt*10,Math.min(dt*10,face-f.face));
   f.angle+=(-Math.sign(dy)*face*1.13-f.angle)*(1-Math.exp(-dt*9));
  }
 }
// The player moves on the 30 px grid. Feed a horizontal input at the
 // lower corner along the grille's clearance edge using regular tile steps.
 passage(from,dest){
  if(this.sideOpen||dest.world||dest.y!==from.y||Math.abs(dest.x-from.x)!==1)return dest;
  const m=this.map(),p=this.E.center(from,m),to=this.E.center(dest,m),b=this.gate.worldBounds;
  if(p.y<this.gate.imageBounds.y+this.gate.imageBounds.height||p.y>b.y+b.height+24)return dest;
  if((dest.x-from.x)*(b.x+b.width/2-p.x)<=0)return dest;
  const blocked=['bird','ex'].some(id=>this.E.overlap(this.E.footRect(m,to.x,to.y,id),b));
  return blocked?{x:from.x,y:from.y+1}:dest;
 }
 // Keep the chase separate from the saved ambient trip and the player camera.
 routeTo(p,to,max=Infinity){
  const c=this.companions,E=this.E,m=this.map(),s=this.state();
  if(c.segmentSafe(p,to))return [{x:to.x,y:to.y}];
  const grid=E.pathfind(m,E.tile(p,m),E.tile(to,m),s.gateOpen,['bird','ex'],{allowLinks:false});
  if(!grid.length||grid.length*m.tileSize>max)return null;
  const path=grid.map(q=>E.center(q,m));
  if(!c.segmentSafe(p,path[0])||!c.segmentSafe(path.at(-1),to))return null;
  path.push({x:to.x,y:to.y});return path;
 }
 huntRoute(f,limit){
  const s=this.state(),p=s.follower,m=this.map(),E=this.E;
  // A fish may fly lower than the actor clearance line at the grille.
  // Aim for an accessible contact point, never for a point in a blocker.
  const choices=[f],tile=E.tile(f,m);
  if(!['bird','ex'].every(id=>E.allowed(m,f.x,f.y,id,s.gateOpen))){
   for(let i=1;i<=4;i++)for(const [x,y] of [[0,i],[0,-i],[i,0],[-i,0]]){
    const q=E.center({x:tile.x+x,y:tile.y+y},m);
    if(['ex','bird'].every(id=>E.allowed(m,q.x,q.y,id,s.gateOpen))&&this.near({...q,id:'ex'},f,140))choices.push(q);
   }
  }
  for(const q of choices){
   if(!['ex','bird'].every(id=>E.allowed(m,q.x,q.y,id,s.gateOpen)))continue;
   const route=this.routeTo(p,q,limit);if(route)return route;
  }
  return null;
 }
 faceFish(p,f){
  const dx=f.x-p.x,dy=f.y-p.y;
  p.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);
 }
 endHunt(d,reason){
  const h=d?.hunt;if(!h)return;
  delete d.hunt;
  this.record('G-chase-end',{reason,trip:d.trip,elapsed:h.elapsed});
  if(reason==='caught')return;
  const p=this.state().follower;
  // Reconnect to the interrupted leg instead of resuming a stale segment.
  const route=this.routeTo(p,h.goal);
  if(route){
   d.state='traveling';d.route=[{x:p.x,y:p.y},...route];d.index=1;
   d.arrived=false;d.completedTarget=false;d.sprintRemaining=0;
  }else{
   d.state='chain-wait';d.pauseRemaining=.25;
  }
  p.pose='wander';p.poseTimeMs=0;
  this.huntCool=15;
 }
 tryKey(d,f){
  const success=this.random()<.12;
  this.record('G-encounter',{trip:d.trip,success,chasing:!!d.hunt});
  this.contactLatched=true;
  if(!success){this.endHunt(d,'miss');this.huntCool=15;return}
  this.endHunt(d,'caught');this.capture(f,true);
 }
 watchBlue(dt,f){
  const c=this.companions,d=c.detached,s=this.state(),p=s.follower;
  this.huntCool=Math.max(0,this.huntCool-dt);
  if(!d?.naturalG||s.leader.id!=='bird'||s.follower.id!=='ex'||!f||this.g.keySource||this.g.pending||!this.g.spawned||c.isHeld()||d.reuniting||d.gKey)return;
  const distance=Math.hypot(p.x-f.x,p.y-f.y);
  if(this.lastTrip!==d.trip){this.lastTrip=d.trip;this.noticed=false;this.contactLatched=false}
  if(distance>240)this.contactLatched=false;
  if(distance>660&&!d.hunt)this.noticed=false;
  if(d.hunt||!['traveling','observing','pausing','chain-wait'].includes(d.state)||this.huntCool>0||distance>600)return;
  if(!this.noticed&&this.near(p,f,600.000001)){
   const path=this.huntRoute(f,960);if(!path)return;
   this.noticed=true;
   const pursue=this.random()<.50;
   this.record('G-sighting',{trip:d.trip,distance,pursue});
   if(pursue){
    d.hunt={path,goal:this.E.center(d.target.node,this.map()),pause:.5,elapsed:0,repath:.0};
    d.state='chasing';c.bubbles.delete('ex');delete p.pose;this.faceFish(p,f);
    this.E.animate(p,0,false,this.data.characters);this.sound.play('hint');
    this.record('G-chase',{trip:d.trip});return;
   }
  }
  if(!this.contactLatched&&this.near(p,f,140))this.tryKey(d,f);
 }
 moveHunt(dt,d){
  const h=d.hunt,p=this.state().follower,f=this.fish.find(f=>f.kind==='blue'),c=this.companions;
  if(!f){this.endHunt(d,'gone');return}
  if(h.pause>0){h.pause=Math.max(0,h.pause-dt);return}
  if(!this.contactLatched&&this.near(p,f,140)){this.tryKey(d,f);return}
  h.elapsed+=dt;if(h.elapsed>=8-1e-8){this.endHunt(d,'timeout');return}
  h.repath-=dt;
  if(h.repath<=0||!h.path.length){
   const path=this.huntRoute(f,1350);
   if(!path){this.endHunt(d,'blocked');return}
   h.path=path;h.repath=.16;
  }
  const m=this.map(),speed=m.tileSize/m.movement.stepSeconds*c.cfg.motion.runMultiplier;
  let budget=speed*dt,moved=false;
  while(budget>1e-6&&h.path.length){
   const to=h.path[0],dx=to.x-p.x,dy=to.y-p.y,len=Math.hypot(dx,dy);
   if(len<1e-5){h.path.shift();continue}
   const step=Math.min(len,budget),next={x:p.x+dx*step/len,y:p.y+dy*step/len};
   if(!c.segmentSafe(p,next)){this.endHunt(d,'blocked');return}
   const x=p.x,y=p.y;this.faceFish(p,to);c.partyMove(p,next,step/speed);
   moved ||= Math.hypot(p.x-x,p.y-y)>1e-6;budget-=step;
   if(Math.hypot(next.x-p.x,next.y-p.y)>1e-6){h.repath=0;break}
   if(len<=step+1e-6)h.path.shift();
  }
  this.E.animate(p,dt*c.cfg.motion.runAnimationRate,moved,this.data.characters);
  if(!this.contactLatched&&this.near(p,f,140))this.tryKey(d,f);
 }

 tick(dt){
  const s=this.state(),g=this.g;
  if(this.flash&&(this.flash.left-=dt)<=0)this.flash=null;
  if(s.phase==='g-code'){this.clockStep(dt);return true}
  if(this.fadeTime!=null&&s.phase==='fade'){
   const last=this.fadeTime;this.fadeTime+=dt;
   if(last<.68&&this.fadeTime>=.68){this.returnToArrow();document.getElementById('fade').classList.remove('active')}
   if(this.fadeTime>=1.36){s.phase='explore';this.fadeTime=null;this.clearInput()}
   return true;
  }
  if(s.phase!=='explore'||this.camera.active)return false;
  if(g.blinkCooldown>0)g.blinkCooldown=Math.max(0,g.blinkCooldown-dt);
  if(g.pending&&(!['rejoin','bringKey'].includes(g.pending)||!this.companions.detached))return this.resume();
  if(s.pendingGateOpening){s.pendingGateOpening=false;return this.startGateOpening()}
  if(g.exploreSeconds<60){
   g.exploreSeconds=Math.min(60,g.exploreSeconds+dt);
   if(g.exploreSeconds===60)this.store.commit(false);
  }
  this.time+=dt;
  if(!this.fish.length)return false;
  if(!g.pending&&!g.seen&&this.fish.some(f=>this.visible(f)&&this.near(s.leader,f,168)))return this.play('seen');
  const speed=this.map().tileSize/this.map().movement.stepSeconds;
  for(const f of this.fish)this.swim(f,dt,s.leader,speed);
  this.watchBlue(dt,this.fish.find(f=>f.kind==='blue'));
  if(s.phase!=='explore')return true;
  return false;
 }
 // Source faces left. Cache a short strip deformation cycle per flavour,
 // keeping the head stable and increasing the wave towards the tail.
 sprites(kind){
  if(this.frames.has(kind))return this.frames.get(kind);
  const b=this.map().props.find(p=>p.id===kind).bounds;
  const source=document.createElement('canvas');source.width=b.width;source.height=b.height;
  this.renderer.imagePatch(source.getContext('2d'),this.renderer.images['prop-G-'+kind],b);
  const frames=Array.from({length:16},(_,i)=>{
   const tile=document.createElement('canvas');tile.width=216;tile.height=184;
   const c=tile.getContext('2d');c.imageSmoothingEnabled=false;
   for(let x=0;x<b.width;x+=3){
    const u=x/b.width,w=Math.min(3,b.width-x),wave=Math.sin(i*Math.PI/8-u*4);
    c.drawImage(source,x,0,w,b.height,x+2,19+Math.round(wave*(2+16*u**4)),w,b.height);
   }
   return tile;
  });
  this.frames.set(kind,frames);return frames;
 }
 drawGate(c){
  const r=this.renderer,b=this.gate.imageBounds;
  if(!this.sideOpen){
   c.save();c.beginPath();c.rect(b.x,b.y,b.width,b.height);c.clip();
   r.worldImage(c,r.images['extra-gate-G-chest'],b,-this.gate.risePixels*this.rise);c.restore();
  }
 }
 draw(c,s){
  const r=this.renderer;
  if(this.flash){
   const {x,y,left}=this.flash,t=left/.18;
   c.save();c.globalAlpha=Math.min(1,t*2);c.strokeStyle='#74dfff';c.lineWidth=8*t;
   c.beginPath();c.arc(x,y,36+80*(1-t),0,Math.PI*2);c.stroke();
   c.fillStyle='#c3f3ff';c.beginPath();c.arc(x,y,54*t,0,Math.PI*2);c.fill();c.restore();
  }
  for(const l of this.data.interactionObjects.scenes.G.lamps){
   if(!r.visible({x:l.x-48,y:l.y-48,width:96,height:96}))continue;
   c.save();c.globalAlpha=.12+.07*Math.sin(this.time*8+l.x);c.globalCompositeOperation='lighter';
   c.drawImage(r.images.glow,l.x-40,l.y-42,80,80);c.restore();
  }
  for(const f of this.fish){
   if(!r.visible({x:f.x-80,y:f.y-80,width:160,height:160})||!this.illuminated(f))continue;
   const tile=this.sprites(f.kind)[Math.floor(f.phase*8/Math.PI)%16];
   c.save();c.translate(f.x,f.y+Math.sin(f.phase*.61)*5);
   c.rotate(f.angle+Math.sin(f.phase)*.055);
   c.scale((Math.sign(f.face)||1)*(.38+.62*Math.abs(f.face)),1);
   c.drawImage(tile,-60,-51,120,102);c.restore();
  }
 }
};
