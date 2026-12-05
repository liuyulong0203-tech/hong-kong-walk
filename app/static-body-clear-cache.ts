import type {StreetBody} from './walk-collision';

type Check=(body:StreetBody)=>boolean;
/** Exact static-world results only. Actor/traffic contacts must stay outside this cache. */
export function createStaticBodyClearCache(initialCheck:Check,capacity=2048){
 const limit=Number.isFinite(capacity)?Math.max(1,Math.floor(capacity)):2048,entries=new Map<string,boolean>();
 let callback=initialCheck,revision=0,hits=0,misses=0;
 function invalidate(){entries.clear();revision++;}
 function check(body:StreetBody){
  // Number-to-string preserves each finite IEEE number without rounding a pose.
  // Invalid inputs bypass the cache so their callback semantics remain untouched.
  if(!Number.isFinite(body.x)||!Number.isFinite(body.y)||!Number.isFinite(body.z)||!Number.isFinite(body.yaw)||!Number.isFinite(body.width)||!Number.isFinite(body.length)||!Number.isFinite(body.height)){misses++;return callback(body);}
  const key=body.x+','+body.y+','+body.z+','+body.yaw+','+body.width+','+body.length+','+body.height+','+(body.round?1:0);
  const previous=entries.get(key);if(previous!==undefined){hits++;return previous;}
  misses++;const version=revision,result=callback(body);
  // A callback may itself replace geometry/invalidate. Never retain that result.
  if(version===revision){if(entries.size>=limit)entries.delete(entries.keys().next().value!);entries.set(key,result);}
  return result;
 }
 return {check,invalidate,setCheck(next:Check){if(next!==callback){callback=next;invalidate();}},stats:()=>({entries:entries.size,capacity:limit,revision,hits,misses})};
}
