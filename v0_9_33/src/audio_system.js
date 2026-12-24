/* Local media and synthesized cues share the same buses and volume settings. */
window.XBSynthSound=window.XBSound;
window.XBSound=class extends XBSynthSound {
 constructor(record,config){
  super(record,config);this.media=config.media;this.buffers=new Map();this.activeSE=new Map();this.loopSE=new Map();this.bgmVolume=.38;this.paused=false;this.token=0;
  try{const v=JSON.parse(localStorage.getItem(config.storageKey)||'{}');for(const [id,gain] of Object.entries(v.trackGains||{}))if(this.media.tracks[id]?.type==='bgm'&&Number.isFinite(gain)){const old={title:.28,hall:.44,nes:.42,curious:1.12,staff:.45};if(!(id==='title'&&gain===.24)&&gain!==old[id]&&!(id==='hall'&&gain===.26)&&!(id==='staff'&&gain===.40))this.media.tracks[id].gain=Math.max(0,Math.min(2,gain))};if(Number.isFinite(v.bgmVolume))this.bgmVolume=Math.max(0,Math.min(1,v.bgmVolume))}catch{}
  window.XBTextAudio=this;
 }
 unlock(gesture=false){
  super.unlock(gesture);if(!this.audio)return;
  if(!this.limiter){const c=this.limiter=this.audio.createDynamicsCompressor();c.threshold.value=-3;c.knee.value=3;c.ratio.value=16;c.attack.value=.003;c.release.value=.12;this.master.disconnect();this.master.connect(c);c.connect(this.audio.destination);this.bgmBus=this.audio.createGain();this.bgmBus.gain.value=this.bgmOutput();this.bgmBus.connect(c)}
  if(gesture)this.audio.resume().then(()=>{if(this.desired!==this.finishedTrack&&this.desired&&!this.current&&!this.loading)this.setTrack(this.desired,true)}).catch(()=>{});
  if(this.audio.state==='running'&&!this.paused&&this.desired!==this.finishedTrack&&this.desired&&!this.current&&!this.loading)this.setTrack(this.desired,true);
 }
 settings(enabled=this.enabled,volume=this.volume,bgm=this.bgmVolume){
  super.settings(enabled,volume);this.bgmVolume=Math.max(0,Math.min(1,Number(bgm)||0));
  if(this.bgmBus)this.bgmBus.gain.setTargetAtTime(this.bgmOutput(),this.audio.currentTime,.02);
  if(this.master)this.master.gain.setTargetAtTime(this.enabled?this.volume:0,this.audio.currentTime,.02);
  if(!this.enabled&&this.master){this.master.gain.cancelScheduledValues(this.audio.currentTime);this.master.gain.value=0}
  if(!this.enabled)this.stopSE();
  try{localStorage.setItem(this.config.storageKey,JSON.stringify({enabled:this.enabled,volume:this.volume,bgmVolume:this.bgmVolume,trackGains:Object.fromEntries(Object.entries(this.media.tracks).filter(([,t])=>t.type==='bgm').map(([id,t])=>[id,t.gain]))}))}catch{}
 }
 async buffer(id){
  if(this.buffers.has(id))return this.buffers.get(id);
  const spec=this.media?.tracks[id];if(!spec?.path)return null;
  const work=(async()=>{const uri=window.XB_PACK_AUDIO?.[spec.path]||new URL(spec.path,window.XB_ROOT).href;const response=await fetch(uri);if(!response.ok)throw Error('Audio '+id+': '+response.status);return this.audio.decodeAudioData(await response.arrayBuffer())})();
  const safe=work.catch(e=>{this.buffers.delete(id);this.record('audio-error',{id,error:e.message});return null});
  this.buffers.set(id,safe);return safe;
 }
 scene(state){
  if(state.region!=='G')this.blinkWarmup=false;
  else if(!this.blinkWarmup&&this.audio?.state==='running'&&!this.paused&&this.enabled&&this.volume>0){
   this.blinkWarmup=true;void this.buffer('g-blink');
  }
  if(!this.previewing&&!this.exitSilenced)this.setScene(state.phase==='title'?'TITLE':state.region);
 }
 setScene(scene){this.setTrack(this.media?.scenes[scene]||null)}
 async setTrack(id,retry=false){
  if(id===this.desired&&!retry)return;
  this.finishedTrack=null;
  this.desired=id;const token=++this.token;
  this.loading=!!id;const old=this.current;this.current=null;
  if(old){const now=this.audio.currentTime;old.gain.gain.cancelScheduledValues(now);old.gain.gain.setValueAtTime(old.gain.gain.value,now);old.gain.gain.linearRampToValueAtTime(0,now+.22);try{old.source.stop(now+.23)}catch{}}
  if(!id||!this.audio||this.audio.state!=='running'||this.paused){this.loading=false;return}
  const buffer=await this.buffer(id);if(token!==this.token)return;
  const start=()=>{
   if(token!==this.token)return;this.loading=false;
   if(!buffer||this.paused||this.audio.state!=='running')return;
   const source=this.audio.createBufferSource(),gain=this.audio.createGain(),at=this.audio.currentTime;
   source.buffer=buffer;source.loop=this.media.tracks[id].loop===true;
   if(this.media.tracks[id].loopStart!=null){source.loopStart=this.media.tracks[id].loopStart;source.loopEnd=this.media.tracks[id].loopEnd??buffer.duration}
   source.connect(gain);gain.connect(this.bgmBus);gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(this.media.tracks[id].gain??.5,at+.25);
   this.current={id,source,gain,started:at};source.onended=()=>{source.disconnect();gain.disconnect();if(this.current?.source===source){if(!source.loop)this.finishedTrack=id;this.current=null}};source.start();this.record('bgm-start',{id,loop:source.loop});
  };
  // Fade the previous track completely before starting the next principal BGM.
  if(old)setTimeout(start,240);else start();
 }
 async external(id,options={}){
  this.unlock();if(!this.audio||this.audio.state!=='running'||this.paused||!this.enabled||!this.volume)return false;
  if(options.cachedOnly&&!this.buffers.has(id))return false;
  const token=this.seToken||0,buffer=await this.buffer(id);if(token!==(this.seToken||0)||!buffer||this.paused||!this.enabled||!this.volume)return false;
  if(options.valid&&!options.valid())return false;
  const spec=this.media.tracks[id],node=this.audio.createBufferSource(),gain=this.audio.createGain(),now=this.audio.currentTime;
  node.buffer=buffer;node.loop=!!options.loop;node.connect(gain);gain.gain.value=spec.gain??.6;gain.connect(this.master);
  const voice={node,gain,id};this.activeSE.set(node,voice);
  node.onended=()=>{this.activeSE.delete(node);node.disconnect();gain.disconnect()};node.start();
  if(options.loop)this.loopSE.set(id,voice);this.record('external-sound',{id});return true;
 }
 play(kind,options){
  kind=kind==='gate-open'?'gate-rise':kind;
  if(this.media?.disabled.includes(kind)||this.paused)return false;
  if(this.enabled&&this.volume>0)this.duck();
  if(this.media?.tracks[kind]){
   const now=performance.now();if(now-(this.lastRequests.get(kind)??-Infinity)<80)return false;this.lastRequests.set(kind,now);
   for(const fn of this.listeners)fn({kind,at:now,duration:this.media.tracks[kind].duration||1,played:this.enabled});
   this.external(kind,options).catch(error=>this.record('audio-error',{id:kind,error:error.message}));return true;
  }
  return super.play(kind);
 }
 bgmOutput(duck=1){return this.enabled?this.bgmVolume*.8*duck:0}
 duck(){
  if(!this.bgmBus)return;clearTimeout(this.duckTimer);
  this.bgmBus.gain.setTargetAtTime(this.bgmOutput(.55),this.audio.currentTime,.02);
  this.duckTimer=setTimeout(()=>{if(this.bgmBus)this.bgmBus.gain.setTargetAtTime(this.bgmOutput(),this.audio.currentTime,.15)},230);
 }
 stopSE(){
  this.seToken=(this.seToken||0)+1;this.walkToken=(this.walkToken||0)+1;
  for(const v of this.activeSE.values())try{v.node.stop()}catch{}
  for(const v of this.voices)try{v.stop()}catch{}
  this.activeSE.clear();this.loopSE.clear();
 }
 walk(){const token=this.walkToken=(this.walkToken||0)+1;this.external('stairs-walk',{loop:true,valid:()=>token===this.walkToken}).catch(error=>this.record('audio-error',{id:'stairs-walk',error:error.message}))}
 fadeExit(seconds){
  this.exitSilenced=true;const now=this.audio?.currentTime;if(now==null)return;
  if(this.current){this.current.gain.gain.cancelScheduledValues(now);this.current.gain.gain.setValueAtTime(this.current.gain.gain.value,now);this.current.gain.gain.linearRampToValueAtTime(0,now+seconds)}
  const v=this.loopSE.get('stairs-walk');if(v){v.gain.gain.setValueAtTime(v.gain.gain.value,now);v.gain.gain.linearRampToValueAtTime(0,now+seconds);v.node.stop(now+seconds)}
 }
 pauseAudio(value){this.paused=!!value;if(value){for(const v of this.activeSE.values())if(!v.node.loop)try{v.node.stop()}catch{};for(const v of this.voices)try{v.stop()}catch{};this.audio?.suspend().catch(()=>{})}else this.audio?.resume().then(()=>{if(this.desired&&!this.current)this.setTrack(this.desired,true)}).catch(()=>{})}
 renderText(node,text){
  const split=text.indexOf('※');
  if(split<0){node.textContent=text;return}
  const note=document.createElement('span');note.className='dialogue-footnote';note.textContent=text.slice(split);
  node.replaceChildren(document.createTextNode(text.slice(0,split)),note);
 }
 start(node,text){
  this.finish();const chars=Array.from(text);node.dataset.fullText=text;node.textContent='';this.typing={node,text,chars,index:0};
  this.textTimer=setInterval(()=>{const a=this.typing;if(!a||!a.node.isConnected){this.finish();return}if(this.paused||document.hidden)return;if(a.pauseTicks){a.pauseTicks--;return}const ch=a.chars[a.index++];if(/[、。！？…]/u.test(ch))a.pauseTicks=2;this.renderText(a.node,a.chars.slice(0,a.index).join(''));if(!/[\s、。！？…]/u.test(ch))this.play('dialogue');if(a.index>=a.chars.length)this.finish()},65);
 }
 finish(){const a=this.typing;clearInterval(this.textTimer);this.typing=null;if(a?.node.isConnected)this.renderText(a.node,a.text);return !!a}
 stopText(){this.finish();for(const v of this.voices)try{v.stop()}catch{}}
 panel(){
  const dev=window.XB_DEV_MODE===true;
  const bgm=Object.entries(this.media.tracks).filter(([,t])=>t.type==='bgm');
  const se=[...Object.entries(this.config.events).map(([id,t])=>[id,t.label]),...Object.entries(this.media.tracks).filter(([,t])=>t.type==='se'||t.type==='candidate').map(([id,t])=>[id,t.name])];
  return '<h2 class="achievement-title">音量設定</h2><div class="sound-controls"><label><input id="soundEnabled" type="checkbox" '+(this.enabled?'checked':'')+'> 音声</label>'+[['soundVolume','SE',this.volume],['bgmVolume','BGM',this.bgmVolume]].map(([id,name,v])=>'<label>'+name+' <input id="'+id+'" type="range" min="0" max="100" value="'+Math.round(v*100)+'"><output id="'+id+'Value">'+Math.round(v*100)+'%</output></label>').join('')+'</div>'+(dev?'<h3>BGM</h3><div class="sound-preview-grid">'+bgm.map(([id,t])=>'<div><button data-bgm="'+id+'">'+t.name+'</button><button data-bgm-stop="'+id+'">停止</button><input aria-label="'+t.name+' 音量" data-track-volume="'+id+'" type="range" min="0" max="200" value="'+Math.round(t.gain*100)+'"></div>').join('')+'</div><button id="stopAudioPreview">停止</button><h3>SE</h3><div class="sound-preview-grid">'+se.map(([id,name])=>'<button data-sfx="'+id+'">'+name+'</button>').join('')+'</div>':'');
 }
 bindPanel(){
  const enabled=document.getElementById('soundEnabled'),se=document.getElementById('soundVolume'),bgm=document.getElementById('bgmVolume');
  const card=enabled.closest('.card');Object.assign(card.style,{maxHeight:'100%',overflowY:'auto'});enabled.closest('.sound-controls').style.flexWrap='wrap';
  const update=()=>{this.settings(enabled.checked,se.value/100,bgm.value/100);for(const v of [se,bgm])document.getElementById(v.id+'Value').textContent=v.value+'%'};
  enabled.onchange=se.oninput=bgm.oninput=update;
  for(const b of document.querySelectorAll('[data-sfx]'))b.onclick=()=>{this.unlock(true);this.previewing=true;this.setTrack(null);this.stopSE();this.play(b.dataset.sfx)};
  for(const b of document.querySelectorAll('[data-bgm]'))b.onclick=()=>{this.unlock(true);this.stopSE();this.previewing=true;this.setTrack(b.dataset.bgm)};
  for(const b of document.querySelectorAll('[data-bgm-stop]'))b.onclick=()=>{if(this.desired===b.dataset.bgmStop){this.previewing=true;this.setTrack(null)}};
  for(const input of document.querySelectorAll('[data-track-volume]'))input.oninput=()=>{const id=input.dataset.trackVolume;this.media.tracks[id].gain=input.value/100;if(this.current?.id===id)this.current.gain.gain.setTargetAtTime(input.value/100,this.audio.currentTime,.03);this.settings()};
  const stop=document.getElementById('stopAudioPreview');if(stop)stop.onclick=()=>{this.previewing=false;this.stopSE();this.setTrack(null)};
  for(const b of document.querySelectorAll('[data-bgm]'))if(!this.media.tracks[b.dataset.bgm]?.path){b.disabled=true;b.textContent+='（未取得）'}
 }
 stopPreview(){if(!this.previewing)return;this.previewing=false;this.stopSE();this.setTrack(null)}
};
