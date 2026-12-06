import * as T from 'three';

// Keep the original model's opening widths, frames and setbacks on each elevation.
export function addBankEntryFixtures(tower){
 const lit=new T.MeshBasicMaterial({color:0xffdda6});
 const brass=new T.MeshBasicMaterial({color:0x927550});
 const spot=new T.CylinderGeometry(.14,.14,.06,12);
 const strip=new T.BoxGeometry(43,.065,.08);
 const fin=new T.BoxGeometry(.18,5.5,.72);
 function add(parent,geometry,material,name,x,y,z){
  const obj=new T.Mesh(geometry,material);
  obj.name=name;obj.position.set(x,y,z);parent.add(obj);
 }
 for(const name of ['Cotton_Tree_side','Garden_Road_entry','Queensway_garden_face','Rear_service_face']){
  const face=tower.getObjectByName(name);
  if(!face)throw Error('Missing BOC podium face '+name);
  for(let i=-8;i<=8;i++){
   add(face,spot,lit,'BOC_soffit_lamp',i*2.55,14.66,-25.93);
  }
  add(face,strip,lit,'BOC_recessed_cove',0,14.67,-24.93);
  if(name==='Cotton_Tree_side'){
   for(let i=-5;i<=5;i++)add(face,fin,brass,'BOC_side_screen_fin',i*.9,10.9,-25.9);
  }
 }
}

export function bankEntryMaterial(tag){
 if(/soffit_lamp|recessed_cove/.test(tag))return 19;
 if(/deep_tall_window|recessed_lobby_core|side_entry_doors|recessed_entry_glazing/.test(tag))return 17;
 if(/deep_lobby_soffit|full_height_corner_pier|projecting_sloped_window_sill|bevelled_sill_top|side_screen_fin|cream_vertical_pier_inlay|ivory_diamond_cap|square_grille_outer_frame|solid_transfer_storey_cladding/.test(tag))return 18;
 return 0;
}

export const bankEntryShader=`
 if(abs(roomSeed-4094.)<.1 && pane>=17. && pane<=19.){
  vec3 view=normalize(cameraPosition-pos);
  float along=dot(pos.xz-vec2(233.96,678.06),vec2(n.z,-n.x));
  float h=pos.y-7.;
  if(pane<17.5){
   // Recess the illuminated back wall behind the architectural jambs.
   float parallax=dot(view.xz,vec2(n.z,-n.x))/max(.28,abs(dot(view,n)));
   float wall=along-2.1*clamp(parallax,-2.,2.);
   float panel=fract(wall/5.1);
   float joint=smoothstep(.01,.06,min(panel,1.-panel));
   float beam=.5+.5*cos(wall*1.26+.24);
   float ceiling=smoothstep(10.4,14.6,h);
   float transom=1.-.29*exp(-pow((h-10.4)/.21,2.));
   vec3 honey=mix(vec3(.31,.183,.080),vec3(.95,.66,.32),.25+.40*beam+.35*ceiling);
   float rim=pow(1.-min(1.,abs(dot(n,view))),2.);
   c=honey*(.68+.32*joint)*transom+vec3(.045,.062,.076)*rim;
  }else if(pane<18.5){
   float spill=exp(-abs(h-12.7)*.18);
   float pool=.55+.45*cos(along*1.25);
   c=tint*(.27+.18*max(n.y,0.))+vec3(.29,.19,.086)*spill*(.40+.60*pool);
  }else c=vec3(1.22,.89,.52);
 }
`;
