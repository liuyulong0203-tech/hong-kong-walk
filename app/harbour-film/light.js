// Fixed night lighting shared by the sky, windows, water and street materials.
export const daylight={value:0},afterglow={value:0},eveningAir={value:1};
export const peakLight={value:0};
export const skyUniforms={peakLight,daylight,afterglow,eveningAir};
export const skyDeclarations='uniform float peakLight,daylight,afterglow,eveningAir;';
