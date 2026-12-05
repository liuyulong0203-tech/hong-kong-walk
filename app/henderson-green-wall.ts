import * as T from 'three';
import {leafCanopy} from './leaf-canopy';

/** Photo-derived service facade and paved forecourt, in Henderson local coordinates. */
export function buildHendersonGreenWall(at:(u:number,y:number,offset?:number)=>T.Vector3,silver:T.Material,glass:T.Material){
 const root=new T.Group();root.name='Henderson_reference_living_facade';
 let seed=1783;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const add=(g:T.BufferGeometry,m:T.Material,name:string)=>{const o=new T.Mesh(g,m);o.name=name;o.castShadow=true;o.receiveShadow=true;root.add(o);return o;};
 const green=[0x3c5925,0x496829,0x5c7631,0x697e35,0x42652c].map((color,i)=>new T.MeshStandardMaterial({name:'Henderson_dense_living_leaves_'+i,color,roughness:.88,side:T.DoubleSide}));
 const backingGreen=new T.MeshStandardMaterial({name:'Henderson_dense_green_backing',color:0x3b5424,roughness:1});
 const dark=new T.MeshStandardMaterial({name:'Henderson_green_wall_recess',color:0x202c20,roughness:.95});
 const stone=new T.MeshStandardMaterial({name:'Henderson_service_grey_stone',color:0x929a99,roughness:.85});
 const bark=new T.MeshStandardMaterial({color:0x645a45,roughness:1});
 const win=[.647,.774],half=.0095;
 const top=(u:number)=>10.8+2.85*Math.pow(Math.max(0,Math.sin((u-.51)/.46*Math.PI)),.45);
 const hole=(u:number,y:number)=>win.some(w=>Math.abs(u-w)<half&&y>1.05&&y<10.8);
 function patch(a:number,b:number,lo:number,hi:number,m:T.Material,offset:number,name:string){const ps:number[]=[];for(let i=0;i<8;i++){const u=a+(b-a)*i/8,v=a+(b-a)*(i+1)/8,p=[at(u,lo,offset),at(v,lo,offset),at(v,hi,offset),at(u,hi,offset)];for(const k of [0,1,3,1,2,3])ps.push(...p[k].toArray());}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.computeVertexNormals();return add(g,m,name);}
 function rod(a:T.Vector3,b:T.Vector3,r:number,m:T.Material,name:string){const d=b.clone().sub(a),o=add(new T.CylinderGeometry(r,r,d.length(),6),m,name);o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());}
 function trim(points:T.Vector3[],r:number){add(new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*2,r,6,false),silver,'Henderson_curved_living_wall_edge');}
 const leafVertices=green.map(()=>[] as number[]);
 for(let i=0;i<480;i++){const u=.51+(i+.5)/480*.46,hi=top(u);patch(u-.46/960,u+.46/960,.25,hi,backingGreen,-1.5,'Henderson_living_wall_substrate');
  for(let y=.4;y<hi-.1;y+=.14){const v=u+(rand()-.5)*.0018,h=y+rand()*.12;if(hole(v,h))continue;
   const out=-1.22+rand()*.28,center=at(v,h,out),tangent=at(v+.0001,h,out).sub(center).normalize(),verts=leafVertices[Math.floor(rand()*green.length)];
   for(let j=0;j<2;j++){const r=.075+rand()*.05,leaf=center.clone().addScaledVector(tangent,(rand()-.5)*.19);leaf.y+=(rand()-.5)*.14;const a=leaf.clone().addScaledVector(tangent,-r),b=leaf.clone().addScaledVector(tangent,r);a.y-=r*.3;b.y+=r*.3;const tip=leaf.clone();tip.y+=r*1.3;const low=leaf.clone();low.y-=r;for(const p of [a,b,tip,a,low,b])verts.push(...p.toArray());}
  }
 }
 for(let i=0;i<green.length;i++){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(leafVertices[i],3));g.computeVertexNormals();add(g,green[i],'Henderson_individual_vertical_wall_leaves');}
 trim(Array.from({length:121},(_,i)=>{const u=.51+.46*i/120;return at(u,top(u),-.95);} ),.10);
 for(let i=0;i<74;i++){const u=.514+i*.452/73;for(let j=0;j<3;j++){const lo=.35+j*4.4,hi=Math.min(top(u)-.12,lo+4.4);if(hi<=lo)continue;if(win.some(w=>Math.abs(u-w)<half+.003)&&lo<10.8)continue;rod(at(u,lo,-.86),at(u,hi,-.86),.025,silver,'Henderson_stainless_green_wall_vertical_rod');}
  if(i%3===0){const y=2.1+(i%5)*1.9;if(!hole(u,y)&&!hole(u+.0058,y))rod(at(u,y,-.85),at(u+.0058,y,-.85),.023,silver,'Henderson_green_wall_staggered_tie');}
 }
 for(const u of win){patch(u-half,u+half,1.05,10.8,glass,-1.16,'Henderson_tall_recessed_service_window');
  for(const edge of [u-half,u+half])rod(at(edge,1,-.78),at(edge,10.9,-.78),.085,silver,'Henderson_tall_window_jamb');
  for(const y of [1,4.15,7.15,10.9])rod(at(u-half,y,-.78),at(u+half,y,-.78),.065,silver,'Henderson_window_transom');
  patch(u-half+.0006,u+half-.0006,1.15,4.1,dark,-.98,'Henderson_window_louvre_backing');
  for(let y=1.25;y<4.1;y+=.13)rod(at(u-half+.0007,y,-.82),at(u+half-.0007,y,-.82),.027,silver,'Henderson_service_window_louvre');
 }
 // Alternating grey stone strips sit in the narrow forecourt outside the planted face.
 const paving=new T.MeshStandardMaterial({name:'Henderson_forecourt_jointed_grey_paving',color:0xa7adae,roughness:.9});
 for(let i=0;i<50;i++){const u=.56+i*.35/50,v=u+.35/50;const ps=[at(u,.16,-.6),at(v,.16,-.6),at(v,.16,4.7),at(u,.16,4.7)],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,1,3,1,2,3].flatMap(k=>ps[k].toArray()),3));g.computeVertexNormals();add(g,i%6<2?stone:paving,'Henderson_service_forecourt_grey_strip');}
 for(let i=0;i<100;i++){const u=.56+i*.35/100;rod(at(u,.173,-.58),at(u,.173,4.68),.009,stone,'Henderson_forecourt_paver_joint');}
 for(let off=-.3;off<4.7;off+=.42)for(let i=0;i<50;i++){const u=.56+i*.35/50;rod(at(u,.173,off),at(u+.35/50,.173,off),.008,stone,'Henderson_forecourt_cross_joint');}
 const canopy=leafCanopy(799,420),treeMaterials=green.map(m=>{const c=m.clone();c.name=m.name+'_canopy';c.vertexColors=true;return c;});
 for(let i=0;i<7;i++){const u=.596+i*.044,p=at(u,.28,.32);const trunkEnd=p.clone();trunkEnd.y=4.5+rand()*.7;rod(p,trunkEnd,.055,bark,'Henderson_layered_forecourt_tree_trunk');
  for(let j=0;j<5;j++){const o=add(canopy.clone(),treeMaterials[i%green.length],'Henderson_fine_layered_tree_canopy');o.position.copy(p);o.position.y=2.1+j*.67;o.scale.set(1.25-j*.15,.23,1.1-j*.12);}
  const bed=add(new T.CylinderGeometry(.66,.72,.35,14),stone,'Henderson_low_stone_planter');bed.position.copy(p);bed.position.y=.26;
 }
 for(let i=0;i<42;i++){const u=.575+i*.23/42,v=u+.23/42,p=at(u,.72,4.8);const a=at(u,.15,4.7),b=at(v,.15,4.7),c=at(v,.7,4.7),d=at(u,.7,4.7),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([a,b,d,b,c,d].flatMap(p=>p.toArray()),3));g.computeVertexNormals();add(g,stone,'Henderson_forecourt_retaining_planter');const plant=add(canopy.clone(),treeMaterials[i%5],'Henderson_cascading_edge_planting');plant.position.copy(p);plant.scale.set(.54,.58,.48);}
 // Recessed pedestrian entrance and slim warm wayfinding column.
 const doorU=.85;patch(doorU-.005,doorU+.005,.25,2.8,glass,-.72,'Henderson_recessed_service_door');for(const edge of [doorU-.005,doorU+.005])rod(at(edge,.2,-.57),at(edge,2.85,-.57),.06,silver,'Henderson_service_door_frame');
 const warm=new T.MeshStandardMaterial({name:'Henderson_forecourt_warm_wayfinding',color:0xe3bd83,emissive:0xffb959,emissiveIntensity:.3,roughness:.5});const marker=at(.875,1.4,3.5),body=add(new T.CylinderGeometry(.27,.27,2.4,20),warm,'Henderson_warm_wayfinding_pylon');body.position.copy(marker);for(const y of [.2,2.65]){const cap=add(new T.SphereGeometry(.28,16,8),silver,'Henderson_wayfinding_metal_cap');cap.position.copy(marker);cap.position.y=y;cap.scale.y=.5;}
 root.userData.leafCount=leafVertices.reduce((n,v)=>n+v.length/18,0);root.userData.tallWindows=2;return root;
}
