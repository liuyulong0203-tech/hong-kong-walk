import * as T from 'three';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

/** Outline the visible silhouette of the whole selection, never its mesh edges. */
export function createArchitectureOutline(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.OrthographicCamera){
 const size=new T.Vector2(),maskScene=new T.Scene();maskScene.background=new T.Color(0);
 const colorTarget=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4});
 colorTarget.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
 // Rasterize the whole building into ONE solid mask. Comparing every facade
 // fragment with scene depth punched holes around windows and roof equipment.
 const maskTarget=new T.WebGLRenderTarget(1,1,{samples:4});
 maskTarget.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
 const maskMaterial=new T.MeshBasicMaterial({name:'Architecture_solid_silhouette',color:0xffffff,side:T.DoubleSide,toneMapped:false});
 const output=new OutputPass();output.renderToScreen=true;
 output.uniforms.tMask={value:maskTarget.texture};output.uniforms.resolution={value:size};output.uniforms.outlineColor={value:new T.Color(0x101010)};
 output.uniforms.atlasStyle={value:0};output.uniforms.tDepth={value:colorTarget.depthTexture};output.uniforms.hasSelection={value:0};
 output.uniforms.tSelectionDepth={value:maskTarget.depthTexture};output.uniforms.depthDirection={value:renderer.capabilities.reversedDepthBuffer?-1:1};
 output.uniforms.strokePixels={value:2};
 output.material.uniforms=output.uniforms;
 output.material.fragmentShader=output.material.fragmentShader.replace('uniform sampler2D tDiffuse;',`uniform sampler2D tDiffuse;
 uniform sampler2D tMask; uniform sampler2D tDepth; uniform sampler2D tSelectionDepth;
 uniform vec2 resolution; uniform vec3 outlineColor; uniform float atlasStyle; uniform float hasSelection; uniform float strokePixels; uniform float depthDirection;`)
 .replace('gl_FragColor = texture2D( tDiffuse, vUv );',`gl_FragColor = texture2D( tDiffuse, vUv );
 float center=texture2D(tMask,vUv).r;
 float around=0.0;
 if(hasSelection>.5&&center<.999){
  float sceneDepth=texture2D(tDepth,vUv).x;
  // Circular sampling gives horizontal, vertical and sloping silhouettes the
  // same 2 CSS-pixel weight. MSAA coverage softens the edge without a halo.
  for(int i=0;i<24;i++){
   float angle=float(i)*6.28318530718/24.0;
   vec2 direction=vec2(cos(angle),sin(angle));
   for(int ring=1;ring<=2;ring++){
    vec2 uv=vUv+direction*(strokePixels*float(ring)*.5)/resolution;
    float coverage=texture2D(tMask,uv).r;
    float selectedDepth=texture2D(tSelectionDepth,uv).x;
    // Occlusion is applied AFTER finding the exterior. It cannot manufacture
    // internal outlines at self-occlusion, courtyard details or foreground objects.
    float visible=step((selectedDepth-sceneDepth)*depthDirection,.00002);
    around=max(around,coverage*visible);
   }
  }
 }
 float edge=(1.0-center)*around*hasSelection;
 // Preserve the selection's PBR glass/stone, with just a little pencil grain
 // but no depth-based ink on any internal surface.
 if(atlasStyle<.5&&center>.5&&hasSelection>.5){
  float grain=fract(sin(dot(floor(vUv*resolution),vec2(12.9898,78.233)))*43758.5453);
  float grey=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
  gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(grey),.08);
  gl_FragColor.rgb*=.992+grain*.016;
 }
 if(atlasStyle>.5){
  vec2 px=1.0/resolution;float depth=texture2D(tDepth,vUv).x,contrast=0.0;
  contrast=max(contrast,abs(depth-texture2D(tDepth,vUv+vec2(px.x,0.0)).x));
  contrast=max(contrast,abs(depth-texture2D(tDepth,vUv-vec2(px.x,0.0)).x));
  contrast=max(contrast,abs(depth-texture2D(tDepth,vUv+vec2(0.0,px.y)).x));
  contrast=max(contrast,abs(depth-texture2D(tDepth,vUv-vec2(0.0,px.y)).x));
  float ink=smoothstep(.00003,.00018,contrast);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.11,.145,.13),ink*.30*(1.0-center*hasSelection));
  float grain=fract(sin(dot(floor(vUv*resolution),vec2(12.9898,78.233)))*43758.5453);
  gl_FragColor.rgb*=.978+grain*.044;
 }
 gl_FragColor.rgb=mix(gl_FragColor.rgb,outlineColor,edge);`);
 function clear(){maskScene.clear();}
 return{
  setIllustration(value:boolean){output.uniforms.atlasStyle.value=value?1:0;output.uniforms.outlineColor.value.set(0x101010);},
  setMeshes(meshes:T.Mesh[]){clear();for(const source of meshes){const mesh=new T.Mesh(source.geometry,maskMaterial);mesh.matrix.copy(source.matrix);mesh.matrixAutoUpdate=false;maskScene.add(mesh);}},
  clear,
  render(){
   if(!maskScene.children.length&&!output.uniforms.atlasStyle.value){renderer.render(scene,camera);return;}
   output.uniforms.hasSelection.value=maskScene.children.length?1:0;
   renderer.getDrawingBufferSize(size);
   output.uniforms.strokePixels.value=2*renderer.getPixelRatio();
   if(colorTarget.width!==size.x||colorTarget.height!==size.y){colorTarget.setSize(size.x,size.y);maskTarget.setSize(size.x,size.y);}
   const target=renderer.getRenderTarget();
   try{renderer.setRenderTarget(colorTarget);renderer.render(scene,camera);renderer.setRenderTarget(maskTarget);renderer.render(maskScene,camera);output.render(renderer,colorTarget,colorTarget,0,false);}finally{renderer.setRenderTarget(target);}
  },
  release(){clear();colorTarget.dispose();maskTarget.dispose();},
  dispose(){clear();colorTarget.dispose();maskTarget.dispose();maskMaterial.dispose();output.dispose();}
 };
}
