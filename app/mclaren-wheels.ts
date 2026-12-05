import * as T from 'three';

/** The scan includes a flattened contact patch, baked highlights and calipers.
 * Those must not rotate as one rigid wheel: use round, lit running gear instead. */
export function rebuildMcLarenWheels(root:T.Group,level:'near'|'drive'|'far'){
 const segments=level==='far'?48:96;
 const rubber=new T.MeshStandardMaterial({color:0x17191c,roughness:.88,metalness:0});rubber.name='p1-tire-rubber';
 const alloy=new T.MeshStandardMaterial({color:0x59616a,roughness:.38,metalness:.72});alloy.name='p1-wheel-alloy';
 const brake=new T.MeshStandardMaterial({color:0x656970,roughness:.65,metalness:.45});brake.name='p1-brake-disc';
 const caliper=new T.MeshStandardMaterial({color:0xe87d20,roughness:.48,metalness:.15});caliper.name='p1-brake-caliper';
 const wheels=root.children.filter(o=>/^wheel-[lr][fr]$/.test(o.name));
 // Remove the static remnants left at the original scan's triangle-based cut.
 const body=root.getObjectByName('body');body?.traverse(o=>{if(!(o instanceof T.Mesh))return;
  const g=o.geometry,p=g.attributes.position,kept:number[]=[],index=g.index;
  for(let i=0;i<(index?.count??p.count);i+=3){const ids=[0,1,2].map(k=>index?index.getX(i+k):i+k);let x=0,y=0,z=0;
   for(const j of ids){x+=p.getX(j)/3;y+=p.getY(j)/3;z+=p.getZ(j)/3;}
   const remnant=wheels.some(w=>Math.sign(x)===Math.sign(w.position.x)&&Math.abs(x)>.87&&Math.hypot(y-w.position.y,z-w.position.z)<Math.min(w.userData.radius,w.position.y)*.98);
   if(!remnant)kept.push(...ids);
  }g.setIndex(kept);g.computeBoundingSphere();
 });
 const mesh=(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;};
 for(const wheel of wheels){
  wheel.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});wheel.clear();
  const radius=Math.min(wheel.userData.radius,wheel.position.y),rear=wheel.name.endsWith('r'),width=rear?.27:.22,side=Math.sign(wheel.position.x),rim=radius*.76;
  wheel.userData.radius=radius;
  const axle=new T.Group();axle.name=wheel.name.replace('wheel-','axle-');axle.position.copy(wheel.position);root.add(axle);
  // A closed lathed profile has an invariant silhouette at every rolling angle.
  const profile=[[-width*.5,rim],[-width*.5,radius*.89],[-width*.39,radius*.985],[-width*.28,radius],[width*.28,radius],[width*.39,radius*.985],[width*.5,radius*.89],[width*.5,rim],[-width*.5,rim]].map(([x,r])=>new T.Vector2(r,x));
  // Axisymmetric surfaces do not need roll animation. Keeping their tessellation
  // fixed removes changing silhouettes/highlights without delaying steering.
  const tire=new T.LatheGeometry(profile,segments);tire.rotateZ(Math.PI/2);mesh(axle,tire,rubber);
  const ring=new T.TorusGeometry(rim,.017,8,segments);ring.rotateY(Math.PI/2);mesh(axle,ring,alloy,side*width*.46);
  const hub=new T.CylinderGeometry(.058,.058,.05,32);hub.rotateZ(Math.PI/2);mesh(axle,hub,alloy,side*width*.43);
  // Analytically integrate ten spokes over a frame's rolling angle. Discrete
  // spokes otherwise alias above ~20 km/h, appearing to pause/reverse or flash.
  const spokes=alloy.clone();spokes.name='p1-filtered-spokes';spokes.transparent=true;spokes.depthWrite=false;spokes.side=T.DoubleSide;
  const exposure={value:0};spokes.userData.wheelExposure=exposure;spokes.userData.wheelRadius=radius;
  spokes.onBeforeCompile=shader=>{shader.uniforms.wheelExposure=exposure;
   shader.vertexShader='varying vec2 wheelYZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwheelYZ=position.yz;');
   shader.fragmentShader='varying vec2 wheelYZ;uniform float wheelExposure;\nfloat pulseIntegral(float x,float d){return floor(x)*d+min(fract(x),d);}\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
    float radius=max(length(wheelYZ),.04);
    float phase=atan(wheelYZ.y,wheelYZ.x)*1.59154943;
    float duty=clamp(.026/radius*1.59154943,.12,.65);
    float width=max(max(fwidth(phase),wheelExposure),.0001);
    float x=phase+duty*.5;
    float coverage=(pulseIntegral(x+width*.5,duty)-pulseIntegral(x-width*.5,duty))/width;
    coverage=mix(coverage,duty,smoothstep(.35,.8,wheelExposure));
    diffuseColor.a*=clamp(coverage,0.,1.);`);
  };spokes.customProgramCacheKey=()=> 'p1-temporal-spokes-v1';
  const spokeFace=new T.RingGeometry(.054,rim,segments);spokeFace.rotateY(Math.PI/2);mesh(wheel,spokeFace,spokes,side*width*.43);
  // Steers with the front axle but never rolls with the tire.
  const fixed=new T.Group();fixed.name=wheel.name.replace('wheel-','brake-');fixed.position.copy(wheel.position);root.add(fixed);
  const disc=new T.CylinderGeometry(rim*.84,rim*.84,.018,segments);disc.rotateZ(Math.PI/2);mesh(fixed,disc,brake,side*width*.2);
  mesh(fixed,new T.BoxGeometry(.055,rim*.66,.09),caliper,side*width*.3,0,-rim*.69);
 }
}
