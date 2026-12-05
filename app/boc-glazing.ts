import * as T from 'three';

/** Cell-based, derivative-filtered framing stays continuous at street and district distances. */
export function bocGlazingShader(shader:T.WebGLProgramParametersWithUniforms){
 shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 bocPaneUV;');
 shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbocPaneUV=uv;');
 shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 bocPaneUV;');
 shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  vec2 bocPixel=max(fwidth(bocPaneUV),vec2(.0001));
  vec2 bocDistance=min(fract(bocPaneUV),1.-fract(bocPaneUV));
  vec2 bocHalfWidth=max(vec2(.024,.029),bocPixel*.60);
  vec2 bocEdges=1.-smoothstep(bocHalfWidth-bocPixel*.5,bocHalfWidth+bocPixel*.5,bocDistance);
  bocEdges=mix(bocEdges,vec2(.048,.058),smoothstep(vec2(.38),vec2(.9),bocPixel));
  float bocGrid=max(bocEdges.x,bocEdges.y);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.052,.061),bocGrid);
 `);
 shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.40,bocGrid);');
 shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.30,bocGrid);');
 shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-bocGrid;');
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight=mix(outgoingLight,min(outgoingLight,vec3(.10,.125,.14)),bocGrid*.8);\n#include <opaque_fragment>');
}
