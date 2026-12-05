import * as T from 'three';

function makeRippleTexture(){
 const n=128,raw=new Float32Array(n*n),blur=new Float32Array(n*n),pixels=new Uint8Array(n*n*4);let seed=19273;
 for(let i=0;i<raw.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;raw[i]=seed/4294967296;}
 const index=(x:number,y:number)=>((y+n)%n)*n+(x+n)%n;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){let sum=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)sum+=raw[index(x+dx,y+dy)]*(dx?1:2)*(dy?1:2);blur[y*n+x]=sum/16;}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,dx=blur[index(x+1,y)]-blur[index(x-1,y)],dy=blur[index(x,y+1)]-blur[index(x,y-1)];pixels.set([T.MathUtils.clamp(128+dx*510,0,255),T.MathUtils.clamp(128+dy*510,0,255),blur[i]*255,255],i*4);}
 const texture=new T.DataTexture(pixels,n,n);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;return texture;
}
export function configurePoolWater(material:T.ShaderMaterial){
 const ripples=makeRippleTexture();
 Object.assign(material.uniforms,{
  waterRipples:{value:ripples},
  waterTime:{value:0},waterSunDirection:{value:new T.Vector3(.4,.8,.3)},
  waterSunColor:{value:new T.Color(0xffefdc)},waterSunIntensity:{value:2},
  waterAmbient:{value:1},waterOrtho:{value:0},waterViewDirection:{value:new T.Vector3(0,1,0)}
 });
 material.name='Pool_water_ripples_and_sun_glints';
 material.transparent=true;material.depthWrite=false;
 material.vertexShader=`
  varying vec3 waterPosition;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main(){
   waterPosition=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   #include <logdepthbuf_vertex>
  }
 `;
 material.fragmentShader=`
  uniform sampler2D waterRipples;
  uniform float waterTime,waterSunIntensity,waterAmbient,waterOrtho;
  uniform vec3 waterSunDirection,waterSunColor,waterViewDirection;
  varying vec3 waterPosition;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  void main(){
   #include <logdepthbuf_fragment>
   vec2 p=waterPosition.xz;
   float t=waterTime;
   // World-space waves remain attached to the pool when the camera moves.
   vec3 rippleA=texture2D(waterRipples,p*.11+vec2(t*.009,t*.006)).rgb;
   vec3 rippleB=texture2D(waterRipples,mat2(.8,.6,-.6,.8)*p*.23+vec2(-t*.012,t*.004)).rgb;
   vec2 slope=(rippleA.xy-.5)*.65+(rippleB.xy-.5)*.35;
   vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
   vec3 view=mix(normalize(cameraPosition-waterPosition),waterViewDirection,waterOrtho);
   float facing=clamp(dot(normal,view),0.,1.);
   // Fresnel only modulates the water tint; no scene or environment texture
   // is sampled. Waves and direct sunlight stay animated in the normal pass.
   float fresnel=.035+.965*pow(1.-facing,5.);
   float surfaceLight=.68+waterAmbient*.16+waterSunIntensity*.035;
   vec3 water=vec3(.035,.235,.285)*surfaceLight;
   water+=vec3(.003,.009,.011)*(slope.x+slope.y);
   vec3 color=mix(water,vec3(.075,.255,.30)*surfaceLight,fresnel*.30);
   vec3 halfVector=normalize(view+waterSunDirection);
   float facets=pow(smoothstep(.40,.67,rippleA.b*.6+rippleB.b*.4),2.);
   float glints=pow(max(dot(normal,halfVector),0.),320.)*facets;
   glints+=pow(max(dot(normal,halfVector),0.),900.)*.035;
   color+=waterSunColor*waterSunIntensity*glints*.65;
   float opacity=clamp(.60+.24*fresnel+glints*.14,.60,.9);
   gl_FragColor=vec4(color,opacity);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }
 `;
 material.needsUpdate=true;
 return ()=>ripples.dispose();
}
