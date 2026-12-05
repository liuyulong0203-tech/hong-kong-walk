export type ArchitectureSource={title:string;url:string};
export type ArchitectureEntry={kind:string;nameZh:string;nameEn:string;architect:string|null;designDate:string|null;completionDate:string|null;height:string|null;floorArea:string|null;floors:string|null;style:string|null;concept:string|null;stories:{title:string;text:string;category:'documented'|'folklore'}[];sources:ArchitectureSource[]};
export type ArchitectureSelection={id:number;kind?:string;nameZh:string;nameEn:string;modelHeight:number;footprintArea:number;estimated:boolean};
export type BuildingRange={id:number;start:number;count:number};
