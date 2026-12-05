import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export type CityPickupKind = 'pistol' | 'health' | 'star' | 'money';
export type CityPickupSeed = {x:number; y:number; z:number; kind:Exclude<CityPickupKind,'money'>};
type Options = {
 seeds:CityPickupSeed[];
 ground:(x:number,z:number,y:number)=>number;
 clear:(x:number,z:number,y:number)=>boolean;
 /** Return false when this item would have no effect (for example, full health). */
 collect:(kind:CityPickupKind,amount:number)=>boolean;
};
type Pickup = {
 root:T.Group; icon:T.Group; halo:T.Mesh; kind:CityPickupKind; amount:number;
 x:number; y:number; z:number; phase:number; active:boolean; readyAt:number; expiresAt:number; cell?:string; seen:number;
};

const COLORS:Record<CityPickupKind,number>={pistol:0x78c9ff,health:0xff5598,star:0xffd34a,money:0x6af297};
const STATIC_RESPAWN=60, MONEY_LIFETIME=75, MONEY_POOL_SIZE=48, PICKUP_RADIUS=1.35;
const CELL_SIZE=64, VIEW_RADIUS=180, VIEW_RADIUS_SQUARED=VIEW_RADIUS*VIEW_RADIUS;
const EMPTY_PICKUPS:readonly Pickup[]=[];

/** Ground pickups have no physics bodies or point lights. All copies share GPU resources. */
export function createCityPickups(options:Options){
 const root=new T.Group();root.name='City_collectible_pickups';
 const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>();
 const geometry=<G extends T.BufferGeometry>(g:G)=>{geometries.add(g);return g;};
 const material=<M extends T.Material>(m:M)=>{materials.add(m);return m;};
 const metal=material(new T.MeshStandardMaterial({color:0xa6b2c0,metalness:.72,roughness:.26}));
 const dark=material(new T.MeshStandardMaterial({color:0x253246,metalness:.3,roughness:.48}));
 const pink=material(new T.MeshStandardMaterial({color:COLORS.health,emissive:0xb51f5b,emissiveIntensity:.45,metalness:.16,roughness:.25}));
 const gold=material(new T.MeshStandardMaterial({color:COLORS.star,emissive:0xa66d0a,emissiveIntensity:.45,metalness:.6,roughness:.22}));
 const green=material(new T.MeshStandardMaterial({color:0x27935d,emissive:0x145932,emissiveIntensity:.32,roughness:.55}));
 const print=material(new T.MeshStandardMaterial({color:0xe2ffbf,emissive:0x5f9c3a,emissiveIntensity:.35,roughness:.5}));
 const box=geometry(new T.BoxGeometry(1,1,1));
 const mesh=(parent:T.Group,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0,sx=1,sy=1,sz=1)=>{
  const object=new T.Mesh(g,m);object.position.set(x,y,z);object.scale.set(sx,sy,sz);parent.add(object);return object;
 };
 const pistol=new T.Group();pistol.name='Floating_pistol_icon';
 mesh(pistol,box,metal,.04,.15,0,.58,.12,.12);
 mesh(pistol,box,dark,-.02,.07,0,.43,.075,.115);
 mesh(pistol,box,dark,-.15,-.075,0,.12,.27,.115).rotation.z=-.18;
 mesh(pistol,box,metal,-.15,-.205,0,.135,.025,.125).rotation.z=-.18;
 mesh(pistol,geometry(new T.TorusGeometry(.066,.012,5,12,Math.PI*1.7)),dark,-.01,.005,0).rotation.z=.45;
 mesh(pistol,box,dark,.21,.227,0,.03,.038,.035);
 mesh(pistol,geometry(new T.CylinderGeometry(.042,.042,.015,12)),dark,.339,.15,0).rotation.z=Math.PI/2;
 const heart=new T.Shape();heart.moveTo(0,-.32);
 heart.bezierCurveTo(-.13,-.2,-.35,-.035,-.35,.14);
 heart.bezierCurveTo(-.35,.37,-.09,.4,0,.23);
 heart.bezierCurveTo(.09,.4,.35,.37,.35,.14);
 heart.bezierCurveTo(.35,-.035,.13,-.2,0,-.32);
 const health=new T.Group();health.name='Floating_health_heart';
 const heartGeometry=geometry(new T.ExtrudeGeometry(heart,{depth:.1,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.025,bevelThickness:.025,curveSegments:12}));
 heartGeometry.translate(0,0,-.05);mesh(health,heartGeometry,pink);
 const starShape=new T.Shape();
 for(let i=0;i<10;i++){const angle=Math.PI/2+i*Math.PI/5,r=i%2?.17:.37,x=Math.cos(angle)*r,y=Math.sin(angle)*r;if(i===0)starShape.moveTo(x,y);else starShape.lineTo(x,y);}starShape.closePath();
 const star=new T.Group();star.name='Floating_wanted_clear_star';
 const starGeometry=geometry(new T.ExtrudeGeometry(starShape,{depth:.09,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.018,bevelThickness:.018,curveSegments:1}));
 starGeometry.translate(0,0,-.045);mesh(star,starGeometry,gold);
 const money=new T.Group();money.name='Floating_cash_banknotes';
 mesh(money,box,green,.025,-.025,-.035,.65,.32,.018).rotation.z=.1;
 mesh(money,box,green,-.025,.015,-.01,.65,.32,.018).rotation.z=-.09;
 mesh(money,box,green,0,0,.02,.65,.32,.022);
 for(const y of [-.125,.125])mesh(money,box,print,0,y,.035,.58,.012,.005);
 for(const x of [-.285,.285])mesh(money,box,print,x,0,.035,.012,.25,.005);
 const dollarPath=new T.CatmullRomCurve3([
  new T.Vector3(.062,.078,.045),new T.Vector3(.016,.103,.045),new T.Vector3(-.064,.055,.045),
  new T.Vector3(0,0,.045),new T.Vector3(.064,-.053,.045),new T.Vector3(-.016,-.102,.045),new T.Vector3(-.062,-.078,.045)
 ]);
 mesh(money,geometry(new T.TubeGeometry(dollarPath,20,.014,5,false)),print);
 mesh(money,box,print,0,0,.045,.012,.255,.012);
 // These parts never move relative to one another: keep one draw per material
 // instead of drawing all seven gun parts or nine banknote parts separately.
 for(const template of [pistol,money]){
  template.updateMatrixWorld(true);const bins=new Map<T.Material,T.BufferGeometry[]>();
  for(const child of template.children){const part=child as T.Mesh<T.BufferGeometry,T.Material>,transformed=part.geometry.clone().applyMatrix4(part.matrixWorld),flat=transformed.index?transformed.toNonIndexed():transformed;if(flat!==transformed)transformed.dispose();const list=bins.get(part.material)||[];list.push(flat);bins.set(part.material,list);}
  template.clear();for(const [mat,parts] of bins){const merged=mergeGeometries(parts,false);parts.forEach(part=>part.dispose());if(merged)mesh(template,geometry(merged),mat);}
 }
 const templates:Record<CityPickupKind,T.Group>={pistol,health,star,money};
 // A shared radial alpha texture makes a soft ground glow without lighting the city.
 const size=48,pixels=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const radius=Math.hypot((x+.5-size/2)/(size/2),(y+.5-size/2)/(size/2));
  const ring=Math.exp(-Math.pow((radius-.69)/.105,2)),centre=Math.max(0,1-radius)*.2,offset=(y*size+x)*4;
  pixels[offset]=pixels[offset+1]=pixels[offset+2]=255;pixels[offset+3]=Math.round(Math.min(1,ring*.55+centre)*255);
 }
 const haloTexture=new T.DataTexture(pixels,size,size);haloTexture.needsUpdate=true;haloTexture.magFilter=T.LinearFilter;haloTexture.minFilter=T.LinearFilter;
 const haloGeometry=geometry(new T.PlaneGeometry(1.45,1.45));
 const halos={} as Record<CityPickupKind,T.MeshBasicMaterial>;
 for(const kind of ['pistol','health','star','money'] as const)halos[kind]=material(new T.MeshBasicMaterial({color:COLORS[kind],map:haloTexture,transparent:true,opacity:.75,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));
 const pickups:Pickup[]=[],cash:Pickup[]=[],cells=new Map<string,Set<Pickup>>(),shown=new Set<Pickup>(),sleeping=new Set<Pickup>(),liveCash=new Set<Pickup>();
 const activeCounts:Record<CityPickupKind,number>={pistol:0,health:0,star:0,money:0},lastView=new T.Vector3();
 let elapsed=0,disposed=false,collected=0,discardedSeeds=0,dropped=0,expiredMoney=0,viewReady=false,stamp=0,candidateChecks=0;
 function make(kind:CityPickupKind,index:number):Pickup{
  const itemRoot=new T.Group();itemRoot.name=`Pickup_${kind}_${index}`;
  const icon=templates[kind].clone(true);itemRoot.add(icon);
  icon.traverse(part=>{if(part instanceof T.Mesh){part.updateMatrix();part.matrixAutoUpdate=false;}});
  const halo=mesh(itemRoot,haloGeometry,halos[kind],0,.035,0);halo.rotation.x=-Math.PI/2;
  itemRoot.matrixAutoUpdate=false;itemRoot.visible=false;itemRoot.userData.kind=kind;itemRoot.userData.pickup=true;itemRoot.userData.active=false;
  return{root:itemRoot,icon,halo,kind,amount:kind==='health'?35:kind==='pistol'?24:1,x:0,y:0,z:0,phase:index*2.399963229728653,active:false,readyAt:0,expiresAt:Infinity,seen:0};
 }
 function removeCell(item:Pickup){if(item.cell!==undefined){const list=cells.get(item.cell);list?.delete(item);if(list?.size===0)cells.delete(item.cell);item.cell=undefined;}}
 function index(item:Pickup){const key=Math.floor(item.x/CELL_SIZE)+','+Math.floor(item.z/CELL_SIZE);if(item.cell===key)return;removeCell(item);const list=cells.get(key)||new Set<Pickup>();list.add(item);cells.set(key,list);item.cell=key;}
 function tooClose(x:number,y:number,z:number){
  for(let cx=Math.floor((x-2)/CELL_SIZE);cx<=Math.floor((x+2)/CELL_SIZE);cx++)for(let cz=Math.floor((z-2)/CELL_SIZE);cz<=Math.floor((z+2)/CELL_SIZE);cz++)for(const item of cells.get(cx+','+cz)||EMPTY_PICKUPS){if(item.kind!=='money'&&(item.x-x)**2+(item.z-z)**2<4&&Math.abs(item.y-y)<1.2)return true;}
  return false;
 }
 function attach(item:Pickup){if(!shown.has(item)){shown.add(item);root.add(item.root);}item.root.visible=true;}
 function detach(item:Pickup){if(shown.delete(item))item.root.removeFromParent();item.root.visible=false;}
 function inView(item:Pickup){return viewReady&&(lastView.x-item.x)**2+(lastView.y-item.y)**2+(lastView.z-item.z)**2<VIEW_RADIUS_SQUARED;}
 function validGround(x:number,z:number,reference:number){
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(reference))return null;
  const y=options.ground(x,z,reference);
  if(!Number.isFinite(y)||Math.abs(y-reference)>2.5)return null;
  for(const [dx,dz] of [[0,0],[.34,0],[-.34,0],[0,.34],[0,-.34]]){
   if(!options.clear(x+dx,z+dz,y+.25)||!options.clear(x+dx,z+dz,y+.9))return null;
   const edge=options.ground(x+dx,z+dz,y);
   if(!Number.isFinite(edge)||Math.abs(edge-y)>.45)return null;
  }
  return y;
 }
 function activate(item:Pickup,x:number,y:number,z:number){
  if(!item.active)activeCounts[item.kind]++;item.x=x;item.y=y;item.z=z;item.active=true;item.readyAt=0;item.root.position.set(x,y,z);item.root.updateMatrix();index(item);sleeping.delete(item);if(item.kind==='money')liveCash.add(item);
  item.root.userData.active=true;item.root.userData.groundY=y;item.root.userData.amount=item.amount;
  item.icon.position.y=.84+Math.sin(elapsed*2.1+item.phase)*.12;
  if(root.visible&&inView(item))attach(item);else detach(item);
 }
 for(const seed of options.seeds){
  const y=validGround(seed.x,seed.z,seed.y);
  // Ignore duplicate nearby seeds as well as locations inside solid geometry.
  if(y===null||tooClose(seed.x,y,seed.z)){discardedSeeds++;continue;}
  const item=make(seed.kind,pickups.length);activate(item,seed.x,y,seed.z);pickups.push(item);
 }
 for(let i=0;i<MONEY_POOL_SIZE;i++){const item=make('money',pickups.length+i);item.root.visible=false;item.root.userData.active=false;cash.push(item);}
 function addSeed(seed:CityPickupSeed){
  if(disposed)return false;
  const y=validGround(seed.x,seed.z,seed.y);
  if(y===null||tooClose(seed.x,y,seed.z)){discardedSeeds++;return false;}
  const item=make(seed.kind,pickups.length);activate(item,seed.x,y,seed.z);pickups.push(item);return true;
 }
 function deactivate(item:Pickup){if(item.active)activeCounts[item.kind]--;item.active=false;detach(item);item.root.userData.active=false;if(item.kind==='money'){liveCash.delete(item);removeCell(item);}}
 function unobstructed(player:T.Vector3,item:Pickup,distance:number){
  // Sample the short reach at two body heights, including both endpoints. This
  // stops a collectible behind a wall from being collected through that wall.
  const steps=Math.max(1,Math.ceil(distance/.12));
  for(let i=0;i<=steps;i++){
   const t=i/steps,x=player.x+(item.x-player.x)*t,z=player.z+(item.z-player.z)*t,y=player.y+(item.y-player.y)*t;
   if(!options.clear(x,z,y+.35)||!options.clear(x,z,y+1.05))return false;
  }
  return true;
 }
 function update(dt:number,player:T.Vector3|null,visible=true,view:T.Vector3|null=player){
  if(disposed)return;const step=Number.isFinite(dt)?Math.max(0,dt):0;elapsed+=step;root.visible=visible;
  viewReady=visible&&view!==null&&Number.isFinite(view.x)&&Number.isFinite(view.y)&&Number.isFinite(view.z);if(viewReady)lastView.copy(view!);
  // Only items with pending timers are visited here. Available static pickups
  // outside the spatial query neither animate nor participate in scene matrices.
  for(const item of sleeping){if(elapsed<item.readyAt)continue;const y=validGround(item.x,item.z,item.y);if(y===null){item.readyAt=elapsed+5;continue;}activate(item,item.x,y,item.z);}
  for(const item of liveCash)if(elapsed>=item.expiresAt){expiredMoney++;deactivate(item);}
  stamp++;candidateChecks=0;
  if(viewReady)for(let cx=Math.floor((lastView.x-VIEW_RADIUS)/CELL_SIZE);cx<=Math.floor((lastView.x+VIEW_RADIUS)/CELL_SIZE);cx++)for(let cz=Math.floor((lastView.z-VIEW_RADIUS)/CELL_SIZE);cz<=Math.floor((lastView.z+VIEW_RADIUS)/CELL_SIZE);cz++)for(const item of cells.get(cx+','+cz)||EMPTY_PICKUPS){
   candidateChecks++;if(!item.active||!inView(item))continue;item.seen=stamp;attach(item);
   if(step>0){
    item.icon.position.y=.84+Math.sin(elapsed*2.1+item.phase)*.12;
    item.icon.rotation.y=(elapsed*1.15+item.phase)%(Math.PI*2);
    const pulse=1+Math.sin(elapsed*2+item.phase)*.065;item.halo.scale.set(pulse,pulse,1);
   }
   if(!player||Math.abs(player.y-item.y)>=1.2)continue;
   const distanceSquared=(player.x-item.x)**2+(player.z-item.z)**2;
   if(distanceSquared>PICKUP_RADIUS*PICKUP_RADIUS)continue;
   if(unobstructed(player,item,Math.sqrt(distanceSquared))&&options.collect(item.kind,item.amount)){
    collected++;deactivate(item);item.readyAt=elapsed+STATIC_RESPAWN;if(item.kind!=='money')sleeping.add(item);
   }
  }
  // Visibility alone does not stop Three's updateMatrixWorld recursion. Detach
  // culled subtrees so the renderer never walks every offscreen icon each frame.
  for(const item of shown)if(item.seen!==stamp)detach(item);
 }
 function dropMoney(position:T.Vector3,amount:number){
  if(disposed||!Number.isFinite(amount)||amount<=0)return;
  let x=position.x,z=position.z,y=validGround(x,z,position.y);
  // A fallen pedestrian can be very close to a wall; nudge its cash onto a
  // clear nearby patch of the same floor instead of placing it inside masonry.
  if(y===null)for(let i=0;i<16;i++){
   const angle=i*Math.PI/4,radius=i<8?.55:1.05;
   const candidateX=position.x+Math.cos(angle)*radius,candidateZ=position.z+Math.sin(angle)*radius;
   const candidateY=validGround(candidateX,candidateZ,position.y);
   if(candidateY!==null){x=candidateX;z=candidateZ;y=candidateY;break;}
  }
  if(y===null)return;
  const item=cash.find(p=>!p.active)||cash.reduce((oldest,p)=>p.expiresAt<oldest.expiresAt?p:oldest);
  item.amount=Math.max(1,Math.round(amount));item.expiresAt=elapsed+MONEY_LIFETIME;activate(item,x,y,z);dropped++;
 }
 function stats(){
  const byKind={...activeCounts};
  return{staticCount:pickups.length,discardedSeeds,active:byKind.pistol+byKind.health+byKind.star+byKind.money,byKind,respawning:sleeping.size,moneyCapacity:MONEY_POOL_SIZE,collected,dropped,expiredMoney,rendered:shown.size,candidateChecks};
 }
 function nearest(position:T.Vector3,radius=8){
  if(disposed||!root.visible||!Number.isFinite(radius)||radius<0)return undefined;
  let closest:Pickup|undefined,best=radius*radius;
  for(const item of shown){
   if(!item.active||!item.root.visible||Math.abs(position.y-item.y)>=1.2)continue;
   const distanceSquared=(position.x-item.x)**2+(position.z-item.z)**2;
   if(distanceSquared<=best){closest=item;best=distanceSquared;}
  }
  return closest?{kind:closest.kind,amount:closest.amount,distance:Math.sqrt(best),x:closest.x,y:closest.y,z:closest.z}:undefined;
 }
 function dispose(){
  if(disposed)return;disposed=true;root.removeFromParent();root.clear();
  shown.clear();sleeping.clear();liveCash.clear();cells.clear();pickups.length=0;cash.length=0;
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());haloTexture.dispose();
 }
 return{root,update,dropMoney,addSeed,nearest,stats,dispose};
}
