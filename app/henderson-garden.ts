import * as T from 'three';
import {leafCanopy} from './leaf-canopy';

/** Garden in access-design coordinates; the access module places it on the surveyed park parcel. */
export function buildHendersonGarden(ring:number[][],floor:number,silver:T.Material){
 const root=new T.Group();root.name='Henderson_layered_reference_garden';
 let seed=4271;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const add=(g:T.BufferGeometry,m:T.Material,name:string)=>{const o=new T.Mesh(g,m);o.name=name;o.castShadow=true;o.receiveShadow=true;root.add(o);return o;};
 const stone=new T.MeshStandardMaterial({name:'Garden_curved_grey_seat_edges',color:0xaeb4b4,roughness:.85});
 const soil=new T.MeshStandardMaterial({name:'Garden_dark_mulch',color:0x34392b,roughness:1});
 const bark=new T.MeshStandardMaterial({name:'Garden_textured_branches',color:0x5b5140,roughness:.94});
 const foliageColors=[0x18391b,0x355322,0x49632c,0x667235,0x28462a];
 const foliage=foliageColors.map((color,i)=>new T.MeshStandardMaterial({name:'Garden_individual_leaves_'+i,color,roughness:.87,side:T.DoubleSide,vertexColors:true}));
 const innerFoliage=foliageColors.map((color,i)=>new T.MeshStandardMaterial({name:'Garden_dense_inner_foliage_'+i,color:new T.Color(color).multiplyScalar(.72),roughness:1}));
 const fernMat=new T.MeshStandardMaterial({name:'Garden_fern_leaflets',color:0x3f772e,side:T.DoubleSide,roughness:.8});
 const bloom=[0x8586bf,0xc6ceda,0xc5a151].map((color,i)=>new T.MeshStandardMaterial({name:'Garden_flower_petals_'+i,color,roughness:.8,side:T.DoubleSide}));
 const pavingMat=new T.MeshStandardMaterial({name:'Garden_light_grey_small_bonded_pavers',color:0xc0c3c4,roughness:.88,bumpScale:.009});
 if(typeof document!=='undefined'){
  const color=document.createElement('canvas'),height=document.createElement('canvas');color.width=color.height=height.width=height.height=1024;
  const ctx=color.getContext('2d')!,bump=height.getContext('2d')!;ctx.fillStyle='#747b7d';ctx.fillRect(0,0,1024,1024);bump.fillStyle='#505050';bump.fillRect(0,0,1024,1024);
  // 35 × 20 cm offset pavers, a 4 mm recessed joint, and restrained stone variation.
  for(let row=0;row<14;row++)for(let col=-1;col<9;col++){const x=col*128+(row%2)*64,y=row*1024/14,w=128,h=1024/14,shade=151+Math.floor(rand()*23);ctx.fillStyle=`rgb(${shade},${shade+3},${shade+4})`;ctx.fillRect(x+1.5,y+1.4,w-3,h-2.8);bump.fillStyle='#dedede';bump.fillRect(x+1.5,y+1.4,w-3,h-2.8);bump.fillStyle='#f1f1f1';bump.fillRect(x+3,y+3,w-6,h-6);
   for(let n=0;n<85;n++){const px=x+4+rand()*(w-8),py=y+4+rand()*(h-8);ctx.fillStyle=rand()>.5?'rgba(255,255,255,.08)':'rgba(30,40,45,.07)';ctx.fillRect(px,py,.6+rand()*1.4,.5+rand());}
  }
  const map=new T.CanvasTexture(color),relief=new T.CanvasTexture(height);map.colorSpace=T.SRGBColorSpace;for(const t of [map,relief]){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;}pavingMat.map=map;pavingMat.bumpMap=relief;
 }
 const pavingGeo=new T.ShapeGeometry(new T.Shape(ring.map(([x,z])=>new T.Vector2(x,-z)))),pos=pavingGeo.getAttribute('position'),uv=pavingGeo.getAttribute('uv');for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/2.8,-pos.getY(i)/2.8);
 const paving=add(pavingGeo,pavingMat,'Henderson_grey_small_brick_paving');paving.rotation.x=-Math.PI/2;paving.position.y=floor;paving.castShadow=false;
 const leafGeos=[leafCanopy(101,120),leafCanopy(281,190),leafCanopy(739,240)],innerGeo=new T.IcosahedronGeometry(1,1);
 // Broader individual leaves retain a readable silhouette at walking-camera distance.
 for(const g of leafGeos){const p=g.getAttribute('position');for(let i=0;i<p.count;i+=12){const x=p.getX(i+2),y=p.getY(i+2),z=p.getZ(i+2);for(let j=i;j<i+12;j++)p.setXYZ(j,x+(p.getX(j)-x)*1.8,y+(p.getY(j)-y)*1.8,z+(p.getZ(j)-z)*1.8);}g.computeVertexNormals();}
 function cloud(x:number,y:number,z:number,rx:number,ry:number,rz:number,index:number,density=0){const o=add(leafGeos[density],foliage[index%foliage.length],'Garden_fine_leaf_cluster');o.position.set(x,y,z);o.scale.set(rx,ry,rz);o.rotation.y=rand()*Math.PI*2;const inner=add(innerGeo,innerFoliage[index%foliage.length],'Garden_dense_shaded_leaf_interior');inner.position.copy(o.position);inner.scale.set(rx*.55,ry*.6,rz*.55);inner.rotation.y=o.rotation.y;return o;}
 function branch(a:T.Vector3,b:T.Vector3,r:number){const d=b.clone().sub(a),o=add(new T.CylinderGeometry(r*.56,r,d.length(),7),bark,'Garden_visible_tree_branch');o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());}
 const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
 const beds=[{x:-15.5,z:32.5,rx:8,rz:4.65,phase:.6},{x:-11.5,z:44,rx:9,rz:4.75,phase:2},{x:13.8,z:43.5,rx:7,rz:4.65,phase:1},{x:18,z:29,rx:2.45,rz:2.45,phase:0},{x:3.3,z:27.9,rx:5.8,rz:1.65,phase:2.8}];
 for(const bed of beds){const {x,z,rx,rz,phase}=bed;const shape=new T.Shape(Array.from({length:97},(_,i)=>{const a=i/96*Math.PI*2,r=1+.10*Math.sin(3*a+phase)+.04*Math.sin(2*a-phase);return new T.Vector2(x+Math.cos(a)*rx*r,-z-Math.sin(a)*rz*r);}));
  const base=new T.ExtrudeGeometry(shape,{depth:.34,bevelEnabled:true,bevelSize:.13,bevelThickness:.1,bevelSegments:3,steps:1});base.rotateX(-Math.PI/2);base.translate(0,floor,0);add(base,stone,'Garden_organic_stone_seat_rim');
  const planting=add(new T.ShapeGeometry(shape),soil,'Garden_recessed_planting_soil');planting.rotation.x=-Math.PI/2;planting.position.set(x*.04,floor+.445,z*.04);planting.scale.set(.96,.96,1);
  const count=Math.round(rx*rz*2.1);
  for(let i=0;i<count;i++){const a=i*2.39996,r=Math.sqrt((i+.5)/count)*.89,px=x+Math.cos(a)*rx*r,pz=z+Math.sin(a)*rz*r,h=.28+rand()*.42;cloud(px,floor+.6+h*.25,pz,.65+rand()*.25,h,.6+rand()*.22,(i+Math.floor(x))%5+5);
   // Grasses and violet/white/yellow flower sprays enrich the bed edges.
   if(i%3===0){const verts:number[]=[];for(let k=0;k<9;k++){const az=rand()*Math.PI*2,dx=Math.cos(az),dz=Math.sin(az),tip=.35+rand()*.55;verts.push(px-.018*dz,floor+.4,pz+.018*dx,px+.018*dz,floor+.4,pz-.018*dx,px+dx*.22,floor+.4+tip,pz+dz*.22);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.computeVertexNormals();add(g,fernMat,'Garden_ornamental_grass_blades');}
   if(i%5===0)for(let f=0;f<5;f++){const px2=px+(rand()-.5)*.6,pz2=pz+(rand()-.5)*.6,y=floor+.7+rand()*.45;branch(V(px2,floor+.4,pz2),V(px2,y,pz2),.013);const petal=add(new T.SphereGeometry(.055,5,3),bloom[i%3],'Garden_small_flower_cluster');petal.position.set(px2,y,pz2);petal.scale.set(1.2,.65,1.2);}
  }
 }
 // Tall narrow trees, with visible trunks and layered branching, anchor the outer islands.
 for(const [x,z,h]of [[-21,32,10.8],[-16.5,30,8.6],[-18,44,11.5],[-9,46,8.8],[17,45,9.5]]){
  branch(V(x,floor+.4,z),V(x+.15,floor+h,z),.17);
  for(let j=0;j<10;j++){const t=j/10,y=floor+1.4+t*(h-1.4),r=1.15*(1-t)+.25;for(let k=0;k<3;k++){const a=j*.8+k*2.094,px=x+Math.cos(a)*r*.6,pz=z+Math.sin(a)*r*.6;branch(V(x,y-.2,z),V(px,y+.2,pz),.035*(1-t)+.008);cloud(px,y+.4,pz,r*.72,.65,r*.72,j%2?0:4,1);}}
 }
 for(const [x,z,h]of [[-8,31.7,5.6],[-5,44.8,5.2],[12,45,6.1]]){branch(V(x,floor+.4,z),V(x,floor+h*.75,z),.15);for(let j=0;j<8;j++){const a=j*2.4,r=1.2+rand()*.8,p=V(x+Math.cos(a)*r,floor+h-1+rand(),z+Math.sin(a)*r);branch(V(x,floor+h*.55,z),p,.065);cloud(p.x,p.y,p.z,1.25,.8,1.15,j%3+1,2);}}
 // Arching fern fronds are composed of paired pointed leaflets, not solid blobs.
 for(const [x,z]of [[-18,33],[-10,33],[-16,45],[-9,42],[10,43],[18,43],[18,29]])for(let f=0;f<9;f++){
  const a=f*Math.PI*2/9,len=1.3+rand()*.65,verts:number[]=[];
  for(let j=1;j<15;j++){const t=j/15,px=x+Math.cos(a)*len*t,pz=z+Math.sin(a)*len*t,y=floor+.55+Math.sin(t*Math.PI*.8)*.85,w=Math.sin(t*Math.PI)*.32;for(const sign of [-1,1]){const tx=px-Math.sin(a)*w*sign+Math.cos(a)*.12,tz=pz+Math.cos(a)*w*sign+Math.sin(a)*.12;verts.push(px,y,pz,tx,y+.035,tz,px+Math.cos(a)*.13,y+.03,pz+Math.sin(a)*.13);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.computeVertexNormals();add(g,fernMat,'Garden_individual_fern_leaflets');
 }
 // Central open sculpture and its dark segmented circular stone apron.
 const apronMat=new T.MeshStandardMaterial({name:'Garden_sculpture_dark_radial_pavers',color:0x626c6c,roughness:.86});
 const apron=add(new T.CylinderGeometry(3.25,3.25,.10,96),apronMat,'Garden_circular_sculpture_apron');apron.position.set(-1,floor+.055,37);
 const seamMat=new T.MeshStandardMaterial({name:'Garden_stone_joints',color:0x3d4849,roughness:1});
 for(let i=0;i<40;i++){const a=i*Math.PI/20;const joint=add(new T.BoxGeometry(.018,.006,1.22),seamMat,'Garden_radial_paver_joint');joint.position.set(-1+Math.sin(a)*2.63,floor+.109,37+Math.cos(a)*2.63);joint.rotation.y=a;}
 for(const radius of [1.1,2.02,3.2]){const line=add(new T.TorusGeometry(radius,.016,4,96),seamMat,'Garden_concentric_stone_joint');line.rotation.x=Math.PI/2;line.position.set(-1,floor+.112,37);}
 for(let i=0;i<48;i++){const a=i*Math.PI/24,pts=Array.from({length:12},(_,j)=>{const t=j/11,r=.28+3.1*t*t;return V(-1+Math.cos(a)*r,floor+.17+4*t,37+Math.sin(a)*r);});add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,.025,5,false),silver,'Garden_radial_sculpture_rib');}
 for(const y of [.4,1.4,2.5,3.5]){const t=y/4,r=.28+3.1*t*t,o=add(new T.TorusGeometry(r,.022,5,64),silver,'Garden_sculpture_horizontal_ring');o.rotation.x=Math.PI/2;o.position.set(-1,floor+.17+y,37);}
 root.userData.paving='Light grey 35 x 20 cm running-bond pavers, 4 mm joints';
 return root;
}
