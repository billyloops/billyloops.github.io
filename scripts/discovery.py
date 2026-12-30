"""Rebuild the local search index and static topic guide with python3 scripts/discovery.py."""
import argparse
from html import escape
import json
from pathlib import Path

if __package__:
    from .classroom_guides import GUIDES
    from .learning_week import FAMILY, WEEK
else:
    from classroom_guides import GUIDES
    from learning_week import FAMILY, WEEK

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://billyloops.com"
GUIDE = "/teachers/ai-games-and-worksheets/"
INDEX = ROOT / GUIDE.strip("/") / "index.html"
CATALOG = ROOT / "assets/search-catalog.js"
ACTIVITIES = json.loads((ROOT / "teachers/activities.json").read_text(encoding="utf-8"))

# Each prompt connects the paper exercise with the skill to try in the game.
TOPICS = {
    "voice": ("AI voice scams", "Which detail makes you feel rushed, and how could you check the message safely?", "deepfake cloning phone fraud phishing pressure"),
    "privacy": ("Prompt privacy", "Which personal details could you remove without changing the story?", "safety private information names data"),
    "caption": ("Photo fact-checking", "Could a real photo still have a misleading caption?", "fake image detection media literacy"),
    "summary": ("AI summaries", "What did the summary leave out that changes the plan?", "hallucination fact checking source evidence"),
    "sources": ("AI citations", "Does the source actually support the claim?", "sources references evidence hallucinations fact checking"),
    "poll": ("Poll percentages", "Who voted, and whose opinions are missing from the headline?", "math statistics sampling misleading data"),
    "sound": ("Speech recognition", "What would you keep the same to test captions in a noisy room?", "audio sound transcription experiment"),
    "reward": ("Robot rewards", "Can the robot earn more points without cleaning up?", "loophole goal alignment reward hacking"),
    "errors": ("Accuracy and errors", "If two scanners get the same score, which mistakes would you worry about?", "false positive negative bias math accuracy fairness"),
    "feed": ("Recommendation algorithms", "How could one long video change what appears next?", "videos social media feed filter bubble"),
    "training": ("Training data", "Did the camera learn to spot the can or the mat behind it?", "bias machine learning shortcut image recognition"),
    "prompt": ("Prompt writing", "How would you tell the AI what to do when a detail is missing?", "engineering clear instructions design"),
}
THEMES = {
    "kaia": ("Safety", "Stay safe online", "/spot-the-scam/"),
    "billy": ("Facts", "Check the evidence", "/real-or-ai/"),
    "kip": ("Testing", "Test the rules", "/games/neural-racing/"),
    "lumi": ("Learning", "Explore how AI learns", "/games/loophole-bot/"),
    "vega": ("Prompts", "Design a better prompt", "/games/fix-the-prompt/"),
}
GAME_TERMS = {
    "/real-or-ai/": "real vs fake photo image quiz deepfake fact checking",
    "/hallucination-hunter/": "fact checking false claim misinformation citations evidence",
    "/spot-the-scam/": "scam detective phishing email text messages fraud online internet safety",
    "/ai-news-lab/detective/": "fake video media literacy",
    "/ai-news-lab/challenge/": "money budget spending 20 movie night",
    "/games/fix-the-prompt/": "prompt writing instructions better improve fix",
    "/games/neural-racing/": "race cars driving neural networks training",
    "/games/loophole-bot/": "robot goals reward hacking alignment",
    "/games/wingman/": "3d drone racing overdrive",
    "/games/alignment-protocol/": "3d physics reward hacking alignment",
    "/games/echo-tide/": "arctic swarm rescue",
    "/games/latent-odyssey/": "3d embedding world morpher latent space",
    "/games/moe-router/": "mixture of experts token routing",
    "/games/diffusion-forge/": "image generation art denoising",
    "/games/world-pulse/": "world model rollouts object permanence",
    "/games/attention-galaxy/": "transformer space attention self attention qkv rope",
    "/games/pip-makes-a-friend/": "pip byte billy workshop 3d robot teaching path planning",
    "/games/robo-kitchen/": "robotics cooking robot arm vla mug cup pick up",
    "/labs/how-llms-think/": "beginner what ai does work next word temperature language model basics",
}
DIRECTORIES = [
    ("Today’s daily challenge", "/#daily-challenge", "Play", "today 60 second quick quiz"),
    ("AI games and quizzes", "/games/", "Play", "free online browser arcade play games kids students children"),
    ("Classroom activities for teachers", "/teachers/", "Teach", "lessons plans resources guide middle school AI literacy grades 6 7 8 bell ringers kids"),
    ("AI games and worksheets by topic", GUIDE, "Guide", "classroom lessons printable resources middle school grades 6 7 8"),
    ("5-day AI literacy challenge", "/teachers/ai-literacy-challenge/", "Teach", "five days week classroom teacher activities lessons"),
    ("Family Adventure Map", "/passport/#family-adventures", "Adventures", "characters family adventures badges"),
    ("Student worksheets · All 12 activities", "/teachers/student-pack.pdf", "PDF", "printables classroom lessons student sheets pack"),
    ("Teacher answer keys · All 12 activities", "/teachers/teacher-pack.pdf", "PDF", "printable worksheets solutions pack"),
    ("Family adventure lessons", "/teachers/family-adventures/", "Teach", "classroom teacher character pack"),
    ("Meet the Billy Loops family", "/family/", "Characters", "meet characters family"),
    ("AI Explorer Passport", "/passport/", "Adventures", "daily 3 min workout badges rewards"),
    ("AI literacy for parents", "/parents/", "Guide", "family home online safety children kids"),
    ("Family AI agreement", "/parents/#agreement", "Guide", "parents rules safety"),
    ("Weekly challenge", "/weekly/", "Play", "week"),
    ("Practice spotting AI images and false claims", "/practice/", "Play", "practice games photo quiz"),
    ("Family Game Night", "/game-night/", "Play", "together 2 player multiplayer group"),
    ("Weekly Game Night", "/game-night/weekly/", "Play", "family together 2 player multiplayer pass device"),
    ("Weekly Family Mission", "/family/mission/", "Play", "build a rescue robot AI clues cooperative co-op game together teamwork solo kids Pip"),
    ("Creator Studio", "/creator-studio/", "Create", "create build make games coding Star Collector Coral Quest reef"),
    ("Rooftop Pizza Run", "/creator-studio/pizza/", "Game", "creator studio prompt to play"),
    ("Rooftop Pizza Run 3D", "/creator-studio/run/", "Game", "creator studio racing"),
    ("Interactive AI labs", "/labs/", "Explore", "playground experiments tools"),
    ("Guided missions", "/missions/", "Play", "learning games"),
    ("AI News Lab", "/ai-news-lab/", "Explore", "news deepfake detective 20 challenge agent gone rogue"),
    ("Daily AI briefing", "/briefing/", "News", "news today what changed updates morning report"),
    ("Briefing archive", "/briefing/archive/", "News", "news editions past stories"),
    ("24h Builder Pulse", "/pulse/", "News", "builder pulse live feed papers releases open weights"),
    ("Frontier Models Daily", "/briefing/#frontier-models", "News", "latest models new releases openai anthropic google gemini claude grok meta mistral"),
    ("3-Mode Hype Tuner & 5-Dial RSI Deck", "/briefing/#rsi-telemetry", "News", "singularity rsi telemetry empirical dials hype vs reality tuner"),
    ("60s AI Cinema Reel Studio", "/briefing/#cinemaReel", "News", "cinema reel video social clip export"),
    ("Billy Loops AI Universe", "/showcase/", "Explore", "showcase interactive learning map guided tracks games labs"),
    ("Context Window & Memory Palace Lab", "/context-lab/", "Lab", "long chat context window rot needle haystack memory compaction tokens"),
    ("Can You Trust This Image? (SynthID & C2PA Verification Lab)", "/verify-lab/", "Lab", "synthid c2pa content credentials watermark verify image can you trust this image media literacy false caption"),
    ("What Did the Camera Learn? (Green & Blue Mat Bias Lab)", "/bias-lab/", "Lab", "what did the camera learn bias shortcut green blue mat recycling training data overfitting"),
    ("Why Can’t AI Count the R’s in Strawberry? (Tokenizer Lab)", "/token-lab/", "Lab", "strawberry r count tokenizer bpe tokens subword 9.11 9.9 decimal letter blind chunks"),
    ("AI Memory vs. Live Search Lab", "/search-lab/", "Lab", "ai memory vs live search cutoff grounding rag citation score schedule hallucination"),
    ("Temperature & Top-P Chaos Dial", "/temp-lab/", "Lab", "temperature top-p top p chaos dial softmax next token probability sampling randomness word salad"),
    ("AI Protein & Drug Discovery Fold Lab", "/protein-lab/", "Lab", "protein folding drug discovery alphafold plddt docking"),
    ("Agentic MCP & Tool-Use Arcade", "/mcp-arcade/", "Lab", "mcp model context protocol tool use json rpc sandbox agent"),
    ("AI Economics & Token Energy Lab", "/energy-lab/", "Lab", "economics token energy watt gpu breakeven jevons cost"),
    ("RLHF & Constitutional AI Studio", "/rlhf-studio/", "Lab", "rlhf constitutional alignment ppo grpo kl penalty"),
    ("Voice & Deepfake Forensics Lab", "/voice-lab/", "Lab", "acoustic forensics 3 sec voice cloning safe word spectrogram"),
    ("Fine-Tuning & LoRA Rank Studio", "/lora-studio/", "Lab", "fine tuning lora qlora rank adapters vram catastrophic forgetting"),
    ("GPU & Quantization Compute Lab", "/compute-lab/", "Lab", "gpu cpu tensor cores quantization fp16 int4 kv cache vram"),
    ("AI Safety Red-Team Gauntlet", "/red-team/", "Lab", "red team gauntlet prompt injection defense jailbreak"),
    ("Multimodal Vision & Audio Patch Lab", "/vision-lab/", "Lab", "multimodal vision audio patch vit spectrograms"),
    ("Reasoning Tree & Test-Time Compute", "/reasoning-tree/", "Lab", "reasoning tree test time compute arena system 2 verifier"),
    ("X-Ray My Prompt & 3D RAG Laser Lab", "/prompt-xray/", "Lab", "xray prompt rag retrieval vector search laser better fix tool"),
    ("Glass-Box AI Agent Lab", "/agent-lab/", "Lab", "agent autonomous prompt surgery tool firewall"),
    ("AI Prompt Telephone (Party Mode)", "/party-prompt/", "Game", "party mode semantic drift multiplayer 2 player group"),
    ("Blind Frontier Model Arena", "/arena/", "Game", "compare model blind taste test side by side"),
    ("20-day bell-ringer calendar", "/teachers/monthly-calendar.pdf", "PDF", "printable teacher activities monthly"),
    ("District privacy and standards", "/teachers/district-privacy-sheet.pdf", "PDF", "teacher information sheet"),
]


def directories():
    """Read the existing, crawlable directories, keeping result names and paths in sync."""
    for folder, kind in (("games", "Game"), ("missions", "Mission"), ("labs", "Lab")):
        html = (ROOT / folder / "index.html").read_text(encoding="utf-8")
        data = json.loads(html.split('application/ld+json">', 1)[1].split("</script>", 1)[0])
        for part in data["hasPart"]:
            yield part["url"].removeprefix(ORIGIN), part["name"], kind


def entries():
    def result(label, href, kind, terms, host=None):
        entry = dict(label=label, href=href, kind=kind, terms=terms)
        if host:
            entry["host"] = host
        return entry

    for row in DIRECTORIES:
        yield result(*row)
    picks = {path: host for host, (_, _, path) in THEMES.items()}
    games = {}
    for path, name, kind in directories():
        if kind == "Game":
            games[path] = name
        topics = [title for key, (title, _, _) in TOPICS.items() if GUIDES[key]["game"] == path]
        terms = " ".join([GAME_TERMS.get(path, ""), *topics]).strip()
        yield result(name, path, kind, terms, picks.get(path))
    for key in WEEK:
        member = FAMILY[key]
        name, adventure = member["host"], member["adventure"]
        title = f"{name}’s {adventure}"
        terms = f"{adventure} {member['skill']} {member['title']}"
        yield result(title, "/passport/#" + member["badge"], "Adventure", "play family badge " + terms, key)
        yield result(f"Meet {name}", "/family/#" + key, "Character", "family favorite games " + adventure, key)
        yield result(title + " lesson", "/teachers/family-adventures/#" + key, "Lesson", "classroom teacher " + terms, key)
        yield result(member["title"], "/teachers/ai-literacy-challenge/#" + key, "Lesson", "5 day literacy challenge " + terms, key)
        yield result(f"Project {title}", f"/teachers/present/?adventure={key}&week=1", "Slides", "classroom projector " + terms, key)
        for version, label in (("student", "worksheet"), ("key", "answer key")):
            yield result(f"{title} {label}", f"/teachers/family-adventures/{key}-{version}.pdf", "PDF", "printable adventure " + version, key)
    for host, name, tags in (
        ("lumi", "Lumi’s postcard studio", "creative art"),
        ("vega", "Vega’s room studio", "design"),
    ):
        yield result(name, "/passport/" + host + "/", "Create", tags, host)
    for folder, title in (("ai-literacy-challenge", "5-day AI literacy challenge"), ("family-adventures", "Family adventures")):
        for version, label in (("student", "worksheets"), ("teacher", "answer keys")):
            yield result(f"{title} · {label}", f"/teachers/{folder}/{version}-pack.pdf", "PDF", "printable pack " + version)
    for key, (topic, _, keywords) in TOPICS.items():
        guide, activity = GUIDES[key], ACTIVITIES[key]
        host = guide["host"]
        terms = f"{topic} {keywords} {activity['title']} {activity['topic']} {activity['minutes']} min {games[guide['game']]}"
        yield result(topic, f"/teachers/{guide['slug']}/", "Lesson", f"teacher classroom {guide['heading']} {terms}", host)
        yield result(topic + " worksheet", f"/teachers/{key}-student.pdf", "PDF", "student printable sheet " + terms, host)
        yield result(topic + " answer key", f"/teachers/{key}-key.pdf", "PDF", "teacher printable " + terms, host)
        yield result("Project " + topic, f"/teachers/present/?activity={key}", "Slides", "classroom projector " + terms, host)


def catalog():
    lines = [json.dumps(entry, ensure_ascii=False, separators=(",", ":")) for entry in entries()]
    return "// Generated by scripts/discovery.py from the public directories and lesson plans.\nexport const catalog = [\n  " + ",\n  ".join(lines) + "\n];\n"


def guide_page():
    title = "AI Games and Printable Worksheets for Grades 6–8 | Billy Loops"
    description = ("Find free AI games paired with 12 printable worksheets and 5–10 minute lessons "
                   "for grades 6–8. Explore voice scams, fact-checking, prompts and training data.")
    url = ORIGIN + GUIDE
    schema = {
        "@context": "https://schema.org", "@type": "CollectionPage", "name": title,
        "url": url, "description": description, "isAccessibleForFree": True,
        "hasPart": [],
    }
    games = {href: name for href, name, kind in directories() if kind == "Game"}
    links, sections = [], []
    for host in WEEK:
        name = FAMILY[host]["host"]
        subject, theme, _ = THEMES[host]
        links.append(f'      <a href="#{host}" class="{host}"><span class="face" aria-hidden="true"></span>'
                     f'<span>{name}<small>{subject}</small></span></a>')
        cards = []
        for key, (topic, question, _) in TOPICS.items():
            guide = GUIDES[key]
            if guide["host"] != host:
                continue
            lesson = f"/teachers/{guide['slug']}/"
            path = guide["game"]
            minutes = ACTIVITIES[key]["minutes"]
            schema["hasPart"].append({"@type": "LearningResource", "name": guide["heading"], "url": ORIGIN + lesson})
            cards.append(f'''      <article aria-labelledby="{key}-title">
        <div>
          <h3 id="{key}-title">{escape(topic)}</h3>
          <p>{escape(question)}</p>
        </div>
        <div class="choices">
          <a href="{path}"><span>Play</span>{escape(games[path])}</a>
          <a href="{lesson}" aria-label="Teach {minutes}-min lesson on {escape(topic)}"><span>Teach</span>{minutes}-min lesson</a>
          <a href="/teachers/{key}-student.pdf" aria-label="Print worksheet (PDF) for {escape(topic)}"><span>Print</span>Worksheet (PDF)</a>
        </div>
      </article>''')
        sections.append(f'''    <section class="{host}" id="{host}" tabindex="-1" aria-labelledby="{host}-title">
      <div class="theme">
        <span class="face" aria-hidden="true"></span>
        <div><span class="tag">With {name}</span><h2 id="{host}-title">{theme}</h2></div>
      </div>
{chr(10).join(cards)}
    </section>''')
    structured = json.dumps(schema, ensure_ascii=False, indent=2).replace("\n", "\n  ")
    return f'''<!doctype html>
<!-- Generated by scripts/discovery.py. Edit the topic guide there. -->
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <meta name="description" content="{description}">
  <link rel="canonical" href="{url}">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{description}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="{ORIGIN}/assets/family-portrait-v1.jpg">
  <meta property="og:type" content="website">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/assets/loop-icon.svg">
  <link rel="preload" href="/assets/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/assets/base.css?v=ux1">
  <link rel="stylesheet" href="/teachers/family-faces.css?v=1">
  <link rel="stylesheet" href="./topics.css?v=1">
  <script type="application/ld+json">
  {structured}
  </script>
</head>
<body>
  <header>
    <a href="/"><img src="/assets/billy-loops.svg" alt="Billy Loops" width="156" height="28"></a>
    <a href="/teachers/">For teachers →</a>
  </header>
  <main>
    <div class="intro">
      <div>
        <span class="tag">Grades 6–8 · 12 free activities</span>
        <h1>AI games and worksheets <em>by topic</em></h1>
        <p>Pick a question to ask your class. Play a game together or use the printable worksheet offline. Each lesson takes 5–10 minutes.</p>
      </div>
      <div class="packs">
        <a href="/teachers/student-pack.pdf">All 12 worksheets <span>PDF ↓</span></a>
        <a href="/teachers/teacher-pack.pdf">Teacher answer keys <span>PDF ↓</span></a>
      </div>
    </div>
    <nav id="topics" aria-label="Jump to a character’s activities">
{chr(10).join(links)}
    </nav>
{chr(10).join(sections)}
  </main>
  <footer>
    <a href="#topics">Back to topics ↑</a>
    <a href="/teachers/ai-literacy-challenge/">5-day AI literacy challenge</a>
    <a href="/games/">All games</a>
    <a href="/passport/#family-adventures">Family adventures</a>
  </footer>
  <script type="module" src="/assets/mobile-bottom-nav.js?v=1"></script>
</body>
</html>
'''


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Check for stale generated files without modifying them.")
    args = parser.parse_args()
    for file, content in ((INDEX, guide_page()), (CATALOG, catalog())):
        if args.check:
            if not file.exists() or file.read_text(encoding="utf-8") != content:
                raise SystemExit(f"Run python3 scripts/discovery.py to refresh {file.name}")
        else:
            file.write_text(content, encoding="utf-8")
