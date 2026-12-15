/* One final-exit presentation, using the approved D timings without world-coordinate reuse. */
window.XBGateCamera={
 rise(camera){camera.shake({id:'gate-rise',seconds:.65,strength:6,frequency:11,direction:'both',decay:.85})},
 steps({camera:c,config:p,focus,duration,cue,start,update,open}){
 return [c.softFocus(focus,p.zoom,p.panSeconds,{label:'exit-gate-focus',onStart:()=>{c.light={...focus,radius:p.lightRadius,clarity:p.lightClarity}}}),
  c.hold(duration,{label:'exit-gate-rise',onStart:()=>{start();XBGateCamera.rise(c)},onUpdate:update,onEnd:()=>{open()}}),
  c.hold(p.holdSeconds,{label:'exit-gate-hold'}),c.softReturn(p.returnSeconds,{label:'exit-gate-return',onStart:()=>{c.light=null}})];
}};
