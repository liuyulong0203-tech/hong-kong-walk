/** Focus street activity on the Central business district, rather than the whole 3 km map. */
export function inCentralBusiness(x:number,z:number){
 return ((x+180)/1000)**2+((z-350)/650)**2<1;
}

/** Validated walking strip on the bus-stop island, behind the shelter seating. */
export function centralBusIslandWalk(ground:(x:number,z:number)=>number){
 const yaw=-.7044,co=Math.cos(yaw),si=Math.sin(yaw);
 const p=Array.from({length:13},(_,i)=>{const u=-8+i*1.5,v=-2.3,x=296.583+u*co+v*si,z=657.277-u*si+v*co;return [x,ground(x,z)+.15,z];});
 return {p,loop:false,name:'BOC bus-stop island pedestrian path'};
}
