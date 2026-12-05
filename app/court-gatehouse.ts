import * as T from 'three';
import {PhotoGeometry} from './photo-geometry';
/** Photo reconstruction of the small gatehouse at CSDI footprint 26576.
 * Footprint/position follow the map; facade and fittings are photo estimates. */
export function buildCourtGatehouse(env:T.Texture){
 const g=new PhotoGeometry();
 const stone=new T.MeshStandardMaterial({name:'Gatehouse_light_granite_frame',color:0xa5a299,roughness:.84});
 const panel=new T.MeshStandardMaterial({name:'Gatehouse_charcoal_panel',color:0x283734,roughness:.58,metalness:.22});
 const joint=new T.MeshStandardMaterial({name:'Gatehouse_recessed_panel_joint',color:0x121d1c,roughness:.83});
 const trim=new T.MeshStandardMaterial({name:'Gatehouse_dark_metal_frame',color:0x3d504b,roughness:.38,metalness:.7,envMap:env,envMapIntensity:.35});
 const glass=new T.MeshPhysicalMaterial({name:'Gatehouse_security_glass',color:0xa7c6c6,metalness:.24,roughness:.075,clearcoat:1,transparent:true,opacity:.64,depthWrite:false,side:T.DoubleSide,envMap:env,envMapIntensity:1.25});glass.userData.photoGlazing=true;glass.userData.preserveOptics=true;
 const white=new T.MeshStandardMaterial({name:'Gatehouse_barrier_ivory',color:0xe2ddcc,roughness:.53});
 const steel=new T.MeshStandardMaterial({name:'Gatehouse_brushed_steel',color:0x9baca9,metalness:.75,roughness:.3,envMap:env,envMapIntensity:.45});
 const rubber=new T.MeshStandardMaterial({name:'Gatehouse_black_interior',color:0x121b19,roughness:.9});
 const paving=new T.MeshStandardMaterial({name:'Gatehouse_granite_apron',color:0x8d958d,roughness:.94});
 const soil=new T.MeshStandardMaterial({name:'Gatehouse_planter_soil',color:0x46493b,roughness:1});
 const leaf=new T.MeshStandardMaterial({name:'Gatehouse_trimmed_hedge',color:0x3a4d31,roughness:.94});
 // Solid wall piers surround an actual recessed glazed front and side window.
 g.box(0,-.08,0,3.65,.16,5.66,paving);g.box(0,3.3,0,3.6,.22,5.6,panel);
 g.box(0,.08,-2.68,3.6,3.3,.24,panel);g.box(1.67,.08,0,.26,3.3,5.6,panel);
 g.box(-1.67,.08,0,.26,.9,5.6,panel);g.box(-1.67,2.45,0,.26,.85,5.6,panel);
 for(const z of [-2.35,0,2.35])g.box(-1.67,.95,z,.26,1.5,.2,trim);
 g.box(-1.64,.97,0,.07,1.46,4.62,glass);
 // Street facade: a broad header, narrow corner pier, two glazed bays and door.
 g.box(0,2.6,2.68,3.6,.7,.24,panel);g.box(0,.08,2.68,3.6,.46,.24,panel);
 for(const x of [-1.67,-.58,.58,1.48])g.box(x,.54,2.71,.095,2.06,.13,trim);
 g.box(-.035,.59,2.64,2.95,1.94,.065,glass);
 g.box(.995,.22,2.77,.9,2.3,.045,glass);g.box(.995,.2,2.8,1.03,.09,.13,trim);
 for(const x of [.52,1.47])g.box(x,.24,2.82,.065,2.29,.10,trim);
 g.box(.65,1.06,2.88,.035,.42,.065,steel);g.box(.995,2.5,2.82,1.04,.065,.1,trim);
 g.box(-.53,1.13,2.72,2.16,.07,.12,trim);g.box(-.55,.96,2.84,2.2,.09,.24,panel);
 // Pale stone blade rises beyond the dark kiosk, with a return across the roof.
 g.box(1.86,0,2.45,.34,4.05,1.02,stone);g.box(1.86,3.78,.15,.34,.27,5.35,stone);
 for(let y=.5;y<4;y+=.55){g.box(1.86,y,2.966,.345,.012,.012,joint);g.box(2.035,y,2.45,.012,.012,1.03,joint);}
 for(let y=.58;y<3.4;y+=.57){g.box(0,y,2.813,3.6,.012,.012,joint);g.box(1.808,y,0,.012,.012,5.6,joint);g.box(-1.808,y,0,.012,.012,5.6,joint);}
 for(const x of [-1.15,0,1.12])g.box(x,2.64,2.812,.014,.65,.014,joint);
 for(let z=-2.4;z<2.6;z+=.9)g.box(1.811,.08,z,.01,3.2,.014,joint);
 // Inset workstation and dark ceiling behind the glass, no overlapping outer shell.
 g.box(0,.15,-.4,3.04,.06,4.6,rubber);g.box(-.45,.85,1.35,1.4,.07,.72,stone);g.box(-.4,.95,1.26,.53,.37,.075,rubber);
 g.box(-.4,.92,1.27,.1,.05,.22,steel);g.box(0,3.19,0,3.1,.08,5.05,rubber);
 // Entrance paving stays below the existing pavement-height tolerance.
 g.box(-2.4,-.055,2.3,8.1,.075,3.35,paving);
 for(let x=-6.3;x<1.5;x+=.58)g.box(x,.025,2.3,.012,.005,3.2,joint);
 for(let z=.9;z<4;z+=.58)g.box(-2.4,.026,z,7.9,.005,.012,joint);
 // Barrier post and raised boom permit the existing walking route to stay open.
 g.box(-2.18,.02,1.15,.42,1.02,.42,steel);g.cylinder(-2.18,1.03,1.15,.16,.08,rubber);
 const boom=new T.BoxGeometry(4.45,.075,.10);boom.rotateZ(-Math.PI/2.65);boom.translate(-3.01,3.18,1.15);g.put(boom,white);
 g.box(-6.28,.02,1.1,.48,2.55,.58,panel);g.box(-6.28,2.57,1.1,.55,.07,.64,stone);
 for(let y=.36;y<2.5;y+=.45)g.box(-6.28,y,1.396,.49,.014,.012,joint);
 // Second glazed booth to the right of the pale stone blade.
 g.box(3.2,.02,.8,2.45,.16,3.7,paving);g.box(3.2,3.02,.8,2.45,.16,3.7,trim);
 for(const x of [2.05,4.35])for(const z of [-.98,2.58])g.box(x,.18,z,.065,2.84,.065,trim);
 for(const z of [-1,2.6])g.box(3.2,.2,z,2.22,2.8,.035,glass);
 for(const x of [2.05,4.35])g.box(x,.2,.8,.035,2.8,3.52,glass);
 for(const yy of [1.15,2.12]){for(const z of [-1.025,2.625])g.box(3.2,yy,z,2.3,.035,.05,trim);g.box(4.375,yy,.8,.05,.035,3.58,trim);}
 g.box(3.2,.84,.35,1.15,.065,.55,stone);g.box(3.2,.14,.8,2.2,.04,3.4,paving);
 const root=g.finish('Court_photo_gatehouse');root.userData.photoReconstruction=true;root.userData.detail='Stone blade, dark panel joints, recessed glazing, door handle, workstation, raised boom and planters';root.rotation.y=-Math.atan2(1.5,5.4);return root;
}

// Keep the added glass booth solid without blocking the surrounding apron.
export function courtGatehouseBlocked(x:number,z:number,y:number){
 const a=-Math.atan2(1.5,5.4),dx=x-128.33,dz=z-535.43,u=dx*Math.cos(a)-dz*Math.sin(a),v=dx*Math.sin(a)+dz*Math.cos(a);
 return y<7.3&&y>3.7&&u>1.85&&u<4.55&&v> -1.2&&v<2.8;
}
