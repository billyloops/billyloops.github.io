import fs from "node:fs";
import { build } from "esbuild";
const read = (f) => fs.readFileSync(f, "utf8").replaceAll("\r\n", "\n");
const data = (f, type) =>
  "data:" + type + ";base64," + fs.readFileSync(f).toString("base64");
const css = (
  read("src/page.css") +
  read("src/lab.css") +
  read("src/workshop.css") +
  read("src/mission.css") +
  read("src/solo.css") +
  read("src/relay.css") +
  read("src/experiment.css") +
  read("src/invent.css") +
  read("src/yard.css") +
  read("src/friend.css")
)
  .replace(
    "OUTFITMEDIUM",
    data(
      "node_modules/@fontsource/outfit/files/outfit-latin-500-normal.woff2",
      "font/woff2",
    ),
  )
  .replace(
    "../assets/workshop.webp",
    data("assets/workshop.webp", "image/webp"),
  )
  .replace("COACHDATA", data("assets/coach.webp", "image/webp"))
  .replace("BADGEDATA", data("assets/badges.webp", "image/webp"))
  .replace("TABLEDATA", data("assets/table.webp", "image/webp"))
  .replace("REFDATA", data("assets/reference.webp", "image/webp"))
  .replace(
    "FONTDATA",
    data(
      "node_modules/@fontsource/outfit/files/outfit-latin-800-normal.woff2",
      "font/woff2",
    ),
  );
const js = (
  await build({
    entryPoints: ["src/main.mjs"],
    write: false,
    bundle: true,
    minify: true,
    loader: { ".mp3": "dataurl", ".glb": "binary", ".webp": "dataurl" },
    legalComments: "none",
    target: "es2020",
  })
).outputFiles[0].text;
const license =
  ["three", "@fontsource/outfit"]
    .map((n) => read("node_modules/" + n + "/LICENSE"))
    .join("\n") +
  "\nRapier 3D by Dimforge, Apache License 2.0.\n" +
  read("node_modules/playwright-core/LICENSE");
const html = read("src/page.html.in")
  .replace("<!--WORKSHOP-->", () => read("src/workshop.html.in"))
  .replace("<!--MISSION-->", () => read("src/mission.html.in"))
  .replace("<!--SOLO-->", () => read("src/solo.html.in"))
  .replace(
    "<!--RELAY-->",
    () =>
      read("src/relay.html.in") +
      read("src/experiment.html.in") +
      read("src/invent.html.in") +
      read("src/yard.html.in") +
      read("src/friend.html.in"),
  )
  .replace("/*STYLE*/", () => css)
  .replace("/*APP*/", () => js.replace(/<\/script/gi, "<\\/script"))
  .replace(
    "</body>",
    () =>
      '<template id="licenses">' +
      license.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
      "</template></body>",
  );
fs.mkdirSync("dist", { recursive: true });
fs.writeFileSync("dist/index.html", html);
console.log(Buffer.byteLength(html) + " bytes, offline");
