import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export type Point=[number,number,number]; export type Ring=[number,number][];
/** Real static relief combined once by material. */
export class PhotoGeometry {
 root=new T.Group();bins=new Map<T.Material,T.BufferGeometry[]>();
 put(g:T.BufferGeometry,m:T.Material,matrix?:T.Matrix4){if(matrix)g.applyMatrix4(matrix);const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();if(!m.userData.architecturalPaneGrid)n.deleteAttribute('uv');if(!n.attributes.normal)n.computeVertexNormals();const list=this.bins.get(m)||[];list.push(n);this.bins.set(m,list);}
 quad(a:Point,b:Point,c:Point,d:Point,m:T.Material,uv?:[number,number][]){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));if(uv)g.setAttribute('uv',new T.Float32BufferAttribute([...uv[0],...uv[1],...uv[2],...uv[0],...uv[2],...uv[3]],2));g.computeVertexNormals();this.put(g,m);}
 box(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material){const g=new T.BoxGeometry(w,h,d);g.translate(x,y+h/2,z);this.put(g,m);}
 prism(r:Ring,y:number,h:number,m:T.Material){const s=new T.Shape(r.map(([x,z])=>new T.Vector2(x,-z))),g=new T.ExtrudeGeometry(s,{depth:h,steps:1,bevelEnabled:false,curveSegments:1});g.rotateX(-Math.PI/2);g.translate(0,y,0);this.put(g,m);}
 cylinder(x:number,y:number,z:number,r:number,h:number,m:T.Material,r2=r){const g=new T.CylinderGeometry(r,r2,h,24);g.translate(x,y+h/2,z);this.put(g,m);}
 facade(a:number[],b:number[],y:number,h:number,glass:T.Material,frame:T.Material,pitch=1.975,firstRow=0){const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=dz/len,nz=-dx/len;const at=(u:number,v:number,off=0):Point=>[a[0]+dx*u/len+nx*off,v,a[1]+dz*u/len+nz*off];
 const cols=Math.max(1,Math.round(len/1.28)),rows=Math.max(1,Math.round(h/pitch));
 // Match the physical divisions; integer phase varies rooms between faces
 // without moving any lighting boundary away from its metal frame.
 const phase=Math.round(a[0]*17+a[1]*31+len*7);
 this.quad(at(0,y),at(0,y+h),at(len,y+h),at(len,y),glass,glass.userData.architecturalPaneGrid?[[phase,firstRow],[phase,firstRow+rows],[phase+cols,firstRow+rows],[phase+cols,firstRow]]:undefined);
 for(let i=0;i<=cols;i++){const u=i*len/cols;this.quad(at(Math.max(0,u-.024),y,.025),at(Math.max(0,u-.024),y+h,.025),at(Math.min(len,u+.024),y+h,.025),at(Math.min(len,u+.024),y,.025),frame);}for(let j=0;j<=rows;j++){const v=y+j*h/rows;this.quad(at(0,Math.max(y,v-.025),.026),at(0,Math.min(y+h,v+.025),.026),at(len,Math.min(y+h,v+.025),.026),at(len,Math.max(y,v-.025),.026),frame);}}
 glazed(r:Ring,y:number,h:number,glass:T.Material,frame:T.Material,soffit:T.Material){for(let i=0;i<r.length;i++)this.facade(r[i],r[(i+1)%r.length],y,h,glass,frame);this.prism(r,y-.28,.28,soffit);this.prism(r,y+h,.12,frame);}
 finish(name:string){for(const [m,parts]of this.bins){const g=mergeGeometries(parts,false)!;parts.forEach(p=>p.dispose());g.computeBoundingSphere();const mesh=new T.Mesh(g,m);mesh.name=m.name;mesh.castShadow=mesh.receiveShadow=true;this.root.add(mesh);}this.bins.clear();this.root.name=name;return this.root;}
}
export const octagon=(w:number,c:number):Ring=>[[-w+c,-w],[w-c,-w],[w,-w+c],[w,w-c],[w-c,w],[-w+c,w],[-w,w-c],[-w,-w+c]];
