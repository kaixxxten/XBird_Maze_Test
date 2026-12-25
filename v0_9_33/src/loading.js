/* Work stages report completed work, never infer error type from a percentage. */
window.XBLoading=(()=>{
 const box=document.getElementById('loadingScreen'),bar=document.getElementById('loadingProgress'),percent=document.getElementById('loadingPercent'),detail=document.getElementById('loadingDetail'),diagnostic=document.getElementById('loadingDiagnostic'),button=document.getElementById('loadingRetry');
 let value=0,token=0,failed=false,history=[],booting=true,deadline=null,retrying=false;
 const codes=new Set(['CONFIG_ERROR','CONFIG_TIMEOUT','ASSET_ERROR','ASSET_TIMEOUT','DECODE_ERROR','INIT_ERROR']);
 const stages=new Set(['fetch','http','body','parse','validate','decode','prepare-map','prepare-display','prepare-blue','scene-init','boot','watchdog','manifest']);
 function safe(resource){return typeof resource==='string'&&/^(?:assets|data|src)\/[A-Za-z0-9_./-]+$/.test(resource)&&!resource.split('/').includes('..')?resource:null}
 function error(code,info={}){
  const d={code:codes.has(code)?code:'INIT_ERROR',region:/^(?:[A-H]|HUB|GLOBAL)$/.test(info.region||'')?info.region:'GLOBAL',resource:safe(info.resource),stage:stages.has(info.stage)?info.stage:'boot',http:Number.isInteger(info.http)&&info.http>=100&&info.http<=599?info.http:null,attempt:Number.isInteger(info.attempt)?info.attempt:null};
  const e=new Error(d.code);e.xbLoad=Object.freeze(d);return e;
 }
 function normalize(e,info={}){return e?.xbLoad?error(e.xbLoad.code,e.xbLoad):error(info.code||'INIT_ERROR',info)}
 function report(e,info={}){const d=normalize(e,info).xbLoad;console.warn('[XB_LOAD]',d);return d}
 function armDeadline(){clearTimeout(deadline);if(booting&&!failed&&!document.hidden)deadline=setTimeout(()=>{if(booting&&!failed&&!document.hidden)fail(error('INIT_ERROR',{stage:'watchdog'}),()=>location.reload())},150000)}
 const bootError=()=>{if(booting&&!failed)fail(error('INIT_ERROR',{stage:'boot'}),()=>location.reload())};
 addEventListener('error',bootError);addEventListener('unhandledrejection',bootError);
 document.addEventListener('visibilitychange',armDeadline);
 const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 function progress(n,text){if(failed)return;value=Math.max(value,Math.min(100,n));percent.textContent='';bar.parentElement.hidden=true;bar.style.width=value+'%';box.querySelector('[role="progressbar"]').setAttribute('aria-valuenow',String(Math.floor(value)));if(text)detail.textContent=text;history.push({at:performance.now(),percent:value,detail:detail.textContent});if(history.length>300)history.shift();armDeadline()}
 // Abort waiting even when a browser primitive does not accept an AbortSignal.
 function until(pending,signal,dispose){
  if(!signal)return pending;
  return new Promise((resolve,reject)=>{
   const abort=()=>reject(signal.reason);
   if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true});
   Promise.resolve(pending).then(value=>{
    signal.removeEventListener('abort',abort);
    if(signal.aborted)dispose?.(value);else resolve(value);
   },error=>{signal.removeEventListener('abort',abort);reject(error)});
  });
 }
 async function monitor(task,controller,failure){
  const {signal}=controller;let timer;
  const ping=()=>{
   clearTimeout(timer);
   if(!signal.aborted&&!document.hidden)timer=setTimeout(()=>controller.abort(failure()),150000);
  };
  document.addEventListener('visibilitychange',ping);
  try{ping();return await until(Promise.resolve().then(()=>{if(signal.aborted)throw signal.reason;return task(ping)}),signal)}
  finally{clearTimeout(timer);document.removeEventListener('visibilitychange',ping)}
 }
 function begin(text='設定を読み込み中'){token++;value=0;failed=false;retrying=false;box.hidden=false;box.classList.remove('loaded');button.hidden=true;button.disabled=false;button.onclick=null;if(diagnostic){diagnostic.hidden=true;diagnostic.textContent=''}box.setAttribute('aria-busy','true');progress(0,text);return token}
 async function finish(expected=token){if(expected!==token)return;booting=false;clearTimeout(deadline);const mine=token;progress(100,'準備完了');box.setAttribute('aria-busy','false');await paint();if(mine!==token||failed)return;box.classList.add('loaded');setTimeout(()=>{if(mine===token&&!failed)box.hidden=true},220)}
 function fail(cause,retry=null){
  failed=true;clearTimeout(deadline);const mine=token,d=report(cause);box.hidden=false;box.classList.remove('loaded');detail.textContent='['+d.code+'] 読み込みに失敗しました。';box.setAttribute('aria-busy','false');
  if(diagnostic){diagnostic.hidden=false;diagnostic.textContent=[d.region,d.resource?.split('/').pop(),d.stage,d.http?'HTTP '+d.http:null,d.attempt?'試行 '+d.attempt:null].filter(Boolean).join(' / ')}
  retrying=false;button.hidden=!retry;button.disabled=!retry;
  button.onclick=()=>{if(!retry||retrying||mine!==token||!failed)return;retrying=true;button.disabled=true;button.hidden=true;button.onclick=null;Promise.resolve().then(retry).catch(e=>fail(normalize(e),()=>location.reload()))};
 }
 async function retry(task,label='読み込み中…'){for(;;){try{return await task()}catch(e){await new Promise(resolve=>fail(e,resolve));begin(label)}}}
 begin();return {begin,progress,finish,fail,paint,retry,monitor,until,error,normalize,report,snapshot:()=>({percent:value,visible:!box.hidden,history:history.slice()})};
})();
