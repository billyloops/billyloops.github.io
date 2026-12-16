// Hand-built vectors. Each word combines one place and one category.
// The 2D chart is a linear projection. Scores use all seven coordinates.
const groups=[
  ['Japan','Tokyo','Sushi'],['France','Paris','Crêpe'],
  ['Italy','Rome','Pasta'],['Egypt','Cairo','Koshari']
];
export const words=groups.flatMap((group,g)=>group.map((label,k)=>{
  const vec=Array.from({length:7},(_,j)=>Number(j===g||j===4+k));
  return {label,vec};
}));
export function project(v){
  return [50+25*(v[1]+v[3]-v[0]-v[2])+12.5*(v[6]-v[5]),
    50+30*(v[2]+v[3]-v[0]-v[1])+9*(v[4]-v[5]-v[6])];
}
export function cosine(a,b,weight=1){
  const dot=(p,q)=>p.reduce((s,v,i)=>s+v*q[i]*(i<4?weight:1),0);
  return dot(a,b)/Math.sqrt(dot(a,a)*dot(b,b));
}
export function combine(a,b,c){
  return a.map((x,i)=>x-b[i]+c[i]);
}
export const puzzles=[[1,0,3],[5,3,6],[7,6,9],[11,9,0],[4,3,0],[2,0,9],[10,9,6],[8,6,3]];
export function answer([a,b,c]){
  const result=combine(words[a].vec,words[b].vec,words[c].vec);
  return words.findIndex(w=>w.vec.every((v,i)=>v===result[i]));
}
