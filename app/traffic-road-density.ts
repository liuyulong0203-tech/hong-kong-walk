import type {RouteData} from './city-life';
type Position={x:number;y:number;z:number};
/** Height-aware accounting keeps the street below a viaduct independent. */
export function createTrafficRoadDensity(roads:RouteData[]){
 type Segment={a:number[];b:number[];dx:number;dz:number;lengthSq:number;name:string;width:number};
 const cells=new Map<string,Segment[]>(),counts=new Map<string,number>(),targets=new Map<string,number>();
 for(const road of roads)if(road.trafficGroup)targets.set(road.trafficGroup,road.trafficTarget??2);
 for(const road of roads){if(!road.trafficGroup)continue;for(const p of road.spawnPaths??[road.p])for(let i=1;i<p.length;i++){
  const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[2]-a[2],lengthSq=dx*dx+dz*dz;if(lengthSq<.001)continue;
  const item={a,b,dx,dz,lengthSq,name:road.trafficGroup,width:road.width??8};
  for(let x=Math.floor(Math.min(a[0],b[0])/40)-1;x<=Math.floor(Math.max(a[0],b[0])/40)+1;x++)for(let z=Math.floor(Math.min(a[2],b[2])/40)-1;z<=Math.floor(Math.max(a[2],b[2])/40)+1;z++){const key=x+':'+z,list=cells.get(key)??[];list.push(item);cells.set(key,list);}
 }}
 function at(p:Position){let name:string|undefined,best=Infinity;for(const s of cells.get(Math.floor(p.x/40)+':'+Math.floor(p.z/40))??[]){const t=Math.max(0,Math.min(1,((p.x-s.a[0])*s.dx+(p.z-s.a[2])*s.dz)/s.lengthSq)),height=Math.abs(p.y-s.a[1]-(s.b[1]-s.a[1])*t),d=Math.hypot(p.x-s.a[0]-s.dx*t,p.z-s.a[2]-s.dz*t),score=d+height*3;if(height<1.5&&d<s.width/2+2&&score<best){best=score;name=s.name;}}return name;}
 const count=(name:string)=>counts.get(name)??0;
 function transfer(from:string|undefined,to:string|undefined){if(from===to)return;if(from)counts.set(from,Math.max(0,count(from)-1));if(to)counts.set(to,count(to)+1);}
 // Apply the budget when placing cars. Runtime routes prefer vacancies below;
 // blocking the last exit of a full connecting street would create gridlock.
 const canAdmit=(name:string|undefined)=>!name||count(name)<5;
 /** Prefer spare capacity, while retaining all physically valid route choices. */
 function routeCost(points:number[][],from:string|undefined){let total=0,span=0,previous=points[0];const seen=new Set<string>();for(let i=1;i<points.length;i++){const p=points[i],d=Math.hypot(p[0]-previous[0],p[2]-previous[2]);span+=d;previous=p;if(span<5&&i<points.length-1)continue;span=0;const name=at({x:p[0],y:p[1],z:p[2]});if(!name||name===from||seen.has(name))continue;seen.add(name);const n=count(name),target=targets.get(name)??2;total+=n>=5?40:n>=target?4:(n-target)*3;}return total;}
 return {at,count,transfer,canAdmit,routeCost,clear(){counts.clear();},add(p:Position){const name=at(p);transfer(undefined,name);return name;},entries:()=>Object.fromEntries([...targets].map(([name])=>[name,count(name)])),summary(){const roads=[...targets].map(([name,target])=>({name,target,count:count(name)}));return{roads,covered:roads.filter(r=>r.count>=2&&r.count<=5).length,empty:roads.filter(r=>!r.count).length,overCapacity:roads.filter(r=>r.count>5).length};}};
}
