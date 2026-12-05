import * as T from 'three';
import {applyMeleePose,type MeleeStrike} from './player-melee';
import {withHeroineShadowFill} from './heroine-lighting';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** Original reference-led adult heroine. Metres, soles at Y=0, face toward +Z.
 * The approved portrait supplies the facial colour projection on a sculpted head.
 * All silhouettes, clothing, hair, accessories and articulated joints are geometry.
 */
export function createPlayerHeroine(){
 const root=new T.Group();root.name='Hong_Kong_heroine_red_jacket_bangs';
 const body=new T.Group();root.add(body);const head=new T.Group();head.position.set(0,1.605,.005);body.add(head);
 const texture=new T.Texture();let resolveReady:()=>void=()=>{};const ready=new Promise<void>(r=>resolveReady=r);
 new T.TextureLoader().load('/characters/heroine-approved.png',t=>{texture.image=t.image;texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;texture.needsUpdate=true;resolveReady();},undefined,()=>resolveReady());
 let seed=9127;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const noise=new Uint8Array(128*128*4);for(let i=0;i<128*128;i++){const v=110+Math.floor(random()*35);noise.set([v,v,v,255],i*4);}const grain=new T.DataTexture(noise,128,128);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(9,9);grain.needsUpdate=true;
 const material=(name:string,color:number,roughness=.65,metalness=0)=>{const m=new T.MeshStandardMaterial({color,roughness,metalness});m.name=name;return withHeroineShadowFill(m);};
 const skin=material('Warm natural skin',0xe7baa3,.78),skinShade=material('Skin creases',0xc9917e),red=material('Oxblood leather jacket',0x7c2825,.43),redDark=material('Leather folded seams',0x481915,.57),redLight=material('Leather seam highlight',0x96463b,.53),denim=material('Indigo wide-leg denim',0x283544,.85),denimSeam=material('Denim faded folded edges',0x465161,.83),thread=material('Denim tobacco topstitch',0x96816a,.8),ivory=material('Ivory cotton knit',0xe9e6e1,.94),hair=material('Chestnut hair',0x29201d,.56),hairMid=material('Hair strand midtone',0x3c2b23,.53),hairLight=material('Hair glints',0x534032,.52),black=material('Black leather shoulder bag and belt',0x211f1d,.46),silver=material('Brushed silver hardware',0xbbbec1,.27,.78),white=material('Sneaker ivory leather',0xe4e1d7,.73),rubber=material('Warm rubber sole',0xbab3a8,.94),shoeBrown=material('Sneaker burgundy inserts',0x583a36,.75),dark=material('Dark seams and lashes',0x241c1c,.8);
 red.bumpMap=grain;red.bumpScale=.0008;denim.bumpMap=grain;denim.bumpScale=.0007;ivory.bumpMap=grain;ivory.bumpScale=.00045;
 const face=withHeroineShadowFill(new T.MeshStandardMaterial({map:texture,roughness:.84,color:0xffffff}));face.name='Approved face projected onto sculpted anatomy';
 const sphere=new T.SphereGeometry(1,24,16),rounded=new RoundedBoxGeometry(1,1,1,4,.16);
 const mesh=(parent:T.Object3D,g:T.BufferGeometry,m:T.Material|T.Material[])=>{const v=new T.Mesh(g,m);v.castShadow=false;v.receiveShadow=true;parent.add(v);return v;};
 const ball=(p:T.Object3D,m:T.Material,x:number,y:number,z:number,a:number,b=a,c=a)=>{const o=mesh(p,sphere,m);o.position.set(x,y,z);o.scale.set(a,b,c);return o;};
 const box=(p:T.Object3D,m:T.Material,x:number,y:number,z:number,a:number,b:number,c:number)=>{const o=mesh(p,rounded,m);o.position.set(x,y,z);o.scale.set(a,b,c);return o;};
 const curve=(p:T.Object3D,m:T.Material,points:number[][],r=.0014,radial=5)=>mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new T.Vector3(v[0],v[1],v[2]))),Math.max(10,points.length*6),r,radial,false),m);
 // Smooth radial lofts with a real cross-section at each height. Optional folds displace the surface.
 type Ring=[number,number,number,number?,number?];
 function loft(p:T.Object3D,m:T.Material,rings:Ring[],segments=32,fold=0,start=0,end=Math.PI*2){
  const pts:number[]=[],uv:number[]=[],idx:number[]=[];const count=(rings.length-1)*5;
  const samples=new T.CatmullRomCurve3(rings.map(r=>new T.Vector3(r[1],r[0],r[2])),false,'catmullrom',.2);
  for(let j=0;j<=count;j++){const t=j/count,q=samples.getPoint(t),ri=t*(rings.length-1),a=Math.floor(ri),b=Math.min(rings.length-1,a+1),u=ri-a,cx=T.MathUtils.lerp(rings[a][3]||0,rings[b][3]||0,u),cz=T.MathUtils.lerp(rings[a][4]||0,rings[b][4]||0,u);for(let i=0;i<=segments;i++){const th=start+(end-start)*i/segments,wave=1+fold*(Math.sin(th*7+t*12)+.45*Math.sin(th*13-t*23));pts.push(cx+Math.sin(th)*q.x*wave,q.y,cz+Math.cos(th)*q.z*wave);uv.push(i/segments,t);}}
  for(let j=0;j<count;j++)for(let i=0;i<segments;i++){const v=j*(segments+1)+i;idx.push(v,v+1,v+segments+1,v+1,v+segments+2,v+segments+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(rings[0][0]>rings[rings.length-1][0]?idx.reverse():idx);g.computeVertexNormals();return mesh(p,g,m);
 }
 loft(body,skin,[[1.042,.109,.074],[1.10,.111,.075],[1.165,.115,.079]],40);
 loft(body,skin,[[1.302,.102,.086],[1.365,.082,.063],[1.405,.055,.047],[1.45,.039,.038]],40);
 loft(body,skin,[[1.40,.045,.04],[1.47,.037,.036],[1.505,.044,.044]],28);
 // Fitted tank top, scoop neck and narrow shoulder straps.
 loft(body,ivory,[[1.145,.121,.084],[1.22,.146,.104],[1.285,.159,.112],[1.33,.153,.108]],40,.007);
 for(const s of [-1,1]){curve(body,ivory,[[s*.064,1.32,.081],[s*.068,1.399,.048],[s*.069,1.414,-.028],[s*.068,1.325,-.080]],.014,8);}
 curve(body,ivory,[[-.117,1.328,.078],[-.076,1.306,.108],[0,1.293,.112],[.076,1.306,.108],[.117,1.328,.078]],.003);
 // Jacket body is open at the centre, including a separate lining and asymmetrical loose folds.
 const jacketRings:Ring[]=[[1.095,.14,.095],[1.13,.149,.103],[1.21,.173,.123],[1.32,.187,.128],[1.39,.181,.109],[1.425,.113,.064]];
 const jacket=loft(body,red,jacketRings,56,.025,.30,Math.PI*2-.30);(red as T.MeshStandardMaterial).side=T.DoubleSide;
 for(const s of [-1,1]){
  const edge=[[s*.043,1.10,.091],[s*.049,1.19,.126],[s*.062,1.31,.128],[s*.085,1.391,.1],[s*.052,1.441,.057]];
  curve(body,redDark,edge,.005);curve(body,silver,edge.map(p=>[p[0]+s*.004,p[1],p[2]+.003]),.0012);
  // Folded upright collar and lapel with sewn edging.
  const collar=new T.Shape();collar.moveTo(s*.045,1.355);collar.lineTo(s*.100,1.398);collar.lineTo(s*.073,1.467);collar.lineTo(s*.034,1.427);collar.closePath();const co=mesh(body,new T.ExtrudeGeometry(collar,{depth:.009,bevelEnabled:true,bevelSize:.003,bevelThickness:.002,bevelSegments:2,steps:1}),red);co.position.z=.061;
  curve(body,redLight,[[s*.045,1.358,.075],[s*.096,1.398,.075],[s*.071,1.46,.075]],.0014);
  curve(body,redDark,[[s*.124,1.245,.115],[s*.102,1.20,.13],[s*.094,1.155,.116]],.004);
  curve(body,redLight,[[s*.131,1.244,.115],[s*.109,1.2,.134],[s*.101,1.154,.119]],.0012);
  for(let j=0;j<15;j++)box(body,silver,s*.045,1.105+j*.014,.102+j*.0005,.003,.005,.002);
  ball(body,silver,s*.072,1.408,.08,.0045,.0045,.002);
 }
 loft(body,redDark,[[1.095,.141,.097],[1.118,.153,.107]],48,.017,.30,Math.PI*2-.30);
 curve(body,redLight,[[-.146,1.375,-.062],[-.085,1.364,-.125],[0,1.355,-.139],[.085,1.364,-.125],[.146,1.375,-.062]],.0016);
 curve(body,redDark,[[0,1.11,-.105],[0,1.24,-.133],[0,1.355,-.141]],.0016);
 for(const s of [-1,1])curve(body,redLight,[[s*.085,1.119,-.092],[s*.102,1.232,-.123],[s*.117,1.36,-.111]],.0011);
 // Belt, loops, fly, front pockets and back pockets around a continuous denim hip shell.
 loft(body,denim,[[.854,.145,.095],[.91,.164,.103],[.988,.146,.092],[1.054,.116,.084]],40,.012);
 loft(body,black,[[1.024,.129,.09],[1.048,.12,.087]],40);
 box(body,silver,0,1.037,.091,.032,.023,.005);box(body,black,0,1.037,.095,.021,.013,.002);box(body,silver,.004,1.037,.098,.021,.002,.002);
 curve(body,thread,[[.002,1.02,.097],[.006,.968,.107],[.005,.922,.104]],.001);
 for(const s of [-1,1]){curve(body,thread,[[s*.081,1.016,.08],[s*.096,.983,.093],[s*.14,.961,.066]],.0012);for(const x of [.063,.122])box(body,denim,s*x,1.038,x>.1?.005:.077,.012,.039,.012);ball(body,silver,s*.08,1.01,.092,.0025);
  const pocket=box(body,denimSeam,s*.083,.936,-.098,.087,.089,.01);pocket.rotation.z=s*.08;
  curve(body,thread,[[s*.038,.97,-.103],[s*.046,.912,-.112],[s*.084,.892,-.116],[s*.129,.913,-.104],[s*.128,.966,-.084]],.001);
 }
 // A continuous sculpted facial surface; the photograph is mapped only to the forward skin.
 const headRings=[[-1,.015,.04,.018],[-.89,.048,.055,.025],[-.65,.076,.065,.013],[-.36,.096,.081,.001],[0,.102,.091,0],[.34,.107,.094,-.001],[.65,.098,.081,-.005],[.85,.071,.059,-.008],[1,.003,.003,-.011]];
 const hp:number[]=[],huv:number[]=[],hi:number[]=[];const hc=64,vc=64;
 for(let j=0;j<=vc;j++){const y=-1+j/vc*2;let k=0;while(k<headRings.length-2&&headRings[k+1][0]<y)k++;const a=headRings[k],b=headRings[k+1],f=(y-a[0])/(b[0]-a[0]);const rx=T.MathUtils.lerp(a[1],b[1],f),rz=T.MathUtils.lerp(a[2],b[2],f),cz=T.MathUtils.lerp(a[3],b[3],f);for(let i=0;i<=hc;i++){const th=-Math.PI+i/hc*Math.PI*2,x=Math.sin(th)*rx;let z=Math.cos(th)*rz+cz;
   if(Math.cos(th)>0){const front=Math.pow(Math.max(0,Math.cos(th)),3),nose=.027*Math.exp(-((x/.023)**2+((y+.13)/.18)**2))+.012*Math.exp(-((x/.016)**2+((y-.10)/.37)**2)),lips=.005*Math.exp(-((x/.038)**4+((y+.53)/.105)**2)),eyes=-.006*Math.exp(-(((Math.abs(x)-.046)/.022)**2+((y-.12)/.12)**2));z+=front*(nose+lips+eyes);}
   hp.push(x,y*.13,z);huv.push((313+x/.112*173)/1672,1-(405-y*240)/941);
  }}
 const hg=new T.BufferGeometry();hg.setAttribute('position',new T.Float32BufferAttribute(hp,3));hg.setAttribute('uv',new T.Float32BufferAttribute(huv,2));
 const backIndices:number[]=[];for(let j=0;j<vc;j++)for(let i=0;i<hc;i++){const n=j*(hc+1)+i,list=Math.cos(-Math.PI+(i+.5)/hc*Math.PI*2)>.12?hi:backIndices;list.push(n,n+1,n+hc+1,n+1,n+hc+2,n+hc+1);}hg.addGroup(0,hi.length,0);hg.addGroup(hi.length,backIndices.length,1);hg.setIndex(hi.concat(backIndices));hg.computeVertexNormals();mesh(head,hg,[face,skin]);
 for(const s of [-1,1]){ball(head,skin,s*.101,-.006,-.003,.017,.032,.018);ball(head,skinShade,s*.112,-.005,.01,.007,.019,.005);ball(head,skin,s*.113,-.016,.014,.008,.008,.006);const hoop=mesh(head,new T.TorusGeometry(.016,.0015,7,28),silver);hoop.position.set(s*.113,-.038,.008);hoop.rotation.y=s*.18;}
 // Hair cap follows the skull. Forward boundary stays above the bangs, back follows the nape.
 const hairP:number[]=[],hairU:number[]=[],hairI:number[]=[];
 for(let j=0;j<=28;j++)for(let i=0;i<=64;i++){const ph=i/64*Math.PI*2,th=j/28*(Math.cos(ph)>0?1.02+.95*Math.pow(Math.abs(Math.sin(ph)),8):2.35);hairP.push(.115*Math.sin(th)*Math.sin(ph),.004+.144*Math.cos(th),-.008+.107*Math.sin(th)*Math.cos(ph));hairU.push(i/64,j/28);}
 for(let j=0;j<28;j++)for(let i=0;i<64;i++){const n=j*65+i;hairI.push(n,n+65,n+1,n+1,n+65,n+66);}const hairG=new T.BufferGeometry();hairG.setAttribute('position',new T.Float32BufferAttribute(hairP,3));hairG.setAttribute('uv',new T.Float32BufferAttribute(hairU,2));hairG.setIndex(hairI);hairG.computeVertexNormals();mesh(head,hairG,hair);
 function lock(p:T.Object3D,m:T.Material,points:number[][],width:number,thickness:number){const c=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(p[0],p[1],p[2]))),pointsOut:number[]=[],uv:number[]=[],indices:number[]=[];for(let j=0;j<=20;j++){const t=j/20,v=c.getPoint(t),w=width*Math.pow(Math.max(.007,1-t),.55);for(let i=0;i<=8;i++){const a=i/8*Math.PI*2;pointsOut.push(v.x+Math.cos(a)*w,v.y,v.z+Math.sin(a)*thickness*(1-t*.84));uv.push(i/8,t);}}for(let j=0;j<20;j++)for(let i=0;i<8;i++){const n=j*9+i;indices.push(n,n+9,n+1,n+1,n+9,n+10);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pointsOut,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();mesh(p,g,m);}
 // Uneven individual tips keep the straight fringe soft rather than a solid helmet edge.
 for(let i=0;i<17;i++){const x=(i-8)*.0118,tip=.041+Math.abs(x)*.10+(i%3)*.0013,z=.104-Math.pow(x/.14,2)*.030;lock(head,i%4===0?hairMid:hair,[[x*.48,.128,.050],[x*.84,.094,.094],[x,.073,z],[x+.003*Math.sin(i),tip,z+.007]],.0087,.008);for(let k=0;k<2;k++)curve(head,k===0?hairMid:hairLight,[[x*.57+k*.001,.117,.069],[x*.90+k*.001,.075,z+.006],[x+k*.001,.047+Math.abs(x)*.10,z+.013]],.00048,3);}
 for(const s of [-1,1]){lock(head,hair,[[s*.09,.086,.058],[s*.106,.035,.056],[s*.11,-.02,.05],[s*.113,-.061,.057]],.012,.009);curve(head,hairMid,[[s*.099,.068,.071],[s*.113,.01,.067],[s*.119,-.052,.064]],.0011);}
 for(let i=0;i<24;i++){const ph=i/24*Math.PI*2,pts=[];for(let j=0;j<9;j++){const th=.20+j/8*(Math.cos(ph)>0?.82:1.95);pts.push([.116*Math.sin(th)*Math.sin(ph),.005+.145*Math.cos(th),-.008+.109*Math.sin(th)*Math.cos(ph)]);}curve(head,i%4?hairMid:hairLight,pts,.00065,3);}
 const pony=new T.Group();pony.position.set(0,.09,-.087);head.add(pony);ball(pony,black,0,-.002,-.015,.029,.021,.024);
 for(let i=0;i<12;i++){const x=(i%4-1.5)*.013,z=Math.floor(i/4)*.014;lock(pony,i%3?hair:hairMid,[[x*.4,0,-.009-z],[x,.015,-.05-z],[x*1.3,-.055,-.088-z],[x*1.05,-.16,-.096-z],[x*.7+.015,-.255-(i%3)*.012,-.064-z]],.017,.012);curve(pony,hairLight,[[x,.003,-.07-z],[x*1.3,-.066,-.102-z],[x*.8,-.20,-.092-z]],.00065,3);}
 // Fine necklace and pendant sit above the knit top.
 curve(body,silver,[[-.052,1.427,.033],[-.071,1.368,.071],[0,1.326,.116],[.071,1.368,.071],[.052,1.427,.033]],.001);
 box(body,silver,0,1.31,.117,.012,.025,.003);
 const arms:T.Group[]=[],elbows:T.Group[]=[],legs:T.Group[]=[],knees:T.Group[]=[],feet:T.Group[]=[];
 for(const s of [-1,1]){
  const arm=new T.Group();arm.position.set(s*.188,1.381,-.004);body.add(arm);arms.push(arm); ball(arm,red,0,-.018,0,.060,.052,.068);
  loft(arm,red,[[.025,.024,.035],[0,.066,.071],[-.06,.069,.073],[-.145,.064,.062],[-.205,.051,.053],[-.248,.047,.05]],28,.045);
  curve(arm,redLight,[[s*.059,-.027,.027],[s*.067,-.126,.031],[s*.051,-.232,.025]],.0014);
  for(let f=0;f<3;f++)curve(arm,redDark,[[-.045,-.154-f*.025,.023],[0,-.147-f*.023,.065],[.047,-.159-f*.022,.018]],.0022);
  const elbow=new T.Group();elbow.position.y=-.231;arm.add(elbow);elbows.push(elbow);
  loft(elbow,red,[[.016,.046,.051],[-.035,.056,.061],[-.092,.052,.057],[-.137,.042,.045]],28,.048);
  loft(elbow,redDark,[[-.119,.044,.047],[-.141,.045,.047],[-.155,.036,.039]],28,.023);
  loft(elbow,skin,[[-.147,.031,.032],[-.20,.027,.03],[-.24,.023,.026]],24);
  if(s===-1){loft(elbow,black,[[-.198,.031,.033],[-.221,.029,.031]],24);box(elbow,silver,0,-.209,.034,.038,.031,.012);box(elbow,black,0,-.209,.041,.030,.024,.003);}
  const hand=new T.Group();hand.position.set(0,-.25,.002);elbow.add(hand);ball(hand,skin,0,-.024,.003,.029,.045,.016);
  for(let f=0;f<4;f++){const x=(f-1.5)*.013,len=[.046,.056,.052,.041][f];curve(hand,skin,[[x,-.035,.003],[x,-.06,.012],[x+s*.002,-.035-len,.018]],.006,7);curve(hand,skinShade,[[x-.003,-.062,.019],[x+.003,-.062,.019]],.0006);ball(hand,skin,x,-.035-len,.019,.005,.007,.003);}
  curve(hand,skin,[[-s*.024,-.018,.007],[-s*.037,-.04,.021],[-s*.028,-.058,.025]],.008,8);
  const leg=new T.Group();leg.position.set(s*.086,.902,-.004);body.add(leg);legs.push(leg);
  loft(leg,denim,[[.035,.079,.094],[-.018,.087,.099],[-.11,.087,.102],[-.23,.079,.086],[-.34,.071,.078],[-.39,.074,.075]],32,.027);
  curve(leg,thread,[[s*.078,0,.016],[s*.088,-.11,.018],[s*.078,-.25,.013],[s*.073,-.38,.016]],.001);curve(leg,denimSeam,[[s*.07,-.03,-.045],[s*.082,-.18,-.022],[s*.065,-.37,-.026]],.0017);
  const knee=new T.Group();knee.position.y=-.371;leg.add(knee);knees.push(knee);
  loft(knee,denim,[[.017,.074,.077],[-.075,.078,.083],[-.20,.076,.078],[-.315,.082,.084],[-.374,.083,.088]],32,.035);
  curve(knee,thread,[[s*.074,.01,.014],[s*.076,-.13,.015],[s*.078,-.27,.015],[s*.082,-.37,.015]],.001);
  for(let f=0;f<3;f++)curve(knee,denimSeam,[[-.061,-.29-f*.023,.040],[0,-.303-f*.02,.090],[.061,-.29-f*.023,.043]],.0014);
  const foot=new T.Group();foot.position.set(0,-.405,.038);knee.add(foot);feet.push(foot);
  box(foot,rubber,0,-.073,.012,.146,.025,.271);box(foot,white,0,-.054,.012,.15,.024,.272);box(foot,white,0,-.015,-.002,.14,.073,.239);ball(foot,white,0,-.021,.096,.068,.035,.045);
  box(foot,shoeBrown,0,.018,-.088,.12,.045,.04);box(foot,ivory,0,.031,-.018,.078,.022,.105).rotation.x=-.20;
  for(const side of [-1,1]){curve(foot,shoeBrown,[[side*.066,.009,-.079],[side*.075,-.017,-.027],[side*.069,-.01,.054]],.007);curve(foot,thread,[[side*.065,-.026,.083],[side*.036,-.02,.112],[0,-.023,.13]],.001);for(let i=0;i<6;i++)box(foot,rubber,side*.073,-.073,-.09+i*.037,.006,.01,.013);}
  for(let i=0;i<5;i++)curve(foot,ivory,[[-.028,.045-i*.003,-.056+i*.023],[0,.049-i*.003,-.047+i*.023],[.028,.045-i*.003,-.056+i*.023]],.0022);
  for(const side of [-1,1])curve(foot,ivory,[[0,.05,-.063],[side*.025,.062,-.074],[side*.037,.052,-.05],[0,.05,-.063]],.0018);
 }
 const bag=new T.Group();bag.position.set(-.205,1.055,-.12);body.add(bag);
 box(bag,black,0,0,0,.084,.223,.195);box(bag,black,-.045,.007,.002,.021,.173,.143);
 curve(bag,silver,[[-.038,.103,-.066],[-.046,.114,0],[-.038,.103,.066]],.0017);box(bag,silver,-.048,.095,.049,.009,.02,.005);
 for(const z of [-.073,.073]){const o=mesh(bag,new T.TorusGeometry(.012,.002,6,20),silver);o.position.set(0,.122,z);}
 curve(body,black,[[-.201,1.171,-.19],[-.175,1.379,-.103],[-.167,1.42,-.02],[-.178,1.369,.095],[-.22,1.181,-.041]],.012,8);
 curve(body,thread,[[-.212,1.17,-.193],[-.187,1.376,-.103],[-.179,1.429,-.02],[-.19,1.37,.095],[-.232,1.181,-.041]],.0008,4);
 const sc=document.createElement('canvas');sc.width=sc.height=128;const sx=sc.getContext('2d')!,gradient=sx.createRadialGradient(64,64,3,64,64,63);gradient.addColorStop(0,'rgba(8,20,24,.36)');gradient.addColorStop(.5,'rgba(8,20,24,.13)');gradient.addColorStop(1,'rgba(8,20,24,0)');sx.fillStyle=gradient;sx.fillRect(0,0,128,128);
 const shadow=mesh(root,new T.PlaneGeometry(.65,.57),new T.MeshBasicMaterial({map:new T.CanvasTexture(sc),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.012;shadow.castShadow=false;shadow.receiveShadow=false;
 // Combine only pieces rigid to the same joint. Limbs, fingers' hand roots and ponytail keep their pivots.
 function batch(p:T.Object3D){for(const child of [...p.children])if(child.children.length)batch(child);const bins=new Map<T.Material,T.Mesh[]>();for(const o of p.children)if(o instanceof T.Mesh&&!o.children.length&&!Array.isArray(o.material)){const list=bins.get(o.material)||[];list.push(o);bins.set(o.material,list);}for(const [m,items] of bins){if(items.length<2)continue;const gs=items.map(o=>{o.updateMatrix();const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();if(!g.getAttribute('uv'))g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2));return g.applyMatrix4(o.matrix);}),g=mergeGeometries(gs);gs.forEach(g=>g.dispose());if(g){mesh(p,g,m);items.forEach(o=>p.remove(o));}}}
 batch(body);let time=0,phase=0,amount=0,meleeStrike:MeleeStrike|null=null,meleePhase=0;const bounds=new T.Box3();
 const meleeRig=[body,body,head,legs[0],knees[0],feet[0],arms[0],elbows[0],legs[1],knees[1],feet[1],arms[1],elbows[1]];
 function animate(dt:number,speed:number,airborne:boolean,vault=0){body.rotation.y=0;for(const leg of legs){leg.rotation.y=0;leg.rotation.z=0;}for(const knee of knees){knee.rotation.y=0;knee.rotation.z=0;}feet.forEach(foot=>foot.rotation.set(0,0,0));time+=dt;amount=T.MathUtils.damp(amount,Math.min(1,speed/2.5),12,dt);phase+=dt*(speed>4?10.7:7.5);const run=speed>4;body.position.y=0;body.rotation.x=run?.065:0;body.rotation.z=Math.sin(phase)*amount*.013;
  legs.forEach((leg,i)=>{const swing=Math.sin(phase+i*Math.PI)*amount;leg.rotation.x=airborne?(i===0?-1.0:-.40):swing*(run?.70:.43);knees[i].rotation.x=airborne?(i===0?1.4:.92):Math.max(0,-swing)*(run?1.0:.60);arms[i].rotation.x=airborne?-.51:-swing*(run?.68:.40);arms[i].rotation.z=airborne?(i===0?-1:1)*.30:(i===0?1:-1)*(.065+amount*.018);elbows[i].rotation.x=airborne?-.55:run?-.72:-.10;});
  body.rotation.x+=.24*vault;legs.forEach((leg,i)=>{leg.rotation.x=T.MathUtils.lerp(leg.rotation.x,i===0?-1.42:-.95,vault);knees[i].rotation.x=T.MathUtils.lerp(knees[i].rotation.x,i===0?1.92:1.58,vault);arms[i].rotation.x=T.MathUtils.lerp(arms[i].rotation.x,-.85,vault);});
  head.rotation.y=Math.sin(time*.61)*.025*(1-amount);head.rotation.z=Math.sin(time*.83)*.012*(1-amount);pony.rotation.x=Math.sin(phase-.5)*amount*.16+(airborne?.15:0);pony.rotation.z=Math.sin(phase*.5)*amount*.10;bag.rotation.x=Math.sin(phase+1)*amount*.09;
  applyMeleePose(meleeRig,!airborne&&vault<.01?meleeStrike:null,meleePhase);
  root.updateMatrixWorld(true);let lowest=Infinity;for(const foot of feet){bounds.setFromObject(foot);lowest=Math.min(lowest,bounds.min.y-root.position.y);}body.position.y=(airborne?0:-lowest)-.3*vault;shadow.visible=!airborne;root.updateMatrixWorld(true);
 }
 animate(0,0,false);root.visible=false;root.userData.reference='/characters/heroine-approved.png';root.userData.character='adult-female-red-jacket-straight-bangs-ponytail';
 return{root,animate,ready,setMeleePose(strike:MeleeStrike|null,phase=0){meleeStrike=strike;meleePhase=phase;}};
}



