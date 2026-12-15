/* Visual-only screen-space mask. No explored-area storage, events or navigation. */
window.XBFog=class {
 constructor(data,renderer){this.data=data;this.renderer=renderer;this.overrides=new Map();this.surface=document.createElement('canvas');this.ctx=this.surface.getContext('2d')}
 settings(id=this.renderer.map.id){const region=this.data.fog.regions[id]||{enabled:false},profile=this.data.fog.profiles[region.profile]||{};return {...profile,...region,...this.dynamicSettings?.(id),enabled:id!=='HUB'&&(this.overrides.get(id)??region.enabled)===true}}
 setEnabled(value,id=this.renderer.map.id){if(id==='HUB')return false;this.overrides.set(id,!!value);return this.settings(id).enabled}
 lamps(){const m=this.renderer.map,scene=this.data.interactionObjects.scenes[m.id]||{},loaded=!scene.lampImageLayer||!!this.renderer.images['scenery-'+m.id+'-'+scene.lampImageLayer];return [...(loaded?scene.lamps||[]:[]),...(scene.useSceneLamps!==false?(m.lamps||[]).map(p=>window.XBEngine.center(p,m)):[])].filter(p=>!this.renderer.cooperation?.active()||this.renderer.cooperation.visibleLamp(p))}
 draw(state){const r=this.renderer,cfg=this.settings(),cv=r.canvas;if(!cfg.enabled)return;const surface=this.surface,c=this.ctx;if(surface.width!==cv.width||surface.height!==cv.height){surface.width=cv.width;surface.height=cv.height}c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);c.globalCompositeOperation='source-over';c.fillStyle=cfg.color||this.data.fog.color;c.globalAlpha=Math.max(0,Math.min(1,cfg.opacity));c.fillRect(0,0,cv.width,cv.height);c.globalAlpha=1;c.globalCompositeOperation='destination-out';
  const hole=(x,y,rx,ry,edge,strength=1)=>{if(!r.visible({x:x-rx,y:y-ry,width:rx*2,height:ry*2}))return;c.save();c.translate((x-r.camera.x)*r.viewScale,(y-r.camera.y)*r.viewScale);c.scale(rx*r.viewScale,ry*r.viewScale);const gradient=c.createRadialGradient(0,0,0,0,0,1),inner=Math.max(0,Math.min(.98,1-edge/Math.min(rx,ry)));gradient.addColorStop(0,'rgba(0,0,0,'+strength+')');gradient.addColorStop(inner,'rgba(0,0,0,'+strength+')');gradient.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gradient;c.fillRect(-1,-1,2,2);c.restore()};
  const actor=state.leader,a=r.actorMetrics(actor),body=a.height/r.viewScale,minimum=(state.partyMode==='solo'?0:r.followDistance(r.map))+body+cfg.edge;
  if(cfg.partyOnly){
   for(const a of [state.leader,state.follower]){
    const spot=r.map.id==='E'?{x:a.x,y:a.y-r.actorMetrics(a).height/r.viewScale*.45}:r.mazeG.light(a);hole(spot.x,spot.y,cfg.radiusX,cfg.radiusY,cfg.edge);
   }
  }else hole(actor.x,actor.y-body*.45,Math.max(cfg.radiusX,minimum)*(cfg.actorRadiusScale??1),Math.max(cfg.radiusY,minimum)*(cfg.actorRadiusScale??1),cfg.edge*(cfg.actorRadiusScale??1),cfg.actorClarity??1);
  const light=r.cameraDirector?.light;if(light){const p=light.follow?r.cameraDirector.center:light;if(cfg.partyOnly){const radius=r.map.id==='E'?(light.radius||226):226;hole(p.x,p.y,radius,radius,Math.min(100,radius*.32))}else hole(p.x,p.y,light.radius,light.radius,light.edge||100,light.clarity??.8)}
  if(!cfg.partyOnly)for(const lamp of this.lamps()){const strength=r.dungeon?.blueLightStrength(lamp)??1;if(strength<=0)continue;const blue=lamp.color==='blue';hole(lamp.x,lamp.y,blue?(cfg.blueLampRadius||cfg.lampRadius):cfg.lampRadius,blue?(cfg.blueLampRadius||cfg.lampRadius):cfg.lampRadius,blue?(cfg.blueLampEdge||cfg.lampEdge):cfg.lampEdge,(blue?(cfg.blueLampClarity||cfg.lampClarity):cfg.lampClarity)*strength)}
  for(const light of r.cooperation?.memoryLights()||[])hole(light.x,light.y,light.radius,light.radius,light.radius*.55,light.clarity);
  c.globalCompositeOperation='source-over';const target=r.ctx;target.save();target.setTransform(1,0,0,1,0,0);target.drawImage(surface,0,0);target.restore();
 }
};
