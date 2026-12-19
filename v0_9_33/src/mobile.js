/* Screen-space controls and dialogue. World movement and collision stay in game.js. */
window.XBMobileUI=(()=>{
 const appleTouch=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const coarsePointer=matchMedia('(pointer:coarse)');
 const touchDevice=()=>appleTouch||coarsePointer.matches;
 const landscape=matchMedia('(orientation:landscape)');
 const rotateNeeded=()=>touchDevice()&&landscape.matches;
 const mobile=()=>innerWidth<=700||coarsePointer.matches;
 let pointer=null,dpad=null,setDirection=()=>{},pages=[],pageText=null;
 let viewportWidth=0,viewportHeight=0,viewportDpr=0,normalChrome=0,compact=false,pageWidth=0,pageHeight=0;
 function syncTouchLayout(){
   const touch=touchDevice(),body=document.body;
   if(body.classList.contains('touch-device')===touch)return false;
   body.classList.toggle('touch-device',touch);
   document.getElementById('fullscreenToggle').hidden=!touch&&!document.documentElement.requestFullscreen;
   return true;
 }
 function updateViewport(){
   const touchChanged=syncTouchLayout();
   const v=window.visualViewport,root=document.documentElement;
   if(v&&Math.abs(v.scale-1)>=.01&&viewportHeight)return null;
   const width=Math.round(v?.width||root.clientWidth||innerWidth);
   const height=Math.floor(v?.height||innerHeight||root.clientHeight);
   if(!width||!height)return null;
   const widthChanged=viewportWidth!==width, heightChanged=viewportHeight!==height;
   const dprChanged=viewportDpr!==devicePixelRatio;
   if(heightChanged)root.style.setProperty('--visual-height',height+'px');
   const portraitTouch=coarsePointer.matches&&!landscape.matches;
   const measureNormal=portraitTouch&&(!compact||widthChanged);
   if(measureNormal){
     if(compact)document.body.classList.remove('compact-touch');
     const chrome=document.querySelector('.shell').clientHeight-document.querySelector('.stage').clientHeight;
     normalChrome=Math.max(0,chrome);
   }
   // The normal chrome is the measured header, controls, footer and safe-area padding.
   // Retain that measurement in compact mode and leave a small margin before switching back.
   const target=Math.min(height*.5,width*.8);
   const next=portraitTouch&&height-normalChrome<target+(compact&&!widthChanged?16:0);
   const modeChanged=compact!==next;
   if(modeChanged||measureNormal&&next)document.body.classList.toggle('compact-touch',next);
   compact=next;viewportWidth=width;viewportHeight=height;viewportDpr=devicePixelRatio;
   return widthChanged||heightChanged||modeChanged||dprChanged||touchChanged?{widthChanged}:null;
 }
 function clearTouch(){const old=pointer;pointer=null;if(old!==null&&dpad?.hasPointerCapture?.(old))try{dpad.releasePointerCapture(old)}catch{}setDirection(null);document.querySelectorAll('[data-dir]').forEach(b=>b.classList.remove('active'))}
 function pseudo(on){
  document.body.classList.toggle('pseudo-fullscreen',on);
  document.getElementById('fullscreenToggle').setAttribute('aria-pressed',String(on));
  dispatchEvent(new Event('resize'));
 }
 function startFullscreen(fromRecord=false){
  if(appleTouch){if(!fromRecord)pseudo(true);return}
  if(/Android/i.test(navigator.userAgent)&&!document.fullscreenElement){
   try{document.documentElement.requestFullscreen?.().catch(()=>{})}catch{}
  }
 }
 function directionAt(e){const b=dpad.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)return null;const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-dir]');if(hit)return hit.dataset.dir;const x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;return Math.abs(x)>Math.abs(y)?x>0?'right':'left':y>0?'down':'up'}
 function install(direction,activity){setDirection=direction;dpad=document.querySelector('.dpad');
  const apply=e=>{const dir=directionAt(e);setDirection(dir);document.querySelectorAll('[data-dir]').forEach(b=>b.classList.toggle('active',b.dataset.dir===dir))};
  dpad.addEventListener('pointerdown',e=>{if(pointer!==null)return;e.preventDefault();activity();pointer=e.pointerId;try{dpad.setPointerCapture(e.pointerId)}catch{}apply(e)});
  dpad.addEventListener('pointermove',e=>{if(e.pointerId===pointer){e.preventDefault();apply(e)}});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])dpad.addEventListener(event,e=>{if(e.pointerId===pointer)clearTouch()});
  for(const el of [dpad,document.getElementById('touchAction'),document.getElementById('game')])for(const event of ['contextmenu','selectstart','dragstart'])el.addEventListener(event,e=>e.preventDefault());
  const toggle=document.getElementById('fullscreenToggle');
  toggle.hidden=!touchDevice()&&!document.documentElement.requestFullscreen;
  toggle.onclick=async()=>{
   const simulated=document.body.classList.contains('pseudo-fullscreen');
   if(appleTouch||simulated||!document.documentElement.requestFullscreen){pseudo(!simulated);return}
   try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
   }catch{if(touchDevice()&&!document.fullscreenElement)pseudo(true)}
  };
  syncTouchLayout();
  if(appleTouch){
   const editable=target=>target?.closest?.('input,textarea,[contenteditable="true"]');
   const shell=document.querySelector('.shell');
   for(const event of ['selectstart','contextmenu','dragstart']){
    shell.addEventListener(event,e=>{if(!editable(e.target))e.preventDefault()});
   }
   const playSurface=document.getElementById('game');
   for(const target of [playSurface,dpad]){
    target.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
   }
   for(const target of [playSurface,dpad,document.getElementById('touchAction')]){
    for(const event of ['gesturestart','gesturechange','dblclick']){
     target.addEventListener(event,e=>e.preventDefault(),{passive:false});
    }
    target.addEventListener('wheel',e=>{if(e.ctrlKey)e.preventDefault()},{passive:false});
   }
  }
  const notice=document.createElement('div');notice.className='rotate-notice';
  notice.textContent='端末を縦向きにしてプレイしてください。';document.body.append(notice);
  const rotate=()=>{notice.hidden=!rotateNeeded();clearTouch();document.querySelector('.shell').inert=rotateNeeded()};
  landscape.addEventListener('change',rotate);
  coarsePointer.addEventListener('change',()=>{rotate();dispatchEvent(new Event('resize'))});
  rotate();

 }
 function paginate(text,node){
  // Read the active CSS layout, independently of camera and intro preferences.
  node.style.removeProperty('font-size');
  const touch=getComputedStyle(node).getPropertyValue('--touch-dialogue').trim()==='1';
  // Item receipts used a blank paragraph between their two lines.
  text=text.replace(/\r?\n(?:[ \t]*\r?\n)+/g,'\n');
  const chars=Array.from(text),out=[];if(touch)node.style.fontSize='14px';node.textContent=text;if(node.scrollHeight>node.clientHeight){node.style.fontSize='13px'}
  let offset=0;while(offset<chars.length){let lo=1,hi=chars.length-offset,fit=0;while(lo<=hi){const mid=(lo+hi)>>1;node.textContent=chars.slice(offset,offset+mid).join('');if(node.scrollHeight<=node.clientHeight+1){fit=mid;lo=mid+1}else hi=mid-1}fit=Math.max(1,fit);let end=offset+fit;
   // Keep Japanese closing punctuation with the preceding phrase where possible.
   if(end<chars.length&&/[、。！？）」』】]/u.test(chars[end])&&fit>1)end--;
   if(end<chars.length&&/[（「『【]/u.test(chars[end-1])&&end>offset+1)end--;
   out.push(chars.slice(offset,end).join(''));offset=end;
  }return out.length?out:[''];
 }
 function label(){const b=document.getElementById('next');if(b)b.textContent=pages.length?'続き ▸':'次へ ▸'}
 function showDialogue(text){
  pageText=document.querySelector('#overlay.dialogue .dialogue-text');
  if(!pageText)return;
  const card=pageText.closest('.card');
  card.classList.remove('fit-coop-dialogue');
  pages=paginate(text,pageText);
  if(document.body.dataset.region==='C'&&pages.length===1)card.classList.add('fit-coop-dialogue');
  pageText.textContent=pages.shift();
  pageWidth=pageText.clientWidth;pageHeight=pageText.clientHeight;
  window.XBTextAudio?.start(pageText,pageText.textContent);label()
 }
 function advanceDialogue(){if(window.XBTextAudio?.finish())return true;if(!pageText?.isConnected||!pages.length)return false;pageText.textContent=pages.shift();window.XBTextAudio?.start(pageText,pageText.textContent);label();return true}
 function reflowDialogue(){
  if(pageText?.isConnected&&(pageWidth!==pageText.clientWidth||pageHeight!==pageText.clientHeight)){
   showDialogue((pageText.dataset.fullText||pageText.textContent)+pages.join(''));
  }
 }
 addEventListener('blur',clearTouch);addEventListener('pagehide',clearTouch);
 return {mobile,rotateNeeded,install,clearTouch,startFullscreen,updateViewport,reflowDialogue,showDialogue,advanceDialogue,paginate};
})();
