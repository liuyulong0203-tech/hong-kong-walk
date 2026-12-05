import * as T from 'three';

/** Captured by the real lamp builder before its geometry is merged into blocks. */
export type StreetLampPlacement = {
 x:number; y:number; z:number; yaw:number; groundY:number;
};
type SurfaceHeight=(x:number,z:number,groundY:number)=>number|undefined;
type Batch={positions:number[];uvs:number[];centers:number[];indices:number[]};
const emptyBatch=():Batch=>({positions:[],uvs:[],centers:[],indices:[]});
const POOL_SEGMENTS=6;

/**
 * Three static batches for the entire city: diffuser faces, small billboards and
 * terrain-following light pools. The shaders fade distant fixtures before
 * rasterisation; daylight hides all three draws. No light or shadow pass is added.
 */
export function createStreetLampLighting(placements:readonly StreetLampPlacement[],surfaceHeight?:SurfaceHeight){
 const root=new T.Group();root.name='Street_lamp_night_lighting';root.visible=false;
 root.userData.nightLighting=false;
 const faces=emptyBatch(),halos=emptyBatch(),pools=emptyBatch();
 let count=0,disposed=false,nightFactor=0;
 const vertex=(batch:Batch,x:number,y:number,z:number,u:number,v:number,p:StreetLampPlacement)=>{
  const i=batch.positions.length/3;batch.positions.push(x,y,z);batch.uvs.push(u,v);batch.centers.push(p.x,p.y,p.z);return i;
 };
 for(const p of placements){
  if(![p.x,p.y,p.z,p.yaw,p.groundY].every(Number.isFinite))continue;
  count++;
  const co=Math.cos(p.yaw),si=Math.sin(p.yaw);
  const at=(u:number,v:number)=>[p.x+u*co+v*si,p.z-u*si+v*co];
  for(const batch of [faces,halos]){
   const start=batch.positions.length/3;
   for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
    const [x,z]=batch===faces?at((u-.5)*.37,(v-.5)*.88):[p.x,p.z];
    vertex(batch,x,p.y,z,u,v,p);
   }
   batch.indices.push(start,start+2,start+1,start,start+3,start+2);
  }
  const start=pools.positions.length/3;
  for(let row=0;row<=POOL_SEGMENTS;row++)for(let col=0;col<=POOL_SEGMENTS;col++){
   const u=col/POOL_SEGMENTS,v=row/POOL_SEGMENTS,[x,z]=at((u-.5)*24,(v-.5)*17+1.6);
   const sampled=surfaceHeight?.(x,z,p.groundY),floor=sampled!==undefined&&Number.isFinite(sampled)?sampled:p.groundY;
   // A small offset keeps the patch above asphalt and pavement without z-fighting.
   vertex(pools,x,floor+.035,z,u,v,p);
  }
  for(let row=0;row<POOL_SEGMENTS;row++)for(let col=0;col<POOL_SEGMENTS;col++){
   const a=start+row*(POOL_SEGMENTS+1)+col,b=a+1,c=a+POOL_SEGMENTS+1,d=c+1;
   pools.indices.push(a,c,b,b,c,d);
  }
 }
 const uniforms={
  ...T.UniformsUtils.clone(T.UniformsLib.fog),
  lampNight:{value:0},lampViewPosition:{value:new T.Vector3()},lampDistanceFade:{value:0},
 };
 const materials:T.ShaderMaterial[]=[],geometries:T.BufferGeometry[]=[];
 const shaderVertex=`
  #include <common>
  #include <fog_pars_vertex>
  #include <logdepthbuf_pars_vertex>
  attribute vec3 lampCenter;
  uniform vec3 lampViewPosition;
  uniform float lampDistanceFade;
  varying vec2 lampUv;
  varying float lampVisibility;
  void main(){
   lampUv=uv;
   float distanceToLamp=distance(lampCenter,lampViewPosition);
   lampVisibility=1.-lampDistanceFade*smoothstep(LAMP_FADE_NEAR,LAMP_FADE_FAR,distanceToLamp);
   vec4 mvPosition=modelViewMatrix*vec4(position,1.);
   #ifdef LAMP_HALO
    mvPosition.xy+=(uv-.5)*1.8;
   #endif
   gl_Position=projectionMatrix*mvPosition;
   if(lampVisibility<.001)gl_Position=vec4(2.,2.,2.,1.);
   #include <logdepthbuf_vertex>
   #include <fog_vertex>
  }`;
 const shaderFragment=`
  #include <common>
  #include <fog_pars_fragment>
  #include <logdepthbuf_pars_fragment>
  uniform float lampNight;
  varying vec2 lampUv;
  varying float lampVisibility;
  void main(){
   #include <logdepthbuf_fragment>
   float strength=lampNight*lampVisibility;
   vec3 colour=vec3(1.,.79,.46);
   #ifdef LAMP_HALO
    float radius=length((lampUv-.5)*2.);
    // A small bright core remains visible from street level even when the
    // underside diffuser is viewed almost edge-on. The broad halo stays subtle.
    strength*=(.48*exp(-radius*radius*4.5)+.58*exp(-radius*radius*70.))*(1.-smoothstep(.65,1.,radius));
   #elif defined(LAMP_POOL)
    float radius=length((lampUv-.5)*2.);
    strength*=.42*exp(-radius*radius*2.)*(1.-smoothstep(.68,1.,radius));
    colour=vec3(1.,.80,.53);
   #else
    strength*=.94;
    colour=vec3(1.,.9,.69);
   #endif
   if(strength<.001)discard;
   gl_FragColor=vec4(colour,strength);
   #include <fog_fragment>
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`;
 function addBatch(name:string,batch:Batch,mode:'face'|'halo'|'pool',near:number,far:number){
  if(!count)return;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(batch.positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(batch.uvs,2));
  geometry.setAttribute('lampCenter',new T.Float32BufferAttribute(batch.centers,3));
  geometry.setIndex(batch.indices);geometry.computeBoundingSphere();
  if(mode==='halo')geometry.boundingSphere!.radius+=1;
  const material=new T.ShaderMaterial({
   name,uniforms,vertexShader:shaderVertex,fragmentShader:shaderFragment,
   defines:{LAMP_FADE_NEAR:near.toFixed(1),LAMP_FADE_FAR:far.toFixed(1),...(mode==='halo'?{LAMP_HALO:1}:mode==='pool'?{LAMP_POOL:1}:{})},
   transparent:true,depthWrite:false,depthTest:true,blending:T.AdditiveBlending,
   side:T.DoubleSide,forceSinglePass:true,toneMapped:false,fog:true,
  });
  const mesh=new T.Mesh(geometry,material);mesh.name=name;
  mesh.castShadow=mesh.receiveShadow=false;mesh.renderOrder=mode==='pool'?1:2;
  mesh.matrixAutoUpdate=false;mesh.updateMatrix();
  root.add(mesh);materials.push(material);geometries.push(geometry);
 }
 addBatch('Street_lamp_emissive_diffusers',faces,'face',300,650);
 addBatch('Street_lamp_soft_halos',halos,'halo',160,460);
 addBatch('Street_lamp_ground_pools',pools,'pool',110,240);
 const vertices=geometries.reduce((n,g)=>n+g.getAttribute('position').count,0);
 const triangles=geometries.reduce((n,g)=>n+(g.index?.count||0)/3,0);
 return{
  root,
  update(value:number,camera?:T.Vector3){
   if(disposed)return;
   nightFactor=Number.isFinite(value)?T.MathUtils.clamp(value,0,1):0;
   uniforms.lampNight.value=nightFactor;
   if(camera){uniforms.lampViewPosition.value.copy(camera);uniforms.lampDistanceFade.value=1;}
   root.visible=count>0&&nightFactor>.001;
  },
  stats:()=>({lamps:count,batches:root.children.length,drawCalls:root.visible?root.children.length:0,vertices,triangles,textures:0,dynamicLights:0,shadowPasses:0,nightFactor,disposed}),
  dispose(){
   if(disposed)return;disposed=true;root.visible=false;root.removeFromParent();
   geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());root.clear();
  },
 };
}
