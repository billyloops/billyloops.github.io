// Run after npm run build from prototypes/kips-test-track.
import fs from "node:fs";
const dir = "../../games/pip-makes-a-friend";
const html = fs.readFileSync(process.argv[2] || "dist/index.html","utf8");
const app = html.match(/<script>([\s\S]*)<\/script>/)[1];
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
const page = html
  .replace(/<h1([^>]*)>(.*?)<\/h1>/g, (tag,attrs,title)=>title==="Pip Makes a Friend"?tag:'<div class="chapter-title" role="heading" aria-level="2"'+attrs+'>'+title+'</div>')
  .replace("<title>Billy’s Workshop V10 · Billy Loops</title>", `<title>Pip Makes a Friend · Billy Loops</title>
<meta name="description" content="Guide Pip and Byte through five free 3D robot puzzles. Teach a route, build a bridge and bring both friends home.">
<link rel="canonical" href="https://billyloops.com/games/pip-makes-a-friend/">
<meta property="og:title" content="Pip Makes a Friend · Billy Loops">
<meta property="og:url" content="https://billyloops.com/games/pip-makes-a-friend/">
<meta property="og:description" content="Guide Pip and Byte through five free 3D robot puzzles. Teach a route, build a bridge and bring both friends home.">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"VideoGame","name":"Pip Makes a Friend","description":"Guide Pip and Byte through five free 3D robot puzzles. Teach a route, build a bridge and bring both friends home.","url":"https://billyloops.com/games/pip-makes-a-friend/","isAccessibleForFree":true,"gamePlatform":"Web browser"}</script>
<meta property="og:image" content="https://billyloops.com/games/pip-makes-a-friend/cover.jpg">
<link rel="icon" href="/assets/loop-icon.svg">
<style>#pip-start{position:fixed;inset:0;z-index:99999;background:#09233e;color:white;display:grid;place-content:center;text-align:center;font:700 18px system-ui}#pip-start img{width:min(80vw,420px);border-radius:22px}#pip-start a{color:#74ffdf}</style>`)
  .replace("<style>"+css+"</style>",'<link rel="stylesheet" href="workshop.css">')
  .replace("<body>",`<body><div id="pip-start" role="status"><img src="cover.jpg" alt="Pip and Byte"><p>Loading Pip Makes a Friend…</p><noscript>Enable JavaScript to play.</noscript><a href="/games/">All games</a></div>`)
  .replace("<script>"+app+"</script>",`<script src="workshop.js"></script>
<script>
  const entry = document.getElementById("pip-start");
  if (document.getElementById("friend").onclick) {
    document.getElementById("friend").click();
    entry.remove();
  } else {
    entry.querySelector("p").textContent = "The workshop couldn’t load. Refresh to try again.";
  }
</script>`);
fs.mkdirSync(dir,{recursive:true});
for (const [name,data] of Object.entries({"index.html":page,"workshop.js":app,"workshop.css":css.replace(/\bh1\b/g,":is(h1,.chapter-title)")})) {
  fs.writeFileSync(dir+"/"+name,data.replace(/[ \t]+\n/g,"\n").trimEnd()+"\n");
}
