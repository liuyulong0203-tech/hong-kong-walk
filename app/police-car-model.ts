import * as T from 'three';

type Point=[number,number,number];
type Tile={x:number;y:number;w:number;h:number};
const ATLAS_WIDTH=1024,ATLAS_HEIGHT=512;
const TILES={checker:{x:4,y:4,w:1016,h:88},police:{x:4,y:112,w:636,h:128},emergency:{x:672,y:112,w:344,h:128},plate:{x:4,y:272,w:380,h:96},rear:{x:408,y:272,w:376,h:96}} satisfies Record<string,Tile>;
const WHITE=0xf2f3f1;

/** One shared paint sheet; readable text is drawn once, never once per patrol. */
function paintTexture(){
 const canvas=typeof document==='undefined'?undefined:document.createElement('canvas');
 if(canvas){canvas.width=ATLAS_WIDTH;canvas.height=ATLAS_HEIGHT;const c=canvas.getContext('2d');if(c){
  c.fillStyle='#ffffff';c.fillRect(0,0,ATLAS_WIDTH,ATLAS_HEIGHT);
  const t=TILES.checker;c.fillStyle='#173d76';c.fillRect(t.x,t.y,t.w,72);
  for(let row=0;row<2;row++)for(let col=0;col<32;col++){c.fillStyle=(col+row)%2?'#173d76':'#f5cc32';c.fillRect(t.x+col*t.w/32,t.y+row*36,t.w/32+.1,36);}
  c.fillStyle='#c82132';c.fillRect(t.x,t.y+77,t.w,7);
  c.textAlign='center';c.textBaseline='middle';c.fillStyle='#132d50';c.font='700 91px "Microsoft YaHei", "Noto Sans CJK TC", sans-serif';c.fillText('警察 POLICE',322,179,610);
  c.font='700 106px Arial, sans-serif';c.fillText('999',844,181,320);
  c.fillStyle='#f6cf32';c.fillRect(TILES.plate.x,TILES.plate.y,TILES.plate.w,TILES.plate.h);c.fillStyle='#172027';c.font='700 72px Arial, sans-serif';c.fillText('ND 6651',194,323,348);
  c.fillStyle='#132d50';c.font='700 83px Arial, sans-serif';c.fillText('999',596,322,340);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;texture.name='HK_police_shared_livery';return texture;
 }}
 // CPU tests / server imports have no canvas. Keep a valid opaque paint sheet.
 const pixels=new Uint8Array(ATLAS_WIDTH*ATLAS_HEIGHT*4);pixels.fill(255);
 const fill=(x:number,y:number,w:number,h:number,r:number,g:number,b:number)=>{for(let yy=y;yy<y+h;yy++)for(let xx=Math.floor(x);xx<Math.ceil(x+w);xx++){const at=(yy*ATLAS_WIDTH+xx)*4;pixels[at]=r;pixels[at+1]=g;pixels[at+2]=b;}};
 for(let row=0;row<2;row++)for(let col=0;col<32;col++){const yellow=(row+col)%2===0;fill(4+col*1016/32,4+row*36,1016/32,36,yellow?245:23,yellow?204:61,yellow?50:118);}
 fill(4,81,1016,7,200,33,50);fill(4,272,380,96,246,207,50);
 const texture=new T.DataTexture(pixels,ATLAS_WIDTH,ATLAS_HEIGHT);texture.flipY=true;texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true;texture.name='HK_police_shared_livery';return texture;
}

/** Static coloured pieces are folded into a single draw, with a second for glass. */
class Parts {
 positions:number[]=[];normals:number[]=[];uvs:number[]=[];colors:number[]=[];
 add(source:T.BufferGeometry,color:number=WHITE,matrix?:T.Matrix4,keepUV=false){
  const g=source.index?source.toNonIndexed():source.clone();if(matrix)g.applyMatrix4(matrix);
  const p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=g.getAttribute('uv'),c=new T.Color(color);
  for(let i=0;i<p.count;i++){this.positions.push(p.getX(i),p.getY(i),p.getZ(i));this.normals.push(n.getX(i),n.getY(i),n.getZ(i));this.uvs.push(keepUV&&uv?uv.getX(i):.98,keepUV&&uv?uv.getY(i):.04);this.colors.push(c.r,c.g,c.b);}
  g.dispose();source.dispose();
 }
 box(color:number,x:number,y:number,z:number,w:number,h:number,d:number,rz=0){const transform=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(0,0,rz)),new T.Vector3(w,h,d));this.add(new T.BoxGeometry(1,1,1),color,transform);}
 quad(a:Point,b:Point,c:Point,d:Point,color:number=WHITE,tile?:Tile){
  const normal=new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a)).cross(new T.Vector3().subVectors(new T.Vector3(...c),new T.Vector3(...a))).normalize();
  const u0=tile?(tile.x+.5)/ATLAS_WIDTH:.98,u1=tile?(tile.x+tile.w-.5)/ATLAS_WIDTH:.98,v0=tile?1-(tile.y+tile.h-.5)/ATLAS_HEIGHT:.04,v1=tile?1-(tile.y+.5)/ATLAS_HEIGHT:.04;
  const vertices=[a,b,c,a,c,d],uv=[u0,v0,u1,v0,u1,v1,u0,v0,u1,v1,u0,v1],rgb=new T.Color(color);
  vertices.forEach((v,i)=>{this.positions.push(...v);this.normals.push(normal.x,normal.y,normal.z);this.uvs.push(uv[i*2],uv[i*2+1]);this.colors.push(rgb.r,rgb.g,rgb.b);});
 }
 finish(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.uvs,2));g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));g.computeBoundingSphere();g.computeBoundingBox();return g;}
}

/** +Z forward. Geometry fits the existing police collision dimensions. No lights. */
export function createHKPoliceCarAssets(){
 const texture=paintTexture(),geometry=new Set<T.BufferGeometry>(),materials=new Set<T.Material>();
 const paint=new T.MeshStandardMaterial({map:texture,vertexColors:true,metalness:.17,roughness:.48});paint.name='HK_police_paint';paint.userData.nightLighting=false;materials.add(paint);
 const glassMaterial=new T.MeshStandardMaterial({color:0x142a38,metalness:.3,roughness:.28});glassMaterial.name='HK_police_glazing';glassMaterial.userData.nightLighting=false;materials.add(glassMaterial);
 const body=new Parts(),glass=new Parts();
 const outline=[[-2.25,.8,.88],[-2.06,.92,.95],[-1.2,1,.96],[1.06,1,.96],[2.06,.88,.94],[2.25,.77,.88]];
 const profile=(z:number)=>{let i=1;while(i<outline.length-1&&z>outline[i][0])i++;const a=outline[i-1],b=outline[i],t=(z-a[0])/(b[0]-a[0]);return {y:T.MathUtils.lerp(a[1],b[1],t),x:T.MathUtils.lerp(a[2],b[2],t)};};
 const bottom=(z:number)=>{let y=.37;for(const axle of [-1.4,1.42])if(Math.abs(z-axle)<.395)y=Math.max(y,.35+Math.sqrt(.395**2-(z-axle)**2));return y;};
 const zs=[-2.25,-2.06,-1.2,1.06,2.06,2.25];for(const axle of [-1.4,1.42])for(let i=0;i<=12;i++)zs.push(axle+Math.cos(Math.PI*i/12)*.395);zs.sort((a,b)=>a-b);
 for(let i=0;i<zs.length-1;i++){
  const z0=zs[i],z1=zs[i+1],a=profile(z0),b=profile(z1);body.quad([-a.x,a.y,z0],[-b.x,b.y,z1],[b.x,b.y,z1],[a.x,a.y,z0]);
  for(const side of [-1,1]){const points:Point[]=[[side*a.x,bottom(z0),z0],[side*b.x,bottom(z1),z1],[side*b.x,b.y,z1],[side*a.x,a.y,z0]];if(side>0)points.reverse();body.quad(points[0],points[1],points[2],points[3]);}
 }
 body.quad([-.88,.37,2.25],[.88,.37,2.25],[.88,.77,2.25],[-.88,.77,2.25]);body.quad([.88,.37,-2.25],[-.88,.37,-2.25],[-.88,.8,-2.25],[.88,.8,-2.25]);
 body.box(0x15202a,0,.36,0,1.52,.13,4.25);body.box(0x20313d,0,.49,2.257,1.33,.14,.025);body.box(0x15202a,0,.4,-2.256,1.61,.08,.026);
 // A real sedan silhouette, white roof and four separately framed side windows.
 body.box(WHITE,0,1.505,-.12,1.5,.065,1.18);
 for(const side of [-1,1]){
  const s=side;let q:Point[]=[[s*.89,1.0,1.2],[s*.89,1.0,-1.39],[s*.75,1.505,-.72],[s*.75,1.505,.48]];if(s<0)q.reverse();body.quad(q[0],q[1],q[2],q[3]);
  const window=(front:boolean)=>{const raw:Point[]=front?[[s*.891,1.057,1.08],[s*.891,1.057,.085],[s*.766,1.456,.085],[s*.766,1.456,.43]]:[[s*.891,1.057,.015],[s*.891,1.057,-1.27],[s*.766,1.456,-.68],[s*.766,1.456,.015]];if(s<0)raw.reverse();glass.quad(raw[0],raw[1],raw[2],raw[3],0xffffff);};window(true);window(false);
  // Paint follows the fenders, remaining above the open wheel arches.
  for(let i=0;i<4;i++){const near=-2.05+i*1.025,far=near+1.025,a=profile(near),b=profile(far),tile={...TILES.checker,x:4+(s>0?3-i:i)*254,w:254};const raw:Point[]=[[s*(a.x+.003),a.y-.195,near],[s*(b.x+.003),b.y-.195,far],[s*(b.x+.003),b.y-.025,far],[s*(a.x+.003),a.y-.025,near]];const order=s>0?[1,0,3,2]:[0,1,2,3];body.quad(raw[order[0]],raw[order[1]],raw[order[2]],raw[order[3]],0xffffff,tile);}
  // UV increases in the outside viewer's screen-right direction on each side.
  const decal=(z:number,y:number,w:number,h:number,tile:Tile)=>{const left=z+s*w/2,right=z-s*w/2;body.quad([s*.966,y-h/2,left],[s*.966,y-h/2,right],[s*.966,y+h/2,right],[s*.966,y+h/2,left],WHITE,tile);};
  decal(.24,.65,1.35,.272,TILES.police);decal(-.78,.66,.48,.18,TILES.emergency);
  for(const z of [-1.16,.035,1.06])body.box(0x73808a,s*.968,.56,z,.006,.3,.012);
  for(const z of [-.84,.25])body.box(0x44505a,s*.971,.79,z,.018,.035,.17);
  body.box(WHITE,s*.99,1.04,.96,.15,.105,.2);body.box(0x1f303c,s*1.064,1.04,.96,.012,.066,.14);
  for(const z of [-1.4,1.42]){
   const matrix=new T.Matrix4().compose(new T.Vector3(s*.905,.34,z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2),new T.Vector3(1,1,1));body.add(new T.CylinderGeometry(.34,.34,.22,20),0x111820,matrix);
   const hub=new T.Matrix4().compose(new T.Vector3(s*1.018,.34,z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2),new T.Vector3(1,1,1));body.add(new T.CylinderGeometry(.235,.235,.015,20),0x515b64,hub);
   for(let spoke=0;spoke<5;spoke++){const angle=spoke*Math.PI*2/5,r=.118;const transform=new T.Matrix4().compose(new T.Vector3(s*1.03,.34+Math.cos(angle)*r,z+Math.sin(angle)*r),new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),angle),new T.Vector3(.018,.195,.048));body.add(new T.BoxGeometry(1,1,1),0xb7c0c5,transform);}
  }
 }
 glass.quad([-.845,1.035,1.205],[.845,1.035,1.205],[.71,1.468,.486],[-.71,1.468,.486],0xffffff);
 glass.quad([.845,1.035,-1.395],[-.845,1.035,-1.395],[-.71,1.468,-.725],[.71,1.468,-.725],0xffffff);
 for(const s of [-1,1]){body.box(0xe6ecdb,s*.64,.735,2.258,.4,.12,.027);body.box(0xb21f32,s*.64,.72,-2.258,.43,.13,.029);}
 body.quad([.32,.52,-2.279],[-.32,.52,-2.279],[-.32,.68,-2.279],[.32,.68,-2.279],0xffffff,TILES.plate);
 body.quad([.24,.69,-2.28],[-.24,.69,-2.28],[-.24,.812,-2.28],[.24,.812,-2.28],WHITE,TILES.rear);
 body.box(0x12212c,0,1.59,-.13,1.26,.08,.34);body.box(0xaebac2,0,1.65,-.13,1.2,.055,.32);
 const staticGeometry=body.finish(),glassGeometry=glass.finish(),lightGeometry=new T.BoxGeometry(.5,.16,.3);geometry.add(staticGeometry);geometry.add(glassGeometry);geometry.add(lightGeometry);
 let disposed=false;
 return {
  create(index:number){
   const root=new T.Group();root.name='HK_Police_Car_'+index;root.userData.model='HK white four-door checker patrol';root.userData.forward='+Z';
   const shell=new T.Mesh(staticGeometry,paint);shell.name='HK_police_body_and_livery';const glazing=new T.Mesh(glassGeometry,glassMaterial);glazing.name='HK_police_windows';root.add(shell,glazing);
   const red=new T.MeshStandardMaterial({color:0xee2638,emissive:0xff1725,emissiveIntensity:.08,roughness:.3}),blue=new T.MeshStandardMaterial({color:0x237bdf,emissive:0x087bff,emissiveIntensity:.08,roughness:.3});red.name='HK_police_red_beacon';blue.name='HK_police_blue_beacon';red.userData.nightLighting=blue.userData.nightLighting=false;materials.add(red);materials.add(blue);
   const r=new T.Mesh(lightGeometry,red),b=new T.Mesh(lightGeometry,blue);r.position.set(-.33,1.75,-.13);b.position.set(.33,1.75,-.13);root.add(r,b);
   return {root,red,blue};
  },
  stats(){return {atlas:[ATLAS_WIDTH,ATLAS_HEIGHT],drawsPerCar:4,trianglesPerCar:(staticGeometry.getAttribute('position').count+glassGeometry.getAttribute('position').count)/3+24,extraLights:0};},
  dispose(){if(disposed)return;disposed=true;geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());texture.dispose();}
 };
}
