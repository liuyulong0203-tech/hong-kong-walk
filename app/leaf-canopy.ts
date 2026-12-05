import * as T from 'three';

/** Fine leaf silhouettes for the nearest trees; distant canopies retain their cheap LOD. */
export function leafCanopy(seed:number,count=300){
 let state=seed;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const positions:number[]=[],normals:number[]=[],uv:number[]=[],colors:number[]=[];
 for(let i=0;i<count;i++){
  const az=random()*Math.PI*2,yy=random()*2-1,rr=Math.pow(random(),.28),rad=Math.sqrt(1-yy*yy);
  const center=new T.Vector3(Math.cos(az)*rad,yy,Math.sin(az)*rad).multiplyScalar(rr);
  const long=new T.Vector3(random()-.5,random()*.7-.25,random()-.5).normalize().multiplyScalar(.09+random()*.08);
  const across=new T.Vector3(-long.z,.03,long.x).normalize().multiplyScalar(.04+random()*.02);
  const spine=center.clone().add(new T.Vector3(0,.035,0)),tip=center.clone().add(long),tail=center.clone().sub(long),left=center.clone().add(across),right=center.clone().sub(across);
  const shade=.72+random()*.5;
  for(const tri of [[tail,left,spine],[left,tip,spine],[tip,right,spine],[right,tail,spine]]){
   const normal=new T.Vector3().subVectors(tri[1],tri[0]).cross(new T.Vector3().subVectors(tri[2],tri[0])).normalize();if(normal.y<0){[tri[1],tri[2]]=[tri[2],tri[1]];normal.negate();}
   for(const v of tri){positions.push(v.x,v.y,v.z);normals.push(normal.x,normal.y,normal.z);uv.push(0,0);colors.push(shade,shade,shade);}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));return g;
}
