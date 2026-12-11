# VS Code 3D Kinetic Lyric Video Engine

A zero-dependency-Python + Node.js/Puppeteer/FFmpeg engine that turns any song into a **60 FPS `1080x1920` (9:16 vertical)** cinematic VS Code coding lyric video—complete with DSLR 3D camera physics, beat-synced visuals, mechanical keyboard SFX, and a 3D split-screen terminal finale.

Once set up, you can generate unlimited videos for new songs **without writing code or opening an IDE**—just drop in `song.mp3`, paste a generated `lyrics.json`, and run `npm run render`.

---

## Visual Features & Pipeline Highlights

- **60 FPS `1080x1920` Vertical Renderer:** Powered by Node.js, `puppeteer-core` (4 parallel headless Chromium workers), FFmpeg (`libx264` H.264 `yuv420p` BT.709 + AAC 192k), and Python beat-sync analysis (`audio_analyze.py`).
- **DSLR 3D Macro Cursor-Chase Camera:** Critically damped spring physics track the active caret across 13 alternating macro perspectives—dynamically zooming into active lyrics, pulling back on instrumental pauses, pulsing gently on detected beats/downbeats, and adding velocity-based horizontal whip-pan motion blur.
- **3D Reflections, Tilt-Shift & Bokeh:** Real 3D mirrored under-text glossy reflections, shallow depth-of-field tilt-shift blur (`backdrop-filter` + distance defocus), 26 parallax floating bokeh dust particles, and a deep radial blueprint grid aesthetic.
- **Live VS Code Syntax & IDE Effects:**
  - Bundled **JetBrains Mono** font with TypeScript-style syntax highlighting, neon text glow, and per-keystroke flash/bounce.
  - Glowing **highlight pills** (`cyan`, `gold`, `crimson`).
  - Animated SVG **Error & Warning squiggles** + floating **Lens badges** (`error` / `warn`) synced with the status bar counter.
  - **IntelliSense autocomplete** ghost text and popup (`Tab` completion pause).
  - Floating **hover inspection tooltips** with cyan selection markers.
- **Procedural Mechanical Keyboard & UI Audio:** Synthesizes stereo mechanical keystrokes, spacebars, `Enter`/`Tab` double-thocks, diagnostic alerts, terminal ticks, and victory chimes into `assets/keyclicks.wav`, then mixes them cleanly with your clipped track.
- **3D Hinge-Flip Split-Screen Finale:** Smoothly hinges open the bottom VS Code panel on `PROBLEMS`, populates diagnostics (`ERR` / `WARN`), 3D-flips to `TERMINAL` with pre-logs, types and executes your finale command, prints BPM-aware colored logs, and reveals a glowing `0 errors` victory banner.

---

## Prerequisites & Installation

### 1. System Requirements

- **Node.js `>= 22.12`** (check with `node -v`)
- **Python 3** (`python3`, `python`, or `py -3` on `PATH` — uses **Python standard library only**, so **no `pip install` packages are needed**)
- **FFmpeg & FFprobe** installed and available on your `PATH`
  - **Windows:** `winget install Gyan.FFmpeg`
  - **macOS:** `brew install ffmpeg`
  - **Linux (Debian/Ubuntu):** `sudo apt update && sudo apt install ffmpeg`
- **Google Chrome or Chromium:** Auto-detected in standard Windows, macOS, and Linux locations. If installed in a custom location, set the `CHROME_PATH` environment variable to the executable path.

### 2. Install Project Dependencies

```bash
git clone https://github.com/wajahat-alip/vscode-3d-lyric-engine.git
cd vscode-3d-lyric-engine
npm install
```

`npm install` installs `puppeteer-core` and the bundled `jetbrains-mono` webfonts.

---

## Unlimited Song Workflow (Zero Coding Needed)

Make as many lyric videos for new songs as you want in **3 simple steps**:

### Step 1: Drop Your Song in the Project Root

Place your source MP3 in the root folder (right next to `package.json` and `audio_analyze.py`) and name it:

```text
song.mp3
```

> **Note:** `audio_analyze.py` looks for `song.mp3` (and also falls back to `song.mp3.mp3` on Windows). It automatically trims your chosen `[start, end]` window into `assets/audio_clip.mp3` and computes beat/downbeat timings into `assets/analysis.json`.

### Step 2: Generate `lyrics.json` Using Any AI Assistant

Copy the **AI Lyrics Generator Prompt** below into ChatGPT, Claude, Gemini, or any LLM along with your song's title, clip `start`/`end` timestamps, and line-by-line vocal timings.

### Step 3: Paste & Render

1. Replace the contents of `lyrics.json` with the generated JSON.
2. *(Optional)* Inspect keyframes quickly before a full render:
   ```bash
   npm run preview
   ```
   This saves 9 keyframe PNGs in `out/preview/`.
3. *(Optional)* Fine-tune timings interactively in Chrome:
   - `npm run tap` — Press `Enter` to play, tap `Space` on each line start, `Backspace` to undo, and `S` to save timestamps into `lyrics.json`.
   - `npm run play` — Preview the live animation synced with `assets/audio_clip.mp3` in your browser.
4. Run the full 60 FPS render:
   ```bash
   npm run render
   ```

### Output Files (`out/`)

| File | Description |
| :--- | :--- |
| `out/video-with-music.mp4` | Final `1080x1920` 60 FPS H.264/AAC video with clipped music (`0.92`) + mechanical keyclicks (`0.40`) mixed via `alimiter`. |
| `out/video-no-music.mp4` | Same `1080x1920` 60 FPS video with **mechanical keyclicks & chime SFX only**—perfect for attaching official trending audio inside TikTok, Instagram Reels, or YouTube Shorts. |
| `out/verify_grid.jpg` | 4x4 contact sheet sampled across 16 frames of the final render for instant visual QA. |

---

## Ready-to-Copy AI Lyrics Generator Prompt

Copy everything inside the box below, fill in the song details at the bottom, and paste it into any AI assistant:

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
   - `victory`: Final green terminal status string (e.g., `"done - 0 errors"`).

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
  "victory": "done - 0 errors"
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

## `lyrics.json` Schema Reference

### Top-Level Fields

| Key | Type | Default / Example | Description |
| :--- | :--- | :--- | :--- |
| `start` | `number` | `5` | Start time in seconds within `song.mp3`. |
| `end` | `number` | `47` | End time in seconds within `song.mp3`. Total video duration is `end - start`. |
| `bpm` | `number \| null` | `null` | Manual BPM override. Keep `null` to let `audio_analyze.py` auto-detect tempo. |
| `bpmRange` | `[number, number]` | `[90, 180]` | Minimum and maximum BPM search window for beat detection. |
| `finaleSeconds` | `number` | `6.0` | Seconds reserved at the end of the clip for the 3D `PROBLEMS` -> `TERMINAL` finale. |
| `filename` | `string` | `"jenny.ts"` | Displayed in the VS Code editor tab, breadcrumbs (`src > lyrics > <filename>`), and terminal pre-log. |
| `lines` | `Line[]` | `[...]` | Ordered array of lyric code lines and animations. |
| `problems` | `Problem[]` | `[...]` | Array of `{ sev: "ERR" \| "WARN", msg, loc }` shown when the finale panel slides up. |
| `command` | `string` | `"bun run jenny.ts"` | Command typed live into the terminal during the finale. |
| `logs` | `Log[]` | `[...]` | Array of `{ color, text }` lines printed after the command executes (`{bpm}` is replaced with detected BPM). |
| `victory` | `string` | `"✓ done — 0 errors"` | Final glowing green banner; also clears the `PROBLEMS` and status-bar error counts to `0`. |

### `lines[]` Item Fields

| Key | Required | Description |
| :--- | :--- | :--- |
| `code` | Yes* | Code string to syntax-highlight and type (*or use `parts: string[]` to split a line across half-beat pauses). Keep lines ~34 chars or under for optimal macro framing. |
| `t` | Optional | Line start timestamp in seconds relative to clip start (`0.0`). If omitted, `app.js` auto-distributes timings on the half-beat grid. |
| `dur` | Optional | Typing duration in seconds. Auto-calculated from character length and available room if omitted. |
| `pill` | Optional | `{ "text": "<substring>", "color": "cyan" \| "gold" \| "crimson" }` — Renders a glowing neon capsule around `text`. |
| `lens` | Optional | `{ "type": "warn" \| "error", "on": "<substring>", "msg": "<badge>" }` — Draws an animated SVG squiggle under `on` and pops a diagnostic Lens pill. |
| `complete` | Optional | `"<substring>"` (length > 2) — Triggers IntelliSense ghost completion text and a `Tab` autocomplete popup before completing the token. |
| `hover` | Optional | `{ "on": "<substring>", "text": "<tooltip>" }` — Highlights `on` and displays a floating VS Code hover inspection popup above the line. |

---

## Project Structure

```text
.
├── app.js             # Shared timeline builder + 60 FPS 3D camera, reflections, DoF & DOM renderer
├── audio_analyze.py   # Stdlib-only Python beat/BPM detector & mechanical keyclick WAV synthesizer
├── index.html         # 1080x1920 VS Code stage, SVG whip-blur filter, status bar & finale panel
├── lyrics.json        # Song config, timed code-lyrics, diagnostic lenses, and terminal finale
├── package.json       # Scripts (render, preview, play, tap) & Node dependencies
├── render.js          # Local server, parallel Puppeteer frame capturer & FFmpeg muxer/validator
├── style.css          # Radial grid, 3D reflections, neon syntax colors, tilt-shift & panel styles
├── assets/            # Generated clip audio, analysis.json, events.json, keyclicks.wav (gitignored)
└── out/               # Rendered MP4s & verify_grid.jpg (gitignored)
```