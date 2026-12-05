type Surface=(x:number,z:number,y:number)=>number|null;
/** Check a pitched vehicle against its real support surface. A slope changes
 * all tyre heights coherently; a missing deck, wall or sudden step does not. */
export function vehicleSurfaceContact(x:number,z:number,y:number,yaw:number,width:number,length:number,surface:Surface,clear:(x:number,z:number,y:number)=>boolean=()=>true){
 const c=Math.cos(yaw),s=Math.sin(yaw),probe=Math.min(1,length/2),sample=(side:number,along:number,expected:number)=>surface(x+c*side+s*along,z-s*side+c*along,expected);
 const front=sample(0,probe,y),back=sample(0,-probe,y),left=sample(-width/2,0,y),right=sample(width/2,0,y);
 if(front===null||back===null||left===null||right===null)return false;
 const grade=(front-back)/(probe*2),cross=(right-left)/width;
 if(Math.abs(grade)>.4||Math.abs(cross)>.25)return false;
 for(const side of[-width/2,0,width/2])for(const along of[-length/2,-length/4,0,length/4,length/2]){
  const expected=y+grade*along+cross*side,X=x+c*side+s*along,Z=z-s*side+c*along,h=surface(X,Z,expected);
  if(h===null||Math.abs(h-expected)>.22||!clear(X,Z,h))return false;
 }
 return true;
}
