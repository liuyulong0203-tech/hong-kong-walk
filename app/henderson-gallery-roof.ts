import * as T from 'three';

type RoofStrip={points:T.Vector3[];width:number};
// Only the weather cover rounds this corner: the level three-way walking
// junction and its uncovered connection to the spiral stair stay unchanged.
export function hendersonGalleryRoofLayout(main:RoofStrip,link:RoofStrip){
 let a=main.points.length-1,b=0,dist=0;
 while(a>1&&dist<3.4){dist+=main.points[a].distanceTo(main.points[a-1]);a--;}
 dist=0;while(b<link.points.length-2&&dist<3.4){dist+=link.points[b].distanceTo(link.points[b+1]);b++;}
 const start=main.points[a],end=link.points[b],d0=main.points[a+1].clone().sub(main.points[a-1]).normalize(),d1=link.points[b+1].clone().sub(link.points[b-1]).normalize();
 const handle=start.distanceTo(end)*.4;
 const turn=new T.CubicBezierCurve3(start,start.clone().addScaledVector(d0,handle),end.clone().addScaledVector(d1,-handle),end);
 const n=Math.max(20,Math.ceil(turn.getLength()/.24)),points=main.points.slice(0,a+1).map(p=>p.clone()),widths=points.map(()=>main.width);
 const junctionFrom=points.length-1;
 for(let i=1;i<=n;i++){const t=i/n;points.push(turn.getPointAt(t));widths.push(T.MathUtils.lerp(main.width,link.width,t*t*(3-2*t)));}
 const junctionTo=points.length-1;
 points.push(...link.points.slice(b+1).map(p=>p.clone()));widths.push(...link.points.slice(b+1).map(()=>link.width));
 return {points,widths,junctionFrom,junctionTo};
}

export function buildHendersonGalleryRoof(main:RoofStrip,link:RoofStrip,silver:T.Material,mirror:T.Material,joint:T.Material){
 const root=new T.Group(),layout=hendersonGalleryRoofLayout(main,link),{points,widths}=layout;
 const positions:number[]=[],indices:number[]=[],profile=(w:number)=>[[-w-.08,2.72],[-w-.16,2.93],[-w+.02,3.23],[-w+.45,3.42],[0,3.5],[w-.45,3.42],[w-.02,3.23],[w+.16,2.93],[w+.08,2.72],[w-.13,2.75],[0,2.91],[-w+.13,2.75]];
 const section=(i:number,o:number,h:number)=>{const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz);return new T.Vector3(points[i].x+dz/n*o,points[i].y+h,points[i].z-dx/n*o);};
 for(let i=0;i<points.length;i++)for(const [o,h] of profile(widths[i]/2))positions.push(...section(i,o,h).toArray());
 const g=new T.BufferGeometry(),stride=12;
 // A single closed section gives the whole roof shared vertices at the turn;
 // no square cut ends, overlapping roof sheets, or open silver edge remain.
 for(let i=0;i<points.length-1;i++)for(let j=0;j<stride;j++){const next=(j+1)%stride,a=i*stride+j,b=i*stride+next,c=a+stride,d=b+stride,offset=indices.length;indices.push(a,c,b,b,c,d);g.addGroup(offset,6,j===9||j===10?1:0);}
 for(const i of[0,points.length-1]){const contour=profile(widths[i]/2).map(([x,y])=>new T.Vector2(x,y));const offset=indices.length;for(const face of T.ShapeUtils.triangulateShape(contour,[])){const [a,b,c]=face.map(k=>i*stride+k);indices.push(...(i===0?[a,b,c]:[a,c,b]));}g.addGroup(offset,indices.length-offset,0);}
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
 // Landmark/world batching accepts one material per mesh. Split the closed
 // shell's index groups, retaining identical boundary coordinates and normals.
 for(const materialIndex of[0,1]){const part=new T.BufferGeometry(),partIndices:number[]=[];part.setAttribute('position',g.getAttribute('position'));part.setAttribute('normal',g.getAttribute('normal'));
  for(const group of g.groups)if(group.materialIndex===materialIndex)partIndices.push(...indices.slice(group.start,group.start+group.count));part.setIndex(partIndices);
  const shell=new T.Mesh(part,materialIndex===0?silver:mirror);shell.name=materialIndex===0?'Henderson_curved_corridor_canopy':'Henderson_sheltered_gallery_mirrored_ceiling';shell.castShadow=true;shell.receiveShadow=true;root.add(shell);
 }
 let station=0,nextSeam=0;
 for(let i=0;i<points.length;i++){if(i)station+=points[i].distanceTo(points[i-1]);if(station<nextSeam)continue;nextSeam=station+1.8;
  const line=profile(widths[i]/2).slice(0,9).map(([o,h])=>section(i,o,h+.008)),seam=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(line),18,.012,6,false),joint);seam.name='Henderson_roof_panel_seam';root.add(seam);
 }
 return root;
}
