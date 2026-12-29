// Choices are fixed so a saved postcard never contains user text or uploaded art.
export const subjects = {
  balloon: ['Balloon', 'a hot-air balloon'],
  rocket: ['Rocket', 'a little rocket'],
  kite: ['Kite', 'a ribbon-tailed kite'],
};
export const places = {
  peaks: ['Mountains', 'snowy peaks'],
  bay: ['Coast', 'a lighthouse by the sea'],
  pines: ['Forest', 'a pine forest'],
};
export const greetings = {
  wish: 'Wish you were here!',
  dream: 'Dream big!',
  hello: 'Hello, explorer!',
};
export const palettes = {
  berry: {name:'Berry', sky:['#24125e','#743ebf','#ed79b7','#ffba87'], ink:'#271449'},
  tide: {name:'Lagoon', sky:['#042057','#036fa5','#38dabd','#f5f5a6'], ink:'#052943'},
  mango: {name:'Sunset', sky:['#421157','#c83b75','#ff8553','#ffe899'], ink:'#431942'},
  blue: {name:'Bluebell', sky:['#111143','#254ccc','#72b4ff','#f9b2df'], ink:'#13174a'},
};

export function freshCard() {
  return {
    step:0, subject:null, place:null, stars:null, few:null, many:null,
    matched:false, remixed:false, greeting:null,
  };
}

export const hasPrompt = c => Boolean(c.subject && c.place && c.stars);
export const trained = c => Boolean(c.few && c.many && c.few !== c.many);

// A one-dimensional, one-nearest-neighbor classifier. Labels come from the player.
// Targets of 4 and 8 avoid a tie between the two examples.
export function predict(c) {
  if (!trained(c) || ![4,8].includes(c.stars)) return null;
  const examples = [{stars:2, color:c.few}, {stars:10, color:c.many}];
  const distance = example => Math.abs(example.stars - c.stars);
  return examples.sort((a,b) => distance(a) - distance(b))[0];
}

export function restoreCard(raw, progress) {
  const c = freshCard();
  if (!raw || typeof raw !== 'object') return c;
  const pick = (choices, value) => typeof value === 'string' && Object.hasOwn(choices, value) ? value : null;
  c.subject = pick(subjects, raw.subject);
  c.place = pick(places, raw.place);
  c.stars = [4,8].includes(raw.stars) ? raw.stars : null;
  if (!hasPrompt(c) || ![1,2,3].includes(raw.step) || progress < 1) return c;
  c.step = 1;
  c.few = pick(palettes, raw.few);
  c.many = pick(palettes, raw.many);
  c.matched = trained(c) && raw.matched === true;
  if (!c.matched || raw.step < 2 || progress < 2) return c;
  c.step = 2;
  c.remixed = raw.remixed === true;
  c.greeting = pick(greetings, raw.greeting);
  if (raw.step === 3 && progress === 3 && c.greeting && c.remixed) c.step = 3;
  return c;
}

// Only successful work advances a step. A hint never completes a project.
export function play(c, action, value) {
  if (c.step === 0) {
    if (action === 'subject' && Object.hasOwn(subjects,value)) return {...c, subject:value};
    if (action === 'place' && Object.hasOwn(places,value)) return {...c, place:value};
    if (action === 'stars' && [4,8].includes(value)) return {...c, stars:value};
    if (action === 'next' && hasPrompt(c)) return {...c, step:1};
  }
  if (c.step === 1) {
    if (action === 'back') return {...freshCard(), subject:c.subject, place:c.place, stars:c.stars};
    if ((action === 'few' || action === 'many') && Object.hasOwn(palettes,value)) {
      return c[action] === value ? c : {...c, [action]:value, matched:false};
    }
    if (action === 'predict' && trained(c) && value === predict(c).color) return {...c, matched:true};
    if (action === 'next' && c.matched) return {...c, step:2};
  }
  if (c.step === 2) {
    if (action === 'swap' && trained(c)) return {...c, few:c.many, many:c.few};
    if (action === 'back') return {...c, step:1, remixed:false, greeting:null};
    if (action === 'stars' && [4,8].includes(value) && value !== c.stars) {
      return {...c, stars:value, remixed:true};
    }
    if (action === 'greeting' && Object.hasOwn(greetings,value)) return {...c, greeting:value};
    if (action === 'credit' && c.remixed && c.greeting && value === 'together') return {...c, step:3};
  }
  if (c.step === 3 && action === 'again') return freshCard();
  return c;
}
