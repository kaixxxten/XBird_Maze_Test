/* Static-site playtest gate, not a security boundary. No game progress stores the unlock. */
(()=>{
 const full=window.XB_FULL_PREVIEW===true;
 const publicIds=new Set(['rescue10','allBehaviors','wake5','exWrong3','unmaskedClear','intuitionExit','aSushiComplete','memoryPerfect']);
 const mode=window.XBOnline={full,limited:!full,allowed:id=>full||['HUB','A','B','C','E'].includes(id),
 configure(d){
  d.manifest.release='0.9.64-online21';d.manifest.edition=full?'friends-full':'friends';
  d.achievements.storageKey=full?'XBird_Maze.friends.full.preview.progress.v1':'XBird_Maze.friends.ABC.progress.v1';
  d.camera.storageKey+=full?'.friends-full':'.friends';d.sounds.storageKey+=full?'.friends-full':'.friends';
  if(mode.limited){
   d.achievements.achievements=d.achievements.achievements.filter(a=>publicIds.has(a.id));
   d.exploration.regionIds=['A','B','C','E'];d.exploration.displayRegionIds=d.exploration.phaseOneRegionIds=['A','B','E'];d.exploration.secondWaveRegionIds=[];
   d.exploration.requiredClearCount=d.exploration.totalRegions=3;d.exploration.finalExit.enabled=false;
   d.exploration.tasks.clear='A・B・C をクリア';d.exploration.tracker.compactLabels.clear='A・B・C CLEAR';
   d.progressDialogue.stages=d.progressDialogue.stages.filter(s=>s.minimumClears<3&&(s.requiresRegions||[]).every(mode.allowed));
   d.regions.HUB.portals=d.regions.HUB.portals.filter(p=>['A','B','C'].includes(p.id));
  }
  return d;
 },ready(){
  if(full)return;
  const observer=new MutationObserver(()=>{const sub=document.querySelector('.title-card .subtitle');if(sub&&!sub.dataset.limited){sub.dataset.limited='1';sub.textContent='ふたりで地下迷宮を探索しよう。大広間と迷宮 A・B・C を遊べます。'}const ver=document.querySelector('.title-card .title-note');if(ver&&!ver.dataset.limited){ver.dataset.limited='1';ver.append(document.createTextNode(' / 限定テスト版'))}});
  observer.observe(document.getElementById('overlay'),{subtree:true,childList:true});
 }};
})();
