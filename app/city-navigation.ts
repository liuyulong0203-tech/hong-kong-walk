import type {Environment,Manifest} from './city-model';
export const PLAY_RADIUS=3000;
export const PLAY_CENTER=[-2.31,11.22] as const;
export const inPlayArea=(x:number,z:number)=>Math.hypot(x-PLAY_CENTER[0],z-PLAY_CENTER[1])<=PLAY_RADIUS;
type Point=[number,number,number];
type Node={p:Point;edges:{to:number;cost:number}[]};
export function createCityNavigation(environment:Environment,manifest:Manifest){
 const nodes:Node[]=[],lookup=new Map<string,number>();
 const roads=environment.roads.filter(r=>r.p.some(p=>inPlayArea(p[0],p[2])));
 function node(p:number[]){const key=[Math.round(p[0]/2),Math.round(p[1]/2),Math.round(p[2]/2)].join('/');let id=lookup.get(key);if(id===undefined){id=nodes.length;lookup.set(key,id);nodes.push({p:[p[0],p[1],p[2]],edges:[]});}return id;}
 for(const road of roads)for(let i=1;i<road.p.length;i++){
  const a=road.p[i-1],b=road.p[i];if(!inPlayArea(a[0],a[2])||!inPlayArea(b[0],b[2]))continue;
  const count=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/18));let previous=node(a);
  for(let j=1;j<=count;j++){const next=node(a.map((v,k)=>v+(b[k]-v)*j/count)),cost=Math.hypot(...nodes[next].p.map((v,k)=>v-nodes[previous].p[k]));if(previous!==next){nodes[previous].edges.push({to:next,cost});nodes[next].edges.push({to:previous,cost});}previous=next;}
 }
 const destinations=manifest.landmarks.filter(b=>inPlayArea(b.x,b.z)).map(b=>({id:b.kind||String(b.id),name:b.n||b.en,x:b.x,z:b.z,y:b.b}));
 destinations.push({id:'chater',name:'遮打花园',x:239.23,z:498.73,y:5.65});
 let selected:string|null=null,path:Point[]=[],message='',lastSolve=-Infinity;
 const nearest=(x:number,y:number,z:number)=>{let best=-1,d=Infinity;nodes.forEach((n,i)=>{const score=Math.hypot(n.p[0]-x,n.p[2]-z)+Math.abs(n.p[1]-y)*2;if(score<d){d=score;best=i;}});return best;};
 function solve(x:number,y:number,z:number){lastSolve=performance.now();path=[];const destination=destinations.find(d=>d.id===selected);if(!destination)return;
  const start=nearest(x,y,z),end=nearest(destination.x,destination.y,destination.z);if(start<0||end<0)return;
  const dist=new Float64Array(nodes.length).fill(Infinity),parent=new Int32Array(nodes.length).fill(-1),done=new Uint8Array(nodes.length);dist[start]=0;
  // A small binary heap avoids a per-frame scan of the complete road network.
  const heap:{id:number;cost:number}[]=[];function push(id:number,cost:number){let i=heap.length;heap.push({id,cost});while(i){const p=(i-1)>>1;if(heap[p].cost<=cost)break;heap[i]=heap[p];i=p;}heap[i]={id,cost};}function pop(){const result=heap[0],tail=heap.pop()!;if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1].cost<heap[c].cost)c++;if(heap[c].cost>=tail.cost)break;heap[i]=heap[c];i=c;}heap[i]=tail;}return result;}
  push(start,0);while(heap.length){const {id}=pop();if(done[id])continue;done[id]=1;if(id===end)break;for(const e of nodes[id].edges){const d=dist[id]+e.cost;if(d<dist[e.to]){dist[e.to]=d;parent[e.to]=id;push(e.to,d);}}}
  if(!Number.isFinite(dist[end])){message='该路段未连通，请换一个地标';return;}for(let n=end;n!==-1;n=parent[n]){path.push(nodes[n].p);if(n===start)break;}path.reverse();message='沿高亮道路前往';
 }
 function update(x:number,y:number,z:number){if(!selected)return;let index=0,d=Infinity;path.forEach((p,i)=>{const v=Math.hypot(x-p[0],z-p[2]);if(v<d){d=v;index=i;}});if(performance.now()-lastSolve>3500&&d>45)solve(x,y,z);else if(index>0)path=path.slice(index);if(path.length&&Math.hypot(x-path[path.length-1][0],z-path[path.length-1][2])<25){path=[];message='已到达地标附近';lastSolve=Infinity;}}
 return {invalidate(){lastSolve=-Infinity;path=[];},roads,destinations,land:environment.land,select(id:string|null,x:number,y:number,z:number){selected=destinations.some(d=>d.id===id)?id:null;message='';path=[];if(selected)solve(x,y,z);},update,state(){let distance=0;for(let i=1;i<path.length;i++)distance+=Math.hypot(path[i][0]-path[i-1][0],path[i][2]-path[i-1][2]);return {selected,path,message,distance,name:destinations.find(d=>d.id===selected)?.name||''};}};
}
