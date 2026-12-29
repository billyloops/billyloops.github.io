// Only fixed choices are stored. The two example rooms and the player's room
// use the same renderer so every change corresponds to a visible feature.
export const walls = {
  ocean: {name:'Ocean', color:'#4781bd', light:'#639fcb', dark:'#23466e'},
  rose: {name:'Rose', color:'#cc6b83', light:'#f6a699', dark:'#863e61'},
  mint: {name:'Mint', color:'#479b8c', light:'#89cdb1', dark:'#20566b'},
  plum: {name:'Plum', color:'#8b62bf', light:'#bd91dc', dark:'#493374'},
};
export const rugs = {stripes:'Stripes', check:'Checks', stars:'Stars'};
export const times = {day:'Day', sunset:'Sunset', night:'Night'};
export const buddies = {cat:'Cat', dog:'Puppy', rabbit:'Bunny'};
export const sides = {left:'Left', right:'Right'};
export const original = {wall:'cream', rug:'none', time:'day', buddy:'cat', side:'left'};
export const sample = {wall:'ocean', rug:'stripes', time:'day', buddy:'cat', side:'right'};

export const change = {vague:'Make it feel nicer.', specific:'Paint the walls blue and add a striped rug.'};
export const keep = {window:'Keep the window on the left.', vague:'Keep my favorite parts.'};
export const mistakes = {
  rug:'It added a striped rug.',
  window:'It moved the window.',
  wall:'It painted the walls blue.',
};

export function freshDesign() {
  return {step:0, change:null, keep:null, ...sample};
}

const menus = {change, keep, wall:walls, rug:rugs, time:times, side:sides, buddy:buddies};
const valid = (key,value) => typeof value === 'string' && Object.hasOwn(menus[key],value);
export const fixedPrompt = room => room.change==='specific' && room.keep==='window';
export const styled = room => ['wall','rug','time','buddy'].some(key=>room[key]!==sample[key]);

export function restoreDesign(raw,progress) {
  const room=freshDesign();
  if (!raw || typeof raw!=='object') return room;
  for (const key of ['change','keep']) if (valid(key,raw[key])) room[key]=raw[key];
  if (!fixedPrompt(room) || ![1,2,3].includes(raw.step) || progress<1) return room;
  room.step=1;
  if (raw.step<2 || progress<2) return room;
  room.step=2;
  for (const key of ['wall','rug','time','side','buddy']) if (valid(key,raw[key])) room[key]=raw[key];
  if (progress===3 && raw.step===3 && room.side==='left' && styled(room)) room.step=3;
  return room;
}

export function choose(room,key,value) {
  const options = room.step===0 ? ['change','keep'] : room.step===2 ? ['wall','rug','time','side','buddy'] : [];
  return options.includes(key) && valid(key,value) ? {...room,[key]:value} : room;
}

// A hint leaves the room and the passport on the same step.
export function hint(room,answer) {
  if (room.step===0) {
    if (!room.change || !room.keep) return 'Choose one line for what to change and one for what to keep.';
    if (room.change!=='specific') return '“Nicer” means different things to different people. Name the color and the rug pattern.';
    if (room.keep!=='window') return 'AI can’t guess which part is your favorite. Say exactly where the window belongs.';
  }
  if (room.step===1 && answer!=='window') {
    if (answer==='rug') return 'The prompt asked for stripes. Compare the two sides of the room. What switched sides?';
    if (answer==='wall') return 'Blue walls were part of the plan. Look at where the daylight comes in.';
    return 'Which change breaks the rule in your prompt?';
  }
  if (room.step===2) {
    if (room.side!=='left') return 'The window is still on the right. Put it back on the left, just like the original.';
    if (!styled(room)) return 'The window is back! Now change the paint, rug, light or reading buddy to make this room yours.';
  }
  return '';
}

const paintNames={ocean:'Ocean blue',rose:'Rose pink',mint:'Mint green',plum:'Plum purple'};

export function roomDescription(room) {
  const paint = room.wall==='cream' ? 'Cream' : paintNames[room.wall];
  const floor = {none:'a bare wood floor',stripes:'a striped rug',check:'a checkered rug',stars:'a star rug'}[room.rug];
  return `${paint} walls, ${floor} and an arched window on the ${room.side}. ${times[room.time]} outside. A ${buddies[room.buddy].toLowerCase()} sleeps on the sofa.`;
}

export function finalPrompt(room) {
  const rug = {stripes:'striped', check:'checkered', stars:'star-patterned'}[room.rug];
  const light = {day:'daylight', sunset:'sunset', night:'a starry night'}[room.time];
  return `Paint the walls ${paintNames[room.wall].toLowerCase()}, add a ${rug} rug and show ${light} outside. Put a sleeping ${buddies[room.buddy].toLowerCase()} on the sofa. Keep the window on the left.`;
}
