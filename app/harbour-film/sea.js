// A repeatable, mip-filtered slope field. The two channels are derivatives of
// the same smooth height field, so ripples reflect light coherently.
import * as T from 'three';

export function waterNormal(){
 const size=256,data=new Uint8Array(size*size*4);
 let seed=4198;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const heights=new Float32Array(size*size);
 for(const [cells,gain] of [[7,1],[15,.46],[29,.20]]){
  const grid=Float32Array.from({length:cells*cells},random);
  const at=(x,y)=>grid[(y%cells)*cells+x%cells];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=x*cells/size,v=y*cells/size,i=Math.floor(u),j=Math.floor(v);
   const f=u-i,g=v-j,fx=f*f*(3-2*f),fy=g*g*(3-2*g);
   heights[y*size+x]+=gain*T.MathUtils.lerp(T.MathUtils.lerp(at(i,j),at(i+1,j),fx),T.MathUtils.lerp(at(i,j+1),at(i+1,j+1),fx),fy);
  }
 }
 const h=(x,y)=>heights[((y+size)%size)*size+(x+size)%size];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=4*(y*size+x);
  data[i]=Math.round(T.MathUtils.clamp(.5+3.3*(h(x+1,y)-h(x-1,y)),0,1)*255);
  data[i+1]=Math.round(T.MathUtils.clamp(.5+3.3*(h(x,y+1)-h(x,y-1)),0,1)*255);
  data[i+2]=255;data[i+3]=255;
 }
 const tex=new T.DataTexture(data,size,size,T.RGBAFormat);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.repeat.set(180,460);tex.needsUpdate=true;
 return tex;
}
