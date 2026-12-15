/* Static-site playtest gate, not a security boundary. No game progress stores the unlock. */
(()=>{
 const full=window.XB_FULL_PREVIEW===true;
 const sessionKey='XBird_Maze.online.dev.session.v1';let developer=false;
 try{developer=!full&&sessionStorage.getItem(sessionKey)==='1'}catch{}
 const publicIds=new Set(['rescue10','allBehaviors','wake5','exWrong3','unmaskedClear','intuitionExit','aSushiComplete','memoryPerfect']);
 const mode=window.XBOnline={developer,full,limited:!full&&!developer,paused:false,allowed:id=>full||developer||['HUB','A','B','C'].includes(id),
 configure(d){
  d.manifest.release='0.9.38-online6';d.manifest.edition=full?'friends-full':developer?'online-developer':'friends';
  d.achievements.storageKey=full?'XBird_Maze.friends.full.preview.progress.v1':developer?'XBird_Maze.online.full-test.progress.v1':'XBird_Maze.friends.ABC.progress.v1';
  d.camera.storageKey+=full?'.friends-full':developer?'.online-dev':'.friends';d.sounds.storageKey+=full?'.friends-full':developer?'.online-dev':'.friends';
  if(mode.limited){
   d.achievements.achievements=d.achievements.achievements.filter(a=>publicIds.has(a.id));
   d.exploration.regionIds=['A','B','C'];d.exploration.phaseOneRegionIds=['A','B','C'];d.exploration.secondWaveRegionIds=[];
   d.exploration.requiredClearCount=d.exploration.totalRegions=3;d.exploration.finalExit.enabled=false;
   d.exploration.tasks.clear='A・B・C をクリア';d.exploration.tracker.compactLabels.clear='A・B・C CLEAR';
   d.progressDialogue.stages=d.progressDialogue.stages.filter(s=>s.minimumClears<3&&(s.requiresRegions||[]).every(mode.allowed));
   d.regions.HUB.portals=d.regions.HUB.portals.filter(p=>mode.allowed(p.id));
  }
  return d;
 },ready(){
  if(full)return;
  if(developer){const b=document.createElement('button');b.id='onlineDeveloperMenu';b.textContent='開発者メニュー';b.onclick=()=>mode.api.menu();document.querySelector('.header-actions').append(b);setInterval(()=>{const s=window.XBird?.getState();b.hidden=s?.region!=='HUB'||!['title','explore'].includes(s?.phase)},300);try{if(sessionStorage.getItem(sessionKey+'.menu')){sessionStorage.removeItem(sessionKey+'.menu');setTimeout(()=>mode.api.menu(),0)}}catch{}}
  let count=0,last=0;
  document.addEventListener('click',e=>{if(developer||!e.target.closest('.title-card h2'))return;const now=performance.now();count=now-last<1500?count+1:1;last=now;if(count>=5){count=0;password()}});
  const observer=new MutationObserver(()=>{if(developer)return;const sub=document.querySelector('.title-card .subtitle');if(sub&&!sub.dataset.limited){sub.dataset.limited='1';sub.textContent='ふたりで地下迷宮を探索しよう。大広間と迷宮 A・B・C を遊べます。'}const ver=document.querySelector('.title-card .title-note');if(ver&&!ver.dataset.limited){ver.dataset.limited='1';ver.append(document.createTextNode(' / 限定テスト版'))}});
  observer.observe(document.getElementById('overlay'),{subtree:true,childList:true});
 },menu(){
  if(!developer)return;const d=dialog('開発者メニュー');
  const actions=[['通常プレイ',()=>dismiss(d)],['A～D クリア済みにする',()=>confirmAction(d,'A～D をクリア済みにしますか？','ad')],['全迷宮クリア済みにする',()=>confirmAction(d,'全迷宮をクリア済みにしますか？','all')],['クリア状況をリセット',()=>confirmAction(d,'クリア状況をリセットしますか？','reset')],['閉じる',()=>dismiss(d)]];
  for(const [label,fn]of actions)button(d,label,fn);
 }};
 function dialog(title){mode.paused=true;const d=document.createElement('dialog');d.className='records-dialog';const h=document.createElement('h2');h.textContent=title;d.append(h);d.oncancel=e=>{e.preventDefault();dismiss(d)};document.body.append(d);d.showModal();return d}
 function button(d,label,fn){const b=document.createElement('button');b.textContent=label;b.type='button';b.onclick=fn;d.append(b);return b}
 function dismiss(d){d.close();d.remove();mode.paused=false;mode.api?.clear?.()}
 function confirmAction(d,text,kind){d.replaceChildren();const p=document.createElement('p');p.textContent=text;d.append(p);button(d,'はい',async()=>{dismiss(d);await mode.api.quick(kind)});button(d,'いいえ',()=>{dismiss(d);mode.menu()})}
 function password(){const d=dialog('パスワードを入力してください。'),input=document.createElement('input');input.type='password';input.inputMode='numeric';input.autocomplete='off';input.pattern='[0-9]*';input.setAttribute('aria-label','パスワード');d.append(input);const msg=document.createElement('p');msg.setAttribute('role','status');d.append(msg);
  button(d,'決定',()=>{if(input.value!=='14287197'){msg.textContent='パスワードが違います。';input.value='';return}
   try{sessionStorage.setItem(sessionKey,'1');sessionStorage.setItem(sessionKey+'.menu','1')}catch{msg.textContent='このブラウザではセッションを保存できません。';return}
   d.replaceChildren();const p=document.createElement('p');p.textContent='開発者モードが有効になりました。';d.append(p);button(d,'開発者メニュー',()=>location.reload());
  });button(d,'キャンセル',()=>dismiss(d));input.focus();input.onkeydown=e=>{if(e.key==='Enter')d.querySelector('button').click()};
 }
})();
