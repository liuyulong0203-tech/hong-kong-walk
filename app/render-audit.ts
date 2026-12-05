import * as T from 'three';

type Counter={drawCalls:number;triangles:number;meshes:number;instances:number};
const empty=():Counter=>({drawCalls:0,triangles:0,meshes:0,instances:0});

/** On-demand main-camera geometry audit; never call from the animation loop. */
export function auditSceneRender(scene:T.Scene,camera:T.Camera){
 const projection=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),frustum=new T.Frustum().setFromProjectionMatrix(projection,camera.coordinateSystem,camera.reversedDepth);
 const totals=empty(),groups=new Map<string,Counter>(),materials=new Map<string,Counter>(),meshes:({name:string;group:string;material:string}&Counter)[]=[];
 let rejectedByFrustum=0;
 const add=(a:Counter,b:Counter)=>{a.drawCalls+=b.drawCalls;a.triangles+=b.triangles;a.meshes+=b.meshes;a.instances+=b.instances;};
 const bucket=(map:Map<string,Counter>,key:string)=>{let b=map.get(key);if(!b){b=empty();map.set(key,b);}return b;};
 scene.traverseVisible(o=>{
  if(!(o instanceof T.Mesh)||!o.layers.test(camera.layers))return;
  if(o.frustumCulled&&!frustum.intersectsObject(o)){rejectedByFrustum++;return;}
  let ancestor:T.Object3D=o;
  while(ancestor.parent&&ancestor.parent!==scene&&!ancestor.parent.name.startsWith('Central_5000m'))ancestor=ancestor.parent;
  const group=ancestor.name||ancestor.type,geometry=o.geometry,available=geometry.index?.count??geometry.getAttribute('position')?.count??0,instances=o instanceof T.InstancedMesh?o.count:1;
  if(!instances)return;
  const rangeStart=geometry.drawRange.start,rangeEnd=Math.min(available,rangeStart+geometry.drawRange.count),count=empty();count.meshes=1;count.instances=instances;
  const slots=Array.isArray(o.material)?geometry.groups.map((g:{materialIndex?:number;start:number;count:number})=>({material:o.material[g.materialIndex??0],start:g.start,end:g.start+g.count})):[{material:o.material,start:0,end:available}];
  for(const slot of slots){const m=slot.material;if(!m?.visible)continue;const vertices=Math.max(0,Math.min(rangeEnd,slot.end)-Math.max(rangeStart,slot.start));if(!vertices)continue;
   const passes=m.transparent&&m.side===T.DoubleSide&&!m.forceSinglePass?2:1,part={drawCalls:passes,triangles:Math.floor(vertices/3)*instances*passes,meshes:1,instances};add(bucket(materials,m.type),part);count.drawCalls+=part.drawCalls;count.triangles+=part.triangles;
  }
  if(!count.drawCalls)return;
  add(totals,count);add(bucket(groups,group),count);meshes.push({name:o.name||o.type,group,material:(Array.isArray(o.material)?o.material:[o.material]).map(m=>m.name||m.type).join(', '),...count});
 });
 const ranked=(map:Map<string,Counter>)=>[...map].map(([name,n])=>({name,...n})).sort((a,b)=>b.triangles-a.triangles||b.drawCalls-a.drawCalls);
 return{scope:'Main camera mesh submissions; excludes shadow maps, reflection captures, lines and points',...totals,rejectedByFrustum,groups:ranked(groups).slice(0,20),materialTypes:ranked(materials),largestMeshes:meshes.sort((a,b)=>b.triangles-a.triangles).slice(0,20)};
}
