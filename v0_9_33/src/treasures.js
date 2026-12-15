/* Optional per-scene treasures. All coordinates are author-image world pixels. */
window.XBTreasures=class {
 constructor({data,engine,state,map,companions,store,talk,record}){Object.assign(this,{data,E:engine,getState:state,getMap:map,companions,store,talk,record});this.time=0;this.effects=new Map();this.noticed=new Set()}
 chests(map=this.getMap()){return this.data.treasures.scenes[map.id]?.chests||[]}
 key(chest,map=this.getMap()){return map.id+':'+chest.id}
 opened(chest,map=this.getMap()){return this.store.value.worldProgress.openedChests[this.key(chest,map)]===true}
 near(actor,chest,distance){const m=this.getMap(),s=this.getState();return chest.interactionPoints.some(p=>Math.hypot(actor.x-p.x,actor.y-p.y)<=distance&&['ex','bird'].every(id=>this.E.segmentAllowed(m,actor,p,id,s.gateOpen)))}
 available(presentation=false){if(this.interactionsBlocked?.())return null;const s=this.getState();if(s.phase!=='explore'||(!presentation&&s.step)||this.companions.isHeld())return null;return this.chests().find(chest=>(!this.opened(chest)||chest.repeatableHint)&&this.near(s.leader,chest,chest.interactionDistance))||null}
 tick(dt,suppressDiscovery=false){if(document.hidden)return;this.time+=dt;if(suppressDiscovery||this.interactionsBlocked?.())return;const s=this.getState();if(s.phase!=='explore'||this.companions.isHeld())return;const ex=[s.leader,s.follower].find(p=>p.id==='ex');if(ex.pose==='sleep'||this.companions.idleSleep||this.companions.detached?.state==='sleeping')return;
  for(const chest of this.chests()){const key=this.key(chest);if(chest.discoveryEnabled===false||this.opened(chest)||this.noticed.has(key)||!this.near(ex,chest,chest.discoveryDistance))continue;this.noticed.add(key);this.companions.clearIdle();this.companions.say('ex',this.data.collectibleDialogue.discovery,'discovery',chest.discoverySeconds);this.record('chest-discovered',{key})}
 }
 cancelContinuation(){this.displayItem=null;this.receiptDone=null;this.openingEmpty=null}
 open(chest=null,done=null){if(this.interactionsBlocked?.())return false;const s=this.getState();if(chest&&(!['explore','auto'].includes(s.phase)||s.step||this.companions.isHeld()||!this.chests().includes(chest)||!this.near(s.leader,chest,chest.interactionDistance)))return false;chest??=this.available();if(!chest||chest.kind==='story')return false;const key=this.key(chest);if(chest.kind==='hint'){const first=!this.opened(chest);if(first){this.sound?.play('chest-open');this.store.openEmpty(key);this.effects.set(key,{at:this.time})}this.receiptDone=done;this.record('hint-chest-read',{key,first});this.talk(chest.dialogue,()=>this.finish());return true}if(chest.kind==='empty'){if(this.opened(chest)||this.openingEmpty===key)return false;this.sound?.play('chest-open');this.openingEmpty=key;this.receiptDone=done;this.record('empty-chest-start',{key});this.talk(chest.dialogue,()=>{this.store.openEmpty(key);this.effects.set(key,{at:this.time});this.openingEmpty=null;this.record('empty-chest-opened',{key});this.finish()});return true}const receipt=this.store.collect(key,chest.item,chest.quantity);if(!receipt)return false;this.sound?.play('chest-open');this.receiptDone=done;this.effects.set(key,{at:this.time});this.record('chest-opened',{key,item:receipt.item,count:receipt.count});this.showReceipt(receipt);return true}
 showReceipt(receipt){this.displayItem=receipt.item==='ankoCreamSushi'?'sushi':null;this.sound?.play('item');const item=this.data.treasures.items[receipt.item],lines=this.data.collectibleDialogue,obtained=receipt.item==='ankoCreamSushi'?lines.obtained:item.name+'を手に入れた！';this.talk([[lines.itemTitle,receipt.quantity>1?item.name+' ×'+receipt.quantity+'を手に入れた！':obtained]],()=>{
   if(receipt.event){this.playEvent(receipt.event);return}const dialogue=receipt.item==='ankoCreamSushi'?lines.collection[String(receipt.count)]:null;if(dialogue&&receipt.count<3)this.talk(dialogue,()=>this.finish());else this.finish();
  })}
 finish(){this.displayItem=null;const done=this.receiptDone;this.receiptDone=null;this.getState().phase='explore';if(done)done();else this.companions.activity(false)}
 playEvent(event){const item=Object.entries(this.data.treasures.items).find(([,v])=>v.thresholdEvent?.id===event);if(!item||!this.store.value.worldProgress.pendingEvents[event])return false;this.displayItem=item[0]==='ankoCreamSushi'?'sushi':null;this.record('collection-story-start',{event});this.talk(this.data.collectibleDialogue.collection[String(item[1].thresholdEvent.count)],()=>{this.store.finishCollectionEvent(event);this.record('collection-story-finished',{event});this.finish()},{skippable:true});return true}
 resumePending(){if(this.interactionsBlocked?.())return false;const event=Object.keys(this.store.value.worldProgress.pendingEvents).find(id=>!this.store.value.worldProgress.playedEvents[id]);return event?this.playEvent(event):false}
 testCollect(){if(!this.store.development||!['explore','title'].includes(this.getState().phase))return false;const receipt=this.store.testCollect('ankoCreamSushi');if(!receipt)return false;this.showReceipt(receipt);return true}
 visual(chest,map=this.getMap()){const opened=this.opened(chest,map),fx=this.effects.get(this.key(chest,map)),age=fx?this.time-fx.at:Infinity,light=this.data.treasures.lighting,glow=chest.kind==='empty'||chest.openingGlow===false?0:Math.max(0,1-age/(light.openingSeconds||chest.glowSeconds));if(!opened)return {alpha:1,glow,idleGlow:chest.kind==='empty'||chest.idleGlow===false?0:light.idleOpacity+light.breathAmplitude*Math.sin(this.time*Math.PI*2/light.breathSeconds)};const fadeAge=fx?this.time-(fx.fadeAt??fx.at):Infinity;return {alpha:1-(1-chest.openedAlpha)*Math.min(1,Math.max(0,fadeAge)/chest.fadeSeconds),glow,idleGlow:0}}

 drawOpeningEffects(ctx,map=this.getMap()){
  const light=this.data.treasures.lighting;
  for(const chest of this.chests(map)){
   if(chest.kind==='empty'||chest.openingGlow===false)continue;
   const fx=this.effects.get(this.key(chest,map));if(!fx||(!this.opened(chest,map)&&chest.kind!=='story'))continue;
   const age=this.time-fx.at,duration=light.openingSeconds||chest.glowSeconds;if(age<0||age>=duration)continue;
   const b=chest.bounds,x=b.x+b.width/2,y=b.y+b.height*.65,progress=age/duration,fade=Math.pow(1-progress,1.5),radius=light.openingRadius*(1+progress*.25);
   ctx.save();ctx.globalCompositeOperation='screen';
   const gradient=ctx.createRadialGradient(x,y,0,x,y,radius);
   gradient.addColorStop(0,'rgba(255,244,190,'+(light.openingOpacity*fade)+')');gradient.addColorStop(.32,'rgba(255,209,91,'+(.4*fade)+')');gradient.addColorStop(1,'rgba(255,190,60,0)');ctx.fillStyle=gradient;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
   ctx.strokeStyle='rgba(255,226,139,'+(.45*fade)+')';ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(x,y,35+progress*150,18+progress*75,0,0,Math.PI*2);ctx.stroke();
   for(let i=0;i<light.particleCount;i++){const angle=i*2.3999632297,spread=28+age*(30+(i%4)*9),px=x+Math.cos(angle)*spread,py=y+Math.sin(angle)*spread*.55-age*(28+(i%3)*9),size=light.particleSize*(.65+(i%3)*.2)*fade;ctx.fillStyle='rgba(255,232,158,'+(.85*fade)+')';ctx.beginPath();ctx.arc(px,py,size,0,Math.PI*2);ctx.fill()}
   ctx.restore();
  }
 }
 draw(ctx,chest,image,map=this.getMap()){if(!image)return;const v=this.visual(chest,map),b=chest.bounds;ctx.save();if(v.idleGlow>0){const x=b.x+b.width/2,y=b.y+b.height*.7,r=this.data.treasures.lighting.radius;const gradient=ctx.createRadialGradient(x,y,0,x,y,r);gradient.addColorStop(0,'rgba(255,220,120,'+v.idleGlow+')');gradient.addColorStop(1,'rgba(255,220,120,0)');ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,r*2,r*2)}ctx.globalAlpha=v.alpha;this.renderer?.worldImage?this.renderer.worldImage(ctx,image,b):ctx.drawImage(image,b.x,b.y,b.width,b.height,b.x,b.y,b.width,b.height);ctx.restore()}
};
