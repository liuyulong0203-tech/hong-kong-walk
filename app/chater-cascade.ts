import * as T from 'three';
import {CHATER_CASCADE_TIERS} from './chater-cascade-access';
import {PhotoGeometry,type Ring,type Point} from './photo-geometry';

// North end of Chater Garden's long basin. The two staggered spill tables,
// hollow undersides and yellow outlet follow the supplied close-up photograph.
export function buildChaterCascade(){
 const g=new PhotoGeometry(),sheets=new PhotoGeometry(),root=new T.Group();root.name='Chater_north_two_tier_cascade';
 const stone=new T.MeshStandardMaterial({name:'Chater_cascade_brown_aggregate',color:0x735038,roughness:.83});
 const underside=new T.MeshStandardMaterial({name:'Chater_cascade_shadowed_soffit',color:0x403d32,roughness:.95});
 const joints=new T.MeshStandardMaterial({name:'Chater_cascade_stone_joints',color:0x655140,roughness:1});
 const yellow=new T.MeshStandardMaterial({name:'Chater_cascade_yellow_hemisphere',color:0xeac543,roughness:.55});
 const time={value:0};
 const waterNoise=`float cascadeHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float cascadeNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(cascadeHash(i),cascadeHash(i+vec2(1,0)),f.x),mix(cascadeHash(i+vec2(0,1)),cascadeHash(i+vec2(1,1)),f.x),f.y);}`;
 const topWater=new T.MeshStandardMaterial({name:'Chater_cascade_shallow_water',color:0x667c69,roughness:.24,metalness:.48,transparent:true,opacity:.74,depthWrite:false});
 topWater.onBeforeCompile=s=>{s.uniforms.cascadeTime=time;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 cascadePoint;').replace('#include <begin_vertex>','#include <begin_vertex>\ncascadePoint=position;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float cascadeTime; varying vec3 cascadePoint;\n'+waterNoise).replace('#include <color_fragment>',`#include <color_fragment>
 vec2 flow=cascadePoint.xz*11.+vec2(cascadeTime*.31,-cascadeTime*.48);
 float waves=cascadeNoise(flow)*.65+cascadeNoise(flow*2.7)*.35;
 diffuseColor.rgb*=.84+.24*waves;`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 normal=normalize(normal+vec3((cascadeNoise(flow+vec2(.3,0.))-waves)*.23,0.,(cascadeNoise(flow+vec2(0.,.3))-waves)*.23));`);};
 const fall=new T.ShaderMaterial({name:'Chater_north_cascade_water_curtains',transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time},vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 p;uniform float time;
 float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 v){vec2 a=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1,1)),f.x),f.y);}
 void main(){float u=p.x+p.z;float strands=noise(vec2(u*48.,p.y*1.1+time*2.9));float drops=noise(vec2(u*23.,p.y*22.+time*13.));float base=1.-smoothstep(5.57,5.95,p.y);float breaks=smoothstep(.24,.72,strands);float alpha=.025+breaks*(.19+drops*.42)+base*drops*.22;gl_FragColor=vec4(mix(vec3(.64,.84,.83),vec3(.98,1.,.99),drops*.76+base*.18),alpha);}`});
 const foam=new T.ShaderMaterial({name:'Chater_cascade_landing_foam',transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time},vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 p;uniform float time;'+waterNoise+'void main(){float n=cascadeNoise(p.xz*25.+vec2(time*.8,-time*1.3));float flecks=cascadeNoise(p.xz*63.-time*.9);gl_FragColor=vec4(.9,.98,.96,.03+smoothstep(.44,.72,n)*(.18+flecks*.45));}'});
 const wetRim=fall.clone();wetRim.name='Chater_cascade_thin_rim_flow';wetRim.uniforms.time=time;wetRim.fragmentShader=wetRim.fragmentShader.replace(',alpha);',',alpha*.18);');
 function ring(u:number,v:number,w:number,d:number,c=.28):Ring{return[[u-w/2+c,v-d/2],[u+w/2-c,v-d/2],[u+w/2,v-d/2+c],[u+w/2,v+d/2-c],[u+w/2-c,v+d/2],[u-w/2+c,v+d/2],[u-w/2,v+d/2-c],[u-w/2,v-d/2+c]];}
 function table(u:number,v:number,w:number,d:number,top:number){
  const outer=ring(u,v,w,d),inner=ring(u,v,w-.5,d-.5,.20),bottom=top-.55;
  g.prism(outer,bottom,.08,underside);g.prism(inner,top-.10,.10,stone);
  for(let i=0;i<outer.length;i++){const j=(i+1)%outer.length,a=outer[i],b=outer[j],A=inner[i],B=inner[j];g.quad([a[0],bottom,a[1]],[A[0],top,A[1]],[B[0],top,B[1]],[b[0],bottom,b[1]],stone);
   // Continuous spill, pulled slightly outside the beveled fascia.
   const out=(p:number[]):Point=>[p[0]+Math.sign(p[0]-u)*.026,bottom+.09,p[1]+Math.sign(p[1]-v)*.026];const pa=out(a),pb=out(b);
   sheets.quad([A[0],top+.022,A[1]],[B[0],top+.022,B[1]],pb,pa,wetRim);
   sheets.quad(pa,pb,[pb[0],5.57,pb[2]],[pa[0],5.57,pa[2]],fall);
   const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),nx=dz/length*.24,nz=-dx/length*.24;
   sheets.quad([a[0]-nx,5.584,a[1]-nz],[b[0]-nx,5.584,b[1]-nz],[b[0]+nx,5.584,b[1]+nz],[a[0]+nx,5.584,a[1]+nz],foam);
  }
  for(const x of [u-w*.3,u+w*.3])g.cylinder(x,5.31,v,.30,bottom-5.31,underside);
  // Broad, wet stone surface and sparse seams, separate from the water curtain.
  g.prism(inner,top+.018,.012,topWater);
  for(let x=u-w/2+1.4;x<u+w/2-.7;x+=1.4)g.box(x,top+.002,v,.01,.008,d-.7,joints);
 }
 for(const t of CHATER_CASCADE_TIERS)table(t.u,t.v,t.w,t.d,t.top);
 const dome=new T.SphereGeometry(.72,28,12,0,Math.PI*2,0,Math.PI/2);dome.scale(1,.73,1);dome.translate(35,8.155,-30.5);g.put(dome,yellow);
 g.cylinder(35,8.65,-30.5,.034,.12,underside);
 const jet=new T.MeshStandardMaterial({name:'Chater_cascade_outlet_stream',color:0xd5efe4,transparent:true,opacity:.62,roughness:.16,depthWrite:false});
 g.cylinder(35,8.74,-30.5,.018,.62,jet,.031);
 const outletFoam=new T.TorusGeometry(.85,.07,4,36);outletFoam.rotateX(-Math.PI/2);outletFoam.translate(35,8.165,-30.5);sheets.put(outletFoam,foam);
 root.add(g.finish('Chater_cascade_tables_and_outlet'),sheets.finish('Chater_cascade_flow_and_splash'));
 root.userData={photoReconstruction:true,tiers:2,estimatedDimensions:true};
 return{root,update(seconds:number){time.value=seconds;},dispose(){fall.dispose();wetRim.dispose();foam.dispose();},blocked(u:number,v:number){return u>27.9&&u<40.1&&v> -33.85&&v< -20.7;}};
}
