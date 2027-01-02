import json
import unittest
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit


ROOT = Path(__file__).resolve().parents[1]
HOME = "https://billyloops.com/"


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = []
        self.content = {}
        self.capture = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if tag == "title" or (tag == "script" and attrs.get("type") == "application/ld+json"):
            self.capture = tag

    def handle_data(self, data):
        if self.capture:
            self.content[self.capture] = self.content.get(self.capture, "") + data

    def handle_endtag(self, tag):
        if tag == self.capture:
            self.capture = None


class PublicPageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = Page()
        cls.page.feed((ROOT / "index.html").read_text(encoding="utf-8"))
        cls.meta = {a.get("property", a.get("name")): a.get("content")
                    for tag, a in cls.page.tags if tag == "meta"}

    def test_one_canonical_site_and_sitemap(self):
        self.assertEqual((ROOT / "CNAME").read_text().strip(), urlsplit(HOME).hostname)
        links = [a["href"] for tag, a in self.page.tags if tag == "link" and a.get("rel") == "canonical"]
        self.assertEqual(links, [HOME])
        sitemap = ET.parse(ROOT / "sitemap.xml")
        game = Page()
        game.feed((ROOT / "games/wingman/index.html").read_text(encoding="utf-8"))
        wingman = HOME + "games/wingman/"
        self.assertEqual([a["href"] for t, a in game.tags if t == "link" and a.get("rel") == "canonical"], [wingman])
        paths = ["real-or-ai", "hallucination-hunter", "practice", "spot-the-scam", "briefing", "play-the-news", "teachers"]
        directories = ["games", "teachers/check-ai-summaries", "teachers/photo-fact-checking",
                       "teachers/poll-percentages", "teachers/test-ai-captions", "weekly", "parents",
                       "teachers/ai-prompt-privacy", "teachers/ai-voice-scams", "teachers/check-ai-citations",
                       "teachers/write-clear-ai-prompts", "teachers/recommendation-algorithms",
                       "teachers/training-data-shortcuts", "teachers/ai-reward-loopholes",
                       "teachers/ai-accuracy-and-errors", "teachers/family-adventures", "teachers/ai-literacy-challenge",
                       "teachers/ai-games-and-worksheets", "creator-studio", "podcast", "family", "family/mission", "agent-lab", "game-night/weekly",
                       "labs", "labs/how-llms-think", "labs/swarm-playground",
                       "labs/lidar-neuroevolution", "labs/lidar-room-mapping", "labs/robotic-arm-ik",
                       "missions", "missions/blind-mountain", "missions/fool-the-hand",
                       "missions/sketch-sense", "missions/teach-billy-to-walk", "missions/ai-playground",
                       "missions/human-vs-ai", "missions/static-sculptor", "missions/pixel-sabotage",
                       "missions/vector-compass", "missions/forger-vs-detective", "pulse",
                       "games/alignment-protocol", "prompt-xray", "games/echo-tide", "arena", "passport", "passport/lumi", "passport/vega", "reasoning-tree", "games/latent-odyssey", "vision-lab", "red-team", "games/diffusion-forge", "compute-lab", "games/world-pulse", "party-prompt", "lora-studio", "showcase", "games/moe-router", "voice-lab", "rlhf-studio", "games/attention-galaxy", "energy-lab", "mcp-arcade", "games/pip-makes-a-friend", "games/robo-kitchen", "protein-lab", "context-lab", "verify-lab", "bias-lab", "token-lab", "search-lab", "temp-lab"]
        directories.extend(["ai-news-lab", "ai-news-lab/challenge", "ai-news-lab/detective"])
        directories.append("ai-news-lab/agent")
        directories.append("briefing/archive")
        directories.extend(sorted((p.parent.relative_to(ROOT).as_posix()
                                   for p in (ROOT / "briefing/archive").glob("*/edition.json")), reverse=True))
        urls = [HOME + path + "/" for path in paths]
        new_urls = [HOME + path + "/" for path in directories]
        self.assertEqual([n.text for n in sitemap.findall(".//{*}loc")],
                         [HOME, wingman, HOME + "games/loophole-bot/", HOME + "games/fix-the-prompt/", HOME + "games/neural-racing/", *urls, *new_urls])
        prompt = Page()
        prompt.feed((ROOT / "games/fix-the-prompt/index.html").read_text(encoding="utf-8"))
        self.assertEqual([a["href"] for t, a in prompt.tags if t == "link" and a.get("rel") == "canonical"],
                         [HOME + "games/fix-the-prompt/"])
        self.assertFalse(any("noindex" in a.get("content", "") for t, a in prompt.tags if t == "meta"))
        for path, url in zip(paths, urls):
            page = Page()
            page.feed((ROOT / path / "index.html").read_text(encoding="utf-8"))
            self.assertEqual([a["href"] for t, a in page.tags if t == "link" and a.get("rel") == "canonical"], [url])
            self.assertEqual(sum(t == "h1" for t, _ in page.tags), 1)
            self.assertTrue(any(t == "a" and a.get("href") == "/" + path + "/" for t, a in self.page.tags))
            for tag, attrs in page.tags:
                value = attrs.get("src") or attrs.get("href") or ""
                if not value or value.startswith("https://"):
                    continue
                local = ROOT / urlsplit(urljoin(HOME, value)).path.lstrip("/")
                self.assertTrue((local / "index.html" if local.is_dir() else local).is_file(), value)
            if path in ("real-or-ai", "hallucination-hunter"):
                self.assertEqual(self.challenge_ids(page), self.challenge_ids(self.page))
            if path == "briefing":
                self.assertTrue(any(t == "a" and a.get("href") == "/play-the-news/" for t, a in page.tags))
        self.assertIn("Sitemap: " + HOME + "sitemap.xml", (ROOT / "robots.txt").read_text())
        self.assertEqual(self.meta["og:url"], HOME)

    @staticmethod
    def challenge_ids(page):
        ids = [a["id"] for _, a in page.tags if "id" in a]
        return ids[ids.index("daily-challenge"):ids.index("resetHallucinationBtn") + 1]

    def test_discovery_without_javascript(self):
        urls = [n.text for n in ET.parse(ROOT / "sitemap.xml").findall(".//{*}loc")]
        titles, descriptions, links, entities = set(), set(), {}, {}
        for url in urls:
            with self.subTest(url=url):
                page = Page()
                page.feed((ROOT / urlsplit(url).path.lstrip("/") / "index.html").read_text(encoding="utf-8"))
                meta = {a.get("property", a.get("name")): a.get("content") for t, a in page.tags if t == "meta"}
                title = page.content["title"]
                self.assertTrue(title and meta["description"])
                self.assertNotIn(title, titles)
                self.assertNotIn(meta["description"], descriptions)
                titles.add(title)
                descriptions.add(meta["description"])
                self.assertEqual(meta["og:title"], title)
                self.assertEqual(meta["og:description"], meta["description"])
                self.assertEqual(meta["og:url"], url)
                self.assert_local_file(meta["og:image"])
                self.assertNotIn("noindex", meta.get("robots", "").lower())
                self.assertEqual([a["href"] for t, a in page.tags if t == "link" and a.get("rel") == "canonical"], [url])
                self.assertEqual(sum(t == "h1" for t, _ in page.tags), 1)
                base = next((urljoin(url, a["href"]) for t, a in page.tags if t == "base"), url)
                links[url] = {urljoin(base, a["href"]) for t, a in page.tags if t == "a" and a.get("href")}
                if "script" in page.content:
                    entity = json.loads(page.content["script"])
                    self.assertEqual(entity["@context"], "https://schema.org")
                    self.assertEqual(entity["url"], url)
                    self.assertEqual(entity["description"], meta["description"])
                    entities[url] = entity

        for part in entities[HOME + "teachers/"]["hasPart"]:
            lesson = part["url"]
            incoming = {src for src, targets in links.items() if src != lesson and lesson in targets}
            self.assertIn(HOME + "teachers/", incoming)
            self.assertGreaterEqual(len(incoming), 3, lesson)
        packs = HOME + "teachers/family-adventures/"
        self.assertEqual(entities[packs]["@type"], "LearningResource")
        self.assertTrue(entities[packs]["isAccessibleForFree"])
        for src in ("teachers/", "family/", "passport/"):
            self.assertIn(packs, links[HOME + src])
        week = HOME + "teachers/ai-literacy-challenge/"
        self.assertEqual(entities[week]["@type"], "LearningResource")
        self.assertTrue(entities[week]["isAccessibleForFree"])
        self.assertEqual(entities[week]["timeRequired"], "PT50M")
        for src in (HOME + "teachers/", packs):
            self.assertIn(week, links[src])
        self.assertEqual(entities[HOME + "creator-studio/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "podcast/"]["@type"], "PodcastSeries")
        self.assertTrue(entities[HOME + "podcast/"]["isAccessibleForFree"])
        self.assertEqual(entities[HOME + "podcast/"]["webFeed"], HOME + "podcast.xml")
        self.assertEqual(entities[HOME + "agent-lab/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "prompt-xray/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "arena/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "passport/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "passport/vega/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "passport/lumi/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "reasoning-tree/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "vision-lab/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "red-team/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "compute-lab/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "party-prompt/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "lora-studio/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "showcase/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "voice-lab/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "rlhf-studio/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "energy-lab/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "mcp-arcade/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "protein-lab/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "context-lab/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "verify-lab/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "bias-lab/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "token-lab/"]["@type"], "WebApplication")
        self.assertEqual(entities[HOME + "search-lab/"]["@type"], "WebApplication")
        reachable = {HOME}
        for _ in range(2):
            reachable.update(set().union(*(links[url] for url in reachable)) & set(urls))
        self.assertEqual(set(urls), reachable)
        for directory, kind, count in [("games/", "VideoGame", 19), ("teachers/", "LearningResource", 12),
                                       ("labs/", "LearningResource", 5), ("missions/", "LearningResource", 10)]:
            hub = HOME + directory
            parts = entities[hub]["hasPart"]
            self.assertEqual(len({part["url"] for part in parts}), count)
            for part in parts:
                self.assertIn(part["url"], links[hub])
                target = entities[part["url"]]
                self.assertEqual(target["@type"], kind)
                self.assertIn(part["name"], [target["name"], target.get("alternateName")])
                self.assertTrue(target["isAccessibleForFree"])

    def test_family_art_is_consistent_across_pages(self):
        def read_tags(path):
            page = Page()
            page.feed((ROOT / path / "index.html").read_text(encoding="utf-8"))
            return page.tags

        stage = read_tags("game-night")
        scenes = {a["id"]: a for tag, a in stage if tag in {"img", "video"} and "id" in a}
        still = scenes["gameStill"]["src"]
        self.assertEqual(still, scenes["gameClip"]["poster"])
        self.assert_local_file(still)
        self.assert_local_file(scenes["lineupScene"]["src"])
        for path in ("family", "games"):
            images = {a.get("src") for t, a in read_tags(path) if t == "img"}
            self.assertIn("/" + still, images)
            if path == "family":
                self.assertIn("/" + scenes["portraitScene"]["src"], images)
        cards = [a["content"] for t, a in stage + read_tags("games/loophole-bot")
                 if t == "meta" and a.get("property", a.get("name")) in {"og:image", "twitter:image"}]
        self.assertEqual(cards, [HOME + still.replace(".webp", ".jpg")] * 3)
        self.assert_local_file(cards[0])

    def test_family_profiles_and_games_are_linkable_without_scripts(self):
        page = Page()
        page.feed((ROOT / "family/index.html").read_text(encoding="utf-8"))
        self.assertTrue(any(t == "a" and a.get("href") == "/family/" for t, a in self.page.tags))
        picks = {"billy": "/real-or-ai/", "kaia": "/spot-the-scam/", "kip": "/games/neural-racing/",
                 "lumi": "/games/loophole-bot/", "vega": "/games/fix-the-prompt/"}
        links = {a["href"] for t, a in page.tags if t == "a"}
        profiles = {}
        for tag, attrs in page.tags:
            if tag == "article":
                self.assertNotIn("hidden", attrs)
                profile = attrs["id"]
                self.assertIn("#" + profile, links)
                self.assertNotIn(profile, profiles)
                profiles[profile] = None
            if tag == "a" and attrs.get("class") == "game":
                profiles[profile] = attrs["href"]
                self.assert_local_file(attrs["href"] + "index.html")
            if "src" in attrs:
                self.assert_local_file(attrs["src"])
        self.assertEqual(profiles, picks)
        parts = json.loads(page.content["script"])["hasPart"]
        self.assertEqual({p["url"] for p in parts}, {HOME + "family/#" + name for name in picks})
        self.assertEqual([urlsplit(a["src"]).path for t, a in page.tags if t == "script" and "src" in a],
                         ["/family/family.js", "/assets/mobile-bottom-nav.js"])

    def test_parent_activities_are_linkable_and_private_without_scripts(self):
        page = Page()
        page.feed((ROOT / "parents/index.html").read_text(encoding="utf-8"))
        self.assertTrue(any(t == "a" and a.get("href") == "/parents/" for t, a in self.page.tags))
        anchors = {a["id"] for _, a in page.tags if "id" in a}
        links = {a["href"] for t, a in page.tags if t == "a"}
        self.assertIn("#agreement", links)
        self.assertLessEqual({link[1:] for link in links if link.startswith("#")}, anchors)
        activities = [a for t, a in page.tags if t == "article"]
        self.assertEqual(len(activities), 4)
        for activity in activities:
            self.assertIn("#" + activity["id"], links)
            self.assertNotIn("hidden", activity)
            self.assertIn(activity["aria-labelledby"], anchors)
        choices = [a for t, a in page.tags if t == "details" and "name" in a]
        groups = {a["name"] for a in choices}
        self.assertEqual(len(groups), len(activities))
        for name in groups:
            answers = [a for a in choices if a["name"] == name]
            self.assertEqual(len(answers), 3)
            self.assertEqual(sum("data-best" in a for a in answers), 1)
        for tag, attrs in page.tags:
            self.assertNotIn(tag, {"form", "input", "textarea", "iframe"})
            if "src" in attrs:
                self.assert_local_file(attrs["src"])
        self.assertEqual([urlsplit(a["src"]).path for t, a in page.tags if t == "script" and "src" in a],
                         ["/parents/guide.js", "/assets/mobile-bottom-nav.js"])

    def test_lesson_guides_match_projector_and_handouts(self):
        from scripts.classroom_guides import GUIDES, render
        from scripts.learning_week import WEEK, FAMILY

        lessons = json.loads((ROOT / "teachers/activities.json").read_text(encoding="utf-8"))
        self.assertEqual(GUIDES.keys(), lessons.keys())
        self.assertEqual({guide["host"] for guide in GUIDES.values()}, set(WEEK))
        for key, lesson in lessons.items():
            path = ROOT / "teachers" / GUIDES[key]["slug"] / "index.html"
            page = path.read_text(encoding="utf-8")
            self.assertEqual(page, render(key, lesson), "Run python3 scripts/classroom_guides.py")
            host = GUIDES[key]["host"]
            self.assertIn(f'href="/teachers/ai-literacy-challenge/#{host}"', page)
            self.assertIn(f'href="/passport/#{FAMILY[host]["badge"]}"', page)
            self.assertIn(f'Teach day {list(WEEK).index(host) + 1}', page)
            self.assertIn(f'href="/teachers/present/?activity={key}"', page)
            for audience in ("student", "key"):
                pdf = f"/teachers/{key}-{audience}.pdf"
                self.assertIn(f'href="{pdf}"', page)
                self.assert_local_file(pdf)

    def test_classroom_week_is_printable_and_matches_the_adventures(self):
        from scripts.learning_week import CHALLENGE, FAMILY, FINALE, WEEK, render_week

        html = (CHALLENGE / "index.html").read_text(encoding="utf-8")
        self.assertEqual(html, render_week(html), "Run python3 scripts/learning_week.py")
        self.assertIn(FINALE, html)
        self.assertEqual(list(WEEK), ["kaia", "billy", "kip", "lumi", "vega"])
        self.assertEqual(set(WEEK), set(FAMILY))
        for role in ("student", "teacher"):
            self.assert_local_file(f"/teachers/ai-literacy-challenge/{role}-pack.pdf")
        for day, host in enumerate(WEEK, 1):
            article = html.split(f'<article class="case {host}"', 1)[1].split("</article>", 1)[0]
            self.assertIn(f'id="{host}"', article)
            self.assertIn(f'href="/teachers/present/?adventure={host}&amp;week=1"', article)
            self.assertIn(f'href="/passport/#{FAMILY[host]["badge"]}"', article)
            for role in ("student", "teacher"):
                self.assertIn(f'href="./{role}-pack.pdf#page={day + 1}"', article)

    def test_practice_examples_match_photo_pack(self):
        pack = json.loads((ROOT / "assets/challenges.json").read_text(encoding="utf-8"))
        rounds = {Path(item["assets"]["photo_a"]["src"]).stem: item for item in pack["additional_photos"]}
        html = (ROOT / "real-or-ai/index.html").read_text(encoding="utf-8")
        examples = html.split('<article class="quiz-example">')[1:]
        self.assertEqual(len(examples), 3)
        seen = set()
        for block in examples:
            block = block.split("</article>")[0]
            page = Page()
            page.feed(block)
            images = [a["src"] for t, a in page.tags if t == "img"]
            links = [a["href"] for t, a in page.tags if t == "a"]
            key = Path(images[0]).stem
            seen.add(key)
            data = rounds[key]
            a, b = data["assets"]["photo_a"], data["assets"]["photo_b"]
            self.assertEqual(images, ["/" + a["src"], "/" + b["src"]])
            self.assertIn(data["source"]["source_page"], links)
            self.assertIn(f"/real-or-ai/?round={key}&practice=1", links)
            answer = "A" if a["is_ai"] else "B"
            self.assertIn(f"AI made image {answer}.", block.split("</summary>")[1])
        self.assertEqual(len(seen), 3)

    def test_game_is_first_in_document_order(self):
        ids = [a["id"] for _, a in self.page.tags if "id" in a]
        self.assertLess(ids.index("daily-challenge"), ids.index("heroBillyStage"))
        self.assertLess(ids.index("hallucinationList"), ids.index("audioCard"))
        self.assertLess(ids.index("audioCard"), ids.index("cinematic-arcade"))

    def test_search_and_social_previews_match(self):
        schema = json.loads(self.page.content["script"])
        self.assertEqual((schema["@type"], schema["url"], schema["name"]), ("WebSite", HOME, "Billy Loops"))
        self.assertEqual(schema["description"], self.meta["description"])
        self.assertEqual(self.meta["twitter:site"], "@billyloopsdev")
        for prefix in ("og:", "twitter:"):
            self.assertEqual(self.meta[prefix + "title"], self.page.content["title"])
            self.assertEqual(self.meta[prefix + "description"], self.meta["description"])
            self.assertEqual(self.meta[prefix + "image"], self.meta["og:image"])
            self.assertTrue(self.meta[prefix + "image:alt"])
        self.assert_local_file(self.meta["og:image"])

    def assert_local_file(self, value):
        url = urlsplit(urljoin(HOME, value))
        self.assertEqual((url.scheme, url.netloc), ("https", "billyloops.com"))
        path = url.path.lstrip("/") or "index.html"
        self.assertTrue((ROOT / path).is_file(), value)

    def test_wordmark_and_favicon_are_self_contained_vectors(self):
        marks = [a["src"] for tag, a in self.page.tags if tag == "img" and a.get("alt") == "Billy Loops"]
        self.assertEqual(len(marks), 2)
        self.assertEqual(marks[0], marks[1])
        icon, = [a["href"] for tag, a in self.page.tags if tag == "link" and a.get("rel") == "icon"]
        for path in [marks[0], icon]:
            svg = ET.parse(ROOT / path).getroot()
            self.assertEqual(svg.tag, "{http://www.w3.org/2000/svg}svg")
            self.assertIn("viewBox", svg.attrib)
            self.assertFalse(svg.findall(".//{*}image") or svg.findall(".//{*}script"))

    def test_static_resources_and_feed_links_resolve_locally(self):
        for tag, attrs in self.page.tags:
            for key in ("src", "poster", "href") if tag == "link" else ("src", "poster"):
                if key in attrs and not attrs[key].startswith("data:"):
                    self.assert_local_file(attrs[key])
        self.assertEqual(sum(tag == "h1" for tag, _ in self.page.tags), 1)
        self.assertTrue(any(t == "a" and a.get("href") == "/feed.json" for t, a in self.page.tags))
