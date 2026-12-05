import * as T from 'three';

export type HKShopFront = 'convenience'|'cafe'|'pharmacy'|'produce'|'display'|'shutter';
export type HKShopIdentity = {name:string;english:string;background:string;ink:string;accent:string;front:HKShopFront};

/** Invented local businesses: visual references do not supply names or logos. */
export const HK_SHOP_CATALOG:readonly HKShopIdentity[] = [
 {name:'福記便利店',english:'FUK KEE MART',background:'#edeee0',ink:'#d52e2c',accent:'#27855b',front:'convenience'},
 {name:'南角茶餐廳',english:'SOUTH CORNER CAFE',background:'#b9282c',ink:'#fff4ce',accent:'#f1c648',front:'cafe'},
 {name:'安和藥房',english:'ON WO PHARMACY',background:'#f8f2de',ink:'#c52b36',accent:'#2b925f',front:'pharmacy'},
 {name:'四季鮮果',english:'FOUR SEASONS FRUIT',background:'#277b4b',ink:'#fff9d5',accent:'#e7c443',front:'produce'},
 {name:'晨光餅家',english:'MORNING BAKERY',background:'#67345c',ink:'#fdf0d7',accent:'#e3bc68',front:'display'},
 {name:'永興粥麵',english:'WING HING NOODLES',background:'#edc943',ink:'#a52b25',accent:'#92382b',front:'cafe'},
 {name:'港灣燒味',english:'HARBOUR ROAST',background:'#aa2d28',ink:'#ffd765',accent:'#fff1ce',front:'display'},
 {name:'聚香小廚',english:'GATHERING KITCHEN',background:'#efead8',ink:'#9c242b',accent:'#bf9958',front:'cafe'},
 {name:'榕樹涼茶',english:'BANYAN HERBAL TEA',background:'#245845',ink:'#f3e7b8',accent:'#c8a859',front:'display'},
 {name:'海風咖啡',english:'SEA BREEZE COFFEE',background:'#593b72',ink:'#f8e7ca',accent:'#dfb8dc',front:'cafe'},
 {name:'源記五金',english:'YUEN KEE HARDWARE',background:'#e6b832',ink:'#262c30',accent:'#b4352f',front:'shutter'},
 {name:'洗得喜洗衣',english:'HAPPY LAUNDRY',background:'#80629c',ink:'#fff6eb',accent:'#b9d8df',front:'display'},
 {name:'光華電器',english:'KWONG WAH ELECTRIC',background:'#25578c',ink:'#f4f3d9',accent:'#efbc49',front:'shutter'},
 {name:'新藝理髮',english:'NEW ART BARBER',background:'#f0e9dc',ink:'#b82c36',accent:'#347397',front:'display'},
 {name:'書巷書店',english:'BOOK LANE',background:'#413453',ink:'#f3e9c4',accent:'#c7a26c',front:'display'},
 {name:'蘭芳花店',english:'LAN FONG FLOWERS',background:'#9b557f',ink:'#fff1dd',accent:'#e8c5cf',front:'produce'},
 {name:'裕豐糧油',english:'YU FUNG PROVISIONS',background:'#f0e3c6',ink:'#b62d2f',accent:'#38684d',front:'convenience'},
 {name:'金輝鐘錶',english:'KAM FAI WATCHES',background:'#27384b',ink:'#f0cd6f',accent:'#e9e2c8',front:'shutter'},
 {name:'福隆海味',english:'FUK LUNG DRIED SEAFOOD',background:'#b63736',ink:'#fff1cf',accent:'#e3b646',front:'display'},
 {name:'南岸文具',english:'SOUTH BANK STATIONERY',background:'#f2d76b',ink:'#305471',accent:'#e75b44',front:'shutter'},
];

export type HKShopUV=[number,number,number,number];
const SIGN_SIZE=2048,FRONT_SIZE=1024,COLUMNS=4,SIGN_CELL_W=512,SIGN_CELL_H=400,FRONT_CELL_W=256,FRONT_CELL_H=200;
const SIGN_HORIZONTAL={x:8,y:8,w:496,h:144},SIGN_VERTICAL={x:8,y:168,w:112,h:224},FRONT_RECT={x:4,y:4,w:248,h:192};
export const HK_SHOP_ATLAS_LAYOUT={signSize:SIGN_SIZE,frontSize:FRONT_SIZE,columns:COLUMNS,rows:5,signCellWidth:SIGN_CELL_W,signCellHeight:SIGN_CELL_H,frontCellWidth:FRONT_CELL_W,frontCellHeight:FRONT_CELL_H,horizontal:SIGN_HORIZONTAL,vertical:SIGN_VERTICAL,front:FRONT_RECT} as const;
function normalizedIndex(index:number){return ((Math.trunc(Number.isFinite(index)?index:0)%HK_SHOP_CATALOG.length)+HK_SHOP_CATALOG.length)%HK_SHOP_CATALOG.length;}
function atlasUV(index:number,rect:{x:number;y:number;w:number;h:number},size:number,cellW:number,cellH:number):HKShopUV{
 const i=normalizedIndex(index),x=i%COLUMNS*cellW+rect.x,y=Math.floor(i/COLUMNS)*cellH+rect.y;
 // CanvasTexture's standard flipY means the lower edge of a world quad samples
 // the lower edge of its canvas rectangle. Half-texel insets avoid neighbour bleed.
 return [(x+.5)/size,1-(y+rect.h-.5)/size,(x+rect.w-.5)/size,1-(y+.5)/size];
}
export function hkShopSignUV(index:number,vertical=false):HKShopUV{return atlasUV(index,vertical?SIGN_VERTICAL:SIGN_HORIZONTAL,SIGN_SIZE,SIGN_CELL_W,SIGN_CELL_H);}
export function hkShopFrontUV(index:number):HKShopUV{return atlasUV(index,FRONT_RECT,FRONT_SIZE,FRONT_CELL_W,FRONT_CELL_H);}
const CJK='"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", "Microsoft YaHei", sans-serif';
type Ctx=CanvasRenderingContext2D;
function rectangle(c:Ctx,x:number,y:number,w:number,h:number,color:string){c.fillStyle=color;c.fillRect(x,y,w,h);}
function label(c:Ctx,text:string,x:number,y:number,size:number,color:string,width:number,weight='700'){
 c.fillStyle=color;c.font=`${weight} ${size}px ${CJK}`;c.textAlign='center';c.textBaseline='middle';c.fillText(text,x,y,width);
}
function rule(c:Ctx,x:number,y:number,w:number,h:number,color:string){c.strokeStyle=color;c.lineWidth=2;c.strokeRect(x,y,w,h);}
function drawSign(c:Ctx,shop:HKShopIdentity,index:number,vertical:boolean){
 const r=vertical?SIGN_VERTICAL:SIGN_HORIZONTAL,ox=index%COLUMNS*SIGN_CELL_W+r.x,oy=Math.floor(index/COLUMNS)*SIGN_CELL_H+r.y;
 c.save();c.translate(ox,oy);rectangle(c,-3,-3,r.w+6,r.h+6,shop.background);rectangle(c,0,0,r.w,r.h,shop.background);
 if(vertical){
  rectangle(c,0,0,5,r.h,shop.accent);rectangle(c,r.w-5,0,5,r.h,shop.accent);rule(c,9,7,r.w-18,r.h-14,shop.ink);
  const glyphs=Array.from(shop.name),size=Math.min(34,160/glyphs.length),step=Math.min(38,164/glyphs.length),top=24+(164-step*glyphs.length)/2;
  glyphs.forEach((char,j)=>label(c,char,r.w/2,top+j*step+step*.5,size,shop.ink,r.w-24));
  label(c,shop.front==='convenience'?'24 HOURS':'HONG KONG',r.w/2,207,9,shop.ink,90,'600');
 }else{
  const kind=index%6;
  if(kind===0){rectangle(c,0,0,r.w,8,shop.accent);rectangle(c,0,r.h-14,r.w,7,shop.accent);rectangle(c,0,r.h-7,r.w,7,shop.ink);}
  if(kind===1){rule(c,8,8,r.w-16,r.h-16,shop.accent);rule(c,14,14,r.w-28,r.h-28,shop.accent);}
  if(kind===2){rectangle(c,0,0,12,r.h,shop.accent);rectangle(c,0,r.h-22,r.w,22,shop.accent);}
  if(kind===3){rectangle(c,12,16,67,100,shop.accent);label(c,index===3?'鮮':'香',45,59,40,shop.background,55);label(c,index===3?'FRESH':'LOCAL',45,99,10,shop.background,60);}
  if(kind===4){rule(c,7,7,r.w-14,r.h-14,shop.ink);rectangle(c,22,100,r.w-44,2,shop.accent);}
  if(kind===5){rectangle(c,0,0,r.w,16,shop.accent);rectangle(c,0,r.h-17,r.w,17,shop.accent);}
  const offset=kind===3?36:0,mainWidth=r.w-(kind===3?108:40),font=shop.name.length>4?57:64;
  label(c,shop.name,r.w/2+offset,65,font,shop.ink,mainWidth);
  label(c,shop.english,r.w/2+offset,111,18,shop.ink,mainWidth,'600');
 }
 c.restore();
}
function drawShelves(c:Ctx,shop:HKShopIdentity,x:number,y:number,w:number,h:number,index:number){
 rectangle(c,x,y,w,h,'#c6bd9c');
 for(let row=0;row<4;row++){
  const yy=y+10+row*(h-14)/4;rectangle(c,x+2,yy+20,w-4,4,'#e3ddc4');
  for(let col=0;col<9;col++){
   const xx=x+5+col*(w-10)/9,height=12+(col*5+row*3+index)%8;
   const tint=[shop.accent,'#e8cf60','#b84d40','#eee8d2','#527c65','#ba8093'][(col+row*2+index)%6];
   rectangle(c,xx,yy+20-height,Math.max(4,(w-18)/9-3),height,tint);rectangle(c,xx,yy+14,Math.max(4,(w-18)/9-3),3,'#f4e9ca');
  }
 }
}
function drawFront(c:Ctx,glow:Ctx,shop:HKShopIdentity,index:number){
 const r=FRONT_RECT,x=index%COLUMNS*FRONT_CELL_W+r.x,y=Math.floor(index/COLUMNS)*FRONT_CELL_H+r.y;
 c.save();glow.save();c.translate(x,y);glow.translate(x,y);
 rectangle(c,-3,-3,r.w+6,r.h+6,'#252a2a');rectangle(glow,-3,-3,r.w+6,r.h+6,'#000000');
 rectangle(c,0,0,r.w,r.h,'#45443e');rectangle(c,5,4,r.w-10,r.h-8,'#222b2d');
 const closed=shop.front==='shutter';
 if(closed){
  rectangle(c,10,12,r.w-20,r.h-20,index%2?'#777b78':'#646b6d');
  for(let yy=14;yy<r.h-10;yy+=5){rectangle(c,10,yy,r.w-20,1,'#414a4d');rectangle(c,10,yy+1,r.w-20,1,'#8d9189');}
  rectangle(c,88,83,72,28,shop.background);label(c,'營業時間',124,91,8,shop.ink,64);label(c,'09:00 — 20:00',124,103,7,shop.ink,66);rectangle(c,112,165,24,5,'#272d2f');
 }else{
  const doorX=169,doorW=66;
  rectangle(c,10,12,150,163,'#847f69');rectangle(c,doorX,12,doorW,163,'#546e70');
  rectangle(glow,12,14,146,159,shop.front==='pharmacy'?'#a4c7bd':'#a99370');rectangle(glow,doorX+3,14,doorW-6,159,'#3e514e');
  if(shop.front==='convenience'||shop.front==='pharmacy'){
   drawShelves(c,shop,13,15,144,143,index);
   if(shop.front==='pharmacy'){rectangle(c,66,39,37,63,'#ecedda');rectangle(c,77,44,15,48,shop.accent);rectangle(c,62,60,45,16,shop.accent);}
  }else if(shop.front==='cafe'){
   rectangle(c,13,15,144,143,'#705e45');rectangle(c,19,20,75,43,'#d9cba5');
   label(c,shop.name,56,35,11,'#8d3c2c',65);label(c,'奶茶 · 咖啡 · 多士',56,52,7,'#7b4c37',66);
   for(let q=0;q<3;q++){const xx=27+q*44;rectangle(c,xx,100,30,5,'#c7b18a');rectangle(c,xx+13,105,4,42,'#322b26');rectangle(c,xx-4,113,8,34,shop.accent);rectangle(c,xx+27,113,8,34,shop.accent);}
   rectangle(c,112,24,31,45,'#e5d8a9');label(c,'本日精選',127,35,7,'#553e34',26);label(c,'$ 38',127,52,11,'#953f29',27);
  }else if(shop.front==='produce'){
   rectangle(c,13,15,144,143,'#394c3e');
   for(let row=0;row<3;row++)for(let col=0;col<5;col++){
    const xx=18+col*27,yy=63+row*30;rectangle(c,xx-2,yy-2,26,26,'#927454');
    for(let fruit=0;fruit<4;fruit++){c.fillStyle=(index===15?['#ba91b4','#e8cadb','#7eaa77','#d5a1ab']:['#cbb94c','#c44e35','#92a750','#da9340'])[(fruit+col+row)%4];c.beginPath();c.arc(xx+5+(fruit%2)*11,yy+5+Math.floor(fruit/2)*11,5,0,Math.PI*2);c.fill();}
   }
   rectangle(c,19,24,128,22,shop.background);label(c,index===15?'鮮花 · 花束':'新鮮 · 每日直送',83,35,13,shop.ink,120);
  }else{
   rectangle(c,13,15,144,143,'#8b8068');
   for(let row=0;row<3;row++){const yy=48+row*37;rectangle(c,16,yy+23,138,4,'#ded2ad');for(let col=0;col<6;col++){const xx=20+col*22;rectangle(c,xx,yy,15,22,[shop.accent,'#c9ab74','#d6d2b9','#78654a'][(col+row+index)%4]);rectangle(c,xx+2,yy+8,11,5,'#eee0be');}}
   if(index===11){for(let q=0;q<3;q++){c.fillStyle='#e4e4d6';c.beginPath();c.arc(40+q*46,115,18,0,Math.PI*2);c.fill();c.fillStyle='#425b61';c.beginPath();c.arc(40+q*46,115,12,0,Math.PI*2);c.fill();}}
  }
  // Painted glass reflections and aluminium mullions add depth without objects.
  c.globalAlpha=.12;c.fillStyle='#e0f0ec';c.beginPath();c.moveTo(15,15);c.lineTo(45,15);c.lineTo(113,172);c.lineTo(83,172);c.closePath();c.fill();c.globalAlpha=1;
  rectangle(c,doorX+30,14,3,158,'#a3a79e');rectangle(c,doorX+4,79,doorW-8,5,shop.accent);rectangle(c,doorX+25,90,3,27,'#d3d3c4');rectangle(c,doorX+37,90,3,27,'#d3d3c4');
  rectangle(c,165,8,4,169,'#adb0a5');rectangle(c,8,10,230,4,'#c1c0ad');rectangle(c,8,172,230,6,'#9e9e91');
  rectangle(glow,165,8,4,169,'#000000');rectangle(glow,doorX+30,14,3,158,'#000000');
 }
 rectangle(c,0,0,6,r.h,'#aaa798');rectangle(c,r.w-6,0,6,r.h,'#aaa798');rectangle(c,0,r.h-11,r.w,11,'#b5b1a1');
 c.restore();glow.restore();
}
function canvasTexture(size:number):{canvas:HTMLCanvasElement;context:Ctx}|null{
 if(typeof document==='undefined')return null;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size;const context=canvas.getContext('2d');
 return context?{canvas,context}:null;
}
function texture(canvas:HTMLCanvasElement|null,fallback:[number,number,number]):T.Texture{
 const t=canvas?new T.CanvasTexture(canvas):new T.DataTexture(new Uint8Array([...fallback,255]),1,1,T.RGBAFormat);
 t.name='HK_reusable_shop_atlas';t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
export function createHKShopAssets(){
 const signs=canvasTexture(SIGN_SIZE),fronts=canvasTexture(FRONT_SIZE),emission=canvasTexture(FRONT_SIZE);
 if(signs)rectangle(signs.context,0,0,SIGN_SIZE,SIGN_SIZE,'#242526');
 if(fronts)rectangle(fronts.context,0,0,FRONT_SIZE,FRONT_SIZE,'#252a2a');
 if(emission)rectangle(emission.context,0,0,FRONT_SIZE,FRONT_SIZE,'#000000');
 HK_SHOP_CATALOG.forEach((shop,index)=>{
  if(signs){drawSign(signs.context,shop,index,false);drawSign(signs.context,shop,index,true);}
  if(fronts&&emission)drawFront(fronts.context,emission.context,shop,index);
 });
 const signTexture=texture(signs?.canvas||null,[221,202,150]),frontTexture=texture(fronts?.canvas||null,[81,91,89]),frontEmission=texture(emission?.canvas||null,[0,0,0]);
 signTexture.name='HK_20_shop_signs_horizontal_vertical';frontTexture.name='HK_20_ground_floor_storefronts';frontEmission.name='HK_shop_window_emission_mask';
 const signMaterial=new T.MeshStandardMaterial({name:'HK_shared_shop_sign_atlas',map:signTexture,emissiveMap:signTexture,emissive:0xffffff,emissiveIntensity:.12,roughness:.72,metalness:0,side:T.DoubleSide});
 const frontMaterial=new T.MeshStandardMaterial({name:'HK_shared_shopfront_atlas',map:frontTexture,emissiveMap:frontEmission,emissive:0xffffff,emissiveIntensity:.025,roughness:.82,metalness:0,side:T.DoubleSide});
 signMaterial.userData.nightLighting=false;frontMaterial.userData.nightLighting=false;
 let disposed=false;
 return {signMaterial,frontMaterial,signUV:hkShopSignUV,frontUV:hkShopFrontUV,
  updateNight(factor:number){const n=T.MathUtils.clamp(Number.isFinite(factor)?factor:0,0,1);signMaterial.emissiveIntensity=.12+n*.85;frontMaterial.emissiveIntensity=.025+n*.38;},
  dispose(){if(disposed)return;disposed=true;signMaterial.dispose();frontMaterial.dispose();signTexture.dispose();frontTexture.dispose();frontEmission.dispose();},
 };
}
