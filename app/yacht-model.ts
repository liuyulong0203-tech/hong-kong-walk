import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** Original 22 m sport yacht inspired by the supplied olive-gold reference. +Z is the bow. */
export function buildSportYacht(reflection?:T.Texture){
 const root=new T.Group();root.name='Olive_gold_sport_yacht';
 const gold=new T.MeshPhysicalMaterial({name:'Yacht_olive_gold_metal',color:0xa69c53,metalness:.83,roughness:.22,clearcoat:1,clearcoatRoughness:.16,envMap:reflection});
 const black=new T.MeshPhysicalMaterial({name:'Yacht_black_hull',color:0x101b1f,metalness:.48,roughness:.22,clearcoat:1,envMap:reflection});
 const glass=new T.MeshPhysicalMaterial({name:'Yacht_panoramic_smoked_glass',color:0x173341,metalness:.42,roughness:.10,transparent:true,opacity:.64,depthWrite:false,side:T.DoubleSide,envMap:reflection});
 const sideGlass=new T.MeshPhysicalMaterial({side:T.DoubleSide,name:'Yacht_side_glazing',color:0x102832,metalness:.69,roughness:.12,clearcoat:1,envMap:reflection});
 const silver=new T.MeshStandardMaterial({name:'Yacht_polished_metal',color:0xa8b6b8,metalness:.94,roughness:.18,envMap:reflection});
 const teak=new T.MeshStandardMaterial({side:T.DoubleSide,name:'Yacht_teak_deck',color:0x8d7454,roughness:.74});
 const seam=new T.MeshStandardMaterial({name:'Yacht_deck_seams',color:0x38392f,roughness:.82});
 const upholstery=new T.MeshStandardMaterial({name:'Yacht_ivory_upholstery',color:0xc5c4b3,roughness:.87});
 const lamp=new T.MeshStandardMaterial({color:0xffe4b1,emissive:0xffb653,emissiveIntensity:.6});
 const add=(g:T.BufferGeometry,m:T.Material,name:string)=>{const o=new T.Mesh(g,m);o.name=name;o.castShadow=true;o.receiveShadow=true;root.add(o);return o;};
 function box(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,r=.06){const o=add(r?new RoundedBoxGeometry(w,h,d,3,r):new T.BoxGeometry(w,h,d),m,'Yacht_fitted_detail');o.position.set(x,y,z);return o;}
 function face(points:number[][],m:T.Material,name:string){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();return add(g,m,name);}
 function rail(points:number[][],r:number,m=silver){return add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),Math.max(12,points.length*6),r,6,false),m,'Yacht_sculpted_trim');}
 const stations=[[-10,2.1,1.1],[-8,2.7,1.25],[-4,3,1.45],[0,3,1.55],[4,2.5,1.6],[7,1.65,1.55],[10,.35,1.05],[11,.025,.68]];
 // Faceted deep-V underbody and continuous upper gunwale, rather than a box-shaped hull.
 const section=(s:number[],k:number)=>{const [z,w,h]=s;const parts=[[0,-1.04],[.62,-.72],[.97,-.12],[1,h*.30],[.94,h*.78],[1,h],[.91,h+.14]];return [w*parts[k][0],parts[k][1],z];};
 for(const sign of [-1,1])for(let j=0;j<stations.length-1;j++)for(let k=0;k<6;k++){
  const p=[section(stations[j],k),section(stations[j+1],k),section(stations[j+1],k+1),section(stations[j],k+1)].map(p=>[p[0]*sign,p[1],p[2]]);if(sign>0)p.reverse();face(p,k<3?black:gold,'Yacht_lofted_hull');
 }
 face([[-2.1,1.1,-10],[2.1,1.1,-10],[2.1,-.12,-10],[-2.1,-.12,-10]],black,'Yacht_transom');
 for(const side of [-1,1]){
  const pts=stations.map(s=>[side*s[1],s[2]+.02,s[0]]);rail(pts,.045,silver);
  const lower=stations.slice(0,-1).map(s=>[side*s[1]*.974,.05,s[0]]);rail(lower,.06,gold);
  for(let j=0;j<6;j++){const a=stations[j],b=stations[j+1],z0=a[0]+.035,z1=b[0]-.035,w0=a[1]*1.002,w1=b[1]*1.002;
   face([[side*w0,.32,z0],[side*w1,.32+(j>4?.12:0),z1],[side*w1,b[2]-.19,z1],[side*w0,a[2]-.19,z0]],sideGlass,'Yacht_long_recessed_side_window');
  }
 }
 const deckShape=new T.Shape(stations.map(p=>new T.Vector2(p[1]*.9,-p[0])).concat([...stations].reverse().map(p=>new T.Vector2(-p[1]*.9,-p[0]))));
 const deckGeometry=new T.ShapeGeometry(deckShape);const deck=add(deckGeometry,teak,'Yacht_pointed_teak_deck');deck.rotation.x=-Math.PI/2;deck.position.y=1.16;
 for(let x=-2.45;x<=2.45;x+=.18)for(const [z0,z1]of [[-9.8,-6.4],[3.4,7.4]])if(Math.abs(x)<(z0>0?1.55:2.05))box(x,1.172,(z0+z1)/2,.012,.006,z1-z0,seam,0);
 // Recessed walk-around foredeck and stitched bow sun pads.
 box(0,1.31,5.5,3.55,.26,4.3,black,.13);
 for(let x=-1;x<=1;x++)for(let j=0;j<3;j++){const pad=box(x*1.07,1.50,4.3+j*1.25,1.02,.27,1.19,upholstery,.10);pad.rotation.x=j===0?-.12:0;}
 box(0,1.4,8.15,1.5,.13,1.05,sideGlass,.09);
 // Open aft cockpit, rear lounge and low swim platform.
 box(0,.58,-10.28,4.0,.24,1.08,teak,.14);
 box(0,1.4,-7.1,3.7,.43,2.4,upholstery,.16);box(0,1.72,-6.05,3.8,.52,.38,upholstery,.12);
 for(const side of [-1,1]){box(side*2.02,1.47,-3.6,.55,.38,3.1,upholstery,.12);box(side*2.25,1.85,-3.6,.2,.8,3.25,upholstery,.08);}
 box(0,1.45,-4.15,.14,.6,.14,silver,.03);box(0,1.78,-4.15,1.05,.09,1.65,teak,.1);
 for(const x of [-.95,.95]){box(x,1.5,-1.72,.64,.6,.62,black,.08);box(x,1.81,-1.72,.8,.19,.81,upholstery,.07);box(x,2.09,-2.05,.8,.65,.17,upholstery,.06);}
 box(0,1.92,.24,3.6,1.35,.9,black,.14);
 for(const x of [-.9,.35]){const screen=box(x,2.52,.02,.74,.035,.4,sideGlass,.015);screen.rotation.x=-.35;}
 const wheel=add(new T.TorusGeometry(.23,.032,8,28),silver,'Yacht_helm_wheel');wheel.position.set(.94,2.28,-.37);wheel.rotation.x=-.35;
 for(let i=0;i<3;i++){const a=i*Math.PI*2/3;rail([[.94,2.28,-.39],[.94+Math.sin(a)*.21,2.28+Math.cos(a)*.21,-.39]],.02);}
 // Swept wraparound screen and a thin coupe roof with raised tail.
 face([[-2.22,1.63,2.3],[2.22,1.63,2.3],[1.73,3.3,.15],[-1.73,3.3,.15]],glass,'Yacht_forward_panoramic_windscreen');
 for(const sign of [-1,1]){face([[sign*2.22,1.63,2.3],[sign*1.73,3.3,.15],[sign*1.98,3.42,-4.8],[sign*2.42,1.55,-5.6]],glass,'Yacht_curved_side_windscreen');rail([[sign*2.22,1.6,2.3],[sign*1.76,3.28,.15],[sign*1.98,3.48,-4.9],[sign*2.1,3.54,-6.3]],.07,black);}
 const canopy=new T.Shape();canopy.moveTo(-1.55,-.2);canopy.quadraticCurveTo(0,-.65,1.55,-.2);canopy.quadraticCurveTo(1.92,1.25,2.18,6.3);canopy.quadraticCurveTo(0,6.78,-2.18,6.3);canopy.quadraticCurveTo(-1.92,1.25,-1.55,-.2);const roofGeometry=new T.ExtrudeGeometry(canopy,{depth:.13,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.055,bevelThickness:.04,curveSegments:18});roofGeometry.rotateX(-Math.PI/2);const roofPositions=roofGeometry.getAttribute('position');for(let i=0;i<roofPositions.count;i++)roofPositions.setY(i,roofPositions.getY(i)+3.36-roofPositions.getZ(i)*.023);roofGeometry.computeVertexNormals();add(roofGeometry,gold,'Yacht_swept_coupe_canopy');rail(canopy.getPoints(32).map(p=>[p.x,3.52+p.y*.023,-p.y]),.026,silver);
 box(0,3.57,-5.6,1.45,.12,1.1,sideGlass,.08);
 rail([[0,3.6,-4.7],[0,4.35,-4.75],[0,4.9,-4.95]],.035);rail([[-.65,4.15,-4.8],[.65,4.15,-4.8]],.035);
 const radar=box(0,4.42,-4.77,1.8,.15,.23,silver,.06);radar.rotation.y=.2;
 for(const side of [-1,1]){rail([[side*2.04,1.24,-8.9],[side*2.12,1.9,-8.85],[side*2.36,1.86,-6.5]],.025);for(const z of [-8,2.8,7.8]){const x=side*(z>7?1.1:z>0?2.35:2.4);box(x,1.46,z,.24,.07,.12,silver,.015);}const light=box(side*2.11,1.59,2.5,.05,.07,.52,lamp,.02);light.material=new T.MeshStandardMaterial({color:side<0?0xff3030:0x40dc74,emissive:side<0?0xff3030:0x40dc74,emissiveIntensity:.5});}
 for(const z of [-9.4,-8.9])box(0,.724,z,3.1,.014,.012,seam,0);
 // Batch opaque fitted parts, keeping transparent glazing separate for correct sorting.
 root.updateMatrixWorld(true);const bins=new Map<T.Material,T.BufferGeometry[]>();for(const o of [...root.children])if(o instanceof T.Mesh&&!Array.isArray(o.material)){let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);if(!g.getAttribute('uv'))g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2));const a=bins.get(o.material)||[];a.push(g);bins.set(o.material,a);root.remove(o);o.geometry.dispose();}
 for(const [m,gs]of bins){const g=mergeGeometries(gs,false)!;gs.forEach(g=>g.dispose());add(g,m,m.name||'Yacht_details');}
 root.userData.length=22;root.userData.width=6;root.userData.helm=[.94,1.16,-.85];return root;
}
