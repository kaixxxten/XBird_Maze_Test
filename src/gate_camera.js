/* One final-exit presentation, using the approved D timings without world-coordinate reuse. */
window.XBGateCamera={steps({camera:c,config:p,focus,duration,cue,start,update,open}){
 return [c.softFocus(focus,p.zoom,p.panSeconds,{label:'exit-gate-focus',onStart:()=>{c.light={...focus,radius:p.lightRadius,clarity:p.lightClarity}}}),
  c.hold(duration,{label:'exit-gate-rise',onStart:()=>{cue('mechanism');start();c.shake({...p.shake,id:'exit-rise',seconds:duration})},onUpdate:update,onEnd:()=>{c.stopShake('exit-rise');open()}}),
  c.hold(p.holdSeconds,{label:'exit-gate-hold'}),c.softReturn(p.returnSeconds,{label:'exit-gate-return',onStart:()=>{c.light=null}})];
}};
