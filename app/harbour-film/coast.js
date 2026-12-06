// Terrain bordering the final sight line. Coordinates are in the same metre grid as the city.
import * as T from 'three';
export async function mountainPass(){
 const group=new T.Group(),origin=new T.Vector2(825,60),view=new T.Vector2(.65,.76).normalize();
 const cross=new T.Vector2(view.y,-view.x);
 const point=(u,d,h)=>[origin.x+cross.x*u+view.x*d,h,origin.y+cross.y*u+view.y*d];
 const noise=(u,d)=>Math.sin(u*.0034+d*.0023)*.48+Math.sin(u*.0109-d*.005)*.26+Math.sin(u*.0213+d*.016)*.15+Math.cos(u*.057+d*.034)*.07;
 function terrain(rows,top,base,amplitude){
  const vertices=[],colors=[],indices=[];
  const n=200,shade=new T.Color(base);
  for(let row=0;row<rows.length;row++)for(let i=0;i<=n;i++){
   const u=-4000+i*40,d=rows[row],h=top(u,d,row);
   vertices.push(...point(u,d,h));const value=1+amplitude*noise(u,d);
   colors.push(shade.r*value,shade.g*value,shade.b*value);
   if(row&&i){const j=row*(n+1)+i;indices.push(j-n-2,j-n-1,j,j-n-2,j,j-1);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);
  group.add(new T.Mesh(g,new T.ShaderMaterial({vertexColors:true,side:T.DoubleSide,vertexShader:`varying vec3 tint,wp;void main(){tint=color;wp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 tint,wp;float h(vec2 p){return fract(sin(dot(p,vec2(19.7,53.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);return mix(mix(h(i),h(i+vec2(1,0)),a.x),mix(h(i+vec2(0,1)),h(i+1.),a.x),a.y);}void main(){vec2 q=vec2(wp.x*.76-wp.z*.65,wp.y);float v=.70+.32*n(q*.011)+.20*n(q*.04)+.08*n(q*.19);gl_FragColor=vec4(tint*v,1.);}`})));
 }
 // Coastlines and footprints: © OpenStreetMap contributors, ODbL, via OpenMapTiles /
 // OpenFreeMap (20261122_124456_pt), with the original city shoreline inside its boundary.
 // Elevations outside the city: Mapzen Terrain Tiles, https://registry.opendata.aws/terrain-tiles/
 // Distant land and buildings share the source city's metre grid. The binary contains
 // coast-clipped elevation triangles followed by extruded, land-validated building footprints.
 const res=await fetch('/film-materials/harbour-coast.bin');if(!res.ok)throw Error('远岸地形加载失败');const bytes=await res.arrayBuffer();
 const [landCount,buildingCount]=new Uint32Array(bytes,0,2);
 const coastVertex=`varying vec3 wp;void main(){wp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
 const coastLight=`varying vec3 wp;float rnd(vec2 p){return fract(sin(dot(mod(p,1709.),vec2(12.9898,78.233)))*43758.5453);}
 vec3 aerial(vec3 c){float d=distance(cameraPosition,wp);return mix(c,vec3(.009,.012,.019),smoothstep(5400.,22400.,d)*.76);}`;
 function addCoast(count,offset,fragment){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(bytes,8+offset*12,count*3),3));
  group.add(new T.Mesh(geometry,new T.ShaderMaterial({side:T.DoubleSide,vertexShader:coastVertex,fragmentShader:coastLight+fragment})));
 }
 addCoast(landCount,0,`void main(){
  vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));float light=.76+.24*abs(dot(n,normalize(vec3(-.4,.8,.22))));
  vec3 c=mix(vec3(.012,.013,.010),vec3(.005,.007,.011),smoothstep(9.,95.,wp.y));
  gl_FragColor=vec4(aerial(c*light),1.);
 }`);
 addCoast(buildingCount,landCount,`void main(){
  vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));float side=abs(n.x)>abs(n.z)?wp.z:wp.x;
  vec2 room=vec2(side/5.5,wp.y/3.6);float roof=step(.78,abs(n.y));
  float occ=smoothstep(.72,.96,rnd(floor(room)));
  vec2 aa=clamp(fwidth(room),.03,1.);vec2 a=abs(fract(room)-.5);vec2 lit=1.-smoothstep(vec2(.25)-aa*.35,vec2(.25)+aa*.35,a);
  vec3 c=vec3(.018,.018,.021)*(.78+.22*abs(n.x))+vec3(.98,.72,.48)*occ*lit.x*lit.y*(1.-roof);
  gl_FragColor=vec4(aerial(c),1.);
 }`);
 return group;}