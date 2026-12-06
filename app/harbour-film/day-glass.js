import * as T from 'three';

// Twelve local panoramas share one texture. Transparent texels see the live sky.
const res=await fetch('/film-materials/day-reflection.png');
if(!res.ok)throw new Error('无法载入日间环境反射');
const atlas=await createImageBitmap(await res.blob());
const layers=12, w=atlas.width, h=atlas.height/layers;
const canvas=document.createElement('canvas');
canvas.width=w;canvas.height=atlas.height;
const ctx=canvas.getContext('2d');
ctx.drawImage(atlas,0,0);
const map=new T.DataArrayTexture(new Uint8Array(ctx.getImageData(0,0,w,atlas.height).data.buffer),w,h,layers);
atlas.close();
map.wrapS=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
map.generateMipmaps=true;map.needsUpdate=true;
export const glassLens={value:new T.Vector2(1,100)};
export const dayGlassUniforms={districtMap:{value:map},glassLens};
export const dayGlassShader=`
uniform highp sampler2DArray districtMap;
uniform vec2 glassLens;
vec4 readDistrict(vec3 r,vec3 wp,vec2 origin,float level,float layer,float lod){
 vec3 shift=clamp(wp-vec3(origin.x,level,origin.y),vec3(-140.),vec3(140.));
 vec3 d=normalize(r*530.+shift);
 vec2 uv=vec2(atan(d.z,d.x)*.159154943,.5-asin(clamp(d.y,-1.,1.))*.318309886);
 return textureLod(districtMap,vec3(uv,layer),lod);
}
vec3 daylightGlazing(vec3 wp,vec3 normal,float variation,float footprint,float time){
 vec3 view=normalize(glassLens.x*(cameraPosition-wp)+(1.-glassLens.x)*glassLens.y*vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]));
 vec3 tangent=vec3(normal.z,0.,-normal.x);
 tangent/=max(.0001,length(tangent));
 vec3 n=normalize(normal+tangent*(variation-.5)*.023*(1.-smoothstep(.10,.65,footprint)));
 vec3 r=reflect(-view,n);
 float block=wp.z< -850.?3.:wp.x>800.?2.:wp.z<240.?1.:0.;
 vec2 origin=block==0.?vec2(219.,498.):block==1.?vec2(-18.,-52.):block==2.?vec2(1380.,173.):vec2(70.,-2060.);
 float top=step(96.,wp.y),lo=mix(12.,96.,top),hi=mix(96.,245.,top);
 float lod=clamp(.55+log2(1.+footprint*2.),.6,4.);
 vec4 sampleA=readDistrict(r,wp,origin,lo,block*3.+top,lod);
 vec4 sampleB=readDistrict(r,wp,origin,hi,block*3.+top+1.,lod);
 vec4 city=mix(sampleA,sampleB,smoothstep(lo,hi,wp.y));
 float elevation=clamp(r.y,0.,1.);
 vec3 sky=mix(vec3(.62,.77,.88),vec3(.11,.33,.60),sqrt(elevation));
 float cloud=.5+.5*sin(r.x*7.+r.z*4.+time*.018+1.8*sin(r.z*6.-r.y*5.));
 sky+=.055*smoothstep(.37,.89,cloud)*smoothstep(.03,.28,elevation);
 sky+=vec3(.75,.64,.46)*pow(max(0.,dot(r,normalize(vec3(-.48,.66,.57)))),190.);
 vec3 environment=mix(sky,pow(city.rgb/max(.01,city.a),vec3(2.15)),city.a);
 float fresnel=pow(1.-abs(dot(view,n)),3.);
 return environment*vec3(.80,.94,1.)*(.64+.33*fresnel);
}
// The lower curtain uses the tower's district reflection, over a pale blue backing.
vec3 hendersonLowerDayGlass(vec3 p,vec3 n,float footprint,float time){
 vec3 reflected=daylightGlazing(p,n,.5,footprint,time);
 return vec3(.125,.265,.375)+reflected*vec3(.30,.34,.37);
}
`;
