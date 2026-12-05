import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {RailingPlacement} from './pedestrian-railing-layout';

/** A reusable 2 m galvanized pedestrian fence. Instances follow the pavement
 * slope with a shear, keeping the uprights vertical and both feet grounded. */
function panelGeometry(detailed:boolean){
 const parts:T.BufferGeometry[]=[];
 const box=(x:number,y:number,w:number,h:number,d:number)=>{const g=new T.BoxGeometry(w,h,d);g.translate(x,y,0);parts.push(g);};
 for(const x of [.035,1.965]){box(x,.535,.07,1.07,.07);box(x,.035,.12,.07,.12);}
 box(1,1.015,1.93,.055,.055);box(1,.205,1.93,.045,.045);
 if(detailed){for(let i=1;i<10;i++)box(i*.2,.61,.028,.77,.028);}
 else box(1,.61,1.93,.032,.032);
 const g=mergeGeometries(parts,false)!;parts.forEach(p=>p.dispose());g.computeBoundingSphere();return g;
}

export function createPedestrianRailings(placements:readonly RailingPlacement[],reflection?:T.Texture){
 const root=new T.Group();root.name='Hong_Kong_segmented_pedestrian_railings';root.userData.nightLighting=false;
 const material=new T.MeshStandardMaterial({name:'HK_galvanized_pedestrian_railing',color:0xaab3af,metalness:.55,roughness:.49,envMap:reflection??null,envMapIntensity:.45});
 const detailed=panelGeometry(true),simple=panelGeometry(false),bins=new Map<string,RailingPlacement[]>();
 const cellSize=125;
 for(const row of placements){const key=Math.floor((row.a[0]+row.b[0])*.5/cellSize)+'_'+Math.floor((row.a[2]+row.b[2])*.5/cellSize);let bin=bins.get(key);if(!bin)bins.set(key,bin=[]);bin.push(row);}
 const cells:{near:T.InstancedMesh;far:T.InstancedMesh;sphere:T.Sphere;count:number}[]=[],matrix=new T.Matrix4();
 for(const [key,rows]of bins){
  const near=new T.InstancedMesh(detailed,material,rows.length),far=new T.InstancedMesh(simple,material,rows.length);
  near.name='HK_pedestrian_railing_pickets_'+key;far.name='HK_pedestrian_railing_distant_'+key;
  rows.forEach(({a,b},i)=>{const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],length=Math.hypot(dx,dz);
   matrix.set(dx/2,0,-dz/length,a[0],dy/2,1,0,a[1],dz/2,0,dx/length,a[2],0,0,0,1);
   near.setMatrixAt(i,matrix);far.setMatrixAt(i,matrix);
  });
  for(const mesh of [near,far]){mesh.instanceMatrix.setUsage(T.StaticDrawUsage);mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.castShadow=false;mesh.receiveShadow=false;mesh.visible=false;root.add(mesh);}
  cells.push({near,far,sphere:near.boundingSphere!.clone(),count:rows.length});
 }
 const lastView=new T.Vector3(Infinity,Infinity,Infinity);let lastExport=false,visibleCells=0,nearPanels=0,farPanels=0;
 function update(view:T.Vector3,exporting=false){
  if(exporting===lastExport&&lastView.distanceToSquared(view)<16)return;
  lastView.copy(view);lastExport=exporting;visibleCells=nearPanels=farPanels=0;
  for(const cell of cells){
   const distance=Math.max(0,view.distanceTo(cell.sphere.center)-cell.sphere.radius),near=exporting||distance<95,far=!near&&distance<300;
   cell.near.visible=near;cell.far.visible=far;
   if(near){nearPanels+=cell.count;visibleCells++;}else if(far){farPanels+=cell.count;visibleCells++;}
  }
 }
 return {root,update,stats:()=>({panels:placements.length,cells:cells.length,visibleCells,nearPanels,farPanels,sharedGeometries:2,sharedMaterials:1,nearPanelTriangles:detailed.index!.count/3,farPanelTriangles:simple.index!.count/3,extraLights:0}),
  dispose(){for(const cell of cells){cell.near.dispose();cell.far.dispose();}detailed.dispose();simple.dispose();material.dispose();root.clear();}};
}
