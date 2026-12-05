import type {Building,Environment,Manifest} from './city-model';
export type WalkMapState={x:number;z:number;heading:number;reference?:string;aircraft?:boolean;marine?:boolean;dock?:number[];route?:number[][]};
const NAMES:Record<string,string>={'DES VOEUX ROAD CENTRAL':'德辅道中',"QUEEN'S ROAD CENTRAL":'皇后大道中','CONNAUGHT ROAD CENTRAL':'干诺道中','PEDDER STREET':'毕打街','CHATER ROAD':'遮打道','BANK STREET':'银行街','ICE HOUSE STREET':'雪厂街','MURRAY ROAD':'美利道','COTTON TREE DRIVE':'红棉路','HARCOURT ROAD':'夏悫道','LUNG WO ROAD':'龙和道','MAN YIU STREET':'民耀街','MAN CHEUNG STREET':'民祥街','WELLINGTON STREET':'威灵顿街','COCHRANE STREET':'阁麟街'};
const LANDMARKS:Record<string,string>={ifc:'国际金融中心',oneifc:'国金一期',boc:'中银大厦',hsbc:'汇丰总行',ckc:'长江集团中心',wheel:'摩天轮',hkcec:'会展中心',plaza:'中环广场',icc:'环球贸易广场'};
const streetName=(name:string)=>NAMES[name]||name.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
type Road=Environment['roads'][number];
type IndexedRoad={road:Road;path:Path2D};
function polygon(rings:number[][][]){const p=new Path2D();for(const r of rings){r.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();}return p;}
export function createWalkMap(e:Environment,manifest:Manifest,nearbyBuildings:(x:number,z:number)=>Building[]){
 const land=e.land.map(polygon),roadCells=new Map<string,Set<IndexedRoad>>(),buildingPaths=new WeakMap<Building,Path2D[]>();
 for(const road of e.roads){const path=new Path2D();road.p.forEach((p,i)=>i?path.lineTo(p[0],p[2]):path.moveTo(p[0],p[2]));const item={road,path};for(let i=1;i<road.p.length;i++){const a=road.p[i-1],b=road.p[i];for(let x=Math.floor(Math.min(a[0],b[0])/150);x<=Math.floor(Math.max(a[0],b[0])/150);x++)for(let z=Math.floor(Math.min(a[2],b[2])/150);z<=Math.floor(Math.max(a[2],b[2])/150);z++){const key=x+'_'+z,set=roadCells.get(key)||new Set();set.add(item);roadCells.set(key,set);}}}
 const nearby=(x:number,z:number)=>{const set=new Set<IndexedRoad>();for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const r of roadCells.get((Math.floor(x/150)+i)+'_'+(Math.floor(z/150)+j))||[])set.add(r);return [...set];};
 function draw(canvas:HTMLCanvasElement,state:WalkMapState){
  const size=260,dpr=Math.min(window.devicePixelRatio||1,2);if(canvas.width!==size*dpr){canvas.width=size*dpr;canvas.height=size*dpr;}const ctx=canvas.getContext('2d')!;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,size,size);
  const cx=130,cy=130,r=122,range=state.aircraft?850:state.marine?550:180,scale=r/range,angle=state.heading-Math.PI,ca=Math.cos(angle),sa=Math.sin(angle),project=(x:number,z:number)=>[cx+((x-state.x)*ca-(z-state.z)*sa)*scale,cy+((x-state.x)*sa+(z-state.z)*ca)*scale];
  ctx.save();ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.clip();ctx.fillStyle='#9faeaf';ctx.fillRect(0,0,size,size);
  ctx.save();ctx.translate(cx,cy);ctx.rotate(angle);ctx.scale(scale,scale);ctx.translate(-state.x,-state.z);ctx.fillStyle='#dcbdab';for(const p of land)ctx.fill(p,'evenodd');
  if(!state.reference)for(const b of nearbyBuildings(state.x,state.z)){let paths=buildingPaths.get(b);if(!paths){paths=b.r.map(polygon);buildingPaths.set(b,paths);}ctx.fillStyle=b.kind?'#a34970':'#b35a79';ctx.strokeStyle='#eccdc0';ctx.lineWidth=.6;for(const p of paths){ctx.fill(p,'evenodd');ctx.stroke(p);}}
  let street=state.aircraft?'中环 / 维港 · 直升机飞行':state.marine?'维多利亚港 · 游艇航行':'滨水步道 / 广场',distance=Infinity;const candidates:{name:string;x:number;z:number;d:number;item:IndexedRoad}[]=[];
  const roads=state.reference||state.marine||state.aircraft?[]:nearby(state.x,state.z);
  for(const item of roads){const road=item.road;ctx.strokeStyle=road.t==='Main Road'?'#fff2c5':'#f6e5bc';ctx.lineWidth=Math.max(3.2/scale,Math.min(road.width||6,16));ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke(item.path);
   if(!road.name)continue;let best=Infinity,bx=0,bz=0;for(let i=1;i<road.p.length;i++){const a=road.p[i-1],b=road.p[i],dx=b[0]-a[0],dz=b[2]-a[2],u=Math.max(0,Math.min(1,((state.x-a[0])*dx+(state.z-a[2])*dz)/(dx*dx+dz*dz||1))),x=a[0]+u*dx,z=a[2]+u*dz,d=Math.hypot(x-state.x,z-state.z);if(d<best){best=d;bx=x;bz=z;}}
   candidates.push({name:streetName(road.name),x:bx,z:bz,d:best,item});if(best<distance){distance=best;street=streetName(road.name);}
  }
  if(state.reference){ctx.fillStyle='#dcbdab';ctx.fillRect(state.x-400,state.z-400,800,800);ctx.strokeStyle='#fff2c5';ctx.lineWidth=state.reference==='坚尼地城参考街景'?16:28;ctx.beginPath();ctx.moveTo(0,-135);ctx.lineTo(0,276);if(state.reference!=='坚尼地城参考街景'){for(const z of [0,130]){ctx.moveTo(-120,z);ctx.lineTo(120,z);}}ctx.stroke();street=state.reference;}
  else if(distance<40){const chosen=candidates.find(c=>c.d===distance);if(chosen){ctx.strokeStyle='#fff5cf';ctx.lineWidth=2.4/scale;ctx.stroke(chosen.item.path);}}
  if(state.route?.length){ctx.strokeStyle='#f33b95';ctx.lineWidth=5/scale;ctx.beginPath();state.route.forEach((p,i)=>i?ctx.lineTo(p[0],p[2]):ctx.moveTo(p[0],p[2]));ctx.stroke();}
  ctx.restore();
  if((state.marine||state.aircraft)&&state.dock){const [x,y]=project(state.dock[0],state.dock[1]);const dx=x-cx,dy=y-cy,d=Math.hypot(dx,dy),k=Math.min(1,105/(d||1)),mx=cx+dx*k,my=cy+dy*k;ctx.fillStyle='#f1cc85';ctx.beginPath();ctx.arc(mx,my,5,0,7);ctx.fill();ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText(state.aircraft?'停机坪':'码头',mx,my-12);}
  const labels:{x:number;y:number;w:number}[]=[],used=new Set<string>();ctx.font='12px Arial,"Microsoft YaHei",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  for(const c of candidates.sort((a,b)=>a.d-b.d)){if(used.has(c.name)||c.d>145||labels.length>=3)continue;const [x,y]=project(c.x,c.z),yy=y+(Math.abs(y-cy)<25?38:-14),w=Math.min(144,ctx.measureText(c.name).width+10);if(Math.hypot(x-cx,yy-cy)>95||labels.some(l=>Math.abs(l.x-x)<(l.w+w)/2+5&&Math.abs(l.y-yy)<25))continue;ctx.fillStyle='#f7edcee8';ctx.fillRect(x-w/2,yy-10,w,20);ctx.fillStyle='#37232d';ctx.fillText(c.name,x,yy,w-7);labels.push({x,y:yy,w});used.add(c.name);}
  if(!state.reference)for(const b of manifest.landmarks){const [x,y]=project(b.x,b.z);if(Math.hypot(x-cx,y-cy)>105||Math.hypot(x-cx,y-cy)<22)continue;ctx.fillStyle='#fff2cd';ctx.beginPath();ctx.arc(x,y,3.5,0,7);ctx.fill();}
  ctx.save();ctx.translate(cx,cy);ctx.fillStyle='#fffbe92b';ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,37,-Math.PI*.73,-Math.PI*.27);ctx.closePath();ctx.fill();ctx.strokeStyle='#08090b';ctx.lineWidth=3;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(8,9);ctx.lineTo(0,5);ctx.lineTo(-8,9);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore();
  ctx.restore();ctx.strokeStyle='#090a0d';ctx.lineWidth=10;ctx.beginPath();ctx.arc(cx,cy,r+1,0,7);ctx.stroke();const nx=cx+Math.sin(angle)*117,ny=cy-Math.cos(angle)*117;ctx.fillStyle='#0c0d10';ctx.beginPath();ctx.arc(nx,ny,13,0,7);ctx.fill();ctx.font='900 italic 23px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';ctx.fillText('N',nx,ny+1);
  let location='香港';if(!state.reference){const b=manifest.landmarks.reduce((a,b)=>Math.hypot(a.x-state.x,a.z-state.z)<Math.hypot(b.x-state.x,b.z-state.z)?a:b);const d=Math.hypot(b.x-state.x,b.z-state.z),dx=state.x-b.x,dz=state.z-b.z;const compass=['北','东北','东','东南','南','西南','西','西北'][(Math.round(Math.atan2(dx,-dz)/(Math.PI/4))+8)%8];location=(LANDMARKS[b.kind||'']||b.en)+' '+compass+'侧 '+(d>1000?(d/1000).toFixed(1)+' km':Math.round(d)+' m');}
  if((state.marine||state.aircraft)&&state.dock)location=(state.aircraft?'停机坪 ':'游艇码头 ')+Math.round(Math.hypot(state.x-state.dock[0],state.z-state.dock[1]))+' m';
  return {street:distance>80&&!state.reference&&!state.marine&&!state.aircraft?'步道 / 广场 · '+street+'附近':street,location:state.reference?'街景参考区 · 非地理定位':location};
 }
 return {draw};
}
