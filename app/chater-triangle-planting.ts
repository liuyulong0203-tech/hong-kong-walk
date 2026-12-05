import * as T from 'three';
import type {StreetscapeData,StreetPoint} from './streetscape';
import {createTropicalTree} from './tropical-landscape';
import {frontageHeight} from './chater-frontage';

// Exact user-marked survey points: two on the triangular island and two on
// the Cheung Kong Centre pavement. Matching coordinates also removes grilles.
export const removedTriangleTrees=[
 [191.087,617.403],[179.120,630.124],[160.671,616.127],[125.716,607.192],
] as const;
export const triangleTrees=[
 {x:193,z:625.8,ground:5.5644,kind:'royalPalm',height:10.7,radius:2.7,yaw:.8},
 {x:187.6,z:625.2,ground:5.5536,kind:'banyan',height:7.8,radius:3.2,yaw:2.1},
 {x:181.5,z:622.2,ground:5.4996,kind:'fanPalm',height:8.9,radius:2.3,yaw:4.2},
 {x:184.9,z:632.8,ground:5.6904,kind:'banyan',height:6.4,radius:2.5,yaw:.2},
] as const;
export function removeMarkedTriangleTrees(data:Pick<StreetscapeData,'trees'|'grates'>){
 const keep=(p:StreetPoint)=>!removedTriangleTrees.some(([x,z])=>Math.hypot(p[0]-x,p[2]-z)<.025),trees=data.trees.length,grates=data.grates.length;
 data.trees=data.trees.filter(keep);data.grates=data.grates.filter(keep);
 return{trees:trees-data.trees.length,grates:grates-data.grates.length};
}

const C=Math.cos(.278),S=Math.sin(.278),world=(u:number,v:number)=>[206+u*C-v*S,535+u*S+v*C];
export const northFrontageTree={u:49.5,v:-41.7,height:15.2,radius:4.6,bridgeClearY:15.7};
/** Five requested trees reuse the project's packed tropical models/materials.
 * Only west-facing branches of the corner tree yield to the bridge; its
 * foreground, east and rear crown retain the natural full breadth. */
export function createChaterTrianglePlanting(ground?:(x:number,z:number)=>number){
 const root=new T.Group();root.name='Chater_marked_street_trees';
 const materials=new Map<T.Material,T.MeshStandardMaterial>();
 const trunks:{x:number;z:number;base:number;top:number;radius:number}[]=[];
 const placements:{name:string;x:number;z:number;base:number;top:number;bounds:{min:number[];max:number[]}}[]=[];
 function materialise(model:T.Group){model.traverse(o=>{if(!(o instanceof T.Mesh))return;const source=o.material as T.MeshStandardMaterial;let material=materials.get(source);if(!material){material=source.clone();material.envMap=null;material.envMapIntensity=.1;materials.set(source,material);}o.material=material;});}
 function record(model:T.Group,x:number,z:number,base:number,top:number,radius:number){
  model.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(model,true);placements.push({name:model.name,x,z,base,top,bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()}});trunks.push({x,z,base,top,radius});root.add(model);
 }
 for(const [index,p]of triangleTrees.entries()){
  const model=createTropicalTree(p.kind,1),bounds=new T.Box3().setFromObject(model),height=bounds.max.y-bounds.min.y;
  let sourceRadius=0;model.traverse(o=>{if(!(o instanceof T.Mesh))return;const pos=o.geometry.attributes.position,v=new T.Vector3();for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);sourceRadius=Math.max(sourceRadius,Math.hypot(v.x,v.z));}});
  const scale=p.radius/sourceRadius,base=(ground?.(p.x,p.z)??p.ground)+.012;
  model.name='Chater_triangle_'+index+'_'+p.kind;model.scale.set(scale,p.height/height,scale);model.rotation.y=p.yaw;model.position.set(p.x,base-bounds.min.y*p.height/height,p.z);materialise(model);
  record(model,p.x,p.z,base,base+p.height,(p.kind==='banyan'?.59:.3)*scale);
 }

 const N=northFrontageTree,[x,z]=world(N.u,N.v),base=frontageHeight(N.u,N.v)+.02;
 const model=createTropicalTree('banyan',2);model.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(model),sourceHeight=bounds.max.y-bounds.min.y;let sourceRadius=0;
 model.traverse(o=>{if(!(o instanceof T.Mesh))return;const p=o.geometry.attributes.position,v=new T.Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);sourceRadius=Math.max(sourceRadius,Math.hypot(v.x,v.z));}});
 // World-height / western reach pairs, padded around the actual deck, glazed
 // link and new junction roof. X is the garden's east/west direction. Full
 // north/south spread is preserved even at the bridge's height.
 const profile=[[base,-N.radius],[7.7,-N.radius],[8,-1.4],[10.7,-1.4],[11.2,.15],[N.bridgeClearY,.15],[16.4,-N.radius],[base+N.height,-N.radius]];
 const westAt=(y:number)=>{for(let i=1;i<profile.length;i++){const a=profile[i-1],b=profile[i];if(y<=b[0])return T.MathUtils.lerp(a[1],b[1],T.MathUtils.clamp((y-a[0])/(b[0]-a[0]),0,1));}return-N.radius;};
 model.traverse(o=>{
  if(!(o instanceof T.Mesh))return;const source=o.geometry.clone().applyMatrix4(o.matrixWorld),p=source.attributes.position,color=source.attributes.color,positions:number[]=[],colors:number[]=[];
  type Vertex={p:number[];c:number[]};
  const vertex=(i:number):Vertex=>{const t=(p.getY(i)-bounds.min.y)/sourceHeight,X=p.getX(i)*N.radius/sourceRadius,Z=p.getZ(i)*N.radius/sourceRadius;let y=t<.515?t*4.1/.515:4.1+(t-.515)*(N.height-4.1)/.485;
   // The template's distant prop roots become hanging roots; only the main
   // trunk and buttresses meet this narrow planted bank, never the pavement.
   if(!color&&Math.hypot(X,Z)>.9&&y<3)y=3+y*.23;
   else if(!color&&y<1.1)y+=(frontageHeight(N.u+X,N.v+Z)+.02-base)*(1-T.MathUtils.smoothstep(y,0,1.1));
   return{p:[X,y,Z],c:color?[color.getX(i),color.getY(i),color.getZ(i)]:[]};};
  function half(poly:Vertex[],Y:number,above:boolean){const out:Vertex[]=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=(a.p[1]-Y)*(above?1:-1),db=(b.p[1]-Y)*(above?1:-1);if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);out.push({p:a.p.map((v,k)=>v+(b.p[k]-v)*t),c:a.c.map((v,k)=>v+(b.c[k]-v)*t)});}}return out;}
  for(let i=0;i<p.count;i+=3){let parts:Vertex[][]=[[vertex(i),vertex(i+1),vertex(i+2)]];
   // Split long branch triangles at each envelope change before bending them,
   // so a face cannot cut diagonally back through the bridge between vertices.
   for(const [Y]of profile.slice(1,-1)){const y=Y-base,next:Vertex[][]=[];for(const poly of parts){if(poly.some(v=>v.p[1]<y)&&poly.some(v=>v.p[1]>y)){for(const above of [false,true]){const side=half(poly,y,above);if(side.length>=3)next.push(side);}}else next.push(poly);}parts=next;}
   for(const poly of parts)for(let j=1;j<poly.length-1;j++)for(const v of [poly[0],poly[j],poly[j+1]]){positions.push(Math.max(v.p[0],westAt(base+v.p[1])),v.p[1],v.p[2]);if(color)colors.push(...v.c);}
  }
  source.dispose();const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));if(color)geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();o.geometry=geometry;o.position.set(0,0,0);o.rotation.set(0,0,0);o.scale.set(1,1,1);
 });
 model.name='Chater_north_frontage_large_banyan';model.position.set(x,base,z);model.rotation.y=-.278;materialise(model);
 record(model,x,z,base,base+N.height,.59*N.radius/sourceRadius);
 root.userData={requestedPlanting:true,removedSurveyPoints:removedTriangleTrees,placements,triangleTrees:4,northFrontageTrees:1};
 function canWalk(x:number,z:number,y:number){return !trunks.some(t=>y>t.base-.2&&y<t.top+.1&&Math.hypot(x-t.x,z-t.z)<t.radius+.28);}
 return{root,canWalk,placements};
}
