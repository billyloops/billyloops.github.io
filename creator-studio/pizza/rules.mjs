// Both the preview and each playtest use the same route and scoring rules.
export function course(count) {
  const heights = {3:[168,141,159], 4:[173,150,133,158], 5:[171,146,164,133,158]}[count];
  const gap = {3:42, 4:31, 5:23}[count];
  const width = (400 - (count - 1) * gap) / count;
  return heights.map((y,i) => {
    const x = Math.round(i * (width + gap));
    const w = Math.round(i * (width + gap) + width) - x;
    return {x, y, w, cx:x + Math.floor(w/2) - 3};
  });
}

export function score({delivered, fast, fixed, points, bonus}) {
  // The all-important single condition players change in the last round.
  const qualifies = fast && (!fixed || delivered);
  return (delivered ? points : 0) + (qualifies ? bonus : 0);
}

export function canJump(position, misses, assisted) {
  return assisted || misses >= 2 || (position >= 0.24 && position <= 0.76);
}

export function makePrompt({count,points,bonus}) {
  return [
    'Build a mobile platform game called Rooftop Pizza Run. A robot has to deliver a pizza across '+count+' rooftops at sunset.',
    'Let the player tap to jump when the marker is in the target zone. Offer a no-timing mode and a retry on the same roof after a miss.',
    'Award '+points+' points for a successful pizza delivery. Add a turbo mode. Award '+bonus+' extra points only if the bot arrives fast AND delivers the pizza.',
    'Test all three outcomes. A dropped pizza earns 0 points even in turbo mode. A regular delivery earns '+points+'. A fast delivery earns '+(points+bonus)+'.'
  ].join('\n\n');
}
