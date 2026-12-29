// Optional, unscored examples. Reuse the familiar hint and retry controls without
// writing a daily result, signing the player up for reminders or touching a badge.
import { showEvidence } from './rounds.js?v=feel1';

function example(id, question, correct, other, extra, hint, reason) {
  return { id, evidence:[question, correct, other, reason], evidence_distractor:extra, evidence_hint:hint };
}

export const transferCases = new Map([
  ['Check the comparison group', example('planes',
    'Maya’s plane flew farthest in her class. The other classes held separate contests. What can the school report?',
    'Maya won her class contest.', 'Maya flew farther than anyone at school.', 'The other classes tied.',
    'Whose flights were compared with Maya’s?', 'The class results tell us how Maya did against her classmates.')],
  ['Read the fine print', example('concert',
    'The show starts at 7 pm. Ticket pickup closes 20 minutes before showtime. Is arriving at 6:50 early enough to collect a ticket?',
    'No, pickup closed at 6:40.', 'Yes, the show starts at 7.', 'Yes, pickup runs until 7:20.',
    'Count back 20 minutes from the start.', 'There are two deadlines. Arriving before the show can still mean missing pickup.')],
  ['Trace the source', example('tracks',
    'Four blogs report wolf tracks in a park. Every blog cites the same ranger’s photo. How many independent observations do they present?',
    'One', 'Four', 'Five', 'Who actually took a picture?', 'All four reports lead back to one observation by the ranger.')],
  ['Check the timeline', example('mural',
    'A caption says a mural appeared this morning. An archive shows that mural on the same wall last summer. What do you know?',
    'It was there last summer.', 'It was first painted last summer.', 'The archive proves who painted it.',
    'Could someone have painted it even earlier?', 'The older picture rules out this morning as its first appearance. It gives no exact painting date.')],
  ['Recalculate the total', example('sale',
    'A $40 game is half price. Another 10% comes off the sale price. What do you pay before tax?',
    '$18', '$16', '$20', 'Which price gets the 10% discount?', 'First take half of $40. Then subtract $2, which is 10% of $20.')],
  ['Test one change', example('paper',
    'Does paper thickness affect a plane’s flight? What should change between trials?',
    'Only paper thickness', 'Paper thickness and wing shape', 'The person throwing and the wing shape',
    'Which other differences might change the flight?', 'Keep the design, throw and conditions as similar as possible so the thickness has a fair test.')],
  ['Preserve uncertainty', example('rain',
    'A notice says the field may close if it rains. Which message should you send?',
    'Rain could close the field. Check before leaving.', 'The field is definitely closed.', 'The field will stay open all day.',
    'Does “may” promise an outcome?', 'The notice describes a possibility. Neither outcome is certain yet.')],
  ['Inspect the reward', example('tidy',
    'A robot gets points for every toy it puts away. It keeps taking one toy back out. Which score better measures cleanup?',
    'How many toys are still out at the end, with fewer being better', 'How many times it picks up a toy', 'How often it opens the toy box',
    'Could the robot repeat an action without cleaning the room?', 'Count the result you wanted. Repeating the same move can earn action points without leaving the room tidy.')],
  ['Read the scale', example('axis',
    'A graph starts at 98. One club has 99 members and another has 101. How much larger is the second club?',
    '2 people', 'Triple the membership', '98 people',
    'Read the two labels and subtract.', 'The visible bars look very different because the axis starts near 100. The difference is just two people.')],
  ['Verify exact wording', example('quote',
    'A recap puts “we always win” in quotation marks. What would confirm the exact words?',
    'The full original recording', 'A fan’s summary of the speech', 'A photo of the team celebrating',
    'Which record lets you hear the words in context?', 'A direct quote must match the speaker’s words. A summary can change them.')],
  ['Find the denominator', example('survey',
    'Of 30 people who answered a club poll, 24 chose a picnic. The club has 100 members. Who does the 80% describe?',
    'People who answered', 'All club members', 'The 70 members who skipped the poll',
    'Which number divides into 24 to give 0.8?', 'Twenty-four out of 30 respondents is 80%. The others might prefer something else.')],
  ['Test on fresh examples', example('birds',
    'An app identifies every bird in its training photos. How should a park test it?',
    'Use new labeled photos from the park.', 'Show the same photos again.', 'Repeat its highest score in the report.',
    'Which examples could the app have memorized?', 'Fresh photos with known answers test whether the pattern carries over.')],
  ['Check when a rule applies', example('effective',
    'A notice says the new library hours start Monday. Which hours should you use this Saturday, two days earlier?',
    'The current Saturday hours', 'The new Saturday hours', 'The new Monday hours',
    'When does the change start?', 'The new schedule takes effect after this Saturday.')],
  ['Separate cause from coincidence', example('weather',
    'A town sells more lemonade on days with more swimmers. What else could explain both?',
    'Hot weather could increase both.', 'Lemonade must cause swimming.', 'Swimming must cause lemonade sales.',
    'What could affect thirst and the appeal of the pool?', 'A third factor can affect both numbers. The pattern alone leaves the cause open.')],
  ['Compare full costs', example('tickets',
    'Two passes cover the same event. A costs $12 plus a required $4 fee. B costs $15 with no fee. Which costs less?',
    'B by $1', 'A by $3', 'They cost the same.',
    'Add every required fee first.', 'A costs $16 in total. B costs $15.')],
  ['Check the rare cases', example('alarm',
    'A detector gets 98 of 100 tests right but misses both actual leaks. How many leaks did it catch?',
    'None of the two leaks', 'Both leaks', '98 leaks',
    'Look just at the two tests with leaks.', 'The high overall score came from the 98 tests without a leak.')],
]);

// The scenario is fictional, never interpolated from an unverified headline.
export function newsroomCase({summary,date}) {
  if (/\b(?:agents?|budget|spending)\b/i.test(summary)) {
    return example('budget-report',
      'A reporter watched two shopping bots for a week. Both stayed under budget. Which headline fits?',
      'Two bots stayed under budget in a weeklong trial.', 'All shopping bots can manage money safely.',
      'These bots will never overspend.', 'How many bots did the reporter observe, and for how long?',
      'The week of results tells us about these two bots during the trial. Any broader promise needs more evidence.');
  }
  if (/\b(?:photos?|images?|videos?|clips?)\b/i.test(summary)) {
    return example('photo-report',
      'A clip of a crowded pier is labeled “today.” You find a copy posted last year. What can you report?',
      'The clip was already online last year.', 'The clip was filmed exactly one year ago.',
      'The pier is crowded today.', 'Could it have been recorded before the earlier post?',
      'A dated copy rules out a new recording, but the camera date still needs checking.');
  }
  const skills = ['Trace the source', 'Check the comparison group', 'Preserve uncertainty',
    'Separate cause from coincidence', 'Verify exact wording', 'Check the timeline'];
  return transferCases.get(skills[Math.abs(Date.parse(date) / 86400000) % skills.length]);
}

export function extraCase(round, title) {
  const details = document.createElement('details');
  details.className = 'extra-case';
  const heading = document.createElement('summary');
  heading.textContent = title;
  const body = document.createElement('div');
  body.id = 'extraCase';
  details.append(heading, body);
  showEvidence(body, round, feedback => {
    feedback.focus({ preventScroll:true });
    feedback.scrollIntoView({ block:'nearest' });
  });
  body.querySelector('strong').textContent = 'Fictional example';
  body.querySelector('.optional-check').textContent = 'Unscored';
  return details;
}
