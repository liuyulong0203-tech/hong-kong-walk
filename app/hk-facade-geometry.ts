import * as T from 'three';
import type {Building} from './city-model';
import {hkFacadeVariant,metricFacadeGrid} from './hk-facades';

export function hkFacadeLayout(b:Building,length:number,grade?:number,frontGround?:number,roadDistance=Infinity){
 const finish=hkFacadeVariant(b),floor=finish.street?3.3:3.8,gy=frontGround??b.b;
 const relief=grade!==undefined&&b.b-grade<8&&b.h>=6&&length>=1.55&&roadDistance<=24&&gy>=b.b-5&&gy<=b.b+7;
 const floorOrigin=relief?Math.max(b.b+4.5,gy+3.7):b.b;
 const grid=metricFacadeGrid(length,b.b,b.b+b.h,floor,finish.street?3.1:2.8,floorOrigin);
 return {...grid,finish,relief,reliefBottom:Math.max(b.b,gy),reliefTop:relief?Math.min(grid.fullTop,floorOrigin+4*floor):b.b};
}
export type HKFacadeLayout=ReturnType<typeof hkFacadeLayout>;
export type HKFacadeLayoutLookup=(b:Building,length:number,middle:[number,number],normal:[number,number])=>HKFacadeLayout;

/** The inexpensive solid underneath the street-detail layer uses the exact
 * same wall intervals, UV cells and atlas finish. No LOD-to-legacy-grid pop. */
export function decorateHKFootprint(b:Building,source:T.BufferGeometry,lookup?:HKFacadeLayoutLookup,polygonIndex=0){
 const positions:number[]=[],uv:number[]=[],tiles:number[]=[],p=source.getAttribute('position'),normal=source.getAttribute('normal');
 const tile=hkFacadeVariant(b).tile;
 // Keep the original Earcut roof triangulation, including concave rings/holes.
 for(let i=0;i<p.count;i+=3){if(Math.abs(normal.getY(i))<.5)continue;for(let j=0;j<3;j++){positions.push(p.getX(i+j),p.getY(i+j),p.getZ(i+j));uv.push(0,.992);tiles.push(tile+16);}}
 for(const polygon of [b.r[polygonIndex]])for(let ri=0;ri<polygon.length;ri++){
  const sourceRing=polygon[ri];if(sourceRing.length<3)continue;
  const ring=sourceRing[0][0]===sourceRing[sourceRing.length-1][0]&&sourceRing[0][1]===sourceRing[sourceRing.length-1][1]?sourceRing:sourceRing.concat([sourceRing[0]]);
  const signed=ring.reduce((v,p,i)=>{const q=ring[(i+1)%ring.length];return v+p[0]*q[1]-q[0]*p[1];},0)*(ri===0?1:-1);
  for(let i=1;i<ring.length;i++){
   const a=ring[i-1],z=ring[i],length=Math.hypot(z[0]-a[0],z[1]-a[1]);if(length<.015)continue;
   const nx=(signed>0?z[1]-a[1]:a[1]-z[1])/length,nz=(signed>0?a[0]-z[0]:z[0]-a[0])/length;
   const layout=lookup?.(b,length,[(a[0]+z[0])*.5,(a[1]+z[1])*.5],[nx,nz])??hkFacadeLayout(b,length);
   const left=signed>0?z:a,right=signed>0?a:z;
   function strip(bottom:number,ceiling:number,solid=false,fill=false,v?:[number,number]){
    if(ceiling-bottom<.005)return;
    const points=[[left[0],bottom,left[1]],[right[0],bottom,right[1]],[left[0],ceiling,left[1]],[right[0],bottom,right[1]],[right[0],ceiling,right[1]],[left[0],ceiling,left[1]]];
    const vv=v??[(bottom-layout.origin)/(layout.floor*4),(ceiling-layout.origin)/(layout.floor*4)],uu=length/(layout.bay*2);
    for(const point of points)positions.push(...point);uv.push(0,vv[0],uu,vv[0],0,vv[1],uu,vv[0],uu,vv[1],0,vv[1]);
    for(let j=0;j<6;j++)tiles.push(tile+(solid?16:0)+(fill?32:0));
   }
   if(layout.relief){strip(b.b,layout.reliefBottom,true);strip(layout.reliefBottom,Math.min(layout.origin,layout.reliefTop),false,true,[-.25,0]);strip(Math.max(layout.reliefBottom,layout.origin),layout.reliefTop,false,true);strip(layout.reliefTop,layout.fullTop,!layout.columns);}
   else strip(b.b,layout.fullTop,!layout.columns);
   strip(layout.fullTop,b.b+b.h,true);
  }
 }
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setAttribute('hkFacadeTile',new T.Float32BufferAttribute(tiles,1));geometry.computeVertexNormals();return geometry;
}
