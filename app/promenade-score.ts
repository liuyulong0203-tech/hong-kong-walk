// Four eight-bar sections. Times below are in quarter notes.
export const PROMENADE = {title:'中环散步', bpm:112, bars:32} as const;
type NotePlayer = (time:number, note:number, seconds:number, level:number)=>void;
type Band = {
  keys:NotePlayer; mallet:NotePlayer;
  bass:(time:number,note:number,seconds:number)=>void;
  kick:(time:number,level:number)=>void;
  brush:(time:number,kind:'hat'|'snare',level:number)=>void;
};

const chords = {
  F:  [41,57,60,64,67], Dm: [38,53,57,60,64],
  Gm: [43,53,58,62,69], C:  [36,52,58,62,69],
  Bb: [34,53,57,62,65], Am: [33,55,60,64,67],
  Eb: [39,55,58,62,65],
};
const verse = ['F','Dm','Gm','C','F','Am','Bb','C'] as const;
const bridge = ['Bb','Am','Gm','F','Eb','Bb','Gm','C'] as const;
// A short call, a space for the piano, then a descending answer.
type Phrase = [beat:number,note:number,length:number][];
const theme:Phrase[] = [
  [[.5,69,.55],[1.25,72,.5],[2,74,.75],[3.5,72,.4]],
  [[0,69,1],[2.5,65,.8]],
  [[.5,67,.55],[1.25,70,.5],[2,74,1],[3.5,76,.4]],
  [[0,74,.65],[1,72,.75],[2.5,67,.8]],
  [[.5,69,.55],[1.25,72,.5],[2,77,1.1]],
  [[0,76,.8],[1.5,72,.6],[2.5,69,.8]],
  [[.5,70,.6],[1.5,69,.6],[2.5,65,.8]],
  [[0,67,1.15],[2.5,64,.55],[3.5,67,.4]],
];
const middle:Phrase[] = [
  [[0,74,1.2],[2,72,.7],[3,70,.6]], [[.5,72,1.2],[2.5,69,.85]],
  [[0,70,.65],[1,74,.65],[2,77,1.2]], [[.5,76,.75],[2,72,1]],
  [[0,75,.7],[1,74,.6],[2,70,1.25]], [[.5,69,.65],[1.5,70,1.2]],
  [[0,67,.7],[1,70,.8],[2.5,74,.8]], [[0,72,1.5],[3,67,.6]],
];

export function schedulePromenade(offset:number, band:Band) {
  const beat=60/PROMENADE.bpm;
  for(let bar=0; bar<PROMENADE.bars; bar++){
    const i=bar%8, section=Math.floor(bar/8), inBridge=section===2;
    const [root,...voicing]=chords[(inBridge?bridge:verse)[i]];
    const at=(n:number)=>offset+(bar*4+n)*beat;
    const stabs=i%2?[.5,2.5]:[0,1.75,3.25];
    for(const n of stabs)voicing.forEach((note,k)=>band.keys(at(n)+k*.008,note,(n===0?.98:.67)*beat,n===0?.065:.047));
    band.bass(at(0),root,.92*beat);
    band.bass(at(1.5),root+7,.43*beat);
    band.bass(at(2.5),root+12,.68*beat);
    if(i%2)band.bass(at(3.5),root+7,.38*beat);
    const phrase=(inBridge?middle:theme)[i];
    for(const [n,note,len] of phrase)band.mallet(at(n),note,len*beat,.105);
    if((section===1||section===3)&&i===4)band.mallet(at(3.5),79,.4*beat,.07);
    band.kick(at(0),.19);band.kick(at(2+(i%2?.5:0)),.125);
    for(const n of [1,3])band.brush(at(n+.016),'snare',n===3?1.05:.88);
    for(let h=0;h<8;h++)band.brush(at(h*.5+(h%2?.025:0)),'hat',h%2?.63:.91);
    if(i===7)band.brush(at(3.75),'snare',.54);
  }
}
