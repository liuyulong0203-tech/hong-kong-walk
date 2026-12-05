import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** Original, editable travel-boy character. Metres, feet at origin, +Z forward. */
export function createPlayerBoy(){
 const root=new T.Group();root.name='Hong_Kong_travel_boy_v2';
 const body=new T.Group();root.add(body);
 const mat=(name:string,c:number,r=.78)=>{const m=new T.MeshStandardMaterial({color:c,roughness:r});m.name=name;return m;};
 const skin=mat('Warm porcelain skin',0xf3c6a3,.72),ear=mat('Warm ear detail',0xd79980),hair=mat('Espresso hair',0x302725,.68),hairLight=mat('Hair highlights',0x493730),teal=mat('Harbour teal cotton',0x23646a),tealDark=mat('Ribbed petrol trim',0x194a51),cream=mat('Ivory cotton',0xf6e9d1),navy=mat('Indigo twill',0x34465b),stitch=mat('Twill seams',0x728393),white=mat('Shoe ivory',0xf4efdf),orange=mat('Terracotta canvas',0xc66b42),gold=mat('Warm brass hardware',0xc3a76e,.38),black=mat('Espresso eyes',0x1c181b,.24),iris=mat('Amber iris',0x704734,.3),sole=mat('Gum rubber',0x96714e),mouth=mat('Smile',0x813f3e),tongue=mat('Smile warmth',0xdc8d89);
 const rounded=new RoundedBoxGeometry(1,1,1,5,.23),sphere=new T.SphereGeometry(1,32,24);
 const mesh=(p:T.Object3D,g:T.BufferGeometry,m:T.Material)=>{const o=new T.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;p.add(o);return o;};
 const box=(p:T.Object3D,m:T.Material,x:number,y:number,z:number,a:number,b:number,c:number)=>{const o=mesh(p,rounded,m);o.position.set(x,y,z);o.scale.set(a,b,c);return o;};
 const ball=(p:T.Object3D,m:T.Material,x:number,y:number,z:number,a:number,b=a,c=a)=>{const o=mesh(p,sphere,m);o.position.set(x,y,z);o.scale.set(a,b,c);return o;};
 const line=(p:T.Object3D,m:T.Material,points:number[][],radius=.004)=>mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v as [number,number,number]))),Math.max(12,points.length*5),radius,6,false),m);
 const patch=(kind:'cap'|'jacket'|'bag')=>{const c=document.createElement('canvas');c.width=256;c.height=256;const x=c.getContext('2d')!;x.fillStyle='#f2e5c9';x.fillRect(0,0,256,256);x.strokeStyle='#bba67d';x.lineWidth=5;x.setLineDash([9,7]);x.strokeRect(13,13,230,230);x.setLineDash([]);x.fillStyle='#26575d';x.textAlign='center';x.textBaseline='middle';
  if(kind==='cap'){x.beginPath();x.moveTo(66,142);x.lineTo(190,142);x.lineTo(165,174);x.lineTo(88,174);x.closePath();x.fill();x.fillStyle='#c16943';x.beginPath();x.moveTo(122,61);x.lineTo(122,133);x.lineTo(72,133);x.closePath();x.fill();x.beginPath();x.moveTo(132,79);x.lineTo(184,134);x.lineTo(132,134);x.closePath();x.fill();x.font='bold 27px sans-serif';x.fillStyle='#26575d';x.fillText('HONG KONG',128,205);}
  else if(kind==='bag'){x.lineWidth=8;x.strokeStyle='#26575d';x.strokeRect(81,47,94,120);x.fillRect(92,60,72,30);x.fillRect(92,107,72,34);x.beginPath();x.arc(93,178,10,0,7);x.arc(163,178,10,0,7);x.fill();x.font='bold 24px sans-serif';x.fillText('CITY EXPLORER',128,219);}
  else{x.font='bold 74px sans-serif';x.fillText('HK',128,105);x.font='bold 26px sans-serif';x.fillText('HARBOUR',128,171);}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return new T.MeshStandardMaterial({map:t,roughness:.9});};

 // Soft layered varsity jacket, with a real shirt beneath the open front.
 box(body,teal,0,.827,-.01,.50,.405,.315);
 box(body,cream,0,.856,.14,.198,.335,.047);
 for(const s of [-1,1]){
  const panel=box(body,teal,s*.166,.852,.127,.18,.34,.09);panel.rotation.z=s*-.035;
  box(body,tealDark,s*.174,.674,.005,.195,.065,.328);
  line(body,cream,[[s*.266,.66,.053],[s*.25,.661,.135],[s*.205,.662,.169],[s*.09,.662,.17]],.005);
  const collar=box(body,cream,s*.105,1.029,.124,.135,.082,.094);collar.rotation.z=s*-.36;
  line(body,tealDark,[[s*.188,.77,.18],[s*.139,.735,.181],[s*.091,.702,.177]],.009);
  for(let j=0;j<7;j++)box(body,cream,s*.16+(j-3)*.011,.774+(j-3)*.009,.184,.006,.003,.003);
  line(body,tealDark,[[s*.26,.96,.028],[s*.274,.898,.064],[s*.256,.786,.132]],.003);
 }
 box(body,patch('jacket'),-.164,.914,.18,.081,.086,.014);
 for(let i=0;i<4;i++){ball(body,gold,.074,.731+i*.068,.19,.009,.009,.005);ball(body,tealDark,.074,.731+i*.068,.194,.003);}
 ball(body,skin,0,1.048,.008,.091,.09,.086);

 const head=new T.Group();head.name='Expressive_face_and_six_panel_cap';head.position.set(0,1.285,.022);body.add(head);
 // One continuous face: broad cheeks, a gently tapering chin and no overlapping face shells.
 const headGeometry=sphere.clone(),a=headGeometry.getAttribute('position');
 for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),cheek=1+.065*Math.exp(-Math.pow((y+.26)/.42,2));a.setXYZ(i,x*.326*cheek,y*.313,z*.278);}
 headGeometry.computeVertexNormals();mesh(head,headGeometry,skin);
 const faceZ=(x:number,y:number)=>.278*Math.sqrt(Math.max(.02,1-(x/.338)**2-(y/.313)**2));
 for(const s of [-1,1]){ball(head,skin,s*.322,-.028,.001,.061,.084,.052);ball(head,ear,s*.351,-.026,.034,.027,.043,.014);ball(head,skin,s*.351,-.044,.045,.023,.022,.014);}
 // A fitted hair cap with swept, tapered locks, rather than a row of identical beads.
 const hairVertices:number[]=[],hairIndices:number[]=[];
 for(let j=0;j<=24;j++)for(let i=0;i<=48;i++){const phi=i/48*Math.PI*2,th=j/24*(1.40+.17*(1-Math.max(0,Math.cos(phi)))+.90*Math.pow(Math.max(0,-Math.cos(phi)),.6));hairVertices.push(.350*Math.sin(th)*Math.sin(phi),.319*Math.cos(th),-.002+.287*Math.sin(th)*Math.cos(phi));}
 for(let j=0;j<24;j++)for(let i=0;i<48;i++){const n=j*49+i;hairIndices.push(n,n+49,n+1,n+1,n+49,n+50);}
 const hairGeometry=new T.BufferGeometry();hairGeometry.setAttribute('position',new T.Float32BufferAttribute(hairVertices,3));hairGeometry.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(hairVertices.length/3*2),2));hairGeometry.setIndex(hairIndices);hairGeometry.computeVertexNormals();mesh(head,hairGeometry,hair);
 for(const [x,y,z,sx,sy,sz,tilt] of [[-.24,.085,.183,.063,.135,.061,-.25],[-.176,.15,.227,.07,.13,.057,-.65],[-.079,.184,.263,.067,.106,.048,-.65],[.012,.202,.26,.063,.084,.047,-.67],[.101,.197,.241,.054,.074,.046,-.75],[.228,.079,.183,.055,.116,.062,.2]] as number[][]){const lock=ball(head,hair,x,y,z,sx,sy,sz);lock.rotation.z=tilt;}
 for(const s of [-1,1])line(head,hairLight,[[s*.294,.037,.132],[s*.29,.094,.148],[s*.26,.15,.166]],.003);
 const eyes:T.Group[]=[];
 for(const s of [-1,1]){
  const eye=new T.Group();eye.position.set(s*.12,.012,faceZ(s*.12,.012)+.004);eye.rotation.y=s*.26;head.add(eye);eyes.push(eye);
  ball(eye,hair,0,.004,0,.063,.081,.013);ball(eye,white,0,-.003,.007,.059,.075,.010);
  ball(eye,black,-s*.003,-.002,.016,.042,.060,.008);ball(eye,iris,-s*.003,-.02,.023,.030,.033,.004);ball(eye,black,-s*.003,.003,.026,.029,.042,.004);
  ball(eye,white,-.015,.023,.032,.014,.018,.004);ball(eye,white,.018,-.024,.030,.006,.008,.003);
  line(head,hair,[[s*.073,.119,faceZ(s*.073,.119)+.008],[s*.108,.129,faceZ(s*.108,.129)+.008],[s*.157,.119,faceZ(s*.157,.119)+.008]],.008);
 }
 ball(head,skin,0,-.067,.277,.034,.035,.039);
 // Soft blush decals hug the cheeks. The expression remains readable at walking distance.
 const blushCanvas=document.createElement('canvas');blushCanvas.width=64;blushCanvas.height=64;const bx=blushCanvas.getContext('2d')!,gradient=bx.createRadialGradient(32,32,2,32,32,31);gradient.addColorStop(0,'rgba(222,122,107,0.55)');gradient.addColorStop(.5,'rgba(222,122,107,0.28)');gradient.addColorStop(1,'rgba(222,122,107,0)');bx.fillStyle=gradient;bx.fillRect(0,0,64,64);const bt=new T.CanvasTexture(blushCanvas);bt.colorSpace=T.SRGBColorSpace;
 for(const s of [-1,1]){const cheek=mesh(head,new T.PlaneGeometry(.104,.06),new T.MeshBasicMaterial({map:bt,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));cheek.position.set(s*.199,-.082,faceZ(s*.199,-.082)+.01);cheek.rotation.y=s*.54;cheek.rotation.x=.2;cheek.castShadow=false;cheek.receiveShadow=false;}
 const smile=new T.Shape();smile.moveTo(-.046,0);smile.quadraticCurveTo(0,-.012,.046,0);smile.quadraticCurveTo(.031,-.052,0,-.053);smile.quadraticCurveTo(-.031,-.052,-.046,0);const smileMesh=mesh(head,new T.ShapeGeometry(smile,24),mouth);smileMesh.position.set(0,-.128,faceZ(0,-.15)+.012);smileMesh.rotation.x=.32;
 ball(smileMesh,tongue,0,-.035,.002,.025,.012,.003);box(smileMesh,white,0,-.006,.003,.048,.010,.006);

 const cap=new T.Group();cap.name='Stitched_baseball_cap';head.add(cap);
 const capShell=mesh(cap,new T.SphereGeometry(.347,40,24,0,Math.PI*2,0,Math.PI*.505),teal);capShell.scale.set(1,.90,1);capShell.position.y=.147;
 for(let p=0;p<6;p++){const phi=p*Math.PI/3+.12,pts=[];for(let j=0;j<=14;j++){const th=.075+j/14*1.49;pts.push([.349*Math.sin(th)*Math.cos(phi),.147+.314*Math.cos(th),.349*Math.sin(th)*Math.sin(phi)]);}line(cap,tealDark,pts,.003);}
 const band=[];for(let i=0;i<=64;i++){const phi=i/64*Math.PI*2;band.push([.349*Math.cos(phi),.153,.349*Math.sin(phi)]);}line(cap,tealDark,band,.006);
 // Curved visor with distinct fabric upper, cream underside and a stitched outer edge.
 const visorPoint=(u:number,v:number,offset=0)=>{const r=Math.sqrt(Math.max(0,1-u*u)),z=T.MathUtils.lerp(.15+.105*r,.16+.412*r,v);return [u*.343,.152-.048*v+.031*u*u+offset,z];};
 for(const [offset,m] of [[.009,teal],[-.009,cream]] as const){const positions:number[]=[],indices:number[]=[];for(let j=0;j<=10;j++)for(let i=0;i<=40;i++)positions.push(...visorPoint(-1+i/20,j/10,offset));for(let j=0;j<10;j++)for(let i=0;i<40;i++){const v=j*41+i;indices.push(v,v+41,v+1,v+1,v+41,v+42);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(offset>0?indices:indices.reverse());g.computeVertexNormals();mesh(cap,g,m);}
 line(cap,tealDark,Array.from({length:41},(_,i)=>visorPoint(-1+i/20,1)),.009);
 line(cap,cream,Array.from({length:39},(_,i)=>visorPoint(-.95+i*.05,.90,.011)),.0025);
 const capPatch=box(cap,patch('cap'),0,.30,.31,.125,.129,.014);capPatch.rotation.x=-.42;
 ball(cap,cream,0,.464,0,.026,.015,.026);
 for(const s of [-1,1]){ball(cap,tealDark,s*.293,.271,.088,.012,.012,.005).rotation.y=s*1.1;box(cap,tealDark,s*.045,.16,-.349,.083,.038,.018);}
 box(cap,gold,0,.165,-.359,.032,.039,.012);

 const arms:T.Group[]=[],elbows:T.Group[]=[],legs:T.Group[]=[],knees:T.Group[]=[],footGroups:T.Group[]=[];
 for(const s of [-1,1]){
  const arm=new T.Group();arm.position.set(s*.294,.979,.006);body.add(arm);arms.push(arm);
  ball(arm,cream,0,-.076,0,.105,.135,.108);line(arm,teal,[[s*.085,-.023,.049],[s*.105,-.09,.041],[s*.091,-.16,.043]],.005);
  const elbow=new T.Group();elbow.position.y=-.173;arm.add(elbow);elbows.push(elbow);
  ball(elbow,cream,0,-.053,.007,.086,.099,.09);box(elbow,tealDark,0,-.119,.012,.164,.061,.168);box(elbow,cream,0,-.118,.098,.125,.010,.004);
  ball(elbow,skin,0,-.185,.018,.08,.081,.07);ball(elbow,skin,-s*.065,-.169,.054,.032,.044,.032);
  for(let j=0;j<3;j++){ball(elbow,skin,s*(-.039+j*.033),-.234,.046,.017,.025,.024);line(elbow,ear,[[s*(-.04+j*.029),-.191,.084],[s*(-.04+j*.029),-.207,.081]],.0016);}
  const leg=new T.Group();leg.position.set(s*.132,.633,-.005);body.add(leg);legs.push(leg);
  box(leg,navy,0,-.094,0,.232,.234,.266);box(leg,navy,0,-.189,0,.236,.046,.269);
  line(leg,stitch,[[s*.103,-.026,.051],[s*.115,-.092,.052],[s*.111,-.194,.05]],.0025);line(leg,stitch,[[-.084,-.184,.132],[0,-.184,.142],[.084,-.184,.132]],.0025);
  box(leg,navy,s*.109,-.094,-.039,.032,.098,.094);box(leg,gold,s*.127,-.067,-.02,.009,.007,.007);
  const knee=new T.Group();knee.position.y=-.226;leg.add(knee);knees.push(knee);
  ball(knee,skin,0,-.065,.002,.065,.104,.068);box(knee,white,0,-.136,.001,.135,.107,.146);
  for(const yy of [-.116,-.134])line(knee,orange,[[-.056,yy,.055],[0,yy,.076],[.056,yy,.055]],.004);
  const foot=new T.Group();foot.position.set(0,-.229,.06);knee.add(foot);footGroups.push(foot);
  box(foot,sole,0,-.058,.016,.218,.043,.35);box(foot,white,0,-.026,.013,.222,.042,.349);
  box(foot,white,0,.03,-.003,.205,.122,.307);ball(foot,cream,0,.029,.119,.099,.049,.070);
  box(foot,tealDark,0,.09,-.093,.148,.043,.12);box(foot,navy,0,.108,-.065,.09,.025,.081);box(foot,white,0,.097,-.002,.091,.033,.12).rotation.x=-.18;
  line(foot,orange,[[s*.106,.043,-.115],[s*.110,.018,-.045],[s*.108,.023,.045]],.011);
  for(let i=0;i<4;i++)line(foot,cream,[[-.048,.123-i*.004,-.043+i*.03],[0,.127-i*.004,-.029+i*.03],[.048,.123-i*.004,-.043+i*.03]],.004);
  for(const t of [-1,1])line(foot,cream,[[0,.132,-.053],[t*.041,.146,-.062],[t*.024,.151,-.032],[0,.132,-.053]],.003);
  for(let j=0;j<7;j++)box(foot,sole,s*.107,-.059,-.12+j*.044,.006,.01,.018);
  line(foot,stitch,[[-.085,.035,.125],[0,.032,.171],[.085,.035,.125]],.002);
 }
 // The chase-camera view gets a canvas rucksack and a dangling travel charm.
 const backpack=new T.Group();backpack.name='Tram_patch_travel_backpack';backpack.position.set(0,.835,-.225);body.add(backpack);
 box(backpack,tealDark,0,0,.025,.305,.325,.14);box(backpack,orange,0,0,-.038,.304,.34,.165);
 box(backpack,orange,0,-.091,-.129,.24,.132,.073);box(backpack,patch('bag'),0,.049,-.123,.101,.118,.012).rotation.y=Math.PI;
 for(const s of [-1,1]){line(backpack,cream,[[s*.122,-.145,-.15],[s*.134,-.087,-.15],[s*.119,-.027,-.15]],.0028);line(body,tealDark,[[s*.151,.66,.131],[s*.201,.831,.178],[s*.17,1.044,.063],[s*.16,1.045,-.091],[s*.139,.94,-.275]],.02);line(backpack,tealDark,[[s*.125,-.04,-.11],[s*.13,.121,-.10],[s*.08,.157,-.101]],.007);}
 line(backpack,tealDark,[[-.047,.164,-.011],[-.042,.21,-.009],[.042,.21,-.009],[.047,.164,-.011]],.012);
 box(backpack,gold,.089,.12,-.116,.009,.032,.008);
 const charm=new T.Group();charm.position.set(-.155,.004,-.139);backpack.add(charm);line(charm,gold,[[0,0,0],[0,-.048,0]],.003);ball(charm,cream,0,-.077,0,.036,.038,.027);for(const s of [-1,1])ball(charm,black,s*.011,-.074,-.025,.0035);ball(charm,orange,0,-.087,-.026,.009,.004,.002);

 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=128;shadowCanvas.height=128;const sx=shadowCanvas.getContext('2d')!,sg=sx.createRadialGradient(64,64,3,64,64,63);sg.addColorStop(0,'rgba(15,31,30,.34)');sg.addColorStop(.5,'rgba(15,31,30,.16)');sg.addColorStop(1,'rgba(15,31,30,0)');sx.fillStyle=sg;sx.fillRect(0,0,128,128);
 const shadow=mesh(root,new T.PlaneGeometry(.98,.83),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.014;shadow.castShadow=false;shadow.receiveShadow=false;
 let gait=0,time=0;const bounds=new T.Box3();
 function animate(dt:number,speed:number,airborne:boolean){
  time+=dt;gait+=dt*(speed>4?12:8);const amount=Math.min(1,speed/2.5),run=speed>4;body.position.y=0;
  legs.forEach((leg,i)=>{const swing=Math.sin(gait+i*Math.PI)*amount;leg.rotation.x=airborne?(i===0?-.42:.29):swing*(run?.65:.5);knees[i].rotation.x=airborne?.63:Math.max(0,-swing)*(run?.92:.66);arms[i].rotation.x=airborne?-.68:-swing*(run?.75:.46);arms[i].rotation.z=(i===0?1:-1)*(.105+amount*.025);elbows[i].rotation.x=airborne?-.32:run?-.45:-.08;});
  head.rotation.y=Math.sin(time*.73)*.048*(1-amount);head.rotation.z=Math.sin(time*1.12)*.025*(1-amount);body.rotation.x=run?.10:0;body.rotation.z=Math.sin(gait)*amount*.017;
  const phase=time%4.7,blink=phase>4.46?Math.max(.10,Math.abs(phase-4.58)/.12):1;eyes.forEach(e=>e.scale.y=blink);
  backpack.rotation.z=Math.sin(gait+.3)*amount*.025;charm.rotation.z=Math.sin(gait+1)*amount*.22;
  // Ground every animated pose using the shoe soles, including turns, steps and landings.
  root.updateMatrixWorld(true);let low=Infinity;for(const foot of footGroups){bounds.setFromObject(foot);low=Math.min(low,bounds.min.y-root.position.y);}body.position.y=-low;
  shadow.visible=!airborne;root.updateMatrixWorld(true);
 }
 // Batch only rigid pieces sharing one joint; facial blinks, feet and bag charm stay articulated.
 function batchRigidPieces(parent:T.Object3D){
  for(const child of [...parent.children])if(child.children.length)batchRigidPieces(child);
  const buckets=new Map<string,T.Mesh[]>();
  for(const child of parent.children){if(!(child instanceof T.Mesh)||child.children.length||Array.isArray(child.material))continue;const key=child.material.uuid+child.castShadow+child.receiveShadow;const list=buckets.get(key)||[];list.push(child);buckets.set(key,list);}
  for(const pieces of buckets.values()){if(pieces.length<2)continue;const gs=pieces.map(p=>{p.updateMatrix();const g=p.geometry.index?p.geometry.toNonIndexed():p.geometry.clone();if(!g.getAttribute('uv'))g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2));return g.applyMatrix4(p.matrix);});const combined=mergeGeometries(gs,false);gs.forEach(g=>g.dispose());if(!combined)continue;const item=mesh(parent,combined,pieces[0].material as T.Material);item.castShadow=pieces[0].castShadow;item.receiveShadow=pieces[0].receiveShadow;pieces.forEach(p=>parent.remove(p));}
 }
 batchRigidPieces(body);animate(0,0,false);root.visible=false;
 return{root,animate};
}
