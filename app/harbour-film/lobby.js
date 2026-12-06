import * as T from 'three';
import {daylight} from './light.js';
import {dayGlassShader,dayGlassUniforms} from './day-glass.js';
import {glassClock} from './glazing.js';

// Heights are world-space elevations of the two existing lobby slabs.
export const lobbyTop=31.62;
// World-space sill where the transparent lobby meets the curved opaque apron.
export const lobbySill=22.65;
const cx=291.89, cz=580.49;
const warm=(color)=>new T.MeshBasicMaterial({color,side:T.DoubleSide});
function curvedLine(points,radius,material){
 const spline=new T.CatmullRomCurve3(points);
 return new T.Mesh(new T.TubeGeometry(spline,Math.max(12,points.length*3),radius,6),material);
}

// The outside support turns beneath the sill. The pearl-metal linings sit inside the glass.
import {HENDERSON_COLUMNS as pierPlan,HENDERSON_COLUMN_TOP as podiumPierTop} from '../henderson-podium';
import {HENDERSON as tower} from '../henderson-model';
// Broad centre sheet, rounded side returns and shallow recessed longitudinal joints.
function columnLining(height){
 const positions=[],uv=[],indices=[];
 const rings=48,sides=160;
 const rounded=v=>Math.sign(v)*Math.pow(Math.abs(v),.68);
 for(let row=0;row<=rings;row++){
  const h=row/rings;
  const bow=Math.pow(Math.sin(Math.PI*h),.80);
  const halfWidth=(1.14+.65*bow+.36*h)*height/10.35;
  for(let col=0;col<=sides;col++){
   const t=col/sides,theta=t*2*Math.PI;
   const face=rounded(Math.sin(theta)),across=rounded(Math.cos(theta));
   const joint=Math.abs(Math.abs((t+.25)%1-.5)-.125);
   const groove=.043*Math.exp(-Math.pow(joint/.008,2));
   // Centre every section on the lower pier axis, including the tapered foot.
   positions.push(face*(.90+.18*bow-groove),h*height,across*(halfWidth-groove));
   uv.push(t,h);
   if(row<rings&&col<sides){
    const a=row*(sides+1)+col,b=a+sides+1;
    indices.push(a,b+1,b,a,a+1,b+1);
   }
  }
 }
 const mesh=new T.BufferGeometry();
 mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 mesh.setIndex(indices);mesh.computeVertexNormals();return mesh;
}
function lobbyColumns(group,ceilingY){
 const bend=new T.Shape();
 bend.moveTo(.30,0);
 bend.bezierCurveTo(.82,.15,.88,1.85,2.16,2.88);
 bend.bezierCurveTo(2.85,3.45,3.95,3.70,5.15,3.78);
 bend.lineTo(5.15,4.39);bend.lineTo(.30,4.39);bend.closePath();
 const returnGeometry=new T.ExtrudeGeometry(bend,{depth:1.26,curveSegments:18,
  bevelEnabled:true,bevelSize:.10,bevelThickness:.10,bevelSegments:4});
 returnGeometry.translate(0,0,-.63);
 const graphite=new T.MeshStandardMaterial({color:'#4d5356',metalness:.26,roughness:.48});
 // The finished perimeter floor meets the upper edge of the opaque apron.
 const floorY=tower.base+podiumPierTop, height=ceilingY-floorY;
 const pearl=new T.ShaderMaterial({
  vertexShader:`varying vec3 world,n;varying vec2 panelUV;
   void main(){world=(modelMatrix*vec4(position,1.)).xyz;
    n=normalize(transpose(mat3(viewMatrix))*normalMatrix*normal);panelUV=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
  fragmentShader:`varying vec3 world,n;varying vec2 panelUV;
   void main(){vec3 N=normalize(n),eye=normalize(cameraPosition-world);
    float diffuse=.5+.5*dot(N,normalize(vec3(-.78,.18,.60)));
    float sheen=pow(max(dot(reflect(-eye,N),normalize(vec3(-.65,.10,.76))),0.),4.);
    float t=panelUV.x, h=panelUV.y;
    float longitudinal=abs(abs(fract(t+.25)-.5)-.125);
    float horizontal=min(abs(h-.329),abs(h-.667));
    float vJoint=1.-smoothstep(.0006,.0017+fwidth(t)*.75,longitudinal);
    float hJoint=1.-smoothstep(.0004,.0011+fwidth(h)*.6,horizontal);
    vec3 metal=mix(vec3(.36,.35,.32),vec3(.73,.71,.65),diffuse)+vec3(.09,.085,.07)*sheen;
    gl_FragColor=vec4(metal*(1.-.42*vJoint)*(1.-.26*hJoint),1.);}`});
 const liningGeometry=columnLining(height),shoes=[];
 const cos=Math.cos(tower.yaw),sin=Math.sin(tower.yaw);
 for(const pier of pierPlan){
  const x=tower.x+pier.x*cos+pier.z*sin;
  const z=tower.z-pier.x*sin+pier.z*cos;
  const inward=new T.Vector2(cx-x,cz-z).normalize();
  const angle=Math.atan2(-inward.y,inward.x);
  const foot=new T.Mesh(returnGeometry,graphite);
  foot.name='外柱 · 托底弯接';foot.rotation.y=angle;
  foot.position.set(x,16.0,z);group.add(foot);
  const lining=new T.Mesh(liningGeometry,pearl);
  lining.name='大堂 · 通高曲面金属包柱';lining.rotation.y=angle;
  lining.position.set(x,floorY,z);
  group.add(lining);
  shoes.push(new T.Vector4(x,z,inward.x,inward.y));
 }
 return shoes;
}

export function elevatedLobby(scene,building){
 const positions=building.geometry.attributes.position,panes=building.geometry.attributes.glazing;
 const verts=[],norms=[],outline=[],sillOutline=[];
 const ceilingY=30.85;
 for(let i=0;i<positions.count;i+=3){
  if(panes.getX(i)!==1)continue;
  const v=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(positions,i+k));
  if(Math.min(...v.map(a=>a.y))>lobbyTop)continue;
  for(let k=0;k<3;k++){
   verts.push(...v[k].toArray());
   norms.push(...new T.Vector3().fromBufferAttribute(building.geometry.attributes.normal,i+k).toArray());
   const a=v[k],b=v[(k+1)%3];
   if((a.y<=lobbySill)!==(b.y<=lobbySill))sillOutline.push(a.clone().lerp(b,(lobbySill-a.y)/(b.y-a.y)));
   if((a.y<=ceilingY)!==(b.y<=ceilingY))outline.push(a.clone().lerp(b,(ceilingY-a.y)/(b.y-a.y)));
  }
 }
 const shell=new T.BufferGeometry();
 shell.setAttribute('position',new T.Float32BufferAttribute(verts,3));shell.setAttribute('normal',new T.Float32BufferAttribute(norms,3));
 // Transmissive exterior, with warm interior reflection strongest at grazing angles.
 const glazing=new T.ShaderMaterial({uniforms:{daylight,...dayGlassUniforms,glassTime:glassClock},transparent:true,depthWrite:false,side:T.DoubleSide,
 vertexShader:'varying vec3 p,n;void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`${dayGlassShader}
uniform float daylight,glassTime;varying vec3 p,n;void main(){if(p.y>${lobbyTop} || p.y<=${lobbySill})discard;
  vec3 eye=normalize(cameraPosition-p),N=normalize(n);float f=pow(1.-abs(dot(eye,N)),2.);
  vec3 refl=reflect(-eye,N);float broad=.5+.5*cos(refl.x*7.+refl.z*4.);
  vec3 film=mix(vec3(.34,.177,.066),vec3(.72,.48,.22),broad*.73+f*.22);
  vec2 city=vec2(atan(refl.z,refl.x)*45.,refl.y*60.);
  vec2 bay=fract(city);float bayLit=step(.74,fract(sin(dot(floor(city),vec2(17.19,52.73)))*754.75));
  float reflected=bayLit*smoothstep(.04,.22,bay.x)*(1.-smoothstep(.77,.98,bay.x))*smoothstep(.12,.38,bay.y)*(1.-smoothstep(.81,.98,bay.y));
  film+=vec3(.21,.21,.20)*reflected*(.35+f);
  vec3 sky=hendersonLowerDayGlass(p,N,.1,glassTime);
  float opacity=mix(.20+.22*f,.65+.17*f,daylight);
  gl_FragColor=vec4(mix(film,sky,daylight),opacity);}`});
 const glass=new T.Mesh(shell,glazing);glass.name='空中大堂 · 双曲玻璃';scene.add(glass);
 const group=new T.Group();group.name='空中大堂 · 暖光吊顶与室内';scene.add(group);
 // Reuse the actual curved footprint at ceiling height, including the corner lobes.
 const ring=outline.sort((a,b)=>Math.atan2(a.z-cz,a.x-cx)-Math.atan2(b.z-cz,b.x-cx))
    .filter((p,i,a)=>i===0||p.distanceToSquared(a[i-1])>.00001);
 if(ring.length<12)throw new Error('Could not trace Henderson lobby ceiling');
 function ringPoint(p,r){
  const a=Math.atan2(p.z-cz,p.x-cx);
  return new T.Vector3(cx+(p.x-cx)*r,ceilingY-.20-.44*Math.sin(Math.PI*r)+.12*Math.sin(a*3.)*r,cz+(p.z-cz)*r);
 }
 const ceilingMaterial=new T.ShaderMaterial({uniforms:{daylight},side:T.DoubleSide,vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform float daylight;varying vec3 p;void main(){vec2 d=p.xz-vec2(291.89,580.49);
 float t=d.x*.33+d.y*.14+.04*d.y*d.y;float aa=max(.001,fwidth(t));
 float groove=(1.-smoothstep(.015,.055+aa,abs(fract(t)-.5)))*(1.-smoothstep(.15,.55,aa));
 float hot=.55+.25*cos(d.x*.19-d.y*.12)+.12*sin(d.y*.46);
 vec3 lit=mix(vec3(.39,.245,.133),vec3(.97,.72,.43),hot);
 vec3 unlit=mix(vec3(.18,.19,.20),vec3(.39,.40,.40),hot);
 gl_FragColor=vec4(mix(lit,unlit,daylight)*(1.-.38*groove),1.);}`});
 const bands=[0,.28,.50,.72,.88,.994],surface=[];
 for(let i=0;i<ring.length;i++)for(let j=1;j<bands.length;j++){
  const a=ring[i],b=ring[(i+1)%ring.length];
  const q=[ringPoint(a,bands[j-1]),ringPoint(b,bands[j-1]),ringPoint(a,bands[j]),ringPoint(b,bands[j])];
  for(const k of [0,2,1,1,2,3])surface.push(...q[k].toArray());
 }
 const ceil=new T.BufferGeometry();ceil.setAttribute('position',new T.Float32BufferAttribute(surface,3));group.add(new T.Mesh(ceil,ceilingMaterial));
 const cove=new T.ShaderMaterial({uniforms:{daylight},
  vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float daylight;void main(){gl_FragColor=vec4(mix(vec3(1.,.738,.319),vec3(.23,.24,.24),daylight),1.);}' });
 const bronze=warm('#977753');
 for(const r of [.50,.72,.957]){
  const line=ring.filter((_,i)=>i%2===0).map(p=>ringPoint(p,r));
  line.forEach(p=>p.y-=.074);line.push(line[0].clone());
  group.add(curvedLine(line,.068,bronze));
  group.add(curvedLine(line.map(p=>p.clone().add(new T.Vector3(0,-.054,0))),.036,cove));
 }
 // Extend the interior floor finish to the measured glass sill, above the structural soffit.
 const perimeter=sillOutline.sort((a,b)=>Math.atan2(a.z-cz,a.x-cx)-Math.atan2(b.z-cz,b.x-cx))
  .filter((p,i,a)=>i===0||p.distanceToSquared(a[i-1])>.00001);
 if(perimeter.length<12)throw new Error('Missing Henderson lobby sill');
 const stoneVerts=[],centre=new T.Vector3(cx,tower.base+podiumPierTop,cz);
 for(let i=0;i<perimeter.length;i++){
  const a=perimeter[i].clone(),b=perimeter[(i+1)%perimeter.length].clone();
  a.y=b.y=centre.y;
  for(const v of [centre,b,a])stoneVerts.push(...v.toArray());
 }
 const deck=new T.BufferGeometry();deck.setAttribute('position',new T.Float32BufferAttribute(stoneVerts,3));
 const shoes=lobbyColumns(group,ceilingY);
 const stoneMat=new T.ShaderMaterial({uniforms:{feet:{value:shoes}},vertexShader:
  'varying vec2 tile;void main(){tile=position.xz/2.4;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform vec4 feet[6];varying vec2 tile;void main(){vec2 e=abs(fract(tile+.5)-.5);
   vec2 j=1.-smoothstep(vec2(.001),.002+fwidth(tile),e);
   float grain=.006*sin(dot(tile,vec2(33.7,81.2))+.7*sin(tile.y*41.));
   float shade=0.;
   for(int i=0;i<6;i++){
    vec2 d=tile*2.4-feet[i].xy,axis=feet[i].zw;
    float dist=length(vec2(dot(d,axis)/.9,dot(d,vec2(-axis.y,axis.x))/.91));
    shade=max(shade,.28*exp(-2.4*max(0.,dist-.90)));
   }
   gl_FragColor=vec4(vec3(.60,.51,.42)*(1.-shade)*(1.-.21*max(j.x,j.y))+grain,1.);}`});
 const finish=new T.Mesh(deck,stoneMat);finish.name='大堂 · 幕墙内沿石材地面';group.add(finish);
 // Slatted screen wrapping the inner vestibule: parallax separates the fins from the windows.
 const fins=new T.InstancedMesh(new T.BoxGeometry(.105,6.4,.29),bronze,39);
 const dummy=new T.Object3D();
 for(let i=0;i<39;i++){
  const angle=-2.90+i*.057;dummy.position.set(292+8*Math.cos(angle),24.1,581+5.7*Math.sin(angle));
  dummy.rotation.y=-angle;dummy.updateMatrix();fins.setMatrixAt(i,dummy.matrix);
 }
 group.add(fins);
}
