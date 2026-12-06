// Choose whole building footprints between Admiralty and the convention centre.
export function waterfrontOffice(r){
 if(r.h<18||r.z<100||r.z>850)return 0;
 const x=r.x-178,z=r.z+1346;
 const along=.0995*x+.995*z,across=.995*x-.0995*z;
 return across/along>.19&&across/along<.59?1:0;
}

// Cluster neighbouring bays into offices, with dark spandrels between the floors.
// The material participates in both the camera pass and the harbour reflection pass.
export const suiteLighting=`
vec3 occupiedOffices(vec3 position,vec3 normal,float seed,bool cheungKong){
 float along=abs(normal.x)>abs(normal.z)?position.z:position.x;
 vec2 bay=vec2(along/(cheungKong?3.45:3.0),position.y/(cheungKong?3.66:3.28));
 vec2 id=floor(bay),edge=min(fract(bay),1.-fract(bay));
 vec2 aa=clamp(.5*fwidth(bay),.005,.33);
 vec2 aperture=smoothstep(vec2(.05,.16)-aa,vec2(.10,.23)+aa,edge);
 float storey=roomHash(vec2(seed*.013,id.y)),building=roomHash(vec2(seed*.083,19.2));
 float group=roomHash(vec2(floor(id.x/(cheungKong?5.:3.)),id.y)+seed*.31);
 float office=smoothstep(.35,.53,group+.42*(storey-.5)+.18*(building-.5));
 float dimmer=.43+.57*roomHash(id+seed*.51);
 float far=smoothstep(.60,1.9,max(fwidth(bay.x),fwidth(bay.y)));
 float light=mix(office*dimmer*aperture.x*aperture.y,.13+.10*storey,far);
 vec3 lamp=cheungKong?mix(vec3(.93,.49,.19),vec3(.95,.74,.44),group):
  mix(vec3(.98,.66,.34),vec3(.61,.72,.89),smoothstep(.46,.83,building+.15*(group-.5)));
 return lamp*light*(cheungKong?.80:.59)*(.80+.20*abs(normal.z));
}`;
