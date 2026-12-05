import * as THREE from 'three';

/** Original, unbranded Hong Kong fast passenger ferry.
 * Metres; nose +Z, waterline y=0. Enclosed cabin, curved bow and swept glazing.
 * Geometry/materials are cached: dispose them only when every ferry is removed.
 */
const red = new THREE.MeshStandardMaterial({ color: '#c62f36', roughness: .38, metalness: .10 });
const lowerRed = new THREE.MeshStandardMaterial({ color: '#8d242a', roughness: .55 });
const darkGlass = new THREE.MeshStandardMaterial({ color: '#18313c', roughness: .19, metalness: .35 });
const white = new THREE.MeshStandardMaterial({ color: '#edece5', roughness: .48 });
const roofGrey = new THREE.MeshStandardMaterial({ color: '#929a98', roughness: .57, metalness: .18 });
const black = new THREE.MeshStandardMaterial({ color: '#242a2c', roughness: .65 });
const lens = new THREE.MeshStandardMaterial({ color: '#b3c6ca', roughness: .2, metalness: .25 });
const box = new THREE.BoxGeometry(1,1,1);
const cylinder = new THREE.CylinderGeometry(1,1,1,12);
const sphere = new THREE.SphereGeometry(1,16,10);
const cache = new Map<string,THREE.BufferGeometry>();

function part(root:THREE.Object3D,g:THREE.BufferGeometry,m:THREE.Material|THREE.Material[],
  x=0,y=0,z=0,sx=1,sy=1,sz=1) {
  const mesh=new THREE.Mesh(g,m); mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);
  mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);return mesh;
}
function geometry(key:string,make:()=>THREE.BufferGeometry) {
  let result=cache.get(key);if(!result){result=make();cache.set(key,result);}return result;
}
function buffer(vertices:number[],indices:number[]) {
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}

// Smooth station curves taper continuously into the pointed prow.
const widthCurve=new THREE.CatmullRomCurve3([
  new THREE.Vector3(1.88,0,-14),new THREE.Vector3(2.79,0,-12.7),
  new THREE.Vector3(3.40,0,-9.7),new THREE.Vector3(3.50,0,-5),
  new THREE.Vector3(3.50,0,1.5),new THREE.Vector3(3.40,0,6.0),
  new THREE.Vector3(2.90,0,9.3),new THREE.Vector3(1.95,0,11.6),
  new THREE.Vector3(.83,0,13.25),new THREE.Vector3(.012,0,14),
],false,'centripetal');
const stations=widthCurve.getPoints(84);
const section:[number,number][]=[
  [0,1.52],[.86,1.52],[.98,1.40],[1,.97],[.97,0],[.80,-.65],
  [.43,-1.03],[0,-1.12],[-.43,-1.03],[-.80,-.65],[-.97,0],[-1,.97],[-.98,1.40],[-.86,1.52],
];
function sheer(z:number){return .33*Math.pow(Math.max(0,(z-3)/11),1.6);}
function makeHull() {
  const vertices:number[]=[],indices:number[]=[],n=section.length;
  for(const station of stations) for(const [x,y] of section) {
    const vertical=y>=0?y+sheer(station.z)*(y/1.52):y*(.70+.30*Math.min(1,station.x/2.5));
    vertices.push(x*station.x,vertical,station.z);
  }
  const materialIndices:[number[],number[]]=[[],[]];
  for(let i=0;i<stations.length-1;i++)for(let j=0;j<n;j++) {
    const a=i*n+j,b=i*n+(j+1)%n;
    materialIndices[j>=4&&j<=9?1:0].push(a,b+n,b,a,a+n,b+n);
  }
  for(const end of [0,stations.length-1]) {
    const centre=vertices.length/3;vertices.push(0,.17,stations[end].z);
    for(let j=0;j<n;j++) {
      const a=end*n+j,b=end*n+(j+1)%n;
      if(end===0)materialIndices[0].push(centre,a,b);else materialIndices[0].push(centre,b,a);
    }
  }
  indices.push(...materialIndices[0],...materialIndices[1]);
  const g=buffer(vertices,indices);
  g.addGroup(0,materialIndices[0].length,0);
  g.addGroup(materialIndices[0].length,materialIndices[1].length,1);return g;
}
function sideStripe(height:number,thickness:number,xFactor:number) {
  const vertices:number[]=[],indices:number[]=[];
  for(const side of [-1,1]) {
    const offset=vertices.length/3;
    for(const station of stations) {
      const y=height+sheer(station.z)*(height/1.52);
      vertices.push(side*(station.x*xFactor+.009),y,station.z);
      vertices.push(side*(station.x*xFactor+.009),y+thickness,station.z);
    }
    for(let i=0;i<stations.length-1;i++) {
      const a=offset+i*2;
      if(side>0)indices.push(a,a+1,a+2,a+1,a+3,a+2);
      else indices.push(a,a+2,a+1,a+1,a+2,a+3);
    }
  }
  return buffer(vertices,indices);
}

const outline:[number,number][]=[
  [0,.5],[.23,.481],[.405,.427],[.49,.34],[.5,.18],[.5,-.32],
  [.47,-.415],[.37,-.477],[.19,-.5],[-.19,-.5],[-.37,-.477],
  [-.47,-.415],[-.5,-.32],[-.5,.18],[-.49,.34],[-.405,.427],[-.23,.481],
];
const footprint=new THREE.CatmullRomCurve3(outline.map(p=>new THREE.Vector3(p[0],0,p[1])),true,'centripetal').getPoints(80).slice(0,-1);
type Layer={y:number;width:number;length:number;z:number};
function shell(layers:Layer[],top=false) {
  const v:number[]=[],indices:number[]=[],n=footprint.length;
  for(const layer of layers)for(const p of footprint)v.push(p.x*layer.width,layer.y,p.z*layer.length+layer.z);
  for(let row=0;row<layers.length-1;row++)for(let i=0;i<n;i++) {
    const a=row*n+i,b=row*n+(i+1)%n;indices.push(a,b,b+n,a,b+n,a+n);
  }
  if(top) {
    const last=layers[layers.length-1],centre=v.length/3;v.push(0,last.y+.04,last.z);
    for(let i=0;i<n;i++)indices.push(centre,(layers.length-1)*n+i,(layers.length-1)*n+(i+1)%n);
  }
  return buffer(v,indices);
}
const base:Layer={y:1.51,width:6.18,length:22.20,z:-.65};
const trim0:Layer={y:2.20,width:6.07,length:21.60,z:-1.05};
const trim1:Layer={y:2.34,width:6.05,length:21.48,z:-1.10};
const windowBottom:Layer={y:2.48,width:6.01,length:21.20,z:-1.25};
const windowTop:Layer={y:4.08,width:5.66,length:19.55,z:-2.07};
const brow:Layer={y:4.23,width:5.80,length:19.70,z:-2.04};
const roofEdge:Layer={y:4.31,width:5.88,length:19.79,z:-2.04};

export function createKennedyFerry():THREE.Group {
  const root=new THREE.Group();root.name='kennedy-red-fast-passenger-ferry';
  part(root,geometry('hull',makeHull),[red,lowerRed]);
  part(root,geometry('hull-white-trim',()=>sideStripe(1.12,.095,1.001)),white);
  part(root,geometry('lower-cabin',()=>shell([base,trim0])),red);
  part(root,geometry('cabin-white-trim',()=>shell([trim0,trim1])),white);
  part(root,geometry('window-sill',()=>shell([trim1,windowBottom])),red);
  part(root,geometry('continuous-glazing',()=>shell([windowBottom,windowTop])),darkGlass);
  part(root,geometry('red-roof-brow',()=>shell([windowTop,brow])),red);
  part(root,geometry('roof-edge',()=>shell([brow,roofEdge])),white);
  part(root,geometry('curved-grey-roof',()=>shell([
    roofEdge,{y:4.51,width:5.44,length:19.05,z:-2.04},
    {y:4.67,width:4.3,length:17.9,z:-2.04},{y:4.73,width:2.7,length:16.0,z:-2.04},
  ],true)),roofGrey);
  // Thin dark mullions preserve the long, uninterrupted glazing silhouette.
  for(const side of [-1,1]) {
    for(const z of [-7.8,-5.5,-3.2,-.9,1.4,3.7]) {
      const post=part(root,box,black,side*2.923,3.26,z,.027,1.56,.068);
      post.rotation.z=side*.109;
    }
    // Aft side entry door, recessed dark pane, metallic sill and handle.
    const door=part(root,box,red,side*2.947,2.19,-8.35,.065,1.21,.85);
    door.rotation.z=side*.07;
    part(root,box,darkGlass,side*2.988,2.38,-8.35,.02,.64,.64);
    part(root,box,white,side*3.01,1.59,-8.35,.13,.065,.92);
    part(root,box,white,side*3.03,2.03,-8.60,.035,.20,.035);
    for(const z of [-11.7,-9.3])part(root,box,black,side*3.20,.68,z,.10,.16,1.45);
    // Small lights at the forward cabin shoulder.
    part(root,sphere,side<0?red:lens,side*2.47,3.98,5.83,.09,.08,.12);
  }
  // Swept windshield centre bar and wipers, following the sloping forward face.
  const central=part(root,box,black,0,3.28,8.54,.085,2.28,.043);central.rotation.x=-.799;
  for(const side of [-1,1]) {
    const wiper=part(root,box,black,side*.78,3.30,8.40,.035,.62,.04);
    wiper.rotation.set(-.799,0,side*.28);
  }
  // Low roof service housings and radar stay subordinate to the fast-ferry profile.
  part(root,sphere,roofGrey,0,4.68,-7.2,.91,.30,1.20);
  part(root,sphere,red,0,4.78,-5.25,.62,.46,.79);
  part(root,box,black,0,5.13,-5.39,.73,.17,.68);
  const mast=part(root,cylinder,white,0,5.28,1.5,.065,1.66,.065);mast.rotation.x=-.12;
  part(root,box,white,0,5.66,1.42,1.42,.11,.22);
  part(root,sphere,white,0,5.25,1.56,.36,.30,.36);
  part(root,sphere,lens,0,6.13,1.40,.07,.08,.07);
  // Foredeck cleats and aft twin waterjet outlets.
  for(const x of [-1.05,1.05]) {
    part(root,cylinder,roofGrey,x,1.89,11.09,.075,.19,.075);
    part(root,box,roofGrey,x,1.99,11.09,.30,.045,.08);
    const outlet=part(root,cylinder,black,x,-.36,-13.79,.32,.40,.32);outlet.rotation.x=Math.PI/2;
    const nozzle=part(root,cylinder,roofGrey,x,-.36,-13.98,.265,.05,.265);nozzle.rotation.x=Math.PI/2;
  }
  root.userData={kind:'fast-passenger-ferry',forwardAxis:'+Z',waterline:0,
    description:'Unbranded red enclosed fast passenger ferry with swept dark glazing, white trim and curved grey roof.',
    nominalLengthMeters:28,nominalBeamMeters:7,nominalHeightAboveWaterMeters:6.2};
  return root;
}
