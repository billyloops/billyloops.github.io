import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { newsEdition, validSnapshot } from '../assets/news-rounds.js';

const home = 'https://billyloops.com';
const hub = '/briefing/archive/';
const image = home + '/assets/character/homepage-hero-og.jpg';
const read = path => readFileSync(path, 'utf8');
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const words = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const day = date => new Date(date).toLocaleDateString('en-US', {
  month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});
const time = date => `<time datetime="${date}">${day(date)}</time>`;
const headline = game => game.headline.replace(/^Show HN:\s*/i, '');
const link = game => `<a href="${hub}${game.date}/">${escape(headline(game))}</a>`;

function external(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol === 'https:' && !url.username && !url.password &&
        /\.[a-z]{2,}$/i.test(url.hostname) && !/(^|\.)(billyloops\.com|invalid|localhost|local|test)$/i.test(url.hostname)) {
      url.hash = '';
      return url.href;
    }
  } catch { /* No usable source. */ }
  return '';
}

function snapshot(feed, today) {
  const game = newsEdition(feed);
  if (!game || game.date > today || !validSnapshot(game, game.date) || !external(game.source)) return;
  const { big_story: story, try_today: activity, safety_watch: safety } = feed.news_cards;
  const fields = [headline(game), game.summary, story.why_care, activity?.how_to,
    activity?.starter_prompt, safety?.quick_fix];
  if (!fields.every((s, i) => typeof s === 'string' && s.length <= 500 &&
      words(s).length >= [10, 65, 25, 25, 25, 20][i]) ||
      /^(Everyday AI Tools Keep Getting Simpler|New AI updates focus on faster, simpler|Practical tools that save a few minutes|The 60-Second Plain-English Translator|Pause Before Clicking Urgent AI-Written Texts)/im
        .test([...fields, activity.title, safety.title].join('\n'))) return;
  // Explicitly select fields. Written rounds may also carry generator metadata.
  game.rounds = game.rounds.map(({ label, evidence, question, why, correct, choices }) =>
    ({ label, evidence, question, why, correct, choices }));
  const entry = {
    game,
    why: story.why_care,
    activity: activity.how_to,
    prompt: activity.starter_prompt,
    tip: safety.quick_fix,
    coverage: external(story.coverage_url),
  };
  if (typeof activity?.answer_check === 'string' && activity.answer_check.trim() && activity.answer_check.length <= 320) {
    entry.answer_check = activity.answer_check.trim();
  }
  if (['official', 'reporting', 'discussion', 'test'].includes(story?.source_type)) {
    entry.source_type = story.source_type;
  }
  if (['New', 'Updated', 'Still developing'].includes(story?.update_state)) {
    entry.update_state = story.update_state;
  }
  if (feed?.depth_layers && typeof feed.depth_layers === 'object') {
    entry.depth_layers = feed.depth_layers;
  }
  return entry;
}

function page(path, title, description, entity, content) {
  const url = home + path;
  const schema = { '@context': 'https://schema.org', url, description, image, ...entity };
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(title)}</title>
  <meta name="description" content="${escape(description)}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="${entity['@type'] === 'Article' ? 'article' : 'website'}">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${image}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="stylesheet" href="/assets/briefing-archive.css">
  <script type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>
  <script type="module" src="/assets/page-view.js?v=4"></script>
</head>
<body>
  <header>
    <a href="/"><img src="/assets/billy-loops.svg" alt="Billy Loops" width="156" height="28"></a>
    <a href="/briefing/">Today’s briefing</a>
  </header>
  <main>
${content}
  </main>
  <footer>
    <a href="/games/">All games</a>
    <a href="/play-the-news/">Play today’s news</a>
    <a href="/page-privacy/">Page privacy</a>
  </footer>
</body>
</html>
`;
}

function index(entries) {
  const title = 'Daily AI news archive';
  const intro = 'Catch up on AI news in plain English. Read the source, try a practical prompt and play a 60-second challenge from each briefing.';
  return page(hub, title + ' | Billy Loops', intro, { '@type': 'CollectionPage', name: title }, `    <div class="intro">
      <div><h1>${title}</h1><p>${intro}</p></div>
      <img src="/assets/character/curious.webp" alt="" width="155" height="155">
    </div>
    <ol>
${entries.map(({ game }, i) => `      <li>
        ${time(game.date)}
        <h2>${link(game)}</h2>${i ? '' : `
        <p>${escape(game.summary)}</p>
        <a class="button" href="${hub}${game.date}/">Read the briefing →</a>`}
      </li>`).join('\n')}
    </ol>`);
}

function source(url, label) {
  const host = new URL(url).hostname.replace(/^www\./, '');
  return `<a rel="noopener noreferrer" href="${escape(url)}">${label} · ${escape(host)}</a>`;
}

function sourceTypeLabel(url, sourceType) {
  const map = {
    official: 'Official source',
    reporting: 'Reporting',
    discussion: 'Source discussion',
    test: 'Independent test',
  };
  if (sourceType && map[sourceType]) return map[sourceType];
  const host = new URL(url).hostname.replace(/^www\./, '');
  if (['news.ycombinator.com', 'lobste.rs', 'reddit.com', 'community.openai.com'].includes(host)) return 'Source discussion';
  return 'Source';
}

function article({ game, why, activity, prompt, tip, coverage, answer_check: answerCheck, source_type: sourceType }, others) {
  const { date, summary, limits, bus } = game;
  const title = headline(game);
  const srcLabel = sourceTypeLabel(game.source, sourceType);
  const related = others.slice(0, 2).map(({ game }) => `<p>${link(game)}</p>`).join('\n      ');
  return page(hub + date + '/', title + ' | Billy Loops', summary, {
    '@type': 'Article', headline: title, datePublished: date, isAccessibleForFree: true,
    author: { '@type': 'Organization', name: 'Billy Loops', url: home + '/' },
    citation: [game.source, coverage].filter(Boolean),
  }, `    <a href="${hub}">← AI news archive</a>
    <article>
      ${time(date)}
      <h1>${escape(title)}</h1>
      <p class="lead">${escape(summary)}</p>
      <p class="sources">${source(game.source, srcLabel)}${coverage ? ' · ' + source(coverage, 'Coverage') : ''}</p>
      <h2>Why it matters</h2>
      <p>${escape(why)}</p>${limits ? `
      <p>${escape(limits)}</p>` : ''}
      <section>
        <h2>Play the News</h2>
        <p>${bus ? 'Use a fictional bus timetable to check how an AI responds to pressure.' : 'Try two questions from this briefing. Check each answer against the evidence.'}</p>
        <a class="button" href="/play-the-news/?edition=${date}">Play the 60-second challenge →</a>
      </section>
      <h2>Try it yourself</h2>
      <p>${escape(activity)}</p>
      <blockquote>${escape(prompt)}</blockquote>${answerCheck ? `
      <p><strong>What to check:</strong> ${escape(answerCheck)}</p>` : ''}
      <h2>Safety tip</h2>
      <p>${escape(tip)}</p>
    </article>
    <aside>
      <h2>Keep exploring</h2>
      ${related}
      <p><a href="/hallucination-hunter/">Hallucination Hunter</a> · <a href="/games/fix-the-prompt/">Fix the Prompt</a></p>
    </aside>`);
}

function save(path, contents) {
  if (!existsSync(path) || read(path) !== contents) writeFileSync(path, contents);
}

// The live page follows same-day corrections even when the archive stays frozen.
export function updatePreview(root, feed, today = new Date().toISOString().slice(0, 10)) {
  const entry = snapshot(feed, today);
  if (!entry) return;
  const { game } = entry;
  const path = join(root, 'briefing', 'index.html');
  const html = read(path);
  const block = /<!-- daily preview -->[\s\S]*?<!-- end daily preview -->/g;
  const matches = html.match(block);
  if (matches?.length !== 1) throw Error('Expected one daily preview in briefing/index.html');
  const previous = matches[0].match(/<time datetime="([\d-]+)"/)?.[1];
  if (previous && game.date < previous) return;
  save(path, html.replace(block, () => `<!-- daily preview -->
      ${time(game.date)}
      <h2>${escape(headline(game))}</h2>
      <p>${escape(game.summary)}</p>
      <!-- end daily preview -->`));
}

export function buildArchive(root, feed, today = new Date().toISOString().slice(0, 10)) {
  const dir = join(root, 'briefing', 'archive');
  mkdirSync(dir, { recursive: true });
  const entries = readdirSync(dir).filter(name => /^\d{4}-\d{2}-\d{2}$/.test(name)).map(date => {
    const entry = JSON.parse(read(join(dir, date, 'edition.json')));
    if (!validSnapshot(entry.game, date)) throw Error('Invalid saved edition ' + date);
    return entry;
  });
  const candidate = snapshot(feed, today);
  // Preserve the first qualifying snapshot for each day, even after a forced refresh.
  const added = !!candidate && !entries.some(({ game }) =>
    game.date === candidate.game.date || words(headline(game)) === words(headline(candidate.game)) ||
    words(game.summary) === words(candidate.game.summary) || external(game.source) === external(candidate.game.source));
  if (added) entries.push(candidate);
  if (!entries.length) return false;
  entries.sort((a, b) => b.game.date.localeCompare(a.game.date));
  const sitemap = join(root, 'sitemap.xml');
  const base = read(sitemap).replace(/  <!-- briefing archive -->[\s\S]*?  <!-- end briefing archive -->\r?\n/, '');
  if (!base.includes('</urlset>')) throw Error('Invalid sitemap');
  const locations = [hub, ...entries.map(({ game }) => hub + game.date + '/')];
  const urls = locations.map(path => `  <url><loc>${home}${path}</loc></url>`).join('\n');
  for (const [i, entry] of entries.entries()) {
    const folder = join(dir, entry.game.date);
    mkdirSync(folder, { recursive: true });
    if (entry === candidate) save(join(folder, 'edition.json'), JSON.stringify(entry, null, 2) + '\n');
    const nearby = entries.slice(i + 1, i + 3).concat(entries.slice(Math.max(0, i - 2), i).reverse());
    save(join(folder, 'index.html'), article(entry, nearby));
  }
  save(join(dir, 'index.html'), index(entries));
  save(sitemap, base.replace('</urlset>', `  <!-- briefing archive -->
${urls}
  <!-- end briefing archive -->
</urlset>`));
  return added;
}

if (resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  const feed = JSON.parse(read('assets/daily_loop.json'));
  const added = buildArchive(process.cwd(), feed);
  updatePreview(process.cwd(), feed);
  console.log(added ? 'Archived daily briefing.' : 'No new eligible briefing.');
}
