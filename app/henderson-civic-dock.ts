/** Shared cut through the outer curve, in Henderson access coordinates.
 * It is a real boundary of the silver deck, not a plate laid over its floor. */
export const HENDERSON_CIVIC_DOCK_CUT=56.35;
export const hasHendersonCivicDock=(first:{x:number;z:number})=>first.x< -46&&Math.abs(first.z)<1;
export const hendersonCivicDockPortal=(p:{x:number;z:number})=>p.x< -40&&p.z>9&&p.z-p.x>HENDERSON_CIVIC_DOCK_CUT-.075;
