import {inCentralBusiness} from './central-activity';
import type {ActivityData,RouteData} from './city-life';
import type {Environment} from './city-model';

const length=(p:number[][])=>p.reduce((n,b,i)=>i?n+Math.hypot(b[0]-p[i-1][0],b[2]-p[i-1][2]):0,0);
/** Seed actual streets, not the old multi-street sightseeing loops. A road's
 * 2–5-car budget is shared by every source fragment with that road name.
 * Short unnamed fragments join by their real, equal-height end nodes. */
export function configureCentralTrafficDensity(activity:ActivityData,environment:Environment){
 if(activity.roads.some(r=>r.trafficGroup))return;
 const lines=environment.roads.filter(r=>r.t!=='Track'&&(r.width??8)>=5.5&&r.p.some(p=>inCentralBusiness(p[0],p[2]))&&length(r.p)>12);
 const groups=new Map<string,typeof lines>();
 const unnamed=lines.filter(r=>!r.name),parent=unnamed.map((_,i)=>i);
 const find=(i:number):number=>parent[i]===i?i:(parent[i]=find(parent[i]));
 for(let i=0;i<unnamed.length;i++)for(let j=i+1;j<unnamed.length;j++){
  if([unnamed[i].p[0],unnamed[i].p.at(-1)!].some(a=>[unnamed[j].p[0],unnamed[j].p.at(-1)!].some(b=>Math.hypot(a[0]-b[0],a[2]-b[2])<.65&&Math.abs(a[1]-b[1])<.7)))parent[find(j)]=find(i);
 }
 for(const line of lines){const key=line.name||'Central connecting road '+find(unnamed.indexOf(line));const group=groups.get(key)??[];group.push(line);groups.set(key,group);}
 const roads:RouteData[]=[];
 for(const [name,group]of groups){const total=group.reduce((n,r)=>n+length(r.p),0);if(total<22)continue;
  roads.push({name,trafficGroup:name,trafficTarget:Math.min(5,Math.max(2,Math.round(total/120))),width:Math.min(...group.map(r=>r.width??8)),p:group[0].p.map(p=>[...p]),spawnPaths:group.map(r=>r.p.map(p=>[...p])),loop:false,busSafe:false});
 }
 // Keep public transport and all routes outside Central. Small individual-car
 // fleets replace only the old Central loop population; no bus is deleted.
 const retained:RouteData[]=[];
 for(const route of activity.roads){if(!route.p.some(p=>inCentralBusiness(p[0],p[2]))){retained.push(route);continue;}if(route.busSafe){const previousCount=Math.min(38,Math.max(3,Math.floor(length(route.p)/30)));retained.push({...route,busOnly:true,trafficTarget:Math.ceil(previousCount/10)});}}
 activity.roads.splice(0,activity.roads.length,...retained,...roads);
 return {roads:roads.length,targetVehicles:roads.reduce((n,r)=>n+r.trafficTarget!,0)};
}
