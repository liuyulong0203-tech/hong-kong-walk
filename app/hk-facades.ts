import * as T from 'three';
import type {Building} from './city-model';

/** Original, repeatable street-building finishes derived from the supplied
 * Hong Kong streetscapes. One atlas is shared by the entire city. */
export const HK_FACADE_CATALOG = [
 {name:'舊粉紅批盪',colour:'#d4aba5',finish:'plaster'},
 {name:'玫瑰粉細瓷磚',colour:'#cba7aa',finish:'tile'},
 {name:'暖白批盪',colour:'#dddcd2',finish:'plaster'},
 {name:'白色小瓷磚',colour:'#e4e5de',finish:'tile'},
 {name:'淺藍批盪',colour:'#adcad4',finish:'plaster'},
 {name:'藍灰馬賽克',colour:'#a9c4cd',finish:'mosaic'},
 {name:'淺綠批盪',colour:'#b8cdbd',finish:'plaster'},
 {name:'薄荷綠瓷磚',colour:'#b9d2c8',finish:'tile'},
 {name:'淡黃批盪',colour:'#ddd0a4',finish:'plaster'},
 {name:'米黃馬賽克',colour:'#d2c29a',finish:'mosaic'},
 {name:'舊白水泥',colour:'#c6c8bd',finish:'weathered'},
 {name:'淺灰石米',colour:'#b7bebd',finish:'aggregate'},
] as const;
export const HK_FACADE_TILES={glass:12,stone:13,frameFill:14,plain:15} as const;
export const HK_FACADE_ATLAS_SIZE=2048;
export function hkFacadeVariant(b:Pick<Building,'id'|'h'|'en'|'n'>){
 const street=b.h<=95||(/Court|Mansion|CentreStage|Building No|House No|樓|閣|苑|居/.test(b.en+' '+b.n)&&b.h<115);
 let hash=Math.imul(b.id|0,1597334677);hash^=hash>>>16;
 const tile=street?(hash>>>0)%HK_FACADE_CATALOG.length:HK_FACADE_TILES.glass;
 return {tile,colour:HK_FACADE_CATALOG[tile]?.colour||'#56717b',street};
}
const TILE=512,PAD=16,INNER=TILE-PAD*2;
function noise(a:number,b:number,c=0){const v=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return v-Math.floor(v);}

/** Keep full windows at their designed metric scale. A short wall is a pier,
 * and the partial storey above the last whole floor is an unperforated parapet. */
export function metricFacadeGrid(length:number,base:number,top:number,floor:number,targetBay:number,origin=base){
 const columns=length>=1.55?Math.max(1,Math.round(length/targetBay)):0;
 const bay=columns?length/columns:Math.max(.001,length);
 const start=base,fullTop=Math.max(start,origin+Math.floor(Math.max(0,top-origin)/floor+1e-7)*floor);
 return {columns,bay,floor,origin,start,fullTop:Math.min(top,fullTop),top};
}

/** Shared by the physical and illustration materials. hkFacadeTile carries
 * an atlas tile (0..15), plus 16 for solid residual/parapet strips. UV remains
 * metric and unwrapped so night masks and physical frames use the same cells. */
export function applyHKFacadeAtlasShader(shader:T.WebGLProgramParametersWithUniforms,frameFill=false){
 shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float hkFacadeTile; varying float hkFacadeIndex;');
 shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhkFacadeIndex=hkFacadeTile;');
 shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float hkFacadeIndex;');
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_pars_fragment>',`#include <map_pars_fragment>
 #ifdef USE_MAP
 vec4 sampleHKFacade(vec2 uv){
  float tile=mod(floor(hkFacadeIndex+.1),16.);
  vec2 local=fract(uv);
  if(mod(hkFacadeIndex,32.)>15.5)local.y=.992;
  local.x=local.x*.5+${frameFill?'.5':'step(31.5,hkFacadeIndex)*.5'};
  vec2 origin=vec2(mod(tile,4.),3.-floor(tile/4.))*.25;
  vec2 mapped=origin+vec2(${PAD/HK_FACADE_ATLAS_SIZE})+local*${INNER/HK_FACADE_ATLAS_SIZE};
  // Derivatives of unwrapped UV avoid seams at repeats; the padded atlas and
  // bounded mip footprint prevent adjacent colours bleeding into distant rows.
  vec2 dx=dFdx(uv)*vec2(.5,1.)*${INNER/HK_FACADE_ATLAS_SIZE},dy=dFdy(uv)*vec2(.5,1.)*${INNER/HK_FACADE_ATLAS_SIZE};
  float largest=max(length(dx),length(dy));float limit=min(1.,.0078125/max(largest,.000001));
  return textureGrad(map,mapped,dx*limit,dy*limit);
 }
 #endif
 `);
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
  vec4 sampledDiffuseColor=sampleHKFacade(vMapUv);
  diffuseColor*=sampledDiffuseColor;
 #endif`);
}

export function paintHKFacadeAtlas(canvas:HTMLCanvasElement){
 canvas.width=canvas.height=HK_FACADE_ATLAS_SIZE;const ctx=canvas.getContext('2d')!;
 for(let tile=0;tile<16;tile++){
  const tx=(tile%4)*TILE+PAD,ty=Math.floor(tile/4)*TILE+PAD,def=HK_FACADE_CATALOG[tile];
  const base=def?.colour||(tile===12?'#456776':tile===14?'#516b75':'#c8c6bc');
  ctx.fillStyle=base;ctx.fillRect(tx-PAD,ty-PAD,TILE,TILE);ctx.save();ctx.beginPath();ctx.rect(tx,ty,INNER,INNER);ctx.clip();ctx.translate(tx,ty);ctx.scale(INNER/512,INNER/512);
  // Small, restrained mineral variation belongs to the wall, not a second grid.
  for(let k=0;k<2700;k++){ctx.fillStyle=noise(k,tile)<.5?'rgba(22,35,37,.033)':'rgba(255,255,244,.055)';ctx.fillRect(noise(k,1,tile)*512,noise(k,2,tile)*512,1+noise(k,3)*3,1+noise(k,4)*2);}
  if(def&&(def.finish==='tile'||def.finish==='mosaic')){const pitch=def.finish==='tile'?12:7;ctx.strokeStyle='rgba(80,93,92,.19)';ctx.lineWidth=.7;ctx.beginPath();for(let k=0;k<=512;k+=pitch){ctx.moveTo(k,0);ctx.lineTo(k,512);ctx.moveTo(0,k);ctx.lineTo(512,k);}ctx.stroke();}
  for(let row=0;row<4;row++)for(let col=0;col<4;col++){
   const x=col*128,y=row*128,v=Math.floor(noise(col,row,tile)*1000);
   if(tile===15)continue;
   if(col>=2||tile===14){const g=ctx.createLinearGradient(x,y,x+128,y+128);g.addColorStop(0,'#819397');g.addColorStop(.24,'#5d7d87');g.addColorStop(1,v%3===0?'#4a626e':'#344e59');ctx.fillStyle=g;ctx.fillRect(x+6,y+9,116,97);ctx.fillStyle='rgba(205,219,214,.25)';if(v%3!==0)ctx.fillRect(x+8,y+10,112,20+v%35);ctx.fillStyle='rgba(48,60,60,.14)';for(let k=0;k<5;k++)ctx.fillRect(x+8,y+14+k*4,112,.7);continue;}
   const office=tile===12,wx=x+(office?3:24),wy=y+(office?5:16),ww=office?122:80,wh=office?118:80;
   // Sills, reveal shadow, slim aluminium trim; upper windows are not a wall-wide lattice.
   ctx.fillStyle='rgba(23,35,38,.30)';ctx.fillRect(wx-4,wy-2,ww+9,wh+8);ctx.fillStyle='#b8c0b9';ctx.fillRect(wx-2,wy-2,ww+4,wh+4);
   const g=ctx.createLinearGradient(wx,wy,wx+ww*.75,wy+wh);g.addColorStop(0,['#78959c','#69838c','#829697'][v%3]);g.addColorStop(.42,'#4f6974');g.addColorStop(1,['#273e49','#344951','#42585c'][v%3]);ctx.fillStyle=g;ctx.fillRect(wx,wy,ww,wh);
   if(v%5<3){ctx.fillStyle=['rgba(211,208,180,.44)','rgba(185,196,193,.4)','rgba(203,180,165,.36)'][v%3];const h=20+v%43;ctx.fillRect(wx+2,wy+1,ww-4,h);ctx.fillStyle='rgba(51,65,65,.19)';for(let yy=wy+5;yy<wy+h;yy+=4)ctx.fillRect(wx+2,yy,ww-4,.7);}
   else if(v%5===3){ctx.fillStyle='rgba(185,193,181,.37)';ctx.fillRect(wx+2,wy+1,ww*.27,wh-2);ctx.fillRect(wx+ww*.73,wy+1,ww*.25,wh-2);for(let a=0;a<4;a++){ctx.fillStyle='rgba(28,38,40,.12)';ctx.fillRect(wx+4+a*4,wy+1,1,wh-2);}}
   ctx.fillStyle=office?'#97a7aa':'#b7c0bc';ctx.fillRect(wx+ww*.5-1,wy,2,wh);if(!office)ctx.fillRect(wx,wy+wh*.58,ww,1.5);
   ctx.fillStyle='rgba(230,239,229,.24)';ctx.fillRect(wx+3,wy+3,ww*.17,wh-6);
   if(office)continue;
   ctx.fillStyle='rgba(243,243,223,.65)';ctx.fillRect(wx-4,wy+wh+2,ww+8,3);ctx.fillStyle='rgba(35,50,49,.19)';ctx.fillRect(wx-3,wy+wh+5,ww+8,2);
   // Window air conditioners, rain streaks and service pipes, all baked once.
   if(v%4!==0){const ax=wx+ww-34,ay=wy+wh+8;ctx.fillStyle='rgba(23,34,35,.25)';ctx.fillRect(ax+2,ay+3,35,17);ctx.fillStyle=v%2?'#a9b6ad':'#c9c7b4';ctx.fillRect(ax,ay,34,16);ctx.fillStyle='#4a5d5d';for(let k=0;k<5;k++)ctx.fillRect(ax+3,ay+3+k*2,19,1);ctx.strokeStyle='#697876';ctx.lineWidth=1;ctx.beginPath();ctx.arc(ax+27,ay+8,4,0,Math.PI*2);ctx.stroke();ctx.fillStyle='rgba(55,71,65,.12)';ctx.fillRect(ax+3,ay+18,4,9);}
   ctx.fillStyle='rgba(43,63,57,.10)';for(let k=0;k<3;k++)ctx.fillRect(x+9+k*9,y+103,1,6+v%16);
   if(col===0||tile%3===1){ctx.fillStyle='rgba(49,61,59,.27)';ctx.fillRect(x+9,y,2.5,128);ctx.fillStyle='rgba(225,228,205,.42)';ctx.fillRect(x+8,y,1.3,128);for(let yy=y+18;yy<y+128;yy+=43)ctx.fillRect(x+6,yy,6,2);}
  }
  ctx.restore();
  // Extrude border pixels through the gutter for filtering without visible seams.
  ctx.drawImage(canvas,tx,ty,INNER,1,tx,ty-PAD,INNER,PAD);ctx.drawImage(canvas,tx,ty+INNER-1,INNER,1,tx,ty+INNER,INNER,PAD);
  ctx.drawImage(canvas,tx,ty-PAD,1,TILE,tx-PAD,ty-PAD,PAD,TILE);ctx.drawImage(canvas,tx+INNER-1,ty-PAD,1,TILE,tx+INNER,ty-PAD,PAD,TILE);
 }
 return canvas;
}

export function createHKFacadeAssets(reflection?:T.Texture){
 let atlas:T.Texture;
 if(typeof document!=='undefined')atlas=new T.CanvasTexture(paintHKFacadeAtlas(document.createElement('canvas')));
 else {atlas=new T.DataTexture(new Uint8Array([185,197,193,255]),1,1);atlas.needsUpdate=true;}
 atlas.name='HK_16_shared_facade_finishes';atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=8;atlas.wrapS=atlas.wrapT=T.ClampToEdgeWrapping;
 function material(frameFill:boolean){const m=new T.MeshStandardMaterial({name:frameFill?'Central_hk_facade_frame_fill':'Central_hk_facade_atlas',color:0xffffff,map:atlas,roughness:frameFill?.42:.82,metalness:frameFill?.23:.025,side:T.DoubleSide,envMap:reflection||null,envMapIntensity:frameFill?.5:.18});m.userData={hkFacadeAtlas:true,hkFacadeFrameFill:frameFill,preserveOptics:true};m.onBeforeCompile=shader=>applyHKFacadeAtlasShader(shader,frameFill);m.customProgramCacheKey=()=>`hk-facade-atlas-v1/${frameFill}`;return m;}
 const facadeMaterial=material(false),frameFillMaterial=material(true);
 return {facadeMaterial,frameFillMaterial,atlas,dispose(){facadeMaterial.dispose();frameFillMaterial.dispose();atlas.dispose();}};
}
