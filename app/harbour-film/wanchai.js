import * as T from 'three';
export function wanChaiSigns(scene,records){
 for(const [id,label,ink,background] of [[174576,'Great Eagle 鷹君','#c5f2ff','#1943a2'],[324411,'萬通保險','#fff4d4','#ce5243'],[37369,'華潤','#fff1e9','#b52841']]){
  const r=records.get(id);if(!r)continue;
  const ring=r.r[0][0],x=r.x, z=Math.min(...ring.map(([x,z])=>z));
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const c=canvas.getContext('2d');
  c.fillStyle=background;c.fillRect(0,0,512,96);c.font='600 64px PingFang HK, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink;c.fillText(label,256,50,475);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const face=new T.Mesh(new T.PlaneGeometry(Math.min(37,Math.max(...ring.map(p=>p[0]))-Math.min(...ring.map(p=>p[0]))),5.8),new T.MeshBasicMaterial({map,side:T.DoubleSide,fog:false}));
  face.rotation.y=Math.PI;face.position.set(x,r.b+r.h+2.85,z+.4);scene.add(face);
 }
}
