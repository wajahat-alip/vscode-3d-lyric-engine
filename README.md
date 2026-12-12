# vscode-3d-lyric-engine

Turn any MP3 into a **60 FPS `1080x1920` (9:16 vertical)** 3D VS Code kinetic lyric video in pure code—with spring-physics macro camera tracking, mirrored reflections, beat-synced optics, mechanical keyboard SFX, and a 3D split-screen terminal finale.

![Node.js >= 22.12](https://img.shields.io/badge/Node.js-%3E%3D22.12-339933?style=flat-square&logo=node.js&logoColor=white)
![Puppeteer](https://img.shields.io/badge/Puppeteer-Headless%20Chrome-40B5A4?style=flat-square&logo=puppeteer&logoColor=white)
![Python 3](https://img.shields.io/badge/Python%203-Stdlib%20Only-3776AB?style=flat-square&logo=python&logoColor=white)
![FFmpeg](https://img.shields.io/badge/FFmpeg-H.264%20%2F%20AAC-007808?style=flat-square&logo=ffmpeg&logoColor=white)

![Hero Showcase](assets/hero-showcase.png)

---

## Live Demo Video (60 FPS Engine Output)

Rendered directly by this engine (`out/video-no-music.mp4` scaled to `540x960` for fast inline playback, preserving procedural mechanical keyclick SFX). Full `1080x1920` 60 FPS output is attached to the [`v1.0.0` GitHub Release](https://github.com/wajahat-alip/vscode-3d-lyric-engine/releases/tag/v1.0.0).

https://raw.githubusercontent.com/wajahat-alip/vscode-3d-lyric-engine/main/assets/demo-preview.mp4

<p align="center">
  <a href="https://www.instagram.com/reel/DgvBKIOBlWr/" target="_blank">
    <img src="https://img.shields.io/badge/Watch_Full_Reel_With_Audio-Instagram-E4405F?style=for-the-badge&logo=instagram&logoColor=white" alt="Watch on Instagram" />
  </a>
</p>

---

## Visual Step-by-Step Guide (Zero Coding Needed)

![Step by Step Guide](assets/step-by-step-guide.png)

Once installed, you never need to edit HTML, CSS, or JavaScript to make videos for new songs. Just follow these plain-English steps:

### 1. Install Prerequisites (One-Time Setup)

Make sure these tools are installed on your computer:

- **Node.js `>= 22.12`** — [nodejs.org](https://nodejs.org/) (verify with `node -v`)
- **Python 3** — [python.org](https://www.python.org/) (uses Python's built-in standard library only—no `pip install` packages required)
- **FFmpeg & FFprobe** (available on your `PATH`):
  - **Windows:** `winget install Gyan.FFmpeg`
  - **macOS:** `brew install ffmpeg`
  - **Linux (Debian/Ubuntu):** `sudo apt update && sudo apt install ffmpeg`
- **Google Chrome or Chromium** — automatically detected in standard OS install locations (or set `CHROME_PATH` if installed elsewhere)

Then clone the repo and install the Node dependencies (`puppeteer-core` and bundled `jetbrains-mono` webfonts):

```bash
git clone https://github.com/wajahat-alip/vscode-3d-lyric-engine.git
cd vscode-3d-lyric-engine
npm install
```

### 2. Add Your Song (`song.mp3`)

Drop any MP3 file into the root folder (right next to `package.json` and `audio_analyze.py`) and name it **`song.mp3`**.

- Only the slice between `start` and `end` seconds in `lyrics.json` is clipped and rendered (`assets/audio_clip.mp3`).
- `audio_analyze.py` automatically detects BPM, beats, and downbeats into `assets/analysis.json`.

### 3. Update `lyrics.json`

Copy the **AI Prompt** below, fill in your song title, start/end timestamps, and vocal lines, and paste the output into `lyrics.json`.

- *(Optional)* Run `npm run preview` to render 9 keyframe PNGs in `out/preview/` in seconds.
- *(Optional)* Run `npm run tap` to tap `Space` along with the song in Chrome and auto-save line timestamps back to `lyrics.json`, or `npm run play` to preview the live animation in your browser.

### 4. Render Your Video (`npm run render`)

```bash
npm run render
```

The pipeline runs 4 parallel headless Chrome workers at `1080x1920` / `60 FPS`, synthesizes stereo mechanical keyclick audio (`assets/keyclicks.wav`), encodes via FFmpeg, validates streams with FFprobe, and saves:

| Output File | What It Contains |
| :--- | :--- |
| `out/video-with-music.mp4` | Final `1080x1920` 60 FPS video with clipped music + mechanical keyclicks mixed (`alimiter`). |
| `out/video-no-music.mp4` | Final `1080x1920` 60 FPS video with **keyclick & chime SFX only**—ideal when adding official trending audio inside TikTok, Instagram Reels, or YouTube Shorts. |
| `out/verify_grid.jpg` | 4x4 contact sheet across 16 evenly spaced frames for fast visual QA. |

---

## How the 3D Engine Works

![Engine Features](assets/features-visual.png)

1. **Macro Cursor-Chase Camera (`app.js`):** Critically damped spring physics (`x`, `y`, `scale`, `rx`, `ry`, `rz`) track the active typing caret across 13 alternating macro perspectives. The camera zooms in while typing, pulls back smoothly during instrumental pauses, pulses subtly on detected beats, adds horizontal whip-pan motion blur (`#whipBlur`) during fast line jumps, and clamps edges so code and popups stay inside the frame.
2. **Real Mirrored Under-Text Reflections (`style.css`):** Every typed line renders a dedicated 3D-transformed `.reflect` layer (`scaleY(-0.56) skewX(-6deg)`) blurred (`3.5px`), gradient-masked, and modulated by beat intensity—paired with a `#tiltShift` depth-of-field blur overlay and 26 floating parallax bokeh dust particles.
3. **IDE Effects & Mechanical Audio (`app.js` + `audio_analyze.py`):** JSON flags trigger glowing keyword `pill` capsules (`cyan`, `gold`, `crimson`), animated SVG `lens` error/warning squiggles + badges, floating `hover` tooltips, and `complete` IntelliSense `Tab` popups—each synced with procedurally synthesized stereo keystrokes, spacebars, `Enter`/`Tab` thocks, and chimes.
4. **3D Hinge-Flip Terminal Finale (`app.js` + `style.css`):** For the final `finaleSeconds` of the clip, the bottom panel rises on a 3D perspective hinge showing `PROBLEMS` diagnostics, flips to `TERMINAL` with pre-logs, types and runs your `command`, prints BPM-aware colored logs (`{bpm}` auto-populated), and displays the glowing `victory` state while resetting error counts to `0`.

---

## Unlimited Songs Workflow (Copy-Paste AI Prompt)

Copy everything inside the prompt box below, fill in your song details at the bottom, and paste it into Gemini, Claude, or ChatGPT to generate a brand-new `lyrics.json` for any song:

````text
You are generating a `lyrics.json` configuration file for my 3D VS Code Kinetic Lyric Video Engine.
Return ONLY valid, raw JSON (no markdown code fences, no commentary, no trailing commas).

### Goals & Creative Style
1. Convert every lyric line into expressive TypeScript/JavaScript chained-method coding syntax that captures the exact emotion and rhythm of the vocals (for example: `jenny.darling(youre, my).bestFriend;`, `imUsing(your, shirt).as(pillowCase);`, `we.shouldBe(lovers, instead);`).
2. Keep each `code` line concise (ideally 22-36 characters) so the 3D macro camera frames it cleanly on a 1080x1920 vertical screen without clipping.
3. During instrumental pauses, intros, drops, or emotional beats, insert short coding hooks or comments (for example: `// [0:05] sync: 160 BPM`, `const secrets = hidden.scan();`, `trace(heart.signals); // hidden`, `if (pulse > MAX) throw "CONFESS";`, `i.dontKnow(howTo).sayThis();`).
4. Timing rules (CRITICAL):
   - `start` and `end` are in absolute seconds of `song.mp3`. Clip duration is `D = end - start`.
   - Every line's `t` is in seconds **relative to clip start (`0.0`)**, NOT absolute song time.
   - Ensure `t + dur` finishes at least `0.25s` before the next line's `t` so typing and transitions breathe smoothly.
   - Leave at least `finaleSeconds` (default `6.0s`) + `0.3s` at the end of the clip after the last line finishes (`last_line.t + last_line.dur <= D - finaleSeconds - 0.3`) so the 3D `PROBLEMS -> TERMINAL` finale plays completely before the video ends.
5. Visual effects rules (CRITICAL - exact substring matching):
   - Add at most ONE (occasionally two) decorative properties per line so the video stays readable and punchy:
     - `pill`: `{ "text": "<exact substring in code>", "color": "cyan" | "gold" | "crimson" }` -> Highlight key emotional, hype, or punchline words (`cyan` for cool/tech/calm, `gold` for warmth/spotlight, `crimson` for confession/heartbreak/danger).
     - `lens`: `{ "type": "warn" | "error", "on": "<exact substring in code>", "msg": "<short 2-4 word diagnostic>" }` -> Draws an animated squiggle under `on` and pops a diagnostic badge on emotional tension lines.
     - `complete`: `"<exact identifier in code>"` -> Must be >= 3 characters and appear verbatim inside `code`. Triggers an IntelliSense ghost preview + `Tab` autocomplete pause (leave ~0.5s extra `dur` on lines with `complete`).
     - `hover`: `{ "on": "<exact substring in code>", "text": "<tooltip string>" }` -> Shows a floating VS Code tooltip above `on` during pauses.
   - NEVER use a substring in `pill.text`, `lens.on`, `complete`, or `hover.on` that does not appear character-for-character inside that line's `code`.
6. Finale section:
   - `problems`: 3 to 4 objects with `{ "sev": "ERR" | "WARN", "msg": "<witty code-meets-lyric error>", "loc": "<filename> <line>:<col>" }`.
   - `command`: Short runner command matching the filename (e.g., `"bun run track_name.ts"`).
   - `logs`: 3 to 4 objects with `{ "color": "#59e1ff" | "#ffd166" | "#c59bff" | "#ff6fb5", "text": "<aligned terminal log>" }`. Include `{bpm}` in one log line—the engine replaces `{bpm}` automatically with the detected BPM.
   - `victory`: Final green terminal status string (e.g., `"✓ done — 0 errors"`).

### Required JSON Schema
{
  "_help": "Short note describing song and clip",
  "start": 5,
  "end": 47,
  "bpm": null,
  "bpmRange": [90, 180],
  "finaleSeconds": 6.0,
  "filename": "song_name.ts",
  "lines": [
    {
      "code": "// [0:05] sync: init",
      "t": 0.05,
      "dur": 0.85,
      "pill": { "text": "init", "color": "cyan" }
    }
  ],
  "problems": [
    { "sev": "ERR", "msg": "...", "loc": "song_name.ts 4:12" }
  ],
  "command": "bun run song_name.ts",
  "logs": [
    { "color": "#59e1ff", "text": "[beat]    locked at {bpm} BPM" }
  ],
  "victory": "✓ done — 0 errors"
}

### My Song Details (Fill This In)
- Song Name: [e.g., Jenny (Hearteye Speed Mix)]
- Filename: [e.g., jenny.ts]
- Clip Start in song.mp3 (seconds): [e.g., 5]
- Clip End in song.mp3 (seconds): [e.g., 47]
- BPM Range (or exact BPM if known): [e.g., 90-180]
- Lyrics & Timestamps (include instrumental pauses):
[Paste timestamps and lines here, e.g.:
0:05 (0.0s) - [Intro beat / sync hook]
0:06 (1.0s) - Jenny, darling, you're my best friend
0:08.3 (3.3s) - [Pause - unspoken secrets]
0:11 (6.0s) - But there are a few things that you don't know of
...]
````

---

## `lyrics.json` Reference

### Top-Level Fields

| Key | Type | Default / Example | Description |
| :--- | :--- | :--- | :--- |
| `start` | `number` | `5` | Start time in seconds inside `song.mp3`. |
| `end` | `number` | `47` | End time in seconds inside `song.mp3` (clip duration = `end - start`). |
| `bpm` | `number \| null` | `null` | Manual BPM override; leave `null` for automatic beat detection. |
| `bpmRange` | `[number, number]` | `[90, 180]` | Search range `[min, max]` for Python BPM comb-filter detection. |
| `finaleSeconds` | `number` | `6.0` | Seconds reserved at the end of the clip for the 3D `PROBLEMS` -> `TERMINAL` finale. |
| `filename` | `string` | `"jenny.ts"` | Filename displayed in the editor tab, breadcrumbs, and terminal pre-log. |
| `lines` | `Line[]` | `[...]` | Ordered lyric-code lines with optional timestamps and effects. |
| `problems` | `Problem[]` | `[...]` | Array of `{ sev: "ERR" \| "WARN", msg, loc }` shown in the finale `PROBLEMS` tab. |
| `command` | `string` | `"bun run jenny.ts"` | Command typed live into the terminal during the finale. |
| `logs` | `Log[]` | `[...]` | Array of `{ color, text }` lines printed after command execution (`{bpm}` is replaced automatically). |
| `victory` | `string` | `"✓ done — 0 errors"` | Glowing green victory text shown at the end; clears error counters to `0`. |

### `lines[]` Item Fields

| Key | Required | Description |
| :--- | :--- | :--- |
| `code` | Yes* | Code string to syntax-highlight and type (*or `parts: string[]` to split pauses inside one line). Keep lines around 22–36 chars for best macro framing. |
| `t` | Optional | Start time in seconds relative to clip start (`0.0`). Auto-distributed on the half-beat grid if omitted. |
| `dur` | Optional | Typing duration in seconds. Auto-computed from character length and spacing if omitted. |
| `pill` | Optional | `{ "text": "<substring>", "color": "cyan" \| "gold" \| "crimson" }` — Glowing highlight capsule around `text`. |
| `lens` | Optional | `{ "type": "warn" \| "error", "on": "<substring>", "msg": "<badge>" }` — Animated squiggle under `on` + diagnostic Lens badge. |
| `complete` | Optional | `"<substring>"` (length > 2) — IntelliSense ghost text + `Tab` autocomplete popup pause. |
| `hover` | Optional | `{ "on": "<substring>", "text": "<tooltip>" }` — Floating VS Code hover inspection popup above `on`. |

---

## Troubleshooting

- **`ffmpeg failed` or `ffprobe failed`:** Install FFmpeg and ensure both `ffmpeg` and `ffprobe` are on your system `PATH` (restart your terminal after installing).
- **`Python 3 not found on PATH`:** Install Python 3 (`python3`, `python`, or `py -3` on Windows) and confirm `python --version` prints Python 3.x.
- **`Chrome not found`:** Install Google Chrome or set `CHROME_PATH` to your Chrome/Chromium executable before running `npm run render`.
- **`song.mp3 not found`:** Verify your audio file is in the project root folder (same folder as `package.json`) and named `song.mp3` (Windows Explorer sometimes hides `.mp3`—check File Explorer extensions; `song.mp3.mp3` is also accepted).
- **Detected BPM is half/double expected tempo:** Narrow `bpmRange` in `lyrics.json` (e.g., `[140, 175]`) or set `"bpm": 160` directly.
