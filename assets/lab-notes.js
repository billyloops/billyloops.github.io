const fieldNotes = {
  llm: {
    title: 'LLM notes',
    running: 'The demo splits text into tokens. Each attention head highlights different connections between them. The colored lines follow hand-built rules. The word predictions come from a small collection of local examples.',
    surprise: 'Turning up Temperature gives less likely words a real chance. Compare endings uses the same prompt twice. Both paths use the same random draws at 0.2 and 1.4. Sometimes they match.',
    tryIt: 'Choose the terminal prompt, tap “it” on the canvas, and turn on RGB Prism to see Context, Grammar, and Meaning pull in three directions at once. Then choose Compare endings.'
  },
  arm: {
    title: 'Arm IK notes',
    running: 'The arm starts at the point you want the claw to reach and works backward, finding an angle for each of its four joints as you move.',
    surprise: 'The target can jump past the base in an instant. Bend limits and a slower turn keep the elbow from snapping around after it.',
    tryIt: 'Place an obstacle between a cube and the base. Reach for the same cube from two different sides.'
  },
  swarm: {
    title: 'Swarm notes',
    running: 'All 52 bots keep a little space, match nearby bots and pull toward the beacon. Each one steers for itself. The flock has no leader.',
    surprise: 'A small nudge to Separation can break a tidy stream into a jumble. Watch the gap between neighbors as you move the slider.',
    tryIt: 'Turn on Auto Roam. Draw two walls that narrow into a funnel, then watch what happens at its mouth.'
  },
  evolve: {
    title: 'Evolve notes',
    running: 'Each of the 28 rovers reads five distances with LiDAR. Its tiny 5 → 6 → 2 network weighs those readings in six hidden neurons to set steering and throttle.',
    surprise: 'The first rovers often crash at the first turn. The best two keep their settings. Their descendants try variations, and sometimes a tiny change gets them around the bend.',
    tryIt: 'Set the speed to 8× and drop a pylon on the racing line. Watch the five rays on the leading rover as it comes around.'
  },
  slam: {
    title: 'SLAM notes',
    running: 'The room starts dark. Each sweep of 56 LiDAR rays marks open floor and walls on a grid. A pathfinding algorithm called A* guides the rover to the next unexplored edge.',
    surprise: 'Planning as if each wall were a little thicker gives the wheels room. Watch how the rover clears the inside edge of a tight corner.',
    tryIt: 'Tap mapped floor to send the rover there. Draw a wall across the dotted path and watch the route change when a ray finds it.'
  }
};

export function initLabNotes(dialog) {
  const find = id => dialog.querySelector('#' + id);
  const toggle = find('labNotesToggle'), drawer = find('labNotes'), title = find('labNotesTitle');
  const running = find('labRunningNote'), surprise = find('labSurpriseNote'), tryIt = find('labTryNote');

  function select(mode) {
    const note = fieldNotes[mode];
    title.textContent = note.title;
    running.textContent = note.running;
    surprise.textContent = note.surprise;
    tryIt.textContent = note.tryIt;
    drawer.scrollTop = 0;
  }
  function close() {
    drawer.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  }
  function dismiss() {
    if (drawer.hidden) return false;
    close();
    toggle.focus({preventScroll: true});
    return true;
  }

  toggle.addEventListener('click', () => {
    if (dismiss()) return;
    drawer.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    title.focus({preventScroll: true});
  });
  find('labNotesClose').addEventListener('click', dismiss);

  // Light-dismiss when clicking anywhere outside the Notes drawer inside the Lab modal
  dialog.addEventListener('pointerdown', e => {
    if (drawer.hidden) return;
    if (e.target instanceof Node && !drawer.contains(e.target) && !toggle.contains(e.target)) {
      close();
    }
  });

  return {select, close, dismiss};
}
