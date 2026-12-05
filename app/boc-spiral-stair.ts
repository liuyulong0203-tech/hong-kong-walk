import type {Point} from './bridge-layout';

/** The upper portal is fixed. A full turn and a tangent lower return make the
 * last tread face along the original pavement, rather than into the road. */
export function bocSpiralStair(ground:(x:number,z:number)=>number){
 const top:Point=[240.5,11.653,600.8],bottom:Point=[237.8,0,600.82],cx=237.6,cz=600.8,r=2.9,steps=48,halfWidth=.9,blend=.25;
 bottom[1]=ground(bottom[0],bottom[2])+.15;
 const helix=(t:number):[number,number]=>{const a=-Math.PI*2*(1-t);return[cx+r*Math.cos(a),cz+r*Math.sin(a)];};
 const end=helix(blend),angle=-Math.PI*2*(1-blend),control1=[bottom[0]+2.2,bottom[2]+2.2*.075],control2=[end[0]+Math.sin(angle)*2.2,end[1]-Math.cos(angle)*2.2];
 const center=(t:number):Point=>{let x:number,z:number;if(t>=blend)[x,z]=helix(t);else{const u=t/blend,v=1-u;x=v*v*v*bottom[0]+3*v*v*u*control1[0]+3*v*u*u*control2[0]+u*u*u*end[0];z=v*v*v*bottom[2]+3*v*v*u*control1[1]+3*v*u*u*control2[1]+u*u*u*end[1];}return[x,bottom[1]+(top[1]-bottom[1])*t,z];};
 const point=(t:number,off:number,dy=0):Point=>{const p=center(t),a=center(Math.max(0,t-.00001)),b=center(Math.min(1,t+.00001)),dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);return[p[0]+dz/length*off,p[1]+dy,p[2]-dx/length*off];};
 return{top,bottom,steps,halfWidth,point,center,rise:(top[1]-bottom[1])/steps};
}
