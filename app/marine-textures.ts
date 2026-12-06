import * as T from 'three';
/** Small repeating surface texture; waves remain visual so vessels share a stable waterline. */
export {waterNormal} from './harbour-film/sea.js';
export function foamTexture(){const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;const c=canvas.getContext('2d')!;for(let i=0;i<85;i++){const x=20+(i*73%215),y=24+(i*47%81),r=10+i%17,g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(224,250,247,.55)');g.addColorStop(.4,'rgba(224,250,247,.28)');g.addColorStop(1,'rgba(224,250,247,0)');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);}const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;return t;}
