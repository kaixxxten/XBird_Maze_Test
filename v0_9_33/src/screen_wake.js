/* Keep the screen awake only while this page is visible and in focus. */
window.XBScreenWake=class XBScreenWake {
 constructor(enabled){
  this.enabled=enabled;
  this.leaving=false;
  this.lock=null;
  this.pending=false;
  this.refresh=false;
  const sync=()=>this.sync();
  document.addEventListener('visibilitychange',sync);
  addEventListener('focus',sync);
  addEventListener('blur',sync);
  addEventListener('pagehide',()=>{this.leaving=true;sync()});
  addEventListener('pageshow',()=>{this.leaving=false;sync()});
  sync();
 }
 eligible(){
  return this.enabled&&!this.leaving&&document.visibilityState==='visible'&&document.hasFocus();
 }
 async sync(){
  if(this.pending){this.refresh=true;return}
  const want=this.eligible(),locked=!!this.lock&&!this.lock.released;
  if(want===locked||want&&!navigator.wakeLock?.request)return;
  this.pending=true;
  try{
   if(want){
    this.lock=await navigator.wakeLock.request('screen');
   }else{
    const lock=this.lock;
    this.lock=null;
    await lock.release();
   }
  }catch{/* Device policy or API availability may prevent a lock. */}
  finally{
   this.pending=false;
   const refresh=this.refresh;
   this.refresh=false;
   if(refresh||(!this.eligible()&&this.lock&&!this.lock.released))this.sync();
  }
 }
 panel(){
  return '<div class="sleep-option"><label><input type="checkbox" id="preventSleep" aria-describedby="preventSleepHint" '+(this.enabled?'checked':'')+'> スリープ防止 <span id="preventSleepState">'+(this.enabled?'ON':'OFF')+'</span></label><small id="preventSleepHint">プレイ中に画面が自動消灯しないようにする。</small></div>';
 }
 bindPanel(save){
  const input=document.getElementById('preventSleep');
  input.oninput=()=>{
   this.enabled=input.checked;
   document.getElementById('preventSleepState').textContent=this.enabled?'ON':'OFF';
   this.sync();
   save(this.enabled);
  };
 }
};

