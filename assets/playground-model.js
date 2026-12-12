// A training set is a list of [column, row, class] tuples. The six test
// stars are scored separately and never participate in a neighbour vote.
export const maps = [
  {name:'Twilight', stars:[[1,1,0],[2,3,0],[1,5,0],[7,1,1],[6,3,1],[7,5,1]],
    hint:'Try a moon between the two far-right stars.'},
  {name:'Binary', stars:[[1,1,0],[2,2,0],[7,5,0],[7,1,1],[1,5,1],[2,4,1]],
    hint:'Match each corner with a nearby example. The colors cross diagonally.'},
  {name:'Eclipse', stars:[[1,3,0],[6,1,0],[6,5,0],[3,2,1],[5,3,1],[3,4,1]],
    hint:'Put a moon in the center, then give each sun a closer neighbor.'},
];

export const same = (a,b) => a[0]===b[0] && a[1]===b[1];

export function labelAt(map, examples, cell, label) {
  if (map.stars.some(p=>same(p,cell))) return examples;
  const index=examples.findIndex(p=>same(p,cell));
  const next=examples.slice();
  if(index<0) next.push([...cell,label]);
  else if(next[index][2]===label) next.splice(index,1);
  else next[index]=[...cell,label];
  return next;
}

export function predict(examples, [x,y], k=1, stretch=1) {
  const votes=examples.map(point=>({
    point, d2: ((point[0]-x)*stretch)**2 + (point[1]-y)**2
  })).sort((a,b)=>a.d2-b.d2).slice(0,k);
  const moons=votes.reduce((n,v)=>n+v.point[2],0);
  const suns=votes.length-moons;
  // Ties in distance keep insertion order. Tied votes follow the nearest.
  const label=suns===moons ? votes[0]?.point[2] ?? null : Number(moons>suns);
  return {suns, moons, votes, label};
}

export function score(map, examples, k, stretch) {
  return map.stars.map(star=>{
    const prediction=predict(examples,star,k,stretch);
    return {...prediction,star,hit:prediction.label===star[2]};
  });
}
