import * as T from 'three';

/** Modeled junction furniture, deliberately not physics/collision geometry.
 * arm.point is the center of the crossing across the approach; arm.out points
 * from the junction toward the outer road. Ordinary inferred approaches are
 * treated as two-way, left-hand traffic. Authoritative zebra assets stay separate.
 */
export type JunctionArm={point:[number,number,number];out:[number,number];width:number;name:string;type:string;crossing?:boolean};
export type ModeledJunction={id:number;center:[number,number,number];arms:JunctionArm[];signal:boolean};
export type JunctionAssetsData={junctions:ModeledJunction[]};
export type JunctionSignalState='red'|'redAmber'|'green'|'amber';
export const JUNCTION_CYCLE_SECONDS=70;
function phaseTime(time:number,id:number){
 // Be tolerant of older JSON catalogues whose ids were strings, even though the
 // current public type is numeric. Never let a label silently produce NaN/red.
 let seed=Number(id);if(!Number.isFinite(seed)){seed=0;for(const ch of String(id))seed=(Math.imul(seed,31)+ch.charCodeAt(0))>>>0;}
 const offset=(Math.abs(seed)%17)*1.7;
 return((time+offset)%JUNCTION_CYCLE_SECONDS+JUNCTION_CYCLE_SECONDS)%JUNCTION_CYCLE_SECONDS;
}

/** Shared by renderer / optional traffic simulation: a non-conflicting two-axis
 * sequence followed by an exclusive pedestrian phase. This is a model timing,
 * not a reproduction of Transport Department controller timings. */
export function junctionSignalState(time:number,id:number,axis:0|1):JunctionSignalState{
 const t=phaseTime(time,id);
 if(axis===0){if(t<14)return 'green';if(t<17)return 'amber';if(t>=68)return 'redAmber';}
 else {if(t>=19&&t<21)return 'redAmber';if(t>=21&&t<35)return 'green';if(t>=35&&t<38)return 'amber';}
 return 'red';
}
export function junctionPedestrianState(time:number,id:number):'red'|'green'|'flash'{
 const t=phaseTime(time,id);
 return t>=40&&t<56?'green':t>=56&&t<65?'flash':'red';
}
export function junctionPedestrianCanEnter(time:number,id:number,duration:number){const t=phaseTime(time,id);return t>=40&&t<56&&68-t>duration+2;}
export function junctionArmAxis(junction:ModeledJunction,arm:JunctionArm):0|1{
 const primary=junction.arms.reduce((a,b)=>b.width>a.width?b:a,junction.arms[0]);
 if(!primary)return 0;
 const length=Math.hypot(...arm.out)*Math.hypot(...primary.out)||1;
 return Math.abs(arm.out[0]*primary.out[0]+arm.out[1]*primary.out[1])/length>.68?0:1;
}

export function createJunctionAssets(data:JunctionAssetsData,height:(x:number,z:number,y:number)=>number,onCarriageway:(x:number,z:number,y:number)=>boolean=()=>false){
 const root=new T.Group();root.name='Hong_Kong_junction_furniture';
 root.userData={provenance:'Modeled road-junction approaches; furniture, crossings and timings inferred from model geometry using Hong Kong conventions. Not surveyed signal locations or current turning restrictions.',collision:false,cycleSeconds:JUNCTION_CYCLE_SECONDS};
 const ownedGeometry:T.BufferGeometry[]=[],materials:T.Material[]=[],textures:T.Texture[]=[];
 const stats={junctions:data.junctions.length,signalJunctions:0,uncontrolledJunctions:0,signalCrossings:0,cautionaryCrossings:0,vehicleSignals:0,pedestrianSignals:0,removedRoadSignals:0,stopLines:0,laneArrows:0,lookRight:0,lookLeft:0,paintTriangles:0,drawCalls:0,allocatedDrawCalls:0,cells:0,visibleCells:0,visibleSignalCells:0,updatedLamps:0,visibleTriangles:0};
 const cellSize=220,cellKey=(x:number,z:number)=>Math.floor(x/cellSize)+','+Math.floor(z/cellSize);let currentKey='0,0';
 type Lamp={indices:number[];id:number;axis:0|1};
 type PedLamp={red:number;green:number;id:number};
 type Cell={key:string;paint:T.Group;solids:T.Group;lights:T.Group;low:number;high:number;sphere:T.Sphere;lamps:Lamp[];pedLamps:PedLamp[];tick:number};
 const cells=new Map<string,Cell>(),overviewPaint=new T.Group();overviewPaint.name='HK_junction_overview_markings';root.add(overviewPaint);
 function cell(key=currentKey){let c=cells.get(key);if(c)return c;const [cx,cz]=key.split(',').map(Number),paint=new T.Group(),solids=new T.Group(),lights=new T.Group();paint.name='HK_marking_cell_'+key;solids.name='HK_signal_cell_'+key;lights.name='HK_lens_cell_'+key;root.add(paint,solids,lights);c={key,paint,solids,lights,low:Infinity,high:-Infinity,sphere:new T.Sphere(new T.Vector3((cx+.5)*cellSize,0,(cz+.5)*cellSize),cellSize),lamps:[],pedLamps:[],tick:-1};cells.set(key,c);return c;}
 const paintWhite=new T.MeshStandardMaterial({name:'HK_white_road_marking',color:0xf0eee1,roughness:.88,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
 const paintYellow=new T.MeshStandardMaterial({name:'HK_yellow_crossing_marking',color:0xefbd35,roughness:.86,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
 const black=new T.MeshStandardMaterial({name:'HK_signal_housing',color:0x182322,roughness:.76});
 const poleMaterial=new T.MeshStandardMaterial({name:'HK_signal_pole',color:0x63706b,metalness:.5,roughness:.58});
 const board=new T.MeshStandardMaterial({name:'HK_signal_backboard',color:0xd8dcd3,roughness:.8});
 const lensMaterial=new T.MeshBasicMaterial({name:'HK_signal_lenses',color:0xffffff,toneMapped:false});
 materials.push(paintWhite,paintYellow,black,poleMaterial,board,lensMaterial);
 type FlatBuffer=Map<string,{p:number[];uv:number[]}>;
 const white:FlatBuffer=new Map(),yellow:FlatBuffer=new Map(),lookRight:FlatBuffer=new Map(),lookLeft:FlatBuffer=new Map();
 function flatPart(buffer:FlatBuffer){let p=buffer.get(currentKey);if(!p){p={p:[],uv:[]};buffer.set(currentKey,p);}return p;}
 const safeHeight=(x:number,z:number,y:number)=>{const h=height(x,z,y);return Number.isFinite(h)?h:y;};
 function flatQuad(buffer:FlatBuffer,x:number,z:number,y:number,ux:number,uz:number,vx:number,vz:number,w:number,h:number,lift=.055){
  const corners=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];
  const points=corners.map(([u,v])=>{const a=x+ux*u*w+vx*v*h,b=z+uz*u*w+vz*v*h;return[a,safeHeight(a,b,y)+lift,b];});
  const part=flatPart(buffer),c=cell();for(const i of [0,2,1,0,3,2]){part.p.push(...points[i]);part.uv.push(corners[i][0]+.5,corners[i][1]+.5);c.low=Math.min(c.low,points[i][1]);c.high=Math.max(c.high,points[i][1]);}stats.paintTriangles+=2;
 }
 function flatTriangle(buffer:FlatBuffer,a:number[],b:number[],c:number[],y:number){
  const part=flatPart(buffer);for(const p of [a,b,c])part.p.push(p[0],safeHeight(p[0],p[1],y)+.06,p[1]);
  part.uv.push(0,0,0,1,1,1);stats.paintTriangles++;
 }
 function arrow(x:number,z:number,y:number,dx:number,dz:number){
  const rx=-dz,rz=dx;
  flatQuad(white,x-dx*.5,z-dz*.5,y,rx,rz,dx,dz,.18,1.75);
  flatTriangle(white,[x+dx*1.1,z+dz*1.1],[x+rx*.65,z+rz*.65],[x-rx*.65,z-rz*.65],y);stats.laneArrows++;
 }
 const matrix=new T.Matrix4(),position=new T.Vector3(),quaternion=new T.Quaternion(),scale=new T.Vector3(),up=new T.Vector3(0,1,0);
 type Instances={name:string;geometry:T.BufferGeometry;material:T.Material;rows:{matrix:number[];key:string}[];refs:{mesh:T.InstancedMesh;index:number}[]};
 const sets:Instances[]=[];
 function instances(name:string,geometry:T.BufferGeometry,material:T.Material){ownedGeometry.push(geometry);const s:Instances={name,geometry,material,rows:[],refs:[]};sets.push(s);return s;}
 const poles=instances('HK_signal_poles',new T.CylinderGeometry(.062,.08,1,6),poleMaterial);
 const heads=instances('HK_vehicle_signal_housings',new T.BoxGeometry(.47,1.21,.23),black);
 const boards=instances('HK_vehicle_signal_backboards',new T.BoxGeometry(.61,1.36,.055),board);
 const visors=instances('HK_signal_lens_hoods',new T.BoxGeometry(.28,.045,.26),black);
 const pedHeads=instances('HK_pedestrian_signal_housings',new T.BoxGeometry(.29,.57,.19),black);
 const lenses=instances('HK_traffic_light_lenses',new T.CircleGeometry(.106,10),lensMaterial);
 function add(s:Instances,x:number,y:number,z:number,yaw=0,sx=1,sy=1,sz=1){
  position.set(x,y,z);quaternion.setFromAxisAngle(up,yaw);scale.set(sx,sy,sz);matrix.compose(position,quaternion,scale);s.rows.push({matrix:matrix.toArray(),key:currentKey});const c=cell();c.low=Math.min(c.low,y-sy*.5);c.high=Math.max(c.high,y+sy*.5);return s.rows.length-1;
 }
 function canvasTexture(kind:'right'|'left'|'walk'|'stand'){
  const canvas=document.createElement('canvas');canvas.width=kind==='right'||kind==='left'?768:128;canvas.height=kind==='right'||kind==='left'?256:160;
  const c=canvas.getContext('2d')!;c.clearRect(0,0,canvas.width,canvas.height);c.fillStyle='#ffffff';c.strokeStyle='#ffffff';
  if(kind==='right'||kind==='left'){
   c.textAlign='center';c.textBaseline='middle';c.font='700 72px "Microsoft JhengHei","Microsoft YaHei",Arial,sans-serif';c.fillText(kind==='right'?'望右':'望左',384,59);
   c.font='700 65px Arial,sans-serif';c.fillText(kind==='right'?'LOOK RIGHT':'LOOK LEFT',384,136);
   const dir=kind==='right'?1:-1,cy=216;c.lineWidth=13;c.lineCap='square';c.beginPath();c.moveTo(384-dir*173,cy);c.lineTo(384+dir*173,cy);c.moveTo(384+dir*140,cy-28);c.lineTo(384+dir*173,cy);c.lineTo(384+dir*140,cy+28);c.stroke();
  }else{
   c.beginPath();c.arc(64,25,13,0,Math.PI*2);c.fill();c.lineWidth=18;c.lineCap='round';c.lineJoin='round';c.beginPath();
   if(kind==='walk'){c.moveTo(62,49);c.lineTo(53,89);c.moveTo(62,50);c.lineTo(83,72);c.lineTo(102,78);c.moveTo(60,53);c.lineTo(35,76);c.lineTo(25,96);c.moveTo(55,89);c.lineTo(84,119);c.lineTo(93,146);c.moveTo(55,89);c.lineTo(33,119);c.lineTo(23,147);}
   else{c.moveTo(64,47);c.lineTo(64,94);c.moveTo(46,55);c.lineTo(43,97);c.moveTo(82,55);c.lineTo(85,97);c.moveTo(64,91);c.lineTo(51,146);c.moveTo(64,91);c.lineTo(77,146);}c.stroke();
  }
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;textures.push(texture);return texture;
 }
 const pedMaterials=[new T.MeshBasicMaterial({name:'HK_pedestrian_red_icon',color:0xffffff,map:canvasTexture('stand'),transparent:true,alphaTest:.2,depthWrite:false,toneMapped:false}),new T.MeshBasicMaterial({name:'HK_pedestrian_green_icon',color:0xffffff,map:canvasTexture('walk'),transparent:true,alphaTest:.2,depthWrite:false,toneMapped:false})];materials.push(...pedMaterials);
 const pedRed=instances('HK_pedestrian_red',new T.PlaneGeometry(.2,.235),pedMaterials[0]),pedGreen=instances('HK_pedestrian_green',new T.PlaneGeometry(.2,.235),pedMaterials[1]);
 const placements:{id:number;axis:number;crossing:[number,number,number];stop:[number,number,number];inbound:[number,number];width:number}[]=[];
 const signalAnchors:{x:number;y:number;z:number;kind:string}[]=[];
 function clearSignal(x:number,z:number,y:number,kind:string){for(const [dx,dz]of [[0,0],[.45,0],[-.45,0],[0,.45],[0,-.45],[.32,.32],[-.32,.32],[.32,-.32],[-.32,-.32]])if(onCarriageway(x+dx,z+dz,y)){stats.removedRoadSignals++;return false;}signalAnchors.push({x,y,z,kind});return true;}
 function vehicleSignal(x:number,z:number,y:number,dx:number,dz:number,id:number,axis:0|1){
  if(!clearSignal(x,z,y,'vehicle'))return;
  const yaw=Math.atan2(dx,dz),ground=safeHeight(x,z,y);add(poles,x,ground+1.94,z,0,1,3.88,1);add(heads,x,ground+3.36,z,yaw);add(boards,x-dx*.147,ground+3.36,z-dz*.147,yaw);
  const indices:number[]=[];[3.72,3.36,3.00].forEach(h=>{indices.push(add(lenses,x+dx*.121,ground+h,z+dz*.121,yaw));add(visors,x+dx*.19,ground+h+.122,z+dz*.19,yaw);});cell().lamps.push({indices,id,axis});stats.vehicleSignals++;
 }
 function pedestrianSignal(x:number,z:number,y:number,dx:number,dz:number,id:number){
  if(!clearSignal(x,z,y,'pedestrian'))return;
  const yaw=Math.atan2(dx,dz),ground=safeHeight(x,z,y);add(poles,x,ground+1.43,z,0,.85,2.86,.85);add(pedHeads,x,ground+2.57,z,yaw);
  cell().pedLamps.push({red:add(pedRed,x+dx*.1,ground+2.705,z+dz*.1,yaw),green:add(pedGreen,x+dx*.1,ground+2.435,z+dz*.1,yaw),id});stats.pedestrianSignals++;
 }
 for(const junction of data.junctions){
  if(junction.signal)stats.signalJunctions++;else stats.uncontrolledJunctions++;
  for(const arm of junction.arms){
   const len=Math.hypot(...arm.out);if(len<.01||arm.width<3)continue;
   const dx=arm.out[0]/len,dz=arm.out[1]/len,lx=-dz,lz=dx,[x,y,z]=arm.point,w=Math.min(30,arm.width),depth=3.3,axis=junctionArmAxis(junction,arm);currentKey=cellKey(x,z);
   // Crossing boundary studs: no black/white zebra inference at unverified sites.
   if(arm.crossing!==false)for(const side of [-1,1])for(let u=-w*.5+.25;u<w*.5;u+=.9)flatQuad(white,x+lx*u+dx*side*(depth*.5+.15),z+lz*u+dz*side*(depth*.5+.15),y,lx,lz,dx,dz,.12,.12);
   if(junction.signal){
    if(arm.crossing!==false)stats.signalCrossings++;
    if(arm.crossing!==false)for(let u=-w*.5+.38;u<w*.5-.15;u+=1.0)flatQuad(yellow,x+lx*u,z+lz*u,y,lx,lz,dx,dz,.48,depth);
    const stopDistance=depth*.5+1.7,sx=x+dx*stopDistance,sz=z+dz*stopDistance;
    // Inbound traffic (-out) keeps its left side, which is (+lx,+lz).
    flatQuad(white,sx+lx*w*.25,sz+lz*w*.25,y,lx,lz,dx,dz,w*.5-.28,.3);stats.stopLines++;
    placements.push({id:junction.id,axis,crossing:[x,y,z],stop:[sx+lx*w*.25,y,sz+lz*w*.25],inbound:[-dx,-dz],width:w*.5});
    vehicleSignal(sx-dx+lx*(w*.5+.58),sz-dz+lz*(w*.5+.58),y,dx,dz,junction.id,axis);
    // Two far-side pedestrian heads face toward the waiting pedestrian opposite.
    if(arm.crossing!==false)for(const side of [-1,1])pedestrianSignal(x+lx*side*(w*.5+.48)-dx*(depth*.5+.54),z+lz*side*(w*.5+.48)-dz*(depth*.5+.54),y,-lx*side,-lz*side,junction.id);
   }else stats.cautionaryCrossings++;
   const arrowDistance=depth*.5+7.6;
   for(const side of [-1,1])arrow(x+dx*arrowDistance+lx*side*w*.25,z+dz*arrowDistance+lz*side*w*.25,y,-dx*side,-dz*side);
   // Each end reads RIGHT for the near lane, LEFT for the farther lane. Both
   // prompts face the person approaching from this end, not an arbitrary camera.
   for(const side of [-1,1]){
    if(arm.crossing===false)continue;
    const fx=-lx*side,fz=-lz*side,rx=-fz,rz=fx;
    const near=w*.5-.48, far=w*.5-1.58;
    // The junction-side margin stays clear of the incoming stop line on the
    // outer side; neither words nor arrows overlap that regulatory line.
    flatQuad(lookRight,x+lx*side*near-dx*(depth*.5+1.55),z+lz*side*near-dz*(depth*.5+1.55),y,rx,rz,fx,fz,2.65,.74,.07);
    flatQuad(lookLeft,x+lx*side*far-dx*(depth*.5+1.55),z+lz*side*far-dz*(depth*.5+1.55),y,rx,rz,fx,fz,2.65,.74,.07);
    stats.lookRight++;stats.lookLeft++;
   }
  }
 }
 function finalizeFlat(name:string,buffer:FlatBuffer,material:T.Material){
  if(!buffer.size)return;
  const size=Array.from(buffer.values()).reduce((n,p)=>n+p.p.length,0),p=new Float32Array(size),uv=new Float32Array(size/3*2),ranges:{key:string;start:number;count:number}[]=[];let at=0;
  for(const [key,part]of buffer){p.set(part.p,at);uv.set(part.uv,at/3*2);ranges.push({key,start:at/3,count:part.p.length/3});at+=part.p.length;}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.computeVertexNormals();g.computeBoundingSphere();ownedGeometry.push(g);
  const mesh=new T.Mesh(g,material);mesh.name=name+'_overview';mesh.receiveShadow=true;mesh.userData={inferred:true,collision:false};overviewPaint.add(mesh);
  // Cell geometries share the same attribute arrays/GPU buffers. Their draw
  // ranges are disjoint, so switching overview/cells does not duplicate paint.
  for(const r of ranges){const part=new T.BufferGeometry();part.setAttribute('position',g.getAttribute('position'));part.setAttribute('normal',g.getAttribute('normal'));part.setAttribute('uv',g.getAttribute('uv'));part.setDrawRange(r.start,r.count);ownedGeometry.push(part);const m=new T.Mesh(part,material);m.name=name+'_cell_'+r.key;m.receiveShadow=true;m.frustumCulled=false;m.userData={inferred:true,collision:false};cell(r.key).paint.add(m);}
  buffer.clear();
 }
 finalizeFlat('HK_junction_stoplines_arrows_studs',white,paintWhite);finalizeFlat('HK_signal_crossing_yellow_bars',yellow,paintYellow);
 for(const [kind,buffer]of [['right',lookRight],['left',lookLeft]] as const){const material=new T.MeshStandardMaterial({name:'HK_LOOK_'+kind.toUpperCase(),color:0xf4f0df,map:canvasTexture(kind),transparent:true,alphaTest:.35,depthWrite:false,roughness:.95,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});materials.push(material);finalizeFlat('HK_望'+(kind==='right'?'右':'左')+'_LOOK_'+kind.toUpperCase(),buffer,material);}
 const initialOff=new T.Color(0x142321);
 for(const s of sets){
  if(!s.rows.length)continue;const rows=new Map<string,number[]>();s.rows.forEach((row,i)=>{const a=rows.get(row.key)||[];a.push(i);rows.set(row.key,a);});
  const luminous=s===lenses||s===pedRed||s===pedGreen;
  for(const [key,indices]of rows){const mesh=new T.InstancedMesh(s.geometry,s.material,indices.length);indices.forEach((global,i)=>{mesh.setMatrixAt(i,matrix.fromArray(s.rows[global].matrix));s.refs[global]={mesh,index:i};if(luminous)mesh.setColorAt(i,initialOff);});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();mesh.name=s.name+'_cell_'+key;mesh.frustumCulled=false;mesh.userData={inferred:true,collision:false};const c=cell(key);(luminous?c.lights:c.solids).add(mesh);}
  s.rows.length=0;
 }
 // Keep records available for audits and optionally synchronizing traffic queues.
 root.userData.approaches=placements;root.userData.signalAnchors=signalAnchors;
 const colors={off:new T.Color(0x142321),red:new T.Color(0xff3829),amber:new T.Color(0xffbd28),green:new T.Color(0x29ed83),pedOff:new T.Color(0x12201a)};
 const activeLights:Cell[]=[],frustum=new T.Frustum(),projection=new T.Matrix4(),lastWorld=new T.Matrix4(),lastProjection=new T.Matrix4(),lastRoot=new T.Matrix4(),worldSphere=new T.Sphere(),cameraPosition=new T.Vector3();let lastCamera:T.Camera|undefined,hasCulled=false,lastDriving=false,disposed=false;
 const cellList=Array.from(cells.values());stats.cells=cellList.length;root.userData.spatialCellSize=cellSize;
 function groupCost(group:T.Group){let triangles=0;for(const o of group.children){const m=o as T.Mesh;const count=Math.min(m.geometry.drawRange.count,m.geometry.index?.count??m.geometry.getAttribute('position').count);triangles+=count/3*(m instanceof T.InstancedMesh?m.count:1);}group.userData.cost={draws:group.children.length,triangles};stats.allocatedDrawCalls+=group.children.length;}
 groupCost(overviewPaint);
 for(const c of cellList){if(!Number.isFinite(c.low))c.low=c.high=0;c.sphere.center.y=(c.low+c.high)*.5;c.sphere.radius=Math.hypot(cellSize*Math.SQRT1_2+30,(c.high-c.low)*.5+6);groupCost(c.paint);groupCost(c.solids);groupCost(c.lights);}
 function cull(camera?:T.Camera,driving=false){
  if(camera)camera.updateMatrixWorld();root.updateWorldMatrix(true,false);
  if(hasCulled&&driving===lastDriving&&camera===lastCamera&&(!camera||lastWorld.equals(camera.matrixWorld)&&lastProjection.equals(camera.projectionMatrix))&&lastRoot.equals(root.matrixWorld))return;
  hasCulled=true;lastDriving=driving;lastCamera=camera;lastRoot.copy(root.matrixWorld);activeLights.length=0;
  const ortho=Boolean(camera&&(camera as T.OrthographicCamera).isOrthographicCamera),span=ortho?Math.abs((camera as T.OrthographicCamera).top-(camera as T.OrthographicCamera).bottom)/(camera as T.OrthographicCamera).zoom:0;
  if(camera){lastWorld.copy(camera.matrixWorld);lastProjection.copy(camera.projectionMatrix);camera.getWorldPosition(cameraPosition);frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,camera.reversedDepth);}
  overviewPaint.visible=!camera||ortho&&span>500;
  stats.drawCalls=overviewPaint.visible?overviewPaint.userData.cost.draws:0;stats.visibleTriangles=overviewPaint.visible?overviewPaint.userData.cost.triangles:0;stats.visibleCells=0;stats.visibleSignalCells=0;
  for(const c of cellList){
   worldSphere.copy(c.sphere).applyMatrix4(root.matrixWorld);const visible=!camera||frustum.intersectsSphere(worldSphere),distance=camera?Math.max(0,cameraPosition.distanceTo(worldSphere.center)-worldSphere.radius):0;
   c.paint.visible=!overviewPaint.visible&&visible&&(ortho||distance<(driving?420:950));
   c.solids.visible=visible&&(!camera||(ortho?span<700:distance<(driving?220:460)));
   const wasLit=c.lights.visible;c.lights.visible=c.solids.visible&&(!camera||(ortho?span<320:distance<(driving?160:230)));if(c.lights.visible&&!wasLit)c.tick=-1;
   if(c.paint.visible||c.solids.visible)stats.visibleCells++;if(c.solids.visible)stats.visibleSignalCells++;
   for(const group of [c.paint,c.solids,c.lights])if(group.visible){stats.drawCalls+=group.userData.cost.draws;stats.visibleTriangles+=group.userData.cost.triangles;}
   if(c.lights.visible)activeLights.push(c);
  }
 }
 function tint(s:Instances,index:number,color:T.Color){const ref=s.refs[index];if(ref)ref.mesh.setColorAt(ref.index,color);}
 function update(time:number,camera?:T.Camera,driving=false){if(disposed||!Number.isFinite(time))return;cull(camera,driving);const next=Math.floor(time*4);stats.updatedLamps=0;
  for(const c of activeLights){if(c.tick===next)continue;c.tick=next;
   for(const lamp of c.lamps){const state=junctionSignalState(time,lamp.id,lamp.axis);for(let i=0;i<3;i++)tint(lenses,lamp.indices[i],i===0&&(state==='red'||state==='redAmber')?colors.red:i===1&&(state==='amber'||state==='redAmber')?colors.amber:i===2&&state==='green'?colors.green:colors.off);stats.updatedLamps++;}
   for(const lamp of c.pedLamps){const state=junctionPedestrianState(time,lamp.id);tint(pedRed,lamp.red,state==='red'?colors.red:colors.pedOff);tint(pedGreen,lamp.green,state==='green'||state==='flash'&&Math.floor(time*2)%2===0?colors.green:colors.pedOff);stats.updatedLamps++;}
   for(const m of c.lights.children){const mesh=m as T.InstancedMesh;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
  }
 }
 // All local transforms are fixed; only lamp instance colors change at runtime.
 root.traverse(o=>{o.matrixAutoUpdate=false;});update(0);
 function dispose(){if(disposed)return;disposed=true;root.removeFromParent();root.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();});for(const g of ownedGeometry)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();root.clear();}
 return{root,update,dispose,stats};
}
