window.XBEnding=class {
 constructor(api){
  Object.assign(this,api);
  this.roll=null;
  // Keep just the north overlay after decoding the original full-size canvas once.
  const stairs=document.createElement('canvas');stairs.width=360;stairs.height=437;
  stairs.getContext('2d').drawImage(this.renderer.images.stairs,1350,33,360,437,0,0,360,437);
  this.renderer.images.stairs=stairs;
  this.sync(this.store.snapshot());
  this.store.subscribe(s=>this.sync(s));
  const style=document.createElement('style');
  style.textContent='body.ascending .shell> :not(.game-frame),body.ascending .control-bar,body.ascending #stage> :not(#game):not(#cameraPresentation):not(#overlay){visibility:hidden!important;pointer-events:none!important}body.credits-mode > :not(#creditsFilm):not(#endingTools):not(#creditsNotice):not(#endingReturn){visibility:hidden!important;pointer-events:none!important}body.credits-mode{background:black!important}#creditsFilm{position:fixed;inset:0;width:100%;height:100%;z-index:2147483645;background:black}';
  document.head.append(style);
 }
 get flags(){return this.store.value.worldProgress.playedEvents}
 sync(s){
  this.unlocked=s.finalUnlocked;
  const open=!!(s.finalUnlocked&&this.flags.northStairs);
  if(open===this.open)return;
  this.open=open;this.reveal=+open;this.flicker=0;
  const m=this.hub;
  if(open||m.collision.walkable.includes(this.cfg.passage)){
   m.collision.walkable=m.collision.walkable.filter(x=>x!==this.cfg.passage);
   if(open)m.collision.walkable.push(this.cfg.passage);
   this.E.releaseNavigation(m);m.rows=null;this.E.prepareMap(m);
  }
 }
 update(){
  const s=this.state(),c=this.camera;
  if(s.region!=='HUB')return false;
  if(this.last!==s){this.last=s;this.inside=false;if(s.phase!=='final-film')document.body.classList.remove('ascending')}
  if(this.roll||s.phase==='final-film'||s.phase==='final-confirm')return true;
  if(!this.open&&this.unlocked&&s.phase==='explore'&&!c.active&&this.partyReady()){
   if(this.hallFrame!==s){this.hallFrame=s;return false}
   s.phase='final-film';
   c.play('north-stairs',[
    c.focus({x:1530,y:320},3.8,1.45,{maximumZoom:4}),
    c.hold(1.1,{onStart:()=>{c.shake({seconds:1,strength:4})},onUpdate:t=>this.flicker=t}),
    c.hold(1.35,{onStart:()=>{this.flicker=0;XBGateCamera.rise(c);this.sound.play('stairs-open')},onUpdate:t=>this.reveal=c.ease(t)}),
    c.hold(.85),c.returnToPlayer(1.4)
   ],()=>{this.flags.northStairs=true;this.store.commit();s.phase='explore'});
   return true;
  }
  return false;
 }
 draw(c){
  const im=this.renderer.images,t=this.flicker,u=this.reveal;
  if(!t&&!u)return;
  c.save();
  if(t){
   const dx=6*Math.sin(87*t);
   c.drawImage(im['ground-HUB'],1460,125,140,180,1460+dx,125,140,180);
   const g=c.createRadialGradient(1530,225,0,1530,225,210);
   g.addColorStop(0,'rgba(255,200,60,'+(.34+.30*Math.sin(50*t))+')');g.addColorStop(1,'rgba(255,180,0,0)');
   c.fillStyle=g;c.fillRect(1320,15,420,420);
  }
  if(u){
   // The lamp is baked into HUB. Reuse its neighboring masonry behind the transparent stairs.
   c.globalAlpha=Math.min(1,u*8);
   c.drawImage(im['ground-HUB'],1160,0,230,458,1300,0,230,458);
   c.drawImage(im['ground-HUB'],1670,0,230,458,1530,0,230,458);
   c.globalAlpha=1;c.beginPath();c.rect(1530-190*u,0,380*u,470);c.clip();
   c.drawImage(im.stairs,1350,33);
  }
  c.restore();
 }
 requestNorth(){return this.state().region==='HUB'&&this.state().phase==='explore'&&this.exit(true)}
 exit(retry=false){
  const s=this.state(),p=s.leader;
  if(s.region!=='HUB')return false;
  if(!this.open||!this.E.contains(this.cfg.trigger,p.x,p.y)){this.inside=false;return false}
  if(this.flags.staffFinished||(this.inside&&!retry))return false;
  if(!this.partyReady()){this.companions.blockExit(true);return true}
  this.last=s;this.inside=true;s.phase='final-confirm';s.autoPath=[];this.stopActors();
  this.show(this.card('<h2>迷宮から脱出しますか？</h2><div class="options"><button id="escapeYes">はい</button><button id="escapeNo">いいえ</button></div>'),'info');
  document.getElementById('escapeNo').onclick=()=>{this.close();this.clearInput();s.step=null;s.autoPath=[];s.lastMoveDir=null;this.resetTrail();s.phase='explore'};
  document.getElementById('escapeYes').onclick=()=>{
   this.close();if(!this.partyReady()){s.phase='explore';this.inside=false;this.companions.blockExit(true);return}
   this.depart();
  };
  return true;
 }
 depart(){
  const s=this.state(),pair=[s.leader,s.follower],c=this.camera;
  s.phase='final-film';this.clearInput();this.stopActors();
  document.body.classList.add('ascending');
  const start=pair.map(p=>({x:p.x,y:p.y}));
  const side=start[0].x<=start[1].x?-1:1;
  const move=(t,elapsed,from,to)=>{
   pair.forEach((p,i)=>{
    p.dir=3;p.x=from[i].x+(to[i].x-from[i].x)*t;p.y=from[i].y+(to[i].y-from[i].y)*t;
    this.E.animate(p,Math.max(0,elapsed-(p.filmTime||0)),true,this.C);p.filmTime=elapsed;
   });
  };
  const ready=pair.map((p,i)=>({x:1530+(i?-side:side)*55,y:435}));
  const walk=()=>{
   s.phase='final-film';pair.forEach(p=>p.filmTime=0);
   const top=ready.map(p=>({...p,y:125}));
   c.play('ascent',[c.place({x:1530,y:330},3.8,.01,{maximumZoom:4}),
    c.hold(1.15,{onStart:()=>this.sound.walk(),onUpdate:(t,e)=>move(t*.56,e,ready,top)}),
    c.hold(1.05,{alpha:1,onStart:()=>this.sound.fadeExit(1.05),onUpdate:(t,e)=>move(.56+.44*t,1.15+e,ready,top)})],
    ()=>{this.store.escape();this.begin()});
  };
  pair.forEach(p=>{p.dir=3;p.filmTime=0});
  c.play('exit-pair',[c.focus({x:1530,y:330},3.8,1.25,{maximumZoom:4,onUpdate:(t,e)=>move(c.ease(t),e,start,ready),onEnd:()=>this.stopActors()}),c.hold(.65)],
   ()=>this.cfg.dialogue.length?this.talk(this.cfg.dialogue,walk):walk());
 }
 showReturn(){
   const box=document.createElement('div');box.id='endingReturn';
   box.innerHTML='<p>迷宮からの脱出に成功しました！</p><button>タイトルへ戻る</button>';
   document.body.append(box);box.querySelector('button').onclick=()=>{
    box.remove();this.notice?.remove();this.roll?.canvas.remove();this.roll=null;
    document.body.classList.remove('credits-mode');document.querySelector('.shell').inert=false;
    this.sound.stopSE();this.sound.setTrack(null);this.sound.exitSilenced=false;this.reset(true);
   };
 }
 begin(time=0){
  this.sound.stopSE();this.sound.exitSilenced=false;this.sound.setScene('STAFF');
  this.state().phase='final-film';
  const canvas=document.createElement('canvas');canvas.id='creditsFilm';
  document.body.classList.remove('ascending');document.body.append(canvas);document.body.classList.add('credits-mode');
  document.querySelector('.shell').inert=true;
  const cfg=this.cfg.staffRoll;
  this.roll={canvas,time};
  this.notice=document.createElement('div');this.notice.id='creditsNotice';this.notice.className='speech-bubble new-dialogue interaction-prompt';this.notice.dataset.kind='important';this.notice.textContent='！';this.notice.setAttribute('aria-hidden','true');document.body.append(this.notice);
  if(cfg.bgm){this.music=new Audio(cfg.bgm);this.pause(false)}
  this.advance(0);
 }
 pause(hidden){
  if(!this.music||!this.roll||this.roll.done)return;
  if(hidden)this.music.pause();
  else{this.music.currentTime=this.roll.time;this.music.play().catch(()=>{})}
 }
 runner(p,id){
  const keys=this.cfg.staffRoll.running.keys;let distance=0,value=keys[0][id];
  for(let i=1;i<keys.length;i++){
   const a=keys[i-1],b=keys[i],span=b.at-a.at,u=Math.max(0,Math.min(1,(p-a.at)/span));
   distance+=span*(a[id+'Speed']*u+(b[id+'Speed']-a[id+'Speed'])*(u**3-.5*u**4));
   if(p>=a.at)value=a[id]+(b[id]-a[id])*this.camera.ease(u);
  }
  return {x:value,animation:distance*this.cfg.staffRoll.seconds};
 }
 advance(dt){
  const r=this.roll,cfg=this.cfg.staffRoll,cv=r.canvas;
  const ratio=Math.min(2,devicePixelRatio||1),w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio);
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  else if(r.done)return;
  const t=r.time=Math.min(cfg.seconds,r.time+dt),p=t/cfg.seconds,c=cv.getContext('2d');
  if(this.music&&!this.music.paused&&Math.abs(this.music.currentTime-t)>.25)this.music.currentTime=t;
  const smooth=x=>this.camera.ease(Math.max(0,Math.min(1,x)));
  const unit=Math.min(w/24,h/22,32*ratio),run=cfg.running;
  if(this.notice)this.notice.hidden=true;
  c.fillStyle='#000';c.fillRect(0,0,w,h);c.textAlign='center';c.textBaseline='middle';
  c.fillStyle='white';
  if(p<run.cardStart){
   const rows=[];let total=0;
   const add=(text,size,gap=1.7)=>{
    const font=size*unit;c.font='500 '+font+'px Georgia,serif';let line='';
    for(const char of text){if(line&&c.measureText(line+char).width>w*.88){rows.push({text:line,size,y:total});total+=font*1.5;line=''}line+=char}
    rows.push({text:line,size,y:total});total+=font*gap;
   };
   for(const section of cfg.sections){
    if(section.title)add(section.title,['ふたり、迷宮。','STAFF ROLL','SPECIAL THANKS'].includes(section.title)?1.1:.65);
    for(const name of section.names){if(name)add(name,1);else total+=unit*2}
    total+=unit*1.8;
   }
   for(const text of cfg.disclaimer.split('\n'))add(text,.63);
   const offset=(h*.83+total)*t/cfg.scrollSeconds;
   c.save();c.beginPath();c.rect(0,0,w,h*.76);c.clip();
   rows.forEach(row=>{
    const y=h*.83+row.y-offset;
    c.globalAlpha=smooth((.76-y/h)*9)*smooth(y/h*10);
    c.font='500 '+unit*row.size+'px Georgia,serif';
    if(row.text==='ふたり、迷宮。'){c.save();c.textAlign='left';const q=c.measureText(row.text);c.fillText(row.text,w/2-(q.actualBoundingBoxRight-q.actualBoundingBoxLeft)/2+q.actualBoundingBoxLeft,y);c.restore()}else c.fillText(row.text,w/2,y);
   });c.restore();
   c.imageSmoothingEnabled=false;
   ['bird','ex'].forEach((id,i)=>{
    const a=this.C.characters[id],fw=a.frameWidth,fh=a.frameHeight,size=unit*3.5;
    const actor=this.runner(p,id),cycle=this.C.animation.walkCycle,f=cycle[Math.floor(actor.animation*1000/this.C.animation.frameMs+i)%cycle.length],x=w*actor.x+Math.sin(t*2+i)*unit*.12;
    const sh=size*fh/fw,y=h*.88+(id==='ex'?unit*.20:0);
    c.drawImage(this.renderer.images[id==='ex'&&this.state().maskOn===false?'ex2':id],fw*f,a.rows.left*fh,fw,fh,Math.round(x-size/2),Math.round(y-sh/2),size,sh);
    if(id==='ex'&&p>=run.noticeStart&&p<run.noticeEnd){
     this.notice.hidden=false;Object.assign(this.notice.style,{position:'fixed',zIndex:'2147483646',left:(x/ratio-18)+'px',top:((y-sh/2)/ratio-45+3*Math.sin(t*9))+'px'});
    }
   });
   if(p>run.lightStart){
    const k=smooth((p-run.lightStart)/(1-run.lightStart)),g=c.createRadialGradient(0,h*.88,0,0,h*.88,Math.max(w,h)*(.04+.7*k));
    g.addColorStop(0,'white');g.addColorStop(.26,'rgba(255,250,229,.88)');g.addColorStop(1,'rgba(255,249,220,0)');
    c.globalAlpha=smooth((p-run.lightStart)/.15);c.fillStyle=g;c.fillRect(0,0,w,h);c.globalAlpha=1;
   }
  }
  if(p>=.965&&!r.audioFading){r.audioFading=true;this.sound.fadeExit(cfg.seconds*.035)}
  if(p>run.whiteStart){c.globalAlpha=smooth((p-run.whiteStart)/(run.cardStart-run.whiteStart));c.fillStyle='white';c.fillRect(0,0,w,h);c.globalAlpha=1}
  if(p>run.cardStart){
   c.globalAlpha=smooth((p-run.cardStart)/(1-run.cardStart));c.fillStyle='#24201c';
   this.cfg.endCard.forEach((line,i)=>{c.font='bold '+unit*[1.15,2.3,1][i]+'px Georgia,serif';c.fillText(line,w/2,h/2+(i-1)*unit*3,w*.9)});c.globalAlpha=1;
  }
  if(p===1&&!r.done){r.done=true;this.music?.pause();this.flags.staffFinished=true;this.store.commit();if(!window.XB_END_ONLY)this.showReturn()}
 }
};
