// Short, fictional cases written specifically for the return visit. The skill
// label is feedback, never a clue shown before the first choice.
const skills = {
  dates: ['Checking photo dates',
    ['A post says a mural was painted today. A newspaper printed the same photo last spring. What do you know?',
     'The mural was already there last spring.', 'The mural was painted last spring.', 'The photo must be AI art.',
     'What had to be there before the paper went to print?', 'The earlier photo rules out today. It cannot pinpoint the day the artist painted the mural.'],
    ['A photo first appears in your search on Friday. Does that prove the photographer took it on Friday?',
     'No. It could be an older photo.', 'Yes. The first search result dates it.', 'Yes, if the post is popular.',
     'Could someone post a picture from an old album?', 'A posting date tells you when a copy was available. The camera could have captured it much earlier.'],
    ['A post claims to show last night’s storm. Which discovery would rule that out?',
     'The same image in a book from 2019.', 'A different storm photo from 2019.', 'A weather warning from last night.',
     'Look for a date attached to this exact picture.', 'A picture already in print in 2019 cannot show last night’s storm.'],
    ['A festival poster from May shows a crowd. The exact photo turns up in a July recap. What can the photo prove about July attendance?',
     'Nothing. The photo predates July.', 'The July festival sold out.', 'The July festival was canceled.',
     'When was this crowd photo already available?', 'The crowd was photographed by May. July attendance needs separate evidence.']],
  places: ['Verifying locations',
    ['A post puts a parade in your town. Which clue best checks the location?',
     'Match street signs and buildings to a local map.', 'Check the poster’s hometown.', 'Read the language on the floats.',
     'Which details stay put after the parade leaves?', 'Street names and the layout of nearby buildings can be checked independently. People and floats travel.'],
    ['A travel blog labels a beach “North Bay.” How could you check the label?',
     'Compare the headland and pier with aerial views.', 'Check how many people liked the blog.', 'See whether the sky looks warm.',
     'Look for features that would also be visible from above.', 'The shape of the coast and the position of the pier can help distinguish similar beaches.'],
    ['A video claims to show a bridge in Paris. What would give the strongest support?',
     'A match for the bridge and nearby streets on a map.', 'French music in the video.', 'A Paris hashtag.',
     'Which clue can you verify outside the post?', 'A match for several fixed features gives stronger evidence than a soundtrack or a label.'],
    ['Two towns have a Central Park. How could you tell which one is in a photo?',
     'Match the park gates and skyline with local photos.', 'Read the words “Central Park” again.', 'Count the trees in the foreground.',
     'What else would look different in the two towns?', 'Several landmarks together can narrow down a name that fits both places.']],
  schedules: ['Reading schedules',
    ['The rink closes at 5. The rental desk closes at 4. What can you do at 4:30 with your own skates?',
     'Skate until 5.', 'Rent skates until 5.', 'Neither. Both closed at 4.',
     'Which closing time applies to the ice?', 'The desk closes first. The rink is open for another hour.'],
    ['The 9 am train stops at Pine. The 9:15 express skips Pine. Which train serves Pine?',
     'The 9 am train.', 'The 9:15 express.', 'Both trains.',
     'Check the stop list for each departure.', 'Only the earlier train lists Pine as a stop.']],
  tests: ['Testing a claim',
    ['An ad says a lamp helps herbs grow. Which test best isolates the lamp’s effect?',
     'Use similar herbs and equal care, changing only the lamp.', 'Give the lit herbs more water too.', 'Try a lamp on a single plant.',
     'What else could explain a difference in growth?', 'Keeping care the same makes it easier to tell what the light changed.'],
    ['A brand says its lid keeps soup hot. Which comparison is fairest?',
     'Identical bowls of equally hot soup, one with the lid.', 'A large covered bowl and a small open cup.', 'One hot soup and one cold soup.',
     'What else could change the cooling rate?', 'With the same bowl, amount, starting temperature and wait, the lid is the difference.']],
  conditions: ['Testing in real conditions',
    ['A speech app claims it works outdoors. Which test best checks that claim?',
     'New recordings in outdoor conditions.', 'Its training clips in a studio.', 'A screenshot of its ratings.',
     'Where will people actually use it?', 'Fresh recordings with outdoor sounds test the conditions in the claim.'],
    ['A camera works indoors. How could you test the claim that it works at night outside?',
     'Try new scenes outdoors after dark.', 'Show its best indoor photo.', 'Count its settings.',
     'Where and when is it supposed to work?', 'A new sample in the promised conditions tests that specific claim.']],
  percentages: ['Checking percentages',
    ['A price rises from $40 to $50. What is the percentage increase?',
     '25%.', '20%.', '10%.',
     'Compare the $10 change with the starting price.', 'Ten divided by forty is one quarter, or 25%.'],
    ['Attendance jumps from 20 to 30. How large is the increase as a percentage?',
     '50%.', '10%.', '30%.',
     'What fraction of the starting crowd are the ten extra people?', 'Ten is half the original twenty, so attendance rose 50%.']],
  discounts: ['Checking successive discounts',
    ['A $100 bike is marked down 20%, then another 10% off the sale price. What do you pay?',
     '$72.', '$70.', '$80.',
     'Which price is on the tag after the first discount?', 'The first cut leaves $80. The second saves $8 more, leaving $72.'],
    ['A $60 coat is half off. A coupon takes 10% off the sale price. How much does the coupon save?',
     '$3.', '$6.', '$30.',
     'What price does the coupon apply to?', 'The coat is down to $30. Ten percent of that is $3.']],
  steps: ['Following changes',
    ['A lift starts on floor 3, goes up 5 floors and down 2. Where does it stop?',
     'Floor 6.', 'Floor 8.', 'Floor 10.',
     'Start at 3 and track both moves.', 'The lift reaches 8, then goes down two floors to 6.'],
    ['A rover goes 7 meters east and 4 meters west. Where is it relative to the start?',
     '3 meters east.', '11 meters east.', '4 meters west.',
     'Does the second move add to the first or undo part of it?', 'Going west retraces four of the seven meters, leaving three to the east.']],
  times: ['Adjusting a timetable',
    ['A 2:45 start is delayed 30 minutes, then moved 5 minutes earlier. When does it start?',
     '3:10.', '3:15.', '2:50.',
     'Work out the delayed time before moving it back.', 'Thirty minutes takes you to 3:15. Five minutes earlier is 3:10.'],
    ['A 9:50 bus is running 25 minutes late. When should it arrive?',
     '10:15.', '9:25.', '10:25.',
     'How many minutes take you to the next hour?', 'Ten minutes takes you to 10. The remaining fifteen take you to 10:15.']],
  samples: ['Checking a majority',
    ['Of 80 votes, the leading design got 39. Did it win more than half?',
     'No. It needed at least 41.', 'Yes. It came first.', 'Yes. It needed 39.',
     'How many votes make exactly half?', 'Half of 80 is 40. Leading the vote can still leave a design short of a majority.'],
    ['With 31 votes cast, how many are needed for a majority?',
     '16.', '15.', '11.',
     'Find the first whole number above half.', 'Half of 31 is 15½. A majority needs 16 votes.']],
  respondents: ['Checking who answered',
    ['Nine of ten runners surveyed at a race like trail shoes. Who does that 90% describe?',
     'The ten runners surveyed.', 'Everyone in the race.', 'All local residents.',
     'Who actually answered the question?', 'The percentage describes the respondents. Other runners may have different preferences.'],
    ['Of 300 members, 50 replied and 40 preferred chess. Which group is 80% in favor?',
     'The 50 who replied.', 'All 300 members.', 'Everyone in town.',
     'Which number did you divide 40 by?', 'Forty out of fifty is 80%. The other 250 members gave no answer.']],
  access: ['Checking data access',
    ['A café app knows your town. How can you check whether it can read your precise location?',
     'Review its location permissions.', 'Check its star rating.', 'Look for a map icon.',
     'Which setting gives the app permission to use your device’s location?', 'The permission settings show whether precise location access is allowed. A town alone could come from a postal code.'],
    ['You switch off Wi-Fi. Could a phone app still send a new message?',
     'Yes, if it can use mobile data.', 'No, Wi-Fi is the only connection.', 'Only if the screen is bright.',
     'What other network can a phone use?', 'Mobile data can carry messages even with Wi-Fi off, if the app has access.']],
  context: ['Reading the right version',
    ['A poster says Gate A. A later official correction says Gate C. Which gate belongs in a current summary?',
     'Gate C.', 'Gate A.', 'Both gates.',
     'Which notice updates the other?', 'The correction replaces the original gate.'],
    ['An invitation says noon. A later correction from the host says 1 pm. What start time should you share?',
     '1 pm.', 'Noon.', '12:30.',
     'Which message replaces the other?', 'The host explicitly updated the time to 1 pm.']],
  legends: ['Using the right key',
    ['A blue square means “parking” on one guide. On today’s guide it means “water.” What does it mark today?',
     'Water.', 'Parking.', 'Both.',
     'Which key belongs to the guide you are using?', 'Symbols can change meaning across guides. Use the key for this one.'],
    ['On a trail map a star means a lookout. On the bus map it means a transfer. What is a star on the bus map?',
     'A transfer.', 'A lookout.', 'A hiking route.',
     'Which map are you using now?', 'Read a symbol using the key on that map.']],
  sources: ['Finding direct evidence',
    ['A blog says a speaker promised free tickets. Which source best checks the exact words?',
     'The full recording of the talk.', 'A fan’s headline.', 'A poll about the speaker.',
     'Where can you hear the speaker in context?', 'A complete recording lets you check both the words and any conditions.'],
    ['Which source best checks who scored the first goal of a game?',
     'The official play-by-play record.', 'A team photo.', 'The season standings.',
     'Where would individual goals be recorded in order?', 'A play-by-play record can identify both the scorer and the order.']],
  visuals: ['Recognizing the limits of a picture',
    ['An illustration shows a bird with bright feathers. Which source could explain what gives them their color?',
     'A study of the feathers.', 'A brighter copy of the drawing.', 'The artist’s favorite color.',
     'What evidence would explain how the color forms?', 'A study can examine pigments and feather structure. A drawing shows appearance alone.'],
    ['A photo shows a wilted plant. Does that alone prove it needed water?',
     'No. Check the soil and growing conditions.', 'Yes. Only dry soil causes wilting.', 'Yes, if the image is sharp.',
     'Could different conditions produce the same appearance?', 'The picture shows wilting. Understanding what caused it takes more evidence.']],
  projection: ['Checking predictions',
    ['A tap pours 3 liters in a minute. What must hold for it to pour 12 liters in four minutes?',
     'The same average flow continues.', 'The bucket is blue.', 'The water is cold.',
     'What part of the measurement could change over time?', 'The estimate multiplies 3 by 4. A slower flow would change the total.'],
    ['A runner covers 2 km in ten minutes. Is 6 km after 30 minutes guaranteed?',
     'No. The pace could change.', 'Yes. Tripling time guarantees triple distance.', 'Yes, on any route.',
     'What if the runner stops for water?', 'Tripling the distance assumes the same average pace.']],
  cause: ['Checking cause and effect',
    ['Umbrella sales and taxi rides rise together. What could explain both?',
     'More rainy days.', 'Umbrellas must cause taxi rides.', 'Taxis must cause umbrella sales.',
     'What could make both useful on the same day?', 'Rain can raise demand for both. A pattern alone cannot establish cause.'],
    ['Sunscreen sales and ice cream sales rise together. What might explain both?',
     'More sunny days.', 'Sunscreen must cause hunger.', 'Ice cream must cause sunburn.',
     'What might bring people outdoors?', 'Sunny days can increase demand for both. The sales pattern alone cannot prove one caused the other.']],
  limits: ['Checking conditions',
    ['A museum offers free entry on Mondays in June. Is a July Monday covered by that offer?',
     'No. The offer specifies June.', 'Yes. All Mondays qualify.', 'Only the first July Monday.',
     'Which month is named in the offer?', 'A July visit needs a separate offer.'],
    ['A ticket says “valid only on weekdays.” Can you use it on Saturday?',
     'No. Saturday is outside the offer.', 'Yes, every day.', 'Only before noon.',
     'Which days are weekdays?', 'Saturday falls on the weekend. The ticket covers Monday through Friday.']],
  endpoints: ['Reading the boundary',
    ['A class accepts children aged 8 through 11, inclusive. Can an 11-year-old join?',
     'Yes. Both endpoints count.', 'No. The limit is 10.', 'Only with a younger sibling.',
     'What does “inclusive” mean for the final age?', 'The stated range includes both 8 and 11.'],
    ['A bag can weigh at most 10 kg. Does exactly 10 kg meet the rule?',
     'Yes. The limit includes 10 kg.', 'No. It must be below 10 kg.', 'Only if the bag is small.',
     'Does “at most” allow equality?', 'At most means less than or equal to the stated limit.']],
  scale: ['Checking scale',
    ['A square tile doubles in width and height. How much area does it cover now?',
     'Four times as much.', 'Twice as much.', 'Eight times as much.',
     'How many original tiles fit across and down?', 'Two tiles across by two down makes four.'],
    ['A rectangle doubles in width and triples in height. What happens to its area?',
     'It grows sixfold.', 'It grows fivefold.', 'It grows threefold.',
     'Area uses both dimensions. How do you combine them?', 'Multiply the scale factors. Twice the width times triple the height gives six times the area.']],
  ratios: ['Scaling a recipe',
    ['A batch makes 8 rolls. How much flour do you need for 12 rolls of the same size?',
     '1½ times the flour.', 'Twice the flour.', '⅔ of the flour.',
     'Compare the new batch size with the original.', 'Twelve divided by eight is 1½. Scale every ingredient by that factor.'],
    ['A soup uses 4 cups of broth for 6 bowls. How much for 9 equal bowls?',
     '6 cups.', '7 cups.', '9 cups.',
     'How many extra bowls make half a batch?', 'Multiply four cups by 1½ to get six cups.']],
  independent: ['Finding independent evidence',
    ['Three sites repeat a seller’s battery claim. Which adds independent evidence?',
     'A separate lab runs its own battery test.', 'A fourth site copies the claim.', 'The seller repeats it in a video.',
     'Who has gathered fresh measurements?', 'The lab produced new data. The other accounts share a single source.'],
    ['Two reviews quote the same survey. How many separate surveys support the claim?',
     'One.', 'Two.', 'Three.',
     'Follow each review back to the data.', 'Both reviews lead to the same survey, so they share one source.']],
  selection: ['Spotting a biased sample',
    ['A hotel shows only five-star comments. How could you check typical experiences?',
     'Read reviews across all ratings.', 'Count words in the top reviews.', 'Read the longest five-star comment.',
     'Which guests have been left out?', 'Including lower ratings gives a broader view of guests’ experiences.'],
    ['A coach shows only a player’s goals. What would help estimate how often shots succeed?',
     'Count all shots, including misses.', 'Replay the best goal.', 'Count the cheers.',
     'Which attempts are missing from the highlights?', 'A success rate needs every attempt in the total.']],
  totals: ['Checking totals',
    ['Three tickets cost $6 each plus a $2 fee per booking. What does one booking for three cost?',
     '$20.', '$24.', '$18.',
     'How many times is the booking fee charged?', 'Three tickets cost $18. Add the single $2 fee to get $20.'],
    ['Five $3 books ship in one parcel. Postage is $4 per parcel. What is the total?',
     '$19.', '$35.', '$15.',
     'How many parcels need postage?', 'The books cost $15. Add $4 once for the single parcel.']],
  groups: ['Counting equal groups',
    ['Two shelves each hold four boxes of six pencils. How many pencils are there?',
     '48.', '24.', '12.',
     'How many pencils are on just one shelf?', 'Four boxes of six make 24 pencils per shelf. Two shelves hold 48.'],
    ['Four trays each hold two rows of five buns. How many buns?',
     '40.', '20.', '10.',
     'How many buns are on a full tray?', 'Two rows of five make ten buns. Four trays hold forty.']],
  units: ['Checking what was counted',
    ['A counter records 80 door openings. Does that mean 80 different visitors?',
     'No. Someone could enter twice.', 'Yes. Each opening identifies a visitor.', 'Yes, if the door is automatic.',
     'What does the sensor actually detect?', 'The counter measures openings. It cannot distinguish returning visitors.'],
    ['A library reports 300 loans. Can you tell how many different readers borrowed books?',
     'No. One reader can borrow several.', 'Exactly 300.', 'At least 300.',
     'Can the same reader appear in more than one loan?', 'Loans and individual readers are different counts.']],
  wording: ['Keeping the original meaning',
    ['“We may add an evening show.” Which headline fits?',
     'Evening show possible.', 'Evening show confirmed.', 'Evening show canceled.',
     'Is “may” a promise?', 'The organizer is considering a show. There is no definite decision yet.'],
    ['A report says “the path might reopen Friday.” What is safe to share?',
     'Friday is a possibility.', 'Friday is guaranteed.', 'Friday is ruled out.',
     'How certain is “might”?', 'Might leaves open the possibility of a different date.']],
  exceptions: ['Checking the fine print',
    ['A pass covers bus rides but excludes trains. Which summary is accurate?',
     'Bus rides are covered. Trains cost extra.', 'All travel is included.', 'Only trains are covered.',
     'Which part of the sentence limits the pass?', 'The exception matters. The bus pass does not cover a train ride.'],
    ['A rental includes a bike and lock but excludes a helmet. What must you arrange separately?',
     'A helmet.', 'A lock.', 'A bike.',
     'Which item comes after the exception?', 'The helmet is the one item outside the rental.']],
  missing: ['Noticing missing information',
    ['A menu lists prices but no serving sizes. Which meal weighs the most?',
     'The menu doesn’t say.', 'The most expensive one.', 'The first one listed.',
     'Which measurement would you need?', 'Price and position on the menu cannot tell you a meal’s weight.'],
    ['A chart lists bus stops but no times. Can you tell when the last bus leaves?',
     'No. You need the timetable.', 'Yes. It leaves at midnight.', 'Yes. It leaves after dinner.',
     'Does the list contain a departure time?', 'A list of places gives the route. Departure times need a schedule.']],
};

// Photo prompts carry their own skill. Keep the legacy cat mapping for older packs.
const topics = new Map(Object.entries({
  'library-box':'schedules', 'show-times':'schedules', '2026-12-29':'tests',
  '2026-12-31':'discounts', 'robot-reset':'steps', '2027-01-02':'times',
  'recycling-club':'samples', '2026-12-30':'access', 'caption-correction':'context',
  '2027-01-01':'visuals', 'battery-points':'projection', 'snow-photo':'dates',
  'rain-stats':'cause', 'robot-notice':'limits', 'poster-size':'scale',
  'missing-voters':'respondents', 'pickup-code':'endpoints', 'one-source':'independent',
  'review-filter':'selection', 'order-fee':'totals', 'wildlife-camera':'units',
  'conditional-quote':'wording', 'stacked-boxes':'groups', 'winning-model':'conditions',
  'city-map':'legends', 'cropped-chart':'percentages', 'recipe-yield':'ratios',
  'lost-bot':'missing', 'lost-footnote':'exceptions', '2027-01-03':'sources', cat:'dates',
}));

export const FOLLOW_KEY = 'billyloops.follow-ups.v1';

export function skillFor(source) {
  return topics.get(source.id) || source.skill;
}

export function skillLabel(skill) {
  return Object.hasOwn(skills, skill) ? skills[skill][0] : '';
}

export function followUpCase({skill, slot}) {
  const [label, ...cases] = skills[skill];
  const [question, correct, wrong, extra, reasonHint, reason] = cases[slot];
  return {
    id: skill + slot, label, evidence:[question, correct, wrong, reason],
    evidence_distractor:extra, evidence_hint:reasonHint,
  };
}

// One dated entry per skill. Completed entries rotate the examples and enforce
// the daily limit. Use calendar day numbers so DST never shortens the wait.
export function followUps(storage, date) {
  const day = Date.parse(date) / 86400000;
  function read() {
    try {
      const entries = JSON.parse(storage.getItem(FOLLOW_KEY) || '[]');
      if (!Array.isArray(entries)) return [];
      const valid = [];
      for (const item of entries) {
        if (!item || typeof item.skill !== 'string' || !Object.hasOwn(skills, item.skill) ||
            !Number.isInteger(item.day) || item.day > day || item.day <= day - 30 ||
            !Number.isInteger(item.slot) || item.slot < 0 || item.slot >= skills[item.skill].length - 1 ||
            typeof item.done !== 'boolean' || valid.some(v => v.skill === item.skill)) continue;
        const {skill, day:when, slot, done} = item;
        const entry = {skill, day:when, slot, done};
        if (!done && item.hinted === true) entry.hinted = true;
        valid.push(entry);
      }
      return valid;
    } catch { return []; }
  }
  function write(entries) {
    try {
      if (entries.length) storage.setItem(FOLLOW_KEY, JSON.stringify(entries));
      else storage.removeItem(FOLLOW_KEY);
      return true;
    } catch { return false; }
  }
  const due = entries => entries.some(item => item.done && item.day === day) ? null :
    entries.find(item => !item.done && item.day < day) || null;

  // Discard stale or invalid data on the next visit, even without a new miss.
  try {
    const raw = storage.getItem(FOLLOW_KEY);
    const clean = read();
    if (raw && raw !== JSON.stringify(clean)) write(clean);
  } catch {}
  return {
    status() {
      const entries = read();
      return {
        due:due(entries),
        pending:entries.some(item => !item.done),
        reviewed:entries.some(item => item.done && item.day === day),
        saved:entries.length > 0,
      };
    },
    remember(skill) {
      if (!Object.hasOwn(skills, skill)) return false;
      const entries = read();
      const previous = entries.find(item => item.skill === skill);
      if (previous && (!previous.done || previous.day === day)) return false;
      const slot = previous ? (previous.slot + 1) % (skills[skill].length - 1) : 0;
      return write([...entries.filter(item => item !== previous), {skill, day, slot, done:false}]);
    },
    markHint(item) {
      const entries = read();
      const current = due(entries);
      if (!current || current.skill !== item.skill || current.day !== item.day || current.slot !== item.slot) return;
      current.hinted = true;
      write(entries);
    },
    complete(item) {
      const entries = read();
      const current = due(entries);
      if (!current || current.skill !== item.skill || current.day !== item.day || current.slot !== item.slot) return false;
      return write([...entries.filter(entry => entry !== current),
        {skill:current.skill, day, slot:current.slot, done:true}]);
    },
    clear: () => write([]),
  };
}
