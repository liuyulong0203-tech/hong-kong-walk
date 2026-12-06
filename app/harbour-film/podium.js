import fixturePlan from './fixtures.json';
// Fixture positions are sampled from the original rail, stair, pier and recessed-light geometry.
// Linear RGB radiance for rendering. These are artistic exposure values, not surveyed lux.
import * as T from 'three';
import {daylight} from './light.js';
const fixtures=fixturePlan;
const origin=[246,0,519], size=[112,36,119];
const field=new Uint8Array(size[0]*size[1]*size[2]*4);
function wash([x,y,z],width,height,channel,gain){
 const [cx,cy,cz]=[x-origin[0],y-origin[1],z-origin[2]];
 const extent=2.1;
 for(let k=Math.max(0,Math.floor(cz-width*extent));k<=Math.min(size[2]-1,cz+width*extent);k++)
 for(let j=Math.max(0,Math.floor(cy-height*extent));j<=Math.min(size[1]-1,cy+height*extent);j++)
 for(let i=Math.max(0,Math.floor(cx-width*extent));i<=Math.min(size[0]-1,cx+width*extent);i++){
  const q=((i-cx)**2+(k-cz)**2)/width**2+(j-cy)**2/height**2;
  const idx=4*((k*size[1]+j)*size[0]+i)+channel;
  field[idx]=Math.max(field[idx],Math.round(255*gain*Math.exp(-q)));
 }
}
for(const path of fixtures.rails)for(const [x,y,z] of path){
 wash([x,y-.70,z],1.65,.90,0,.90);
 wash([x,y-1.6,z],2.5,1.15,0,.46);
}
for(const path of fixtures.coves)for(const p of path)wash(p,2.7,2.2,1,.97);
for(const [x,y,z] of fixtures.piers){
 wash([x-1.0,7,z-.85],2.15,6.1,2,.88);
 wash([x+1.0,7,z+.85],1.8,4.8,2,.56);
 wash([x,18.5,z],3.2,2.8,2,.26);
}
for(const [x,y,z] of fixtures.downlights)wash([x,y-2.65,z],2.3,2.7,1,.63);
for(const path of fixtures.planters)for(const [x,y,z] of path){
 wash([x,y-.12,z],.83,.49,1,.49);
}
for(const [x,y,z] of fixtures.trees){
 wash([x+.7,y+1.5,z-.6],1.18,2.7,3,.72);
 wash([x+.45,y+4.1,z-.3],2.1,2.25,3,.52);
}
for(const [x,z] of [[292,567],[298,573],[303,581],[306,588],[307,594]]){
 wash([x,10.7,z],2.6,4.8,3,.54);
}
// Lower-curtain-wall return picks up the light from the double-height foyer.
for(const [x,z] of [[280,564],[288,556],[301,562],[312,577],[308,594],[278,590]]){
 wash([x,21.5,z],5.1,2.9,1,.39);
}
const texture=new T.Data3DTexture(field,...size);
texture.format=T.RGBAFormat;texture.minFilter=texture.magFilter=T.LinearFilter;texture.needsUpdate=true;
export const baseLightUniforms={podiumLight:{value:texture}};
export const baseLightShader=`
uniform highp sampler3D podiumLight;
vec3 podiumIrradiance(vec3 p){
 vec3 grid=(p-vec3(246.,0.,519.)+.5)/vec3(112.,36.,119.);
 if(any(lessThan(grid,vec3(0.)))||any(greaterThanEqual(grid,vec3(1.))))return vec3(0.);
 vec4 w=texture(podiumLight,grid);
 return w.r*vec3(.73,.50,.275)+w.g*vec3(.95,.53,.22)+w.b*vec3(.57,.40,.235)+w.a*vec3(.25,.255,.085);
}
`;
// A recessed aperture under each handrail. The metal cap shields the upper hemisphere.
export function podiumFixtures(scene){
 const vertices=[];
 for(const line of fixtures.rails){
  for(let i=1;i<line.length;i++){
   const a=new T.Vector3(...line[i-1]),b=new T.Vector3(...line[i]);
   if(a.distanceTo(b)>4 || a.distanceToSquared(b)<.00001)continue;
   const side=new T.Vector3(b.z-a.z,0,a.x-b.x).normalize().multiplyScalar(.039);
   a.y-=.055;b.y-=.055;
   const al=a.clone().sub(side),ar=a.clone().add(side),bl=b.clone().sub(side),br=b.clone().add(side);
   for(const p of [al,ar,bl,ar,br,bl])vertices.push(p.x,p.y,p.z);
  }
 }
 // Grazing light at the individual spiral nosings, visible between the balustrades.
 for(const pair of fixtures.treads){
  const a=new T.Vector3(...pair[0]),b=new T.Vector3(...pair[1]);
  const rise=new T.Vector3(0,.033,0);a.y+=.012;b.y+=.012;
  for(const p of [a,b,a.clone().add(rise),b,b.clone().add(rise),a.clone().add(rise)])vertices.push(p.x,p.y,p.z);
 }
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 const material=new T.ShaderMaterial({uniforms:{daylight},side:T.DoubleSide,vertexShader:'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`uniform float daylight;varying vec3 w;void main(){if(daylight>=1.)discard;float below=normalize(cameraPosition-w).y;float shield=1.-smoothstep(-.12,.06,below);gl_FragColor=vec4(vec3(1.02,.72,.40)*(.035+.965*shield)*(1.-daylight),1.);}`});
 const mesh=new T.Mesh(geometry,material);mesh.name='Henderson · 扶手下缘遮光槽';scene.add(mesh);
}
