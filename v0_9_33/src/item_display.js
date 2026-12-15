/* Screen-space item presentation. Never participates in world interaction. */
window.XBItemDisplay=class {
 constructor({renderer,select}){
  Object.assign(this,{renderer,select});this.key=null;this.timer=null;this.cache=new Map();
  const style=document.createElement('style');
  style.textContent='#itemDisplay{position:fixed;z-index:1500;border:1px solid white;background:#101820;box-sizing:border-box;pointer-events:none;opacity:0;transition:opacity .3s ease;display:grid;place-items:center}#itemDisplay canvas{width:82%;height:82%;object-fit:contain;image-rendering:pixelated}';
  document.head.append(style);
 }
 image(key){
  if(this.cache.has(key))return this.cache.get(key);
  const r=this.renderer;let image;
  if(key==='blue'){
   const b=r.mazeG.map().props.find(p=>p.id==='blue').bounds;
   image=document.createElement('canvas');image.width=b.width;image.height=b.height;
   r.imagePatch(image.getContext('2d'),r.images['prop-G-blue'],b);
  }else image=r.images['item-sushi'];
  if(image)this.cache.set(key,image);return image;
 }
 sync(){
  const key=this.select(),image=key&&this.image(key);
  if(!image){this.hide();return}
  clearTimeout(this.timer);this.timer=null;
  if(!this.el){this.el=document.createElement('div');this.el.id='itemDisplay';this.el.setAttribute('aria-hidden','true');document.body.append(this.el)}
  if(this.key!==key){
   this.key=key;const cv=document.createElement('canvas');cv.width=image.width;cv.height=image.height;
   cv.getContext('2d').drawImage(image,0,0);this.el.replaceChildren(cv);
  }
  const stage=document.getElementById('game').getBoundingClientRect();
  const card=document.querySelector('#overlay.dialogue .card')?.getBoundingClientRect();
  const bottom=Math.min(stage.bottom,card?.top??stage.bottom)-12,top=Math.max(0,stage.top)+10;
  const size=Math.max(0,Math.min(144,stage.width*.4,bottom-top));
  Object.assign(this.el.style,{width:size+'px',height:size+'px',left:(stage.left+(stage.width-size)/2)+'px',top:(top+(bottom-top-size)/2)+'px'});
  if(this.el.style.opacity!=='1'){
   this.el.getBoundingClientRect();this.el.style.opacity='1';
  }
 }
 hide(){
  if(!this.el||this.timer)return;
  this.el.style.opacity='0';this.timer=setTimeout(()=>{this.el?.remove();this.el=null;this.key=null;this.timer=null},300);
 }
};
