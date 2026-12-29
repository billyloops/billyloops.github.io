"""Build static lesson pages from the same activities as the projector and PDFs."""
from html import escape
import json
from pathlib import Path

if __package__:
    from .learning_week import guide_card
else:
    from learning_week import guide_card

ROOT = Path(__file__).resolve().parents[1] / "teachers"
GUIDES = {
    "summary": {
        "host": "billy",
        "bridge": "A summary can leave out a time limit. Can a photo caption add a date that the evidence rules out?",
        "slug": "check-ai-summaries",
        "heading": "How to check an AI summary",
        "description": "Compare a library notice with an AI summary in this five-minute lesson for grades 6–8. Students find a missing time limit and rewrite the announcement.",
        "setup": "Draw two columns on the board, one for the notice and one for the summary. Leave three rows for time, room and frequency.",
        "tip": "Ask pairs to swap rewrites. Would both readers show up in the same room next week? If they disagree, have each reader underline the words that led them there.",
        "game": "/hallucination-hunter/",
        "link": "Play Hallucination Hunter",
        "subject": "ELA & Media Literacy",
        "ai4k12": "AI4K12 Big Idea 4 · Natural Interaction",
        "csta": "CSTA 2-IC-20",
        "iste": "ISTE 1.3.b Evaluate Accuracy",
    },
    "caption": {
        "host": "billy",
        "bridge": "Put two posts about a robot on a timeline. Decide which part of the prize announcement needs its own evidence.",
        "slug": "photo-fact-checking",
        "heading": "Fact-check a photo caption",
        "description": "Teach photo verification in five minutes. Students in grades 6–8 compare a group chat with an archive date and decide what a genuine photo can prove.",
        "setup": "Make a timeline with a mark for the message date. Ask students to add the earliest date they can support with evidence. No image search is needed.",
        "tip": "Ask students to write two captions for the same picture, one they can support and one they would need to verify. Trade captions and name the evidence each would require.",
        "game": "/real-or-ai/",
        "link": "Try the Real or AI? photo quiz",
        "subject": "ELA & Media Literacy",
        "ai4k12": "AI4K12 Big Idea 5 · Societal Impact",
        "csta": "CSTA 2-IC-20",
        "iste": "ISTE 1.3.b Evaluate Accuracy",
    },
    "poll": {
        "host": "kip",
        "bridge": "A poll can hide who voted. A race total can hide a bad turn. Check each track before picking a driver.",
        "slug": "poll-percentages",
        "heading": "Spot misleading poll percentages",
        "description": "Use a lunch poll to teach sampling and percentages in grades 6–8. Students check an AI headline, calculate a percentage and identify who answered.",
        "setup": "Draw a large circle for the school and a smaller circle inside it for the voters. Ask students to place each number in the diagram before doing any division.",
        "tip": "Keep all 50 votes the same, but imagine the school has 600 students. Which percentage stays the same? Ask pairs to explain why a bigger school changes the share who voted.",
        "game": "/hallucination-hunter/",
        "link": "Find another false claim in Hallucination Hunter",
        "subject": "Math & Data Literacy",
        "ai4k12": "AI4K12 Big Idea 2 · Representation & Reasoning",
        "csta": "CSTA 2-DA-08",
        "iste": "ISTE 1.5.b Data Analysis",
    },
    "sound": {
        "host": "kip",
        "bridge": "Take the fair test from the lunchroom to a racetrack. Switch off one sensor at a time and compare the results.",
        "slug": "test-ai-captions",
        "heading": "Design a fair test for AI captions",
        "description": "Plan an experiment on background noise and AI speech recognition in grades 6–8. This ten-minute activity uses paper and requires no recordings.",
        "setup": "Draw a results table with columns for the test condition, number of clips and exact matches. Leave the results blank. Students only need to plan the test.",
        "tip": "Imagine a caption misses one word in “Do not enter.” Compare that error with a misspelled name. Ask the class what a useful safety check could add to the accuracy score.",
        "game": "/games/neural-racing/",
        "link": "Test an AI driver in Neural Racing",
        "subject": "CS & Science",
        "ai4k12": "AI4K12 Big Idea 1 · Perception",
        "csta": "CSTA 2-IC-21",
        "iste": "ISTE 1.5.c Break Down Tests",
    },
    "privacy": {
        "host": "kaia",
        "bridge": "A prize message tells an AI helper to share a sign-in code. Decide what must stay private, even when someone claims to have permission.",
        "slug": "ai-prompt-privacy",
        "heading": "Protect privacy in AI prompts",
        "description": "Help middle school students rewrite a comic prompt in five minutes. Keep useful story details and leave out names, schools and travel routines.",
        "setup": "Make two columns for story ideas and identifying details. Use only the fictional example. No one needs to share a name, location or real routine.",
        "tip": "Ask pairs to invent a robot with an unusual hobby. Exchange prompts and write one title for each other. Did the invented detail help?",
        "game": "/games/fix-the-prompt/",
        "link": "Practice with Fix the Prompt",
        "subject": "Advisory & Digital Safety",
        "ai4k12": "AI4K12 Big Idea 5 · Societal Impact",
        "csta": "CSTA 2-IC-23",
        "iste": "ISTE 1.2.d Digital Privacy",
    },
    "voice": {
        "host": "kaia",
        "bridge": "Would the same pressure work in a text? Help Kaia check a prize message without giving away a sign-in code.",
        "slug": "ai-voice-scams",
        "heading": "Check an urgent voice message",
        "description": "Practice spotting pressure tactics in a possible AI voice scam. In five minutes, students choose an independent way to check a request for money.",
        "setup": "Read the message in your usual voice. Explain that AI can imitate voices. Use the printed scenario only, without recording anyone or making calls.",
        "tip": "Replace the demand for a code with a request to change the pickup point. Have pairs name a trusted person and a safe way to check the change.",
        "game": "/spot-the-scam/",
        "link": "Play Spot the Scam",
        "subject": "Advisory & Digital Safety",
        "ai4k12": "AI4K12 Big Idea 5 · Societal Impact",
        "csta": "CSTA 2-IC-23",
        "iste": "ISTE 1.2.b Online Safety",
    },
    "sources": {
        "host": "billy",
        "bridge": "Swap the planting record for a club archive. Which part of a robot’s story can a dated photo actually support?",
        "slug": "check-ai-citations",
        "heading": "Check an AI citation against the source",
        "description": "Trace an AI claim about tree survival to a planting record. In seven minutes, students check the arithmetic and decide which evidence is missing.",
        "setup": "Write the two spring counts on the board. Leave a blank after each number for students to fill in with exactly what the club counted.",
        "tip": "Give pairs a follow-up record. Ten trees from each group survived their first year. Have students compare the number planted, the number that lived and the fraction that lived.",
        "game": "/hallucination-hunter/",
        "link": "Check another claim in Hallucination Hunter",
        "subject": "ELA & Media Literacy",
        "ai4k12": "AI4K12 Big Idea 4 · Natural Interaction",
        "csta": "CSTA 2-IC-20",
        "iste": "ISTE 1.3.b Evaluate Accuracy",
    },
    "prompt": {
        "host": "vega",
        "bridge": "Test three instructions against a room design. Write a follow-up that repairs one mistake and keeps the good parts.",
        "slug": "write-clear-ai-prompts",
        "heading": "Write and test a clear AI prompt",
        "description": "Use a seed swap notice to practice prompt writing in grades 6–8. Check a word limit, write for an audience and handle missing facts on paper.",
        "setup": "Ask one partner to play the writer and the other to check the finished notice. Count a contraction as one word. Keep the poster notes visible.",
        "tip": "Give the writer a new limit of 12 words. Have the checker mark any missing facts or added promises. Discuss whether the shorter message still works.",
        "game": "/games/fix-the-prompt/",
        "link": "Play Fix the Prompt",
        "subject": "ELA & Media Literacy",
        "ai4k12": "AI4K12 Big Idea 4 · Natural Interaction",
        "csta": "CSTA 2-AP-10",
        "iste": "ISTE 1.6.a Clear Communication",
    },
    "feed": {
        "host": "lumi",
        "bridge": "A feed uses watch time. A postcard model uses star counts. Which change would make it pick a different sky?",
        "slug": "recommendation-algorithms",
        "heading": "How recommendation algorithms shape a feed",
        "description": "Model a video recommendation algorithm using watch time. In seven minutes, students predict a feed and explore why a homework topic keeps appearing.",
        "setup": "Draw two columns for yesterday’s viewing and today’s suggestions. Use the pretend app’s single rule. Real services can combine many signals.",
        "tip": "Start two pretend viewers with opposite viewing times. Each watches only the suggested topic for two days. Compare the feeds and design a rule that adds variety.",
        "game": "/games/loophole-bot/",
        "link": "Explore scoring rules in Loophole Bot",
        "subject": "Advisory & Digital Safety",
        "ai4k12": "AI4K12 Big Idea 2 · Representation & Reasoning",
        "csta": "CSTA 2-IC-20",
        "iste": "ISTE 1.2.c Algorithmic Feeds",
    },
    "training": {
        "host": "lumi",
        "bridge": "Trade the recycling camera for a postcard model. Change one detail at a time to find the clue it uses to choose a color.",
        "slug": "training-data-shortcuts",
        "heading": "Spot shortcuts in AI training data",
        "description": "Plan a classroom experiment with cans, bottles and colored mats. Test whether an AI recycling camera learned a background shortcut from its training data.",
        "setup": "Draw a blank grid with rows for can and bottle and columns for green and blue. Explain that training photos are examples a system learns from. Use color names on paper.",
        "tip": "Ask pairs to create a balanced set of eight training photos using both objects and both backgrounds. Which new photos would they save for testing?",
        "game": "/games/neural-racing/",
        "link": "Test a trained driver in Neural Racing",
        "subject": "CS & Science",
        "ai4k12": "AI4K12 Big Idea 3 · Learning",
        "csta": "CSTA 2-IC-21",
        "iste": "ISTE 1.5.a Problem Definitions",
    },
    "reward": {
        "host": "kip",
        "bridge": "A driver can clear the most gates and still miss the goal. Decide which rule rewards steady driving on both tracks.",
        "slug": "ai-reward-loopholes",
        "heading": "Find a loophole in a robot’s reward",
        "description": "Model an AI reward rule with a toy cleanup contest. Students score two robots, explain an unexpected winner and design a rule that rewards the real goal.",
        "setup": "Draw a bin and four numbered toys on paper. Have partners trace each robot’s moves separately, starting with an empty bin each time. Tally entries as they go.",
        "tip": "Add a bonus point for finishing first. Ask the class to invent a fast strategy and decide whether the bonus could change which robot wins.",
        "game": "/games/loophole-bot/",
        "link": "Test another rule in Loophole Bot",
        "subject": "CS & Science",
        "ai4k12": "AI4K12 Big Idea 3 · Learning",
        "csta": "CSTA 2-AP-10",
        "iste": "ISTE 1.5.d Algorithmic Systems",
    },
    "errors": {
        "host": "kip",
        "bridge": "Two totals can hide very different results. Look at each track to find the mistake a race score might hide.",
        "slug": "ai-accuracy-and-errors",
        "heading": "Look beyond an AI accuracy score",
        "description": "Compare two library scanners with 95% accuracy. Students distinguish false alarms from missed cases and choose a human check to prevent unfair notices.",
        "setup": "Draw two columns labeled false alarm and missed case. Ask students to give an everyday example of each before you introduce the scanners.",
        "tip": "Try a new priority. The librarian wants every book marked available to be on the shelf. Ask which scanner’s mistakes matter most now and what to check.",
        "game": "/games/neural-racing/",
        "link": "Investigate mistakes in Neural Racing",
        "subject": "Math & Data Literacy",
        "ai4k12": "AI4K12 Big Idea 3 · Learning",
        "csta": "CSTA 2-DA-08",
        "iste": "ISTE 1.3.d Real-World Impact",
    },
}


RELATED = {
    "summary": ("sources", "prompt"), "sources": ("summary", "caption"),
    "caption": ("voice", "sources"), "voice": ("caption", "privacy"),
    "poll": ("errors", "feed"), "errors": ("poll", "sound"),
    "sound": ("training", "errors"), "training": ("sound", "reward"),
    "privacy": ("prompt", "voice"), "prompt": ("privacy", "summary"),
    "feed": ("reward", "poll"), "reward": ("feed", "training"),
}


def render(key, lesson):
    guide = GUIDES[key]
    url = "https://billyloops.com/teachers/" + guide["slug"] + "/"
    title = guide["heading"] + " | Grades 6–8 · Billy Loops"
    if key == "voice":
        title = "AI Voice Scam Lesson for Grades 6–8 | Billy Loops"
    data = {
        "@context": "https://schema.org", "@type": "LearningResource",
        "name": guide["heading"], "alternateName": lesson["title"], "url": url,
        "description": guide["description"], "inLanguage": "en",
        "learningResourceType": "Classroom activity", "educationalLevel": "Grades 6–8",
        "teaches": lesson["goal"], "timeRequired": f"PT{lesson['minutes']}M",
        "isAccessibleForFree": True,
        "educationalAlignment": [
            {"@type": "AlignmentObject", "alignmentType": "educationalSubject", "targetName": guide["subject"]},
            {"@type": "AlignmentObject", "alignmentType": "teaches", "educationalFramework": "AI4K12", "targetName": guide["ai4k12"]},
            {"@type": "AlignmentObject", "alignmentType": "teaches", "educationalFramework": "CSTA K-12 CS Standards", "targetName": guide["csta"]},
            {"@type": "AlignmentObject", "alignmentType": "teaches", "educationalFramework": "ISTE Standards for Students", "targetName": guide["iste"]},
        ],
    }
    schema = json.dumps(data, ensure_ascii=False, indent=2).replace("<", "\\u003c").replace("\n", "\n  ")
    a = {k: escape(str(v)) for k, v in lesson.items()}
    options = "\n".join(f"          <li>{escape(o)}</li>" for o in lesson["options"])
    related = "\n".join(
        f'        <li><a href="/teachers/{item["slug"]}/">{escape(item["heading"])}</a></li>'
        for item in (GUIDES[k] for k in RELATED[key])
    )
    g = {k: escape(v) for k, v in guide.items()}
    return f"""<!doctype html>
<!-- Generated by scripts/classroom_guides.py -->
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{escape(title)}</title>
  <link rel="canonical" href="{url}">
  <meta name="description" content="{g['description']}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="{escape(title)}">
  <meta property="og:description" content="{g['description']}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="https://billyloops.com/assets/character/homepage-hero-og.jpg">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/assets/loop-icon.svg">
  <link rel="stylesheet" href="/assets/base.css?v=ux1">
  <link rel="stylesheet" href="/teachers/classroom.css?v=paths1">
  <link rel="stylesheet" href="/teachers/family-faces.css?v=1">
  <script type="module" src="/teachers/resources.js?v=paths1"></script>
  <script type="application/ld+json">
  {schema}
  </script>
  <script type="module" src="/assets/page-view.js?v=2"></script>
</head>
<body>
  <header class="top">
    <a href="/"><img src="/assets/billy-loops.svg" alt="Billy Loops" width="156" height="28"></a>
    <a href="/teachers/">All activities</a>
  </header>
  <main id="{key}">
    <div class="intro">
      <div>
        <span class="tag">Grades 6–8 · {a['minutes']} minutes · {g['subject']}</span>
        <h1>{g['heading']}</h1>
        <p>{a['goal']}</p>
        <p class="note">Use one screen or printed copies. Students need only paper and a pencil.</p>
      </div>
      <aside aria-label="Lesson materials">
        <h2>Start the activity</h2>
        <a class="primary" href="/teachers/present/?activity={key}">Project activity <span>→</span></a>
        <a class="secondary" href="/teachers/{key}-student.pdf">Student sheet <span>PDF ↓</span></a>
        <a class="secondary" href="/teachers/{key}-key.pdf">Teacher key <span>PDF ↓</span></a>
        <small>Keep the answer key off the shared screen.</small>
      </aside>
    </div>
    <div class="plan">
      <article>
        <span class="tag">Student preview · Fictional example</span>
        <h2>{a['title']}</h2>
        <h3>{a['sourceTitle']}</h3>
        <p>{a['source']}</p>
        <p class="source">{a['claim']}</p>
        <p><strong>{a['question']}</strong></p>
        <ol type="A">
{options}
        </ol>
      </article>
      <article>
        <span class="tag">Teacher guide</span>
        <h2>How to run the activity</h2>
        <p>{g['setup']}</p>
        <ol>
          <li><strong>Vote.</strong> Read the example aloud. Ask everyone to write A, B or C privately.</li>
          <li><strong>Pair up.</strong> {a['task']}</li>
          <li><strong>Discuss.</strong> Reveal the answer on screen or read it from the key. {a['discussion']}</li>
        </ol>
        <h3>Exit ticket</h3>
        <p>{a['exit']}</p>
        <h3>Standards &amp; privacy</h3>
        <p class="standards-line">{g['ai4k12']} · {g['csta']} · {g['iste']}</p>
        <p><a href="/teachers/district-privacy-sheet.pdf"> Zero-PII District &amp; IT Privacy Sheet (PDF) ↓</a></p>
      </article>
    </div>
{guide_card(guide["host"], guide["bridge"])}
    <aside class="extension">
      <h2>Have a few more minutes?</h2>
      <p>{g['tip']}</p>
      <a href="{g['game']}">{g['link']} →</a>
      <h2>Related classroom activities</h2>
      <ul>
{related}
      </ul>
    </aside>
  </main>
  <footer>
    <a href="/teachers/">AI literacy activities for grades 6–8</a>
    <a href="/games/">All AI games</a>
    <a href="/practice/">Practice quizzes</a>
    <a href="/page-privacy/">Page privacy</a>
  </footer>
</body>
</html>
"""


if __name__ == "__main__":
    for key, lesson in json.loads((ROOT / "activities.json").read_text(encoding="utf-8")).items():
        directory = ROOT / GUIDES[key]["slug"]
        directory.mkdir(exist_ok=True)
        (directory / "index.html").write_text(render(key, lesson), encoding="utf-8")
