import * as T from 'three';

export type RoofFrame={id:number;kind:string;matrix:T.Matrix4};
export type RoofHit=RoofFrame&{y:number};
export type RoofPlatforms={at:(x:number,z:number,maxY:number)=>RoofHit|undefined;get:(id:number)=>RoofFrame|undefined};
type Roof={height:number;halfWidth:number;back:number;front:number};
const roofs:Record<string,Roof>={
 sedan:{height:1.49,halfWidth:.67,back:-1,front:.5},taxi:{height:1.49,halfWidth:.67,back:-1,front:.5},
 suv:{height:1.79,halfWidth:.73,back:-1.28,front:.48},bus:{height:4.44,halfWidth:1.15,back:-5.2,front:5.2},
 ferrari:{height:1.24,halfWidth:.59,back:-.60,front:.28},porsche:{height:1.32,halfWidth:.59,back:-.66,front:.39},
 lamborghini:{height:1.24,halfWidth:.61,back:-.62,front:.32},mclaren:{height:1.20,halfWidth:.64,back:-.68,front:.45},
 harbourgt:{height:1.37,halfWidth:.65,back:-.65,front:.45},
 silverwedge:{height:1.20,halfWidth:.64,back:-.68,front:.40},
 teslaroadster:{height:1.153,halfWidth:.64,back:-.68,front:.40},
};
const inverse=new T.Matrix4(),origin=new T.Vector3(),direction=new T.Vector3(),point=new T.Vector3();
export function vehicleBodyHeight(kind:string){return roofs[kind]?.height??2.1;}
/** Vertical ray against the actual rendered car frame, including pitch and body deformation.
 * The narrow roof footprint prevents snapping onto a car while standing beside it.
 */
export function vehicleRoofHeight(frame:RoofFrame,x:number,z:number,maxY:number){
 const roof=roofs[frame.kind];if(!roof)return undefined;
 inverse.copy(frame.matrix).invert();origin.set(x,maxY+10,z).applyMatrix4(inverse);direction.set(0,-1,0).transformDirection(inverse);
 if(direction.y>=-.2)return undefined;
 let result:number|undefined;
 const plane=(height:number,halfWidth:number,back:number,front:number)=>{
  const t=(height-origin.y)/direction.y;if(t<0)return;
  point.copy(direction).multiplyScalar(t).add(origin);
  if(Math.abs(point.x)>halfWidth||point.z<back||point.z>front)return;
  point.applyMatrix4(frame.matrix);
  if(point.y<=maxY+.06&&(result===undefined||point.y>result))result=point.y;
 };
 plane(roof.height,roof.halfWidth,roof.back,roof.front);
 if(frame.kind==='taxi')plane(1.70,.25,-.4,-.16);
 return result;
}
