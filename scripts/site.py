"""Assemble the optional static gallery edition in a new build/ directory."""
from pathlib import Path
from base64 import b64encode
from hashlib import sha256
from shutil import copyfile
import re
import json

base = Path("dist")
out = Path("build")
if out.exists():
    raise SystemExit("Choose an empty destination by moving the previous build/ aside first.")
source = (base / "index.html").read_text()
guide = Path("AGENTS.md")
if not guide.read_text().startswith("# USS Enterprise contributor guide\n"):
    raise SystemExit("Expected the public USS Enterprise contributor guide.")
site = "https://uss-enterprise.mensajay.chatgpt.site"

def link_guides(html, path):
    title = re.search(r"<title>([^<]+)</title>", html)[1]
    description = re.search(r'<meta name="description" content="([^"]+)"', html)[1]
    preview = f"""<link rel="canonical" href="{site}{path}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="USS Enterprise" />
    <meta property="og:title" content="{title}" />
    <meta property="og:description" content="{description}" />
    <meta property="og:url" content="{site}{path}" />
    <meta property="og:image" content="{site}/films/wide.jpg" />
    <meta property="og:image:width" content="1280" />
    <meta property="og:image:height" content="576" />
    <meta property="og:image:alt" content="The USS Enterprise above Earth" />
    <meta name="twitter:card" content="summary_large_image" />"""
    links = """<link rel="help" type="text/markdown" href="/AGENTS.md" title="Fork and edit the bridge" />
    <link rel="alternate" type="text/plain" href="/llms.txt" title="Agent index" />
    <link rel="external" href="https://github.com/gameified-films/uss-enterprise" title="Editable source on GitHub" />
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "SoftwareSourceCode",
        "name": "USS Enterprise",
        "author": {"@type": "Organization", "name": "gameified-films"},
        "programmingLanguage": "JavaScript",
        "codeRepository": "https://github.com/gameified-films/uss-enterprise",
        "subjectOf": {"@type": "TechArticle", "url": "/AGENTS.md"}
      }
    </script>"""
    return html.replace("</head>", preview + "\n    " + links + "\n  </head>")

source = link_guides(source, "/")
module, = (base / "assets").glob("index-*.js")
code = module.read_text()
# The hosted player supplies the video URL, including Safari blob playback.
code, count = re.subn(r'\w+\.src="\./opening\.mp4",', "", code)
if count != 1 or code.count("./arrival.m4a") != 1:
    raise SystemExit("Vite output changed. Check the media paths before assembling the site.")
cue = b64encode((base / "arrival.m4a").read_bytes()).decode("ascii")
code = code.replace("./arrival.m4a", "data:audio/mp4;base64," + cue)
source = source.replace(module.name, "bridge.js")
source=source.replace('</head>', '''    <style>
      .title-links{
        position:absolute;z-index:3;top:max(20px,env(safe-area-inset-top));
        right:max(24px,env(safe-area-inset-right));left:max(24px,env(safe-area-inset-left));
        display:flex;justify-content:flex-end;flex-wrap:wrap;gap:12px;
      }
      .title-links > *{
        font:500 .92rem -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
        display:flex;align-items:center;justify-content:center;gap:.65rem;
        min-height:44px;padding:0 1.2rem;white-space:nowrap;text-decoration:none;
        color:#e5f2ff;background:#040f20bb;border:1px solid #b7daff4a;border-radius:2rem;
        backdrop-filter:blur(10px);box-shadow:0 4px 24px #0003;transition:background .18s;
      }
      .title-links svg{width:18px;height:18px;stroke-width:1.6}
      .title-links a svg{fill:currentColor;stroke:none}
      .title-links > :is(:hover,:focus-visible){background:#1c354f;border-color:#bbddff}
      .title-links > :focus-visible{outline:2px solid #8bd8ff;outline-offset:2px}
      @media(max-width:680px),(max-height:500px){
        .title-links{right:max(12px,env(safe-area-inset-right));left:max(12px,env(safe-area-inset-left));top:max(12px,env(safe-area-inset-top));gap:8px}
        .title-links > *{font-size:.875rem;gap:.45rem;padding:0 .8rem}
      }
      @media(max-width:420px){
        .title-links{justify-content:center}
        .title-links > *{padding:0 .6rem;gap:.35rem}
      }
      @media(max-width:374px){.title-links svg{display:none}}
    </style>\n  </head>''')
source=source.replace('preload="auto"','preload="metadata"')
source=source.replace('<div id="titleCard">','''<div id="titleCard">
        <nav class="title-links" aria-label="Project links">
          <a href="https://github.com/gameified-films/uss-enterprise" target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.65 7.65 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>
            View on GitHub
          </a>
          <button type="button" class="library" onclick="location.assign('/films/')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="m10 9 5 3-5 3z" fill="currentColor" stroke="none"/></svg>
            Clips &amp; downloads
          </button>
        </nav>''')
source=source.replace('Enter bridge <svg viewBox="0 0 24 24"><path d="M3 12h17m-7-7 7 7-7 7" /></svg>', 'Enter bridge')
source=source.replace('<summary>NCC–1701 &nbsp; / &nbsp; DECK 01</summary>', '<summary>NCC–1701 &nbsp; / &nbsp; DECK 01</summary>\n              <p><a href="/films/">Watch and download game recordings</a></p>\n              <p><a href="/AGENTS.md" target="_blank" rel="noopener">Fork and edit the bridge (AGENTS.md)</a> · <a href="https://github.com/gameified-films/uss-enterprise" target="_blank" rel="noopener">GitHub source</a></p>')
source=source.replace('<script type="module" crossorigin', '<script src="./assets/playback.js"></script>\n    <script type="module" crossorigin')
source=source.replace('  </body>', '''    <script>
      const player = document.getElementById('film')
      const startButton = document.getElementById('playOpening')
      const replayButton = document.getElementById('replay')
      const durationLabel = startButton.querySelector('span')
      startButton.disabled = replayButton.disabled = true
      durationLabel.textContent = 'Loading…'
      firstLight.load(player, './films/First-Light-Widescreen-42s.mp4', () => {
        durationLabel.textContent = '0:42'
        startButton.disabled = replayButton.disabled = false
      }, () => { document.getElementById('mediaError').hidden = false })
    </script>
  </body>''')
# Keep the stable path, invalidating cached code only when the shipped bytes change.
version = sha256(code.encode()).hexdigest()[:12]
source = source.replace('src="./assets/bridge.js"', f'src="./assets/bridge.js?v={version}"')

copies = {
    guide: "AGENTS.md",
    Path("site/llms.txt"): "llms.txt",
    Path("site/playback.js"): "assets/playback.js",
}
for name in ["bridge.webp", "departure.webp", "THREE-LICENSE.txt", "space/CREDITS.txt"]:
    copies[base / name] = name
for pattern in ["sound/v03/*.wav", "sound/CREDITS.txt", "space/*.webp", "optics/*.webp", "assets/index-*.css"]:
    for path in base.glob(pattern):
        copies[path] = path.relative_to(base)
for slug in ("wide", "square", "portrait"):
    copies[base / f"watch/{slug}.jpg"] = f"films/{slug}.jpg"
recordings = json.loads(Path("scripts/recordings.json").read_text())
for local, info in recordings.items():
    copies[base / "watch" / local] = "films/" + info["remote"]
missing = [str(path) for path in copies if not path.is_file()]
if missing:
    raise SystemExit("Missing local assets " + ", ".join(missing))
for path, relative in copies.items():
    target = out / relative
    target.parent.mkdir(exist_ok=True, parents=True)
    copyfile(path, target)
(out / "assets/bridge.js").write_text(code)
(out / "index.html").write_text(source)
(out / "films/index.html").write_text(link_guides(Path("site/films/index.html").read_text(), "/films/"))
