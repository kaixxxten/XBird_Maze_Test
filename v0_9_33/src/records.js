/* Three durable, independent records share the game's existing progress namespace. */
window.XBRecords=class XBRecords {
 constructor(api){
  Object.assign(this,api);
  this.dialog=document.createElement('dialog');this.dialog.className='records-dialog';
  this.dialog.setAttribute('aria-label','冒険の記録');document.body.append(this.dialog);
  this.dialog.addEventListener('keydown',e=>this.navigate(e));
  this.dialog.oncancel=e=>{e.preventDefault();if(!this.busy)this.close()};
  document.getElementById('recordMenu').onclick=()=>this.show();
 }
 get open(){return this.dialog.open}
 key(i){
  if(!Number.isInteger(i)||i<1||i>3)throw Error('Invalid slot');
  // Keep v0.9.26 keys, including separate development and preview namespaces.
  return this.store.key+'.manual.v1.'+i;
 }
 static stringify(value){return JSON.stringify(value,(key,v)=>v===Infinity?'@Infinity':v===-Infinity?'@-Infinity':v instanceof Map?{$recordMap:[...v]}:v instanceof Set?{$recordSet:[...v]}:v)}
 static failureCode(error){
  if(error?.name==='QuotaExceededError')return 'STORAGE_QUOTA';
  if(error?.name==='SecurityError'||error?.name==='NotAllowedError')return 'STORAGE_DENIED';
  if(error?.message==='Write verification failed')return 'STORAGE_VERIFY';
  return 'RECORD_DATA';
 }
 static checksum(game){
  const text=this.stringify(game);let hash=2166136261;
  for(let i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619)}
  return (hash>>>0).toString(16).padStart(8,'0');
 }
 decode(raw){
  if(raw===null)return null;
  const r=JSON.parse(raw,(key,v)=>v==='@Infinity'?Infinity:v==='@-Infinity'?-Infinity:v&&typeof v==='object'&&Object.keys(v).length===1&&Array.isArray(v.$recordMap)?new Map(v.$recordMap):v&&typeof v==='object'&&Object.keys(v).length===1&&Array.isArray(v.$recordSet)?new Set(v.$recordSet):v);
  if(!r||![1,2].includes(r.schema)||r.namespace!==this.store.key||!Number.isFinite(r.at)||r.at<=0)throw Error('Invalid record');
  if(r.schema===2&&r.checksum!==XBRecords.checksum(r.game))throw Error('Record checksum mismatch');
  if(!this.valid(r.game))throw Error('Unsupported or damaged record');
  return r;
 }
 read(i){
  const raw=localStorage.getItem(this.key(i));
  return {raw,entry:this.decode(raw)};
 }
 show(){
  if(this.open)return;
  this.prepareOpen?.();
  if(!this.available()){this.toast('今は記録できません。');return}
  this.clearInput();this.mode=this.canSave()?'save':'load';this.message='';
  this.dialog.showModal();this.render();
 }
 close(){if(this.busy)return;this.dialog.close();this.clearInput()}
 button(label,action,parent=this.dialog){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;parent.append(b);return b;
 }
 navigate(e){
  const tabs=[...this.dialog.querySelectorAll('.record-tabs button')];
  if(!tabs.length||this.busy||!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return;
  const rows=[...this.dialog.querySelectorAll('.record-slot'),this.dialog.lastElementChild];
  const focus=document.activeElement,index=rows.indexOf(focus),active=tabs[this.mode==='save'?0:1];
  e.preventDefault();e.stopPropagation();
  if(tabs.includes(focus)||index<0){
   if(e.key==='ArrowDown')rows[0].focus();
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    const tab=tabs[e.key==='ArrowLeft'?0:1];
    if(!tab.disabled){tab.click();this.dialog.querySelector('[aria-pressed="true"]').focus()}
   }
  }else if(e.key==='ArrowUp')(index?rows[index-1]:active).focus();
  else if(e.key==='ArrowDown')rows[Math.min(index+1,rows.length-1)].focus();
 }
 render(){
  const d=this.dialog;d.replaceChildren();
  const h=document.createElement('h2');h.textContent='冒険の記録';d.append(h);
  const bar=document.createElement('div');bar.className='record-tabs';d.append(bar);
  for(const [id,label] of [['save','セーブ'],['load','ロード']]){
   const b=this.button(label,()=>{this.mode=id;this.message='';this.render()},bar);
   b.disabled=id==='save'&&!this.canSave();b.setAttribute('aria-pressed',String(id===this.mode));
  }
  for(let i=1;i<=3;i++){
   let entry=null,occupied=false,problem='';
   try{
    const raw=localStorage.getItem(this.key(i));occupied=raw!==null;
    try{entry=this.decode(raw)}catch{problem='形式が対応していないか、記録が壊れています。'}
   }catch{problem='保存領域を読み込めません。';occupied=true}
   const file=this.button('',()=>this.select(i,occupied),d);file.className='record-slot';
   file.disabled=this.busy;
   if(this.mode==='load'&&!entry){file.setAttribute('aria-disabled','true');file.onclick=()=>{}}
   const heading=document.createElement('strong');heading.textContent='FILE 0'+i;file.append(heading);
   const summary=document.createElement('span');
   summary.textContent=entry?this.regionName(entry.game.state.region)+'　 CLEAR '+['A','B','C','D','E','G'].filter(id=>entry.game.value.completed[id]===true).length:problem||'記録なし';file.append(summary);
   if(entry){const date=document.createElement('small');date.textContent=new Date(entry.at).toLocaleString('ja-JP');file.append(date)}
  }
  const msg=document.createElement('p');msg.setAttribute('role','status');msg.textContent=this.message;d.append(msg);
  this.button('戻る',()=>this.close()).disabled=!!this.busy;
  bar.querySelector('[aria-pressed="true"]').focus();
 }
 select(i,occupied){
  if(this.busy)return;
  if(this.mode==='save'&&!occupied){this.perform(i);return}
  const d=this.dialog;d.replaceChildren();const p=document.createElement('p');
  p.textContent=this.mode==='save'?'この記録に上書きしますか？':'この記録を読み込みますか？ 保存していない進行状況は失われます。';d.append(p);
  this.button('はい',()=>this.perform(i));this.button('いいえ',()=>this.render());
 }
 async perform(i){
  if(this.busy)return;
  this.busy=true;
  this.dialog.querySelectorAll('button').forEach(b=>b.disabled=true);
  const loading=this.mode==='load'?window.XBLoading:null;
  const loadingToken=loading?.begin('記録を読み込み中');
  if(loading)this.dialog.style.visibility='hidden';
  try{
   const key=this.key(i);
   if(this.mode==='save'){
    if(!this.canSave())throw Error('Unstable state');
    const previous=localStorage.getItem(key),game=this.capture();
    const raw=XBRecords.stringify({schema:2,namespace:this.store.key,at:Date.now(),game,checksum:XBRecords.checksum(game)});
    this.decode(raw);
    // A failed setItem leaves the previous value intact. Verify through the
    // same reader the slot list and Load action use before reporting success.
    localStorage.setItem(key,raw);
    try{
     const saved=this.read(i);
     if(saved.raw!==raw||!saved.entry)throw Error('Write verification failed');
    }catch(error){
     if(previous===null)localStorage.removeItem(key);else localStorage.setItem(key,previous);
     throw error;
    }
    this.message='記録しました。';
   }else{
    const {entry}=this.read(i);
    if(!entry)throw Error('Empty slot');
    window.XBMobileUI?.startFullscreen(true);
    await this.restore(entry.game);
    this.busy=false;this.close();return;
   }
  }catch(error){
   const loadError=this.mode==='load'&&error?.xbLoad?window.XBLoading.report(error):null;
   this.message=this.mode==='save'?'記録できませんでした。['+XBRecords.failureCode(error)+']':'この記録を読み込めませんでした。現在の進行状況は保持されています。'+(loadError?' ['+loadError.code+']':'');
  }finally{if(loading){loading.finish(loadingToken);this.dialog.style.visibility=''}this.busy=false}
  this.render();
 }
};
