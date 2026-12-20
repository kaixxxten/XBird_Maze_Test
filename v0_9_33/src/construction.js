/* F and H share story order but keep separate route and notice records. */
window.XBConstruction=class {
 constructor(api){Object.assign(this,api)}
 get region(){return this.map().id}
 get config(){return this.map().construction}
 get flags(){return this.store.value.worldProgress.playedEvents}
 key(event,region=this.region){return 'construction:'+region+':'+event}
 get complete(){return !!this.flags[this.key('complete')]}
 get second(){
  if(this.complete)return !!this.flags[this.key('second')];
  return !!this.flags[this.key('complete',this.region==='F'?'H':'F')];
 }
 get story(){return this.data.construction[this.second?'second':'first']}
 resume(){this.state().phase='explore';this.clearInput()}
 routeEvent(){
  if(!this.config||this.complete||!this.partyReady())return false;
  const s=this.state(),start=this.map().spawnWorld.y,end=this.config.reach.y+this.config.reach.height/2;
  for(const [index,fraction] of [0,.45,.75].entries()){
   if(s.leader.y>start-(start-end)*fraction||this.flags[this.key('route'+index)])continue;
   const key=this.key('route'+index),region=this.region;
   this.stopActors();
   this.record('construction-route',{region,index,second:this.second});
   this.talk(this.story.route[index],()=>{this.flags[key]=true;this.store.commit();this.resume()});
   return true;
  }
  return false;
 }
 target(){
  if(!this.config)return null;
  const p=this.state().leader;
  if(!this.E.contains(this.config.reach,p.x,p.y))return null;
  return {id:'construction:'+this.region,type:'construction',kind:'object',anchor:{...this.config.sign},priority:80,distance:Math.hypot(p.x-this.config.sign.x,p.y-this.config.sign.y)};
 }
 inspect(){
  if(!this.target())return false;
  if(!this.partyReady()){this.companions.blockExit();return true}
  const story=this.story,second=this.second,region=this.region;
  if(this.complete){this.talk(story.notice,()=>this.resume());return true}
  const s=this.state();
  s.phase='construction-reaction';
  this.clearInput();this.stopActors();
  this.companions.clearIdle();this.companions.wakeSleep();this.companions.endApproach();this.companions.bubbles.clear();
  for(const actor of [s.leader,s.follower])actor.dir=3;
  this.companions.say('bird','？','reaction',Infinity);
  const stillReacting=()=>this.state()===s&&s.phase==='construction-reaction';
  this.later(()=>{if(stillReacting())this.companions.say('ex','？','reaction',Infinity)},350);
  this.later(()=>{
   if(!stillReacting())return;
   this.talk([...story.notice,...story.after],()=>{
    this.flags[this.key('complete',region)]=true;
    if(second)this.flags[this.key('second',region)]=true;
    this.store.commit();
    this.record('construction-complete',{region,second});
    this.resume();
   });
  },second?2350:1350);
  return true;
 }
};
