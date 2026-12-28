// Each finale ends with a conversation at the table. The last question has no score.
function finale(title, source, ask, choices, answer, why, talk) {
  return { title, source, ask, choices, answer, why, talk };
}

export const finales = [
  finale('The cookie caper',
    'The last cookie is gone. A kitchen camera shows Kip beside the empty plate. An AI caption says “Kip ate the last cookie.”',
    'What can the picture actually prove?',
    ['Kip ate it.', 'Kip stood by an empty plate.', 'Kip arrived first.'], 1,
    'A single frame shows who was there at that moment. It leaves out what happened to the cookie.',
    'Invent two different stories that would end with the very same picture.'),
  finale('A very convincing voice',
    'A voice message sounds like Billy. He asks for a gift card code right away and says to keep it secret.',
    'How could you safely check who sent it?',
    ['Ask for another recording.', 'Send a small code first.', 'Ask a trusted adult to call Billy on a saved number.'], 2,
    'A voice can be copied. A separate call using a number you already trust lets you check the request before sharing anything.',
    'Who could you ask for help if you could not reach Billy?'),
  finale('The robot’s tidy room',
    'Lumi’s cleaning robot earns one point each time it puts a toy in the box. It keeps taking the same bear out and putting it back.',
    'Which rule rewards a tidy room?',
    ['Count distinct toys in the box at the end.', 'Give double points for the bear.', 'Count every trip to the box.'], 0,
    'A final count rewards leaving toys in the box. Moving one bear a hundred times still counts as one toy.',
    'What could go wrong if the robot earned points for hiding every object it saw?'),
  finale('Vega’s disappearing door',
    'Vega asks an image editor to turn a bedroom into a spaceship. She loves the stars, but the door has vanished.',
    'Which request most clearly protects the layout?',
    ['Make it more realistic.', 'Keep every door and window in place. Change only the wallpaper.', 'Add more stars everywhere.'], 1,
    'Naming what must stay fixed makes the result easier to check. Vega should still compare the two pictures.',
    'Pick a room. What would you change, and what must stay exactly where it is?'),
  finale('The mystery menu',
    'Kaia asks a chatbot for a nut-free dessert. It suggests a cake. Her friend has a serious nut allergy.',
    'What should the family do before serving it?',
    ['Trust the recipe title.', 'Taste a crumb to check.', 'Ask a responsible adult to verify ingredients and cross-contact risks.'], 2,
    'A chatbot cannot inspect the actual ingredients or kitchen. If the adults cannot confirm the cake is safe, skip it.',
    'What could you plan together that does not involve food?'),
  finale('The backyard superstar',
    'An app learned bird names from sunny daytime photos. It gets every practice photo right. Kip wants it to identify birds at dusk.',
    'What is the best test?',
    ['Try new dusk photos with known bird names.', 'Show it the same sunny pictures again.', 'Count how fast it answers.'], 0,
    'New dusk photos test the conditions Kip cares about. Known names let him check what the app got right.',
    'What else might change between a practice photo and your backyard?'),
  finale('An invitation for everyone',
    'A party invitation includes a home address and phone number. Billy wants an AI writing tool to make the invitation rhyme.',
    'What could Billy do first to keep the details private?',
    ['Paste a photo of the invitation.', 'Use made-up details and fill in the real ones offline.', 'Type the address in capital letters.'], 1,
    'An image can still contain readable personal details. A pretend address gives the tool something to rhyme without sharing the real one.',
    'Make up a funny address for a party on the moon.'),
  finale('The endless puppy parade',
    'Lumi watches three puppy videos to help a friend. Soon her feed is full of puppies. An AI summary says puppies are her favorite animal.',
    'What did the app actually observe?',
    ['She watched puppy videos.', 'She prefers puppies to every animal.', 'She has a puppy at home.'], 0,
    'Viewing behavior is a clue. It does not tell the app why Lumi watched.',
    'Think of one thing you might watch even though you dislike it.'),
  finale('A race against the rain',
    'A cropped screenshot says “90% chance of rain.” An assistant says to cancel today’s picnic. The date and town are missing.',
    'What would help most?',
    ['A larger rain icon.', 'More people forwarding it.', 'A current local forecast for the picnic time.'], 2,
    'The number might be accurate for a different place or day. Check the location, date and time together.',
    'What is your family’s backup plan if it does rain?'),
  finale('The pancake machine',
    'A recipe makes four pancakes with one cup of flour. An AI scales it to twelve pancakes and lists two cups of flour.',
    'How much flour keeps the same ratio?',
    ['Two cups', 'Three cups', 'Four cups'], 1,
    'Twelve is three batches of four. Each batch needs one cup, so three batches need three cups.',
    'If each batch needed two eggs, how many would you use?'),
  finale('The secret treasure map',
    'A drawing app asks Vega to upload a school photo to make a treasure map. Other kids and their name tags are visible.',
    'Which input keeps everyone’s details out of the app?',
    ['A made-up island sketch', 'The original photo without a caption', 'The same photo with a color filter'], 0,
    'Even a filtered picture can show faces and names. A fictional island does not need anyone’s real information.',
    'Name a landmark for your island and invent a clue to find it.'),
  finale('The invisible review',
    'An AI shopping helper calls a game “a hit with everyone.” It quotes two five-star reviews selected by the seller.',
    'Which detail would most improve the comparison?',
    ['The box color', 'How many times the ad ran', 'How ratings are spread across all reviews'], 2,
    'A seller can choose two glowing comments even when most players disagree. The full distribution gives more context.',
    'What might make a game great for one family and frustrating for another?'),
  finale('A book that might not exist',
    'Kip gets a perfect-looking book title, author and page number from a chatbot for a school project.',
    'How should he check the quote?',
    ['Ask for a fancier citation.', 'Find the book in a library and read the passage.', 'Ask the same chatbot twice.'], 1,
    'A convincing citation can be invented. Finding the original passage lets Kip check the words and what they mean.',
    'What would you do if you found the book but the quote was missing?'),
  finale('The midnight update',
    'An AI travel plan says the museum is open on Monday. The museum’s own dated notice says it will be closed that Monday for repairs.',
    'Which source should guide the trip?',
    ['The museum’s notice for that date', 'A review from last summer', 'The plan with the nicest pictures'], 0,
    'The museum controls its opening hours. Its specific closure notice overrides a general schedule.',
    'How would you double-check before a long drive?'),
  finale('The great blanket test',
    'Billy tests two smart blankets. He uses one indoors and one outside on a cold night. An app names the indoor blanket the warmer one.',
    'What change would make this a fairer test?',
    ['Buy a third blanket.', 'Only test the winner again.', 'Use the same room, settings and time for both.'], 2,
    'The room could explain the difference. Keeping conditions the same makes it easier to compare the blankets.',
    'Design a fair test to find out which cup keeps a drink cool longer.'),
  finale('Three bots and a rumor',
    'Three AI assistants say a dragon statue is coming to the park. They all cite the same neighborhood joke post.',
    'How many independent sources do they cite?',
    ['Three', 'One', 'Six'], 1,
    'Three retellings trace back to one joke. Look for a real announcement from the people who run the park.',
    'What would you ask the park staff before telling your friends?'),
];

const WEEK = 7 * 86400000;
const anchor = Date.UTC(2026, 11, 28);
const pick = (list, i) => list[((i % list.length) + list.length) % list.length];

export function schedule(now) {
  // Work on calendar dates so a daylight saving change never shifts a turn.
  const date = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const number = Math.floor((date - anchor) / WEEK);
  const start = anchor + number * WEEK;
  return { number, start, next: start + WEEK, finale: pick(finales, number), upcoming: pick(finales, number + 1) };
}

export function rounds(pack, week) {
  const photos = [...pack.challenges, ...pack.additional_photos].filter(c => c.type === 'real_or_ai');
  const claims = pack.challenges.filter(c => c.type === 'hallucination_hunter');
  // Offset these draws from the launch week's daily puzzles.
  const pair = pick(photos, week.number + 10);
  const images = [pair.assets.photo_a, pair.assets.photo_b];
  const ai = images.findIndex(img => img.is_ai);
  const claim = pick(claims, week.number + 39);
  return [
    {
      title: pair.title, ask: pair.prompt_question, choices: ['Photo A', 'Photo B'], images, answer: ai,
      why: 'We generated ' + (ai ? 'B' : 'A') + ' with ChatGPT and cropped ' + (ai ? 'A' : 'B') +
        ' from a real photograph. A visual clue alone can be misleading.',
      credit: pair.source, talk: 'Which detail swayed your vote? Compare it with the original photo.',
    },
    {
      title: claim.title, source: claim.scenario, ask: claim.prompt_question,
      choices: claim.statements, answer: claim.hallucination_index, why: claim.explanation,
      talk: 'How would you rewrite the false claim to make it true?',
    },
    week.finale,
  ];
}

// Only keep totals by choice. The handoff screen never receives the last pick.
export function startGame(cards, players) {
  if (!Number.isInteger(players) || players < 2 || players > 6) throw new RangeError('Choose 2 to 6 players');
  return { cards, players, index: 0, phase: 'vote', turn: 1, counts: cards[0].choices.map(() => 0), scores: [] };
}

export function advance(game, action, choice) {
  const { cards, players, index, phase, turn, counts, scores } = game;
  if (phase !== action) return game;
  if (phase === 'vote') {
    if (!Number.isInteger(choice) || choice < 0 || choice >= counts.length) return game;
    const votes = counts.slice();
    votes[choice]++;
    return { ...game, counts: votes, phase: turn < players ? 'pass' : 'gather' };
  }
  if (phase === 'pass') return { ...game, phase: 'vote', turn: turn + 1 };
  if (phase === 'gather') return { ...game, phase: 'reveal', scores: [...scores, counts[cards[index].answer]] };
  if (phase === 'reveal') {
    const next = cards[index + 1];
    return next ? { ...game, index:index+1, phase:'vote', turn:1, counts:next.choices.map(() => 0) }
      : { ...game, phase:'recap' };
  }
  return game;
}
