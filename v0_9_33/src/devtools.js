/* Explicit opt-in only. Uses a separate storage key from normal play. */
window.XBDevelopment={install({runtimeStep,setPaused,dungeon,cooperation,data:D,companions:c,treasures,persistent,renderer,progressView,featurePanel,state,applyLeader,update,updateLeaderControl,toast,changeScene}){
 const $=id=>document.getElementById(id),names=Object.fromEntries(Object.entries(D.companions.behaviors).map(([id,v])=>[id,v.label]));
 const states={announcing:'出発前の会話',traveling:'目的地へ移動中',observing:'観察中',sleeping:'睡眠中',pausing:'周囲を見ている',waiting:'待機中',blocked:'経路を再確認',reuniting:'合流の会話',returning:'バードへ戻る',proximity:'バードの見える範囲へ接近中（離隊継続）','chain-wait':'次の行動を考えている'};
 $('developer').hidden=false;document.querySelector('.version').textContent='DEVELOPMENT v'+D.manifest.version;document.title+='【開発テスト】';
 function testBehavior(kind){
  if(dungeon.suspendsCompanions()||cooperation.suspendsCompanions())return {ok:false,reason:'Dの救出・劇情イベント中は自由行動をテストできません。'};
  $('closeFeatures')?.click();
  if(state().phase==='title')changeScene(state().region);
  if(state().phase!=='explore')return {ok:false,reason:'先に会話・イベントを終えてください。'};
  if(state().step)update(Math.max(0,state().step.duration-state().step.elapsed)+1e-7);
  if(state().phase!=='explore')return {ok:false,reason:'先に会話・イベントを終えてください。'};
  if(c.detached)c.cancelTest();
  if(state().leader.id!=='bird')applyLeader('bird','development');
  if(!renderer.debug)$('debug').click();
  c.wakeSleep();c.endApproach();const result=c.depart(kind,{testing:true,skipWarning:true});renderer.draw(state(),performance.now());c.layout();updateLeaderControl();return result;
 }
 $('developer').textContent='行動テスト';
 $('developer').onclick=()=>{
  if(!featurePanel('<p class="label">DEVELOPMENT · 専用テスト記録</p><h2 class="achievement-title">エクス・行動テスト</h2><div class="behavior-test-grid">'+Object.keys(names).filter(id=>id!=='follow').map(id=>'<button data-test-behavior="'+id+'">'+names[id]+'</button>').join('')+' </div><pre id="devBehaviorStatus" class="behavior-status"></pre><p class="small">通常プレイの実績・探索記録には影響しません。</p><div class="dev-settings"><label><input id="devFog" type="checkbox" '+(renderer.fog.settings().enabled?'checked':'')+'> 黒霧 ON / OFF（現在の迷宮・表示のみ）</label><label><input id="devFast" type="checkbox" '+(c.test.fast?'checked':'')+'> 待機時間を短縮（初回1秒／間隔2–3秒／離隊3秒）</label><label><input id="devAlways" type="checkbox" '+(c.test.always?'checked':'')+'> 通常追従を除いて行動を抽選</label><label>場面 <select id="devScene"><option>HUB</option><option>A</option><option>B</option><option>C</option><option>D</option></select></label><button id="devSceneGo">テスト場面へ移動</button><label>睡眠位置 <select id="devSleepVariant"><option value="">ランダム</option><option value="corner">角</option><option value="behind">バードの後ろ</option><option value="route">探索途中</option></select></label><label>行動 <select id="devBehavior"><option value="">通常の確率</option>'+Object.keys(D.companions.behaviors).map(id=>'<option value="'+id+'" '+(c.test.behavior===id?'selected':'')+'>'+names[id]+'</option>').join('')+'</select></label><button id="devDepart">バード先頭で離隊テスト</button><label>実績 <select id="devAchievement">'+D.achievements.achievements.filter(a=>a.enabled).map(a=>'<option value="'+a.id+'">'+a.name+'</option>').join('')+'</select></label><button id="devUnlock">テスト解除</button><label>探索 <select id="devRegion">'+D.exploration.regionIds.map(id=>'<option>'+id+'</option>').join('')+'</select></label><button id="devComplete">テスト CLEAR</button><button id="devSushi">宝箱取得・収集イベントを1回テスト</button></div>'))return;
  const status=c.snapshot(),d=status.detached;$('devBehaviorStatus').textContent=c.debugText()+'\n\n'+(d?'現在の行動：'+d.label+'\n状態：'+states[d.state]+'\n目標：'+d.object+' ('+Math.round(d.destination.x)+', '+Math.round(d.destination.y)+')\n経路：'+d.plannedPath.length+'点':'現在：'+(status.held?'機関の操作を待機中':'通常の追従'));
  document.querySelectorAll('[data-test-behavior]').forEach(button=>button.onclick=()=>{const result=testBehavior(button.dataset.testBehavior);if(!result.ok)toast(result.reason)});
  $('devFog').disabled=state().region==='HUB';$('devFog').onchange=e=>renderer.fog.setEnabled(e.target.checked);
  $('devSceneGo').onclick=()=>{const id=$('devScene').value;$('closeFeatures').click();changeScene(id)};
  $('devSleepVariant').value=c.test.sleepVariant||'';$('devSleepVariant').onchange=e=>c.test.sleepVariant=e.target.value||null;
  $('devFast').onchange=e=>{c.test.fast=e.target.checked;c.resetIdle()};$('devAlways').onchange=e=>c.test.always=e.target.checked;$('devBehavior').onchange=e=>c.test.behavior=e.target.value||null;
  $('devUnlock').onclick=()=>persistent.grantForTest($('devAchievement').value);$('devComplete').onclick=()=>persistent.complete($('devRegion').value,state().maskOn,{allowPending:true});
  $('devSushi').onclick=()=>{$('closeFeatures').click();if(state().phase==='title')changeScene('A');treasures.testCollect()};
  $('devDepart').onclick=()=>{const kind=$('devBehavior').value||null;const result=testBehavior(kind);if(!result.ok)toast(result.reason)};
 };
 XBird.dev={pause:setPaused,dungeon:{snapshot:()=>dungeon.publicSnapshot(true),answerSpecial:i=>dungeon.answerSpecial(i)},fog:enabled=>renderer.fog.setEnabled(enabled),collectSushi:()=>treasures.testCollect(),settings:c.test,scene:changeScene,depart:testBehavior,hold:value=>c.setHeld(value),grant:id=>persistent.grantForTest(id),complete:id=>persistent.complete(id,state().maskOn,{allowPending:true}),escape:()=>persistent.escape(),resetIdle:()=>c.resetIdle(),advance:seconds=>{
  for(let left=Math.min(Math.max(0,seconds),180);left>1e-8;){const dt=Math.min(left,1/60);if(runtimeStep){if(runtimeStep(dt)===false)break}else update(dt);if(!dungeon.suspendsCompanions()&&!cooperation.suspendsCompanions()&&!renderer.cameraDirector?.active&&!(renderer.map.id==='E'&&renderer.mazeE?.warp?.npc))c.tick(dt,false);treasures.tick(dt,dungeon.suspendsCompanions()||!!renderer.cameraDirector?.active);dungeon.postFrame(dt);cooperation.postFrame(dt);left-=dt}
  renderer.draw(state(),0);c.layout();progressView.markers();updateLeaderControl();
 }};
}};
