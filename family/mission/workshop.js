import {missions} from './missions.js?v=1';

// Codes are permanent shelf slots. The reading order mixes terrains across weeks.
const order = [
  0,31,6,3,28,11,1,32,22,16,17,47,41,30,24,34,20,38,7,44,33,40,29,27,36,19,
  26,15,9,39,49,50,51,8,35,12,10,45,42,48,13,2,25,23,18,21,14,43,37,4,46,5,
];
const crew = ['Billy','Kaia','Kip','Lumi','Vega'];
const day = 86400000;
const length = 7 * day;
const launch = Date.UTC(2026,11,28);

export const stations = [
  {name:'Travel', question:'How will {bot} get there?', choices:['wheels','legs','floats','tracks']},
  {name:'Sensor', question:'Which sensor can find it?', choices:['mic','heat','radio','camera']},
  {name:'Tool', question:'What tool does {bot} need?', choices:['fan','grip','magnet','lamp']},
];

export const parts = {
  wheels:['Wheels','Fast on hard floors','Look for a smooth surface and a reason to go fast.','Wheels roll quickly on a smooth, level path.'],
  legs:['Legs','Climb steps','Which part can lift itself onto a higher step?','Legs lift one foot at a time to climb steps.'],
  floats:['Floats','Cross water','There’s deep water ahead. Which part stays on the surface?','Floats keep the robot above water while a small motor pushes it forward.'],
  tracks:['Tracks','Spread weight','Look for a wide base that won’t sink into soft ground.','Wide tracks spread the robot’s weight across loose ground.'],
  mic:['Microphone','Hear sounds','Could you find the target with your eyes closed? Listen for a pattern.','A microphone picks up sounds even when the source is out of sight.'],
  heat:['Heat sensor','Detect warmth','Which sensor can tell warm and cool objects apart?','A heat sensor can spot a temperature difference between identical-looking objects.'],
  radio:['Radio','Receive signals','Something is sending a wireless signal. Which part can receive it?','A radio receiver can pick up a transmitter’s signal without seeing the sender.'],
  camera:['Camera','See details','Which part can check shapes, markings or colors?','A camera captures the visual detail the robot needs to match.'],
  fan:['Fan','Move air','Think about what a breeze could do. Which tool moves air?','A fan pushes air in one direction, creating a steady breeze.'],
  grip:['Gripper','Hold and lift','Look for a handle, loop or edge to hold.','A gripper can close around an object and lift it carefully.'],
  magnet:['Magnet','Attract steel','What can pull steel without fingers touching it?','A magnet attracts steel, even through a thin nonmetal cover.'],
  lamp:['Lamp','Shine a beam','Which tool can make a path or an object visible in the dark?','A lamp sends a beam of light where it’s needed.'],
};

export function weekNumber(date) {
  // Local calendar days, so crossing a DST change never adds or drops a week.
  const today = Date.UTC(date.getFullYear(),date.getMonth(),date.getDate());
  return Math.max(0,Math.floor((today-launch)/length));
}

export function dateLabel(number) {
  return new Date(launch+number*length).toLocaleDateString('en-US',{
    month:'short',day:'numeric',year:'numeric',timeZone:'UTC',
  });
}

export function missionFor(number) {
  const id = order[number % order.length];
  const host = number % crew.length;
  const story = missions[id];
  // A simulated suggestion is sometimes right. All three clues always matter.
  const suggestions = story.clues.map(([answer],i)=>{
    const options = stations[i].choices;
    const agrees = [2,5,1,6,4,3][number % 6] & (1<<i);
    return agrees ? answer : options[(options.indexOf(answer)+1+(number+i)%3)%options.length];
  });
  return {...story,id,number,suggestions,hosts:stations.map((_,i)=>crew[(host+i)%crew.length])};
}

// Keep one card per released build, newest first, even after the deck wraps.
export function released(latest) {
  return Array.from({length:Math.min(latest+1,order.length)},(_,offset)=>missionFor(latest-offset));
}

export function choosePart(story,step,choice) {
  if (!stations[step]?.choices.includes(choice)) return null;
  const [answer] = story.clues[step];
  const correct = answer===choice;
  return {
    correct, part:choice, tip:parts[answer][correct ? 3 : 2],
    agrees:story.suggestions[step]===answer,
  };
}

// Never store players, guesses, dates or answers. Each bot only needs a part count.
export function robotShelf(storage) {
  const key = id=>'billyloops.family.robot.v1.'+id;
  const memory = new Map();
  let temporary = !storage;
  function read(id) {
    let count = memory.get(id) || 0;
    if (storage) {
      try {
        const value = storage.getItem(key(id));
        if (/^[1-3]$/.test(value)) count=Math.max(count,Number(value));
      } catch {temporary=true;}
    }
    memory.set(id,count);
    return count;
  }
  function save(id,count) {
    if (!missions[id] || ![1,2,3].includes(count) || count<=read(id)) return;
    memory.set(id,count);
    try {storage?.setItem(key(id),String(count));} catch {temporary=true;}
  }
  return {read,save,get temporary(){return temporary;}};
}
