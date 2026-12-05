import * as THREE from 'three';

/** Surface height in WORLD coordinates, evaluated independently beneath each foot.
 * Apply joint animation and horizontal placement first, then groundPerson().
 * Only the person's root translation changes; rotations and joints remain intact.
 * The original harbour-models and street-cast rigs are supported without renaming.
 */
export type GroundSurface = (worldX:number,worldZ:number)=>number;
export type GroundContact = {
  /** Absolute clearance of the planted foot after correction, in world metres. */
  contactError:number;
  /** Positive depth below the supplied surface after correction; normally zero. */
  penetration:number;
  plantedFoot:'left'|'right';
  /** Minimum signed clearance for [left,right]; a swinging foot may be above zero. */
  footClearance:[number,number];
  worldDeltaY:number;
  sampleCount:number;
};
type ContactSamples={points:Float64Array;edges:Uint32Array};
type FootMesh={mesh:THREE.Mesh;samples:ContactSamples;world:Float64Array;heights:Float64Array};
type PersonCache={feet:[FootMesh[],FootMesh[]];lastPlanted:0|1;sampleCount:number};
const people=new WeakMap<THREE.Group,PersonCache>();
const geometrySamples=new WeakMap<THREE.BufferGeometry,Map<string,ContactSamples>>();
const point=new THREE.Vector3(),rootPosition=new THREE.Vector3(),parentInverse=new THREE.Matrix4();

function samplesFor(mesh:THREE.Mesh):ContactSamples {
  const geometry=mesh.geometry,position=geometry.getAttribute('position');
  if(!position)throw new Error('Foot mesh has no position attribute.');
  if(!geometry.boundingBox)geometry.computeBoundingBox();
  const bounds=geometry.boundingBox!;
  const worldScale=mesh.getWorldScale(new THREE.Vector3());
  const nx=Math.min(20,Math.max(1,Math.ceil((bounds.max.x-bounds.min.x)*Math.abs(worldScale.x)/.028)));
  const nz=Math.min(24,Math.max(1,Math.ceil((bounds.max.z-bounds.min.z)*Math.abs(worldScale.z)/.028)));
  const isBox=geometry.type==='BoxGeometry';
  const key=isBox?`${nx}/${nz}`:'surface';
  let variations=geometrySamples.get(geometry);
  if(!variations){variations=new Map();geometrySamples.set(geometry,variations);}
  const existing=variations.get(key);if(existing)return existing;
  const data:number[]=[],edges:number[]=[],seen=new Map<string,number>(),edgeSet=new Set<string>();
  const add=(x:number,y:number,z:number)=>{
    const k=`${Math.round(x*1e7)}/${Math.round(y*1e7)}/${Math.round(z*1e7)}`;
    const old=seen.get(k);if(old!==undefined)return old;
    const index=data.length/3;seen.set(k,index);data.push(x,y,z);return index;
  };
  const edge=(a:number,b:number)=>{const k=a<b?`${a}/${b}`:`${b}/${a}`;
    if(a!==b&&!edgeSet.has(k)){edgeSet.add(k);edges.push(a,b);}};
  for(let i=0;i<position.count;i++)add(position.getX(i),position.getY(i),position.getZ(i));
  // These lie on the actual triangles, unlike bounding-box corners of a rounded
  // shoe, which would falsely suspend the visible shoe above the pavement.
  const index=geometry.index,count=index?index.count:position.count;
  for(let i=0;i+2<count;i+=3){
    const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
    const ax=position.getX(a),ay=position.getY(a),az=position.getZ(a);
    const bx=position.getX(b),by=position.getY(b),bz=position.getZ(b);
    const cx=position.getX(c),cy=position.getY(c),cz=position.getZ(c);
    const ia=add(ax,ay,az),ib=add(bx,by,bz),ic=add(cx,cy,cz);
    const ab=add((ax+bx)/2,(ay+by)/2,(az+bz)/2);
    const bc=add((bx+cx)/2,(by+cy)/2,(bz+cz)/2);
    const ca=add((cx+ax)/2,(cy+ay)/2,(cz+az)/2);
    const centre=add((ax+bx+cx)/3,(ay+by+cy)/3,(az+bz+cz)/3);
    edge(ia,ab);edge(ab,ib);edge(ib,bc);edge(bc,ic);edge(ic,ca);edge(ca,ia);
    edge(centre,ab);edge(centre,bc);edge(centre,ca);
  }
  if(isBox){
    // Dense sole grids also see a narrow nosing or kerb between the shoe corners.
    // Grid spacing is <=28mm on the current, ordinary adult scale.
    for(const y of [bounds.min.y,bounds.max.y]){
      const grid:number[]=[];
      for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=nz;iz++){
        grid.push(add(THREE.MathUtils.lerp(bounds.min.x,bounds.max.x,ix/nx),y,
            THREE.MathUtils.lerp(bounds.min.z,bounds.max.z,iz/nz)));
      }
      for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=nz;iz++){
        const i=ix*(nz+1)+iz;
        if(ix<nx)edge(grid[i],grid[i+nz+1]);if(iz<nz)edge(grid[i],grid[i+1]);
      }
    }
  }
  const result={points:new Float64Array(data),edges:new Uint32Array(edges)};variations.set(key,result);return result;
}
function prepare(person:THREE.Group):PersonCache {
  person.updateWorldMatrix(true,true);
  const feet:FootMesh[][]=[];
  for(const name of ['leftLeg','rightLeg']){
    const leg=person.getObjectByName(name),knee=leg?.getObjectByName('knee');
    if(!leg||!knee)throw new Error(`groundPerson requires ${name}/knee.`);
    const meshes:FootMesh[]=[];
    knee.traverse(object=>{
      if(!(object instanceof THREE.Mesh))return;
      // Both supplied rigs put the shoe body and sole directly below the knee.
      // Skin ankles and trousers are intentionally excluded from contact solving.
      const named=/shoe|sole|foot/i.test(object.name);
      const originalShoe=object.parent===knee&&object.position.y<-.43;
      if(named||originalShoe){const samples=samplesFor(object);meshes.push({mesh:object,samples,
        world:new Float64Array(samples.points.length),heights:new Float64Array(samples.points.length/3)});}
    });
    if(!meshes.length)throw new Error(`No shoe/sole meshes found below ${name}.`);
    feet.push(meshes);
  }
  const result:PersonCache={feet:feet as PersonCache['feet'],lastPlanted:0,
    sampleCount:feet.flat().reduce((sum,part)=>sum+part.samples.points.length/3,0)};
  people.set(person,result);return result;
}

/** Call this after replacing foot geometry or changing the character's scale. */
export function clearGroundPersonCache(person:THREE.Group):void {people.delete(person);}

export function groundPerson(person:THREE.Group,surface:GroundSurface):GroundContact {
  const cached=people.get(person)||prepare(person);
  // Updates this one skeleton and its ancestor matrices; never bounds the scene.
  person.updateWorldMatrix(true,true);
  const required:[number,number]=[-Infinity,-Infinity];
  for(let foot=0;foot<2;foot++)for(const part of cached.feet[foot]){
    const a=part.samples.points,m=part.mesh.matrixWorld,w=part.world,h=part.heights;
    for(let i=0;i<a.length;i+=3){
      point.set(a[i],a[i+1],a[i+2]).applyMatrix4(m);
      const y=surface(point.x,point.z);
      if(!Number.isFinite(y))throw new Error(`Invalid ground height at (${point.x},${point.z}).`);
      w[i]=point.x;w[i+1]=point.y;w[i+2]=point.z;h[i/3]=y;
      required[foot]=Math.max(required[foot],y-point.y);
    }
    // Refine the actual intersection with discontinuous risers/nosings. A coarse
    // corner/grid-only test can miss several millimetres when a pitched shoe
    // crosses the edge of a higher tread. Flat surfaces need no refinement.
    const edges=part.samples.edges;
    for(let e=0;e<edges.length;e+=2){
      const ai=edges[e],bi=edges[e+1],ha=h[ai],hb=h[bi];
      if(Math.abs(ha-hb)<1e-7)continue;
      const ia=ai*3,ib=bi*3;let lo=0,hi=1;
      for(let iteration=0;iteration<12;iteration++){
        const u=(lo+hi)/2,x=THREE.MathUtils.lerp(w[ia],w[ib],u),
          y=THREE.MathUtils.lerp(w[ia+1],w[ib+1],u),z=THREE.MathUtils.lerp(w[ia+2],w[ib+2],u);
        const height=surface(x,z);
        if(!Number.isFinite(height))throw new Error(`Invalid ground height at (${x},${z}).`);
        required[foot]=Math.max(required[foot],height-y);
        if(Math.abs(height-ha)<Math.abs(height-hb))lo=u;else hi=u;
      }
    }
  }
  // The most constrained foot becomes the support foot. Choosing min instead of
  // max here would plant one foot while allowing the other to enter a higher step.
  let planted:0|1=required[0]>required[1]?0:1;
  if(Math.abs(required[0]-required[1])<1e-9)planted=cached.lastPlanted;
  const delta=Math.max(required[0],required[1]);
  rootPosition.setFromMatrixPosition(person.matrixWorld);rootPosition.y+=delta;
  if(person.parent){parentInverse.copy(person.parent.matrixWorld).invert();rootPosition.applyMatrix4(parentInverse);}
  person.position.copy(rootPosition);person.updateMatrix();person.updateWorldMatrix(false,true);
  cached.lastPlanted=planted;
  const clearance:[number,number]=[delta-required[0],delta-required[1]];
  return {contactError:Math.abs(clearance[planted]),penetration:Math.max(0,-Math.min(...clearance)),
    plantedFoot:planted===0?'left':'right',footClearance:clearance,worldDeltaY:delta,sampleCount:cached.sampleCount};
}
