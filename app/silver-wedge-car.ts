import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

type P = [number, number, number];
type Station = [z: number, halfWidth: number, centreY: number, shoulderY: number];
export type SilverWedgeCarOptions = {color?: number; optimized?: boolean; spoiler?: boolean};
const stations: Station[] = [
  [-2.35,.945,.885,.925],[-2.08,.985,.915,.950],[-1.50,1,.935,.975],[-.70,.985,.855,.925],
  [.10,.968,.790,.862],[.92,.976,.758,.811],[1.45,.984,.716,.790],[1.94,.953,.610,.705],[2.35,.868,.510,.548],
];
function station(z: number) {
  for (let i=1;i<stations.length;i++) if (z<=stations[i][0]) {
    const a=stations[i-1],b=stations[i],t=T.MathUtils.clamp((z-a[0])/(b[0]-a[0]),0,1);
    return [T.MathUtils.lerp(a[1],b[1],t),T.MathUtils.lerp(a[2],b[2],t),T.MathUtils.lerp(a[3],b[3],t)];
  }
  return stations[stations.length-1].slice(1);
}
const materials = new Map<number, ReturnType<typeof makeMaterials>>();
function makeMaterials(color: number) {
  const standard=(name:string,c:number,roughness:number,metalness=0)=>new T.MeshStandardMaterial({name,color:c,roughness,metalness,side:T.DoubleSide});
  return {
    silver:new T.MeshPhysicalMaterial({name:'silver-wedge-brushed-silver',color,metalness:.75,roughness:.27,clearcoat:.70,clearcoatRoughness:.18,side:T.DoubleSide}),
    glass:new T.MeshPhysicalMaterial({name:'silver-wedge-smoked-glass',color:0x181b20,metalness:.26,roughness:.13,clearcoat:1,clearcoatRoughness:.05,side:T.DoubleSide}),
    rubber:standard('silver-wedge-tire',0x141719,.93),
    black:standard('silver-wedge-black-trim',0x11171c,.45,.20),
    darkMetal:standard('silver-wedge-dark-alloy',0x222a2e,.26,.80),
    alloy:standard('silver-wedge-machined-alloy',0xb9c5cb,.23,.88),
    brake:standard('silver-wedge-brake-disc',0x697177,.55,.75),
    caliper:standard('silver-wedge-red-caliper',0x932624,.43,.20),
    head:new T.MeshStandardMaterial({name:'vehicle-headlamp',color:0xe8f4ff,emissive:0xd9efff,emissiveIntensity:.45,roughness:.20,side:T.DoubleSide}),
    tail:new T.MeshStandardMaterial({name:'vehicle-taillamp',color:0xd71929,emissive:0xff172d,emissiveIntensity:.40,roughness:.22,side:T.DoubleSide}),
    marker:standard('silver-wedge-red-side-reflector',0x9f1f28,.34,.10),
  };
}
function materialSet(color:number) {let m=materials.get(color);if(!m){m=makeMaterials(color);materials.set(color,m);}return m;}
type Materials = ReturnType<typeof makeMaterials>;
function mesh(parent:T.Group,name:string,geo:T.BufferGeometry,mat:T.Material,p:P=[0,0,0]){
  const o=new T.Mesh(geo,mat);o.name=name;o.position.set(...p);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;
}
function box(parent:T.Group,name:string,size:P,p:P,mat:T.Material){return mesh(parent,name,new T.BoxGeometry(...size),mat,p);}
function patch(parent:T.Group,name:string,points:P[],mat:T.Material,indices?:number[]){
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(points.flatMap((_,i)=>[i%2,Math.floor(i/2)%2]),2));
  let ix=indices;
  if(!ix){const a=new T.Vector3(...points[0]),n=new T.Vector3().crossVectors(new T.Vector3(...points[1]).sub(a),new T.Vector3(...points[points.length-1]).sub(a));const axis=Math.abs(n.x)>Math.abs(n.y)&&Math.abs(n.x)>Math.abs(n.z)?0:Math.abs(n.y)>Math.abs(n.z)?1:2;const contour=points.map(p=>new T.Vector2(p[(axis+1)%3],p[(axis+2)%3]));ix=T.ShapeUtils.triangulateShape(contour,[]).flat();}
  geo.setIndex(ix);geo.computeVertexNormals();return mesh(parent,name,geo,mat);
}
function rod(parent:T.Group,name:string,a:P,b:P,r:number,mat:T.Material,sides=6){
  const av=new T.Vector3(...a),bv=new T.Vector3(...b),d=bv.clone().sub(av);
  const o=mesh(parent,name,new T.CylinderGeometry(r,r,d.length(),sides,1),mat);o.position.copy(av.add(bv).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;
}
function strip(parent:T.Group,name:string,points:P[],radius:number,mat:T.Material){for(let i=1;i<points.length;i++)rod(parent,name,points[i-1],points[i],radius,mat);}
function grid(parent:T.Group,name:string,nu:number,nv:number,fn:(u:number,v:number)=>P,mat:T.Material,reverse=false){
  const ps:number[]=[],uv:number[]=[],ix:number[]=[];
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){ps.push(...fn(i/nu,j/nv));uv.push(i/nu,j/nv);}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,c=a+nu+2,d=a+nu+1;ix.push(...(reverse?[a,c,b,a,d,c]:[a,b,c,a,c,d]));}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return mesh(parent,name,g,mat);
}
const wheelZ=[-1.45,1.45],wheelRadius=.365,archRadius=.408;
function archBottom(z:number){let low=.224;for(const wz of wheelZ){const d=Math.abs(z-wz);if(d<archRadius)low=Math.max(low,wheelRadius+Math.sqrt(archRadius**2-d*d));}return low;}
function bodyShell(g:T.Group,m:Materials){
  // Each shoulder, bonnet and door is a deliberate plane, with genuinely open wheel arches.
  grid(g,'bonnet-and-deck-centre',4,56,(u,v)=>{const z=T.MathUtils.lerp(-2.35,2.35,v),[w,y]=station(z),x=u*2-1;return[x*w*.68,y+.007*(1-x*x),z];},m.silver,true);
  for(const side of [-1,1])grid(g,'angular-upper-fender',2,56,(u,v)=>{const z=T.MathUtils.lerp(-2.35,2.35,v),[w,y,shoulder]=station(z);return[side*w*T.MathUtils.lerp(.68,1,u),T.MathUtils.lerp(y,shoulder,u),z];},m.silver,side>0);
  for(const side of [-1,1]){
    grid(g,'folded-door-and-open-wheel-arches',1,164,(u,v)=>{
      const z=T.MathUtils.lerp(-2.35,2.35,v),[w,,top]=station(z),bottom=archBottom(z);
      return [side*w*(1-u*.022),T.MathUtils.lerp(top,bottom,u),z];
    },m.silver,side<0);
    // Return surfaces connect the outer cut edge to an open, dark recessed wheel well.
    for(const wz of wheelZ){
      grid(g,'silver-arch-return',2,36,(u,v)=>{const a=v*Math.PI,z=wz+Math.cos(a)*archRadius,[w]=station(z);return[side*(w*.978-u*.045),wheelRadius+Math.sin(a)*archRadius-u*.022,z];},m.silver,side>0);
      grid(g,'wheel-well-liner',1,32,(u,v)=>{const a=v*Math.PI,z=wz+Math.cos(a)*(archRadius+.010),[w]=station(z);return[side*(w-.055-u*.18),wheelRadius+Math.sin(a)*(archRadius+.010)-.025-u*.09,z];},m.black,side>0);
    }
    box(g,'black-lower-rocker',[.135,.105,2.06],[side*.935,.192,0],m.black);
    box(g,'slender-rocker-silver-edge',[.026,.019,2.03],[side*.995,.145,0],m.darkMetal);
    // Door gaps are slim closed paths over the actual outer skin, not deep decorative grooves.
    const door:P[]=[[side*.978,.803,1.015],[side*.963,.242,.86],[side*.960,.242,-.42],[side*.981,.918,-.64]];
    strip(g,'door-shut-line',door,.0034,m.black);
    rod(g,'flush-door-handle',[side*.985,.866,-.38],[side*.987,.873,-.51],.008,m.darkMetal);
    patch(g,'side-marker-housing',[[side*.987,.735,1.10],[side*.990,.758,.88],[side*.989,.724,.87],[side*.987,.704,1.08]],m.black);
    rod(g,'red-side-marker',[side*.991,.738,1.035],[side*.992,.741,.960],.010,m.marker);
  }
  box(g,'flat-underbody',[1.69,.075,4.25],[0,.177,0],m.black);
  // Tapered front opening and silver cheek panels, following the reference's very low wedge nose.
  patch(g,'front-intake-recess',[[-.749,.222,2.351],[.749,.222,2.351],[.725,.505,2.351],[-.725,.505,2.351]],m.black);
  for(const side of [-1,1]){
    patch(g,'silver-front-corner',[[side*.725,.505,2.354],[side*.868,.548,2.35],[side*.859,.251,2.31],[side*.758,.238,2.353]],m.silver);
    patch(g,'corner-lamp-recess',[[side*.713,.553,2.263],[side*.877,.633,2.082],[side*.772,.703,1.956]],m.black);
    patch(g,'triangular-front-lamp',[[side*.725,.563,2.265],[side*.859,.634,2.085],[side*.780,.650,2.065]],m.head);
    rod(g,'front-grille-chevron',[side*.72,.227,2.365],[side*.46,.275,2.363],.013,m.darkMetal);
  }
  rod(g,'white-front-led-bar',[-.721,.514,2.364],[.721,.514,2.364],.010,m.head,8);
  box(g,'front-splitter',[1.82,.060,.205],[0,.181,2.29],m.black);
  rod(g,'splitter-leading-edge',[-.89,.178,2.398],[.89,.178,2.398],.013,m.darkMetal);
  // Hood creases converge into the white front light strip.
  for(const side of [-1,1])strip(g,'hood-panel-gap',[[side*.725,.518,2.353],[side*.647,.628,1.94],[side*.664,.768,1.045]],.0028,m.black);
  patch(g,'rear-silver-fascia',[[-.945,.888,-2.352],[.945,.888,-2.352],[.875,.552,-2.352],[-.875,.552,-2.352]],m.silver);
  box(g,'rear-lamp-black-housing',[1.852,.073,.033],[0,.873,-2.371],m.black);
  rod(g,'full-width-red-tail-lamp',[-.905,.884,-2.392],[.905,.884,-2.392],.013,m.tail,8);
  box(g,'rear-diffuser-recess',[1.75,.338,.15],[0,.383,-2.29],m.black);
  box(g,'rear-license-plate',[.34,.16,.022],[0,.680,-2.370],m.alloy);
  // Four exhaust mouths are separate real hollow tubes, open along -Z.
  for(const x of [-.40,-.135,.135,.40]){
    const pipe=mesh(g,'quad-exhaust-tip',new T.CylinderGeometry(.050,.050,.115,20,1,true),m.alloy,[x,.447,-2.374]);pipe.rotation.x=Math.PI/2;
    const dark=mesh(g,'exhaust-inner-shadow',new T.CircleGeometry(.043,20),m.black,[x,.447,-2.350]);dark.rotation.y=Math.PI;
  }
  for(const x of [-.66,-.33,0,.33,.66]){
    const fin=box(g,'rear-diffuser-fin',[.023,.19,.43],[x,.231,-2.17],m.black);fin.rotation.x=.10;
  }
}
function canopy(g:T.Group,m:Materials){
  // A continuous dark canopy is surrounded by a narrow silver perimeter; no box cabin.
  const frontEdge=(t:number,side:number):P=>{const e=1-(1-t)*(1-t);return[side*T.MathUtils.lerp(.806,.655,t),T.MathUtils.lerp(.790,1.226,e)-T.MathUtils.lerp(.008,.039,t),T.MathUtils.lerp(1.044,.20,t)];};
  grid(g,'panoramic-windscreen',20,14,(u,v)=>{const x=u*2-1,e=1-(1-v)*(1-v),half=T.MathUtils.lerp(.806,.655,v);return[x*half,T.MathUtils.lerp(.790,1.226,e)-x*x*T.MathUtils.lerp(.008,.039,v),T.MathUtils.lerp(1.044,.20,v)];},m.glass);
  grid(g,'black-glass-roof',20,10,(u,v)=>{const x=u*2-1,z=T.MathUtils.lerp(.20,-.67,v);return[x*T.MathUtils.lerp(.655,.646,v),1.226-.039*x*x+.006*Math.sin(v*Math.PI),z];},m.glass);
  grid(g,'fastback-glass-engine-cover',20,14,(u,v)=>{const x=u*2-1;return[x*T.MathUtils.lerp(.646,.522,v),T.MathUtils.lerp(1.226,.958,v)-T.MathUtils.lerp(.039,.025,v)*x*x,T.MathUtils.lerp(-.67,-1.927,v)];},m.glass);
  for(const side of [-1,1]){
    const frontPoints=Array.from({length:9},(_,i)=>frontEdge(i/8,side));
    const outline:P[]=[...frontPoints,[side*.646,1.187,-.67],[side*.738,1.064,-1.352],[side*.828,.951,-1.606],[side*.868,.886,-.64],[side*.868,.826,.53]];
    patch(g,'smoked-side-window',outline,m.glass);
    strip(g,'silver-canopy-frame',outline.slice(0,12),.014,m.silver);
    strip(g,'side-window-lower-seal',[outline[11],outline[12],outline[13],outline[0]],.008,m.black);
    rod(g,'side-glass-pillar',[side*.849,.853,-.38],[side*.649,1.188,-.56],.008,m.black);
    // Broad rear buttress fills the space from the canopy to the rear shoulders.
    patch(g,'rear-flying-buttress',[[side*.646,1.187,-.67],[side*.522,.935,-1.927],[side*.985,.950,-2.08],[side*1,.975,-1.5],[side*.828,.951,-1.606],[side*.738,1.064,-1.352]],m.silver);
    patch(g,'silver-window-belt',[[side*.807,.776,1.044],[side*.868,.816,.53],[side*.868,.876,-.64],[side*.828,.941,-1.606],[side*1,.975,-1.5],[side*.985,.925,-.70],[side*.968,.862,.10],[side*.976,.811,.92]],m.silver);
  }
  // Fine roof seams maintain the original broad dark glazing rather than a metal roof.
  rod(g,'roof-cross-seam',[-.65,1.192,.19],[.65,1.192,.19],.003,m.black);
  rod(g,'rear-glass-cross-seam',[-.642,1.190,-.70],[.642,1.190,-.70],.003,m.black);
}
function wheel(parent:T.Group,side:number,z:number,m:Materials){
  const rear=z<0,width=rear?.285:.255,g=new T.Group();g.name=`wheel-${side>0?'l':'r'}${rear?'r':'f'}`;
  g.position.set(side*.856,wheelRadius,z);g.userData={rotationAxis:'X',radius:wheelRadius,carcassRadius:wheelRadius,steering:!rear};parent.add(g);
  const profile=[[.79,-.50],[.92,-.50],[.99,-.34],[1,-.20],[1,.20],[.99,.34],[.92,.50],[.79,.50]].map(([r,a])=>new T.Vector2(r*wheelRadius,a*width));
  const tire=mesh(g,'performance-tire',new T.LatheGeometry(profile,44),m.rubber);tire.rotation.z=Math.PI/2;
  const rimX=side*(width*.505),r=.289;
  const barrel=mesh(g,'dark-wheel-barrel',new T.CylinderGeometry(r,r,width*.88,32,1,true),m.darkMetal);barrel.rotation.z=Math.PI/2;
  const lip=mesh(g,'machined-rim-edge',new T.TorusGeometry(r,.009,5,40),m.alloy,[rimX,0,0]);lip.rotation.y=Math.PI/2;
  const disc=mesh(g,'ventilated-brake-disc',new T.CylinderGeometry(.231,.231,.020,32),m.brake,[rimX-side*.045,0,0]);disc.rotation.z=Math.PI/2;
  box(g,'red-brake-caliper',[.050,.130,.072],[rimX-side*.018,.040,.195],m.caliper);
  // Five broad black spokes with machined silver triangular aero blades.
  for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5,point=(rad:number,angle:number,off=0):P=>[rimX+side*off,Math.cos(angle)*rad,Math.sin(angle)*rad];
    patch(g,'silver-five-spoke-blade',[point(.075,a-.23,.006),point(.276,a-.08,.006),point(.276,a+.72,.006),point(.10,a+.36,.006)],m.alloy);
    patch(g,'black-star-spoke',[point(.051,a-.19,.014),point(.283,a-.115,.014),point(.285,a+.095,.014),point(.069,a+.27,.014)],m.darkMetal);
    const bolt=mesh(g,'wheel-lug',new T.CylinderGeometry(.008,.008,.013,6),m.alloy,point(.046,a,.031));bolt.rotation.z=Math.PI/2;
  }
  const hub=mesh(g,'blank-wheel-centre',new T.CylinderGeometry(.047,.047,.028,16),m.darkMetal,[rimX+side*.022,0,0]);hub.rotation.z=Math.PI/2;
  // A second inner lip keeps the wheel convincing in three-quarter and rear views.
  const inner=mesh(g,'inner-rim-edge',new T.TorusGeometry(r-.012,.008,5,32),m.darkMetal,[-rimX,0,0]);inner.rotation.y=Math.PI/2;
  return g;
}
function spoiler(parent:T.Group,m:Materials,raised:boolean){
  const g=new T.Group();g.name='active-rear-wing';g.userData={editable:true,raised};parent.add(g);
  const y=raised?1.175:.956,z=raised?-2.22:-2.13;
  if(raised)for(const side of [-1,1]){
    rod(g,'wing-hydraulic-support',[side*.47,.930,-1.96],[side*.47,1.160,-2.18],.022,m.black);
    rod(g,'wing-diagonal-link',[side*.47,.925,-2.13],[side*.47,1.135,-2.04],.014,m.darkMetal);
  }
  // Thick airfoil with five stations: shallow central bow, swept outer tips.
  const xs=[-.975,-.70,0,.70,.975];
  for(let i=1;i<xs.length;i++){
    const a=xs[i-1],b=xs[i],ya=y+.055*Math.pow(Math.abs(a),1.5),yb=y+.055*Math.pow(Math.abs(b),1.5),za=z+.07*Math.abs(a),zb=z+.07*Math.abs(b);
    patch(g,'silver-rear-wing-upper',[[a,ya,za-.15],[a,ya+.025,za+.14],[b,yb+.025,zb+.14],[b,yb,zb-.15]],m.silver);
    patch(g,'wing-black-underside',[[a,ya-.033,za-.15],[b,yb-.033,zb-.15],[b,yb-.011,zb+.14],[a,ya-.011,za+.14]],m.black);
    patch(g,'wing-trailing-edge',[[a,ya,za-.15],[b,yb,zb-.15],[b,yb-.033,zb-.15],[a,ya-.033,za-.15]],m.silver);
  }
  for(const side of [-1,1])patch(g,'wing-angular-endplate',[[side*.975,y+.056,z-.083],[side*.975,y+.080,z+.208],[side*1.014,y-.115,z+.208],[side*1.014,y-.130,z-.083]],m.silver);
  return g;
}
/** Merge only within a moving part. Wheels and the active rear wing keep independent transforms. */
function mergePart(g:T.Group){
  const groups=new Map<T.Material,T.BufferGeometry[]>();g.updateMatrixWorld(true);const parts:T.Mesh[]=[];
  for(const o of g.children)if(o instanceof T.Mesh&&!Array.isArray(o.material)&&!o.material.name.startsWith('vehicle-')){
    const geo=o.geometry.clone().applyMatrix4(o.matrix);const list=groups.get(o.material)??[];list.push(geo.index?geo.toNonIndexed():geo);groups.set(o.material,list);parts.push(o);
  }
  for(const part of parts)g.remove(part);
  for(const [mat,geos]of groups){const merged=mergeGeometries(geos,false);geos.forEach(geo=>geo.dispose());if(merged)mesh(g,mat.name,merged,mat);}
}
/** +Z forward, metres, ground at y=0. Set optimized:false to retain every editable panel. */
export function createSilverWedgeCar(options:SilverWedgeCarOptions={}):T.Group{
  const g=new T.Group();g.name='silver-wedge-car';const m=materialSet(options.color??0xb8bdc3),body=new T.Group();body.name='silver-wedge-body';g.add(body);
  bodyShell(body,m);canopy(body,m);const wheels:T.Group[]=[];
  for(const side of [-1,1])for(const z of wheelZ)wheels.push(wheel(g,side,z,m));
  const wing=spoiler(g,m,options.spoiler!==false);
  if(options.optimized!==false){mergePart(body);wheels.forEach(mergePart);mergePart(wing);}
  g.userData={kind:'silverwedge',forward:'+Z',passengerSide:'+X',wheelRotationAxis:'X',nominalBodyLength:4.70,nominalBodyWidth:2.03,nominalRoofHeight:1.23,referenceStyle:true,editable:true,source:'User-supplied nine silver wedge concept reference views',optimized:options.optimized!==false};
  g.updateMatrixWorld(true);return g;
}
