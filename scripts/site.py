"""Assemble the optional static gallery edition in a new build/ directory."""
from pathlib import Path
from base64 import b64encode
from shutil import copyfile
import re

base = Path("dist")
out = Path("build")
if out.exists():
    raise SystemExit("Choose an empty destination by moving the previous build/ aside first.")
source = (base / "index.html").read_text()
guide = Path("AGENTS.md")
if not guide.read_text().startswith("# Star Trek Enterprise contributor guide\n"):
    raise SystemExit("Expected the public Star Trek Enterprise contributor guide.")
def link_guides(html):
    links = """<link rel="help" type="text/markdown" href="/AGENTS.md" title="Fork and edit the bridge" />
    <link rel="alternate" type="text/plain" href="/llms.txt" title="Agent index" />
    <link rel="external" href="https://github.com/gameified-films/st-enterprise" title="Editable source on GitHub" />
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "SoftwareSourceCode",
        "name": "Star Trek Enterprise",
        "author": {"@type": "Organization", "name": "gameified-films"},
        "programmingLanguage": "JavaScript",
        "codeRepository": "https://github.com/gameified-films/st-enterprise",
        "subjectOf": {"@type": "TechArticle", "url": "https://star-trek-enterprise.mensajay.chatgpt.site/AGENTS.md"}
      }
    </script>"""
    return html.replace("</head>", links + "\n  </head>")

source = link_guides(source)
module, = (base / "assets").glob("index-*.js")
code = module.read_text()
# The hosted player supplies the video URL, including Safari blob playback.
code, count = re.subn(r'\w+\.src="\./opening\.mp4",', "", code)
if count != 1 or code.count("./arrival.m4a") != 1:
    raise SystemExit("Vite output changed. Check the media paths before assembling the site.")
cue = b64encode((base / "arrival.m4a").read_bytes()).decode("ascii")
code = code.replace("./arrival.m4a", "data:audio/mp4;base64," + cue)
source = source.replace(module.name, "bridge.js")
source=source.replace('<title>USS Enterprise • Bridge 01</title>', '''<title>Enterprise · Bridge 01</title>
    <meta name="description" content="Walk the Enterprise bridge, take the captain’s chair, and watch First Light. An unofficial 3D Star Trek fan project." />
    <meta property="og:title" content="First Light · Enterprise Bridge"/>
    <meta property="og:description" content="Step onto the 2009 Enterprise bridge and watch the opening game recording."/>
    <style>
      #titleCard .library{position:absolute;z-index:3;top:max(20px,env(safe-area-inset-top));right:max(24px,env(safe-area-inset-right));font:500 .92rem -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;display:flex;align-items:center;gap:.65rem;min-height:44px;border:1px solid #b7daff4a;border-radius:2rem;padding:0 1.2rem;background:#040f20bb;backdrop-filter:blur(10px);color:#e5f2ff;box-shadow:0 4px 24px #0003;}
      .library svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.6}
      #titleCard .library:hover,#titleCard .library:focus-visible{background:#1c354f;border-color:#bbddff}
      @media(max-width:680px),(max-height:500px){#titleCard .library{right:max(12px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));min-height:41px;font-size:.875rem;padding:0 .9rem}}
    </style>''')
source=source.replace('preload="auto"','preload="metadata"')
source=source.replace('<div id="titleCard">','''<div id="titleCard">
        <button type="button" class="library" onclick="location.assign('/films/')">
         <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="m10 9 5 3-5 3z" fill="currentColor" stroke="none"/></svg>
         Films &amp; downloads
        </button>''')
source=source.replace('Enter bridge <svg viewBox="0 0 24 24"><path d="M3 12h17m-7-7 7 7-7 7" /></svg>', 'Enter bridge')
source=source.replace('<summary>NCC–1701 &nbsp; / &nbsp; DECK 01</summary>', '<summary>NCC–1701 &nbsp; / &nbsp; DECK 01</summary>\n              <p><a href="/films/">Watch and download First Light</a></p>\n              <p><a href="/AGENTS.md" target="_blank" rel="noopener">Fork and edit the bridge (AGENTS.md)</a> · <a href="https://github.com/gameified-films/st-enterprise" target="_blank" rel="noopener">GitHub source</a></p>')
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
source=source.replace('src="./assets/bridge.js"','src="./assets/bridge.js?v=13"')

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
for slug, label in [("wide", "Widescreen"), ("square", "Square-1x1"), ("portrait", "Reels-9x16")]:
    copies[base / f"watch/{slug}.jpg"] = f"films/{slug}.jpg"
    for duration in (28, 42):
        copies[base / f"watch/{slug}-{duration}.mp4"] = f"films/First-Light-{label}-{duration}s.mp4"
missing = [str(path) for path in copies if not path.is_file()]
if missing:
    raise SystemExit("Missing local assets " + ", ".join(missing))
for path, relative in copies.items():
    target = out / relative
    target.parent.mkdir(exist_ok=True, parents=True)
    copyfile(path, target)
(out / "assets/bridge.js").write_text(code)
(out / "index.html").write_text(source)
(out / "films/index.html").write_text(link_guides(Path("site/films/index.html").read_text()))
