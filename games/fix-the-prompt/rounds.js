// The photos are prepared examples, so every path works without a model or a login.
export const prompts = {
  cozy: 'Edit my living room photo. Keep the camera angle, walls, windows, ceiling, floor and sofa exactly as shown. Add only movable decor: a woven rug, leafy plants, rust and teal pillows, a knit throw and a small side table with a warm lamp. Let soft afternoon light enter through the existing window. Make it look like a real photo.',
  movie: 'Edit my photo for movie night. Change only the lighting and time of day. Show deep blue evening light outside the existing window and leave the table lamp glowing warm amber. Keep all furniture, decorations, walls, windows and the camera angle in place. Keep the room clearly visible. Do not add a TV, furniture or new lights.'
};

export const rounds = [
  {
    title: 'Spot it',
    speech: 'Billy rents this room. He asked AI for “cozy.” Slide to compare. I spotted a change he can’t take with him!',
    question: 'Which edit goes beyond decor?',
    hint: 'The rug and plants can move with me. Check the walls on both sides.',
    options: [
      {id:'plant', label:'It added leafy plants.', note:'I can take those with me when I move. Look for something built into the room.'},
      {id:'window', label:'It moved the windows.', yes:true},
      {id:'rug', label:'It put down a woven rug.', note:'A rug rolls right up. Look a little higher. What would need construction?'}
    ],
    win: 'You caught it!',
    why: 'One window on the right became a whole wall of windows on the left. I asked for cozy and got a renovation!',
    lesson: 'A prompt tells AI what to do. Mine left too much open. Let’s tell it what has to stay.',
    next: 'Fix the prompt'
  },
  {
    title: 'Fix it',
    speech: 'I’ll ask for plants, a woven rug and a warm lamp. Help me keep the rest of my rental intact.',
    question: 'Which line should we add?',
    hint: 'A style describes a look. A constraint puts a limit on what AI can change.',
    options: [
      {id:'style', label:'“Keep the cozy style and make it look realistic.”',note:'Realistic rooms can still have different windows. Name the parts that must stay.'},
      {id:'sofa', label:'“Keep the sofa and redesign the room around it.”',note:'That protects the sofa. The walls and windows are still up for grabs.'},
      {id:'layout', label:'“Keep the camera angle, walls, windows and sofa as they are.”',yes:true}
    ],
    win: 'Same room, cozier feel.',
    why: 'There’s my window! The gray sofa stayed put, too. Slide across to check the new edit.',
    lesson: 'You gave the AI a constraint. That’s a limit on what it can change. Always compare the result with the original.',
    next: 'Try a remix'
  },
  {
    title:'Remix',
    speech:'It’s movie night. I want a dimmer room with the lamp glowing. Everything else stays put.',
    question:'Build my movie-night prompt.',
    hint:'Choose a lighting change, then lock the objects in place.',
    groups:[
      {name:'Change', options:[
        {id:'light',label:'Dim the daylight. Keep the lamp on.',yes:true},
        {id:'theater',label:'Turn this into a home theater.',note:'“Home theater” could add a screen and new seats. Ask only for a lighting change.'}
      ]},
      {name:'Keep', options:[
        {id:'mood', label:'Keep the cozy style.',note:'The style could stay cozy even if the furniture moves. Say exactly what to keep in place.'},
        {id:'objects',label:'Keep every object in place.',yes:true}
      ]}
    ]
  }
];

export function checkRemix(picks) {
  const groups=rounds[2].groups;
  const selected=groups.map((group,i)=>group.options.find(x=>x.id===picks[i]));
  const firstMiss=selected.findIndex(x=>x && !x.yes);
  return {ready:selected.every(Boolean), wrong:firstMiss, note:selected[firstMiss]?.note};
}

// Rotate the choices on a replay without changing which wording earns the point.
export function order(options, turn) {
  const cut=turn%options.length;
  return options.slice(cut).concat(options.slice(0,cut));
}
