import type {Object3D} from 'three';

/** Bake world transforms only for immutable scenery; animated roots stay live. */
export function freezeStaticTransforms(root:Object3D){
 root.updateWorldMatrix(true,true);
 root.traverse(o=>{o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false;});
 // Three still descends through frozen children on every render. These scenery
 // roots never move; instance buffers and visibility remain independently editable.
 root.updateMatrixWorld=()=>{};
}
