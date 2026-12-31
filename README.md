# Promes Mindmap

An interactive diagnostic tool that helps you explore problems through an AI-powered reasoning map. Describe a problem, and the app generates diagnostic keywords that branch into deeper investigations.
Preview here: https://promes.vercel.app/
<img width="1412" height="858" alt="image" src="https://github.com/user-attachments/assets/8e2e5a31-8954-488b-aae4-f99629797c5e" />

## Features

- **Interactive Problem Mapping**: Describe any problem and explore it like a mind map
- **AI-Powered Diagnostics**: Uses Google's Gemini model to generate contextual diagnostic keywords
- **Branch Exploration**: Dig deeper into specific diagnostic paths
- **Answer Insights**: Get AI-generated summaries of your investigation path and answers
- **Dark UI**: Modern, minimal design with smooth interactions

## Prerequisites

- Node.js 16+
- A Google Gemini API key

## Setup

1. Clone the repository:
```bash
git clone https://github.com/kazeita/ai_mindmap.git
cd ai_mindmap
```

2. Install dependencies:
```bash
npm install
```

3. Set up your Gemini API key in a `.env` file (keep it out of git):
```bash
GEMINI_API_KEY="your-api-key-here"
```
On Vercel, add `GEMINI_API_KEY` under Project Settings → Environment Variables instead.

4. Start the development server:
```bash
npm run dev
```

The app will be available at `http://localhost:3000`. `npm run dev` serves the front end only; the AI calls go through the Vercel function in `api/chat.js`, so to run those locally use `npx vercel dev`.

## How to Use

1. **Describe a problem** in the input field
2. Click **"Map it"** to generate initial diagnostic keywords
3. **Branch** into any keyword to explore deeper
4. **Answer questions** to get AI insights about your investigation
5. **Eliminate** branches that don't apply
6. Use **"Start Over"** to begin a new problem

## Technical Details

- **Frontend**: React 18 with Hooks
- **Build Tool**: Vite
- **AI API**: Google Gemini API, called from the Vercel function in `api/chat.js`
- **Styling**: Inline CSS with custom fonts (Syne, DM Mono)

## Model Configuration

All AI requests go through `api/chat.js`, which calls `gemini-3.1-flash-lite`. The function only accepts requests from the site itself and rate-limits each visitor; over the limit it answers with HTTP 429 and asks them to try again in a few minutes.

## Draft Board (second tab)

The site now has two tabs: **Mindmap** (`/`, the app above) and **Draft Board** (`/draft-board`).

Draft Board splits a pickup group (futsal, basketball, badminton, office nights) into fair teams:

- Paste the roster from your group chat, give rough 1–5 tiers (or pass the phone so everyone rates the others privately)
- Balances skill, keep-apart/together rules, positions (e.g. one keeper per team), newcomers and teammate rotation
- Ratings with uncertainty (OpenSkill-style) learn from every logged result
- Copy teams for the group chat or share a read-only link (names only)
- A blind **fairness test** mixes in random splits and shows, per method, whether Draft Board games really are closer

Everything is stored in the browser; there is no backend and no AI call. Run the engine tests with `npm test`.
Decision record, kill criteria and roadmap: [docs/draft-board.md](docs/draft-board.md).

## Stories (third and fourth tabs)

- **Endless Way** (`/endless-way`): the text lives in [`src/stories/endless-way.txt`](src/stories/endless-way.txt), plain text you can edit directly. The first line is the title, paragraphs are separated by a blank line, and a paragraph that is only `〇`, `⁂` or `* * *` becomes a scene break.
- **The Amber Heart** (`/amber-heart`): a standalone page at [`public/stories/amber-heart.html`](public/stories/amber-heart.html), shown inside the site.

## YOASOBI (fifth tab)

`/yoasobi` is a grid of music boxes: a shelf of favourites, then the latest releases. Click one and it plays right away in Spotify's large (352px) player, which stays beside the grid on wide screens and sits above it on phones, where a small bar takes over once the player scrolls away. The player has previous, next and repeat buttons; repeat cycles between off, the whole shelf and the current box. The small round button at the top of the player switches it between the white default skin and a chrome one; the choice is remembered per browser. To add or reorder songs (`FAVORITES` or `RELEASES`), edit [`src/yoasobi/releases.js`](src/yoasobi/releases.js): paste the ID from a Spotify share link (the part after `/track/` or `/album/`) and pick a `hue` (0–360) for the box colour. If playback misbehaves, open `/yoasobi?debug`: a small log shows what the Spotify player reports and what the page does in response.

## Fib Lab (sixth tab)

`/fib-lab` is a science "two truths and a lie" game with 10,120 levels.

- **Levels 1–120** are hand-written in [`src/fib-lab/levels.js`](src/fib-lab/levels.js), one row per level: `[subject, true, true, lie, explanation]`. Add new rows at the end, because saved progress is keyed by level number.
- **Levels 121–10,120** are written live by the AI endpoint (`/api/chat`, kind `fiblab`, using the same `GEMINI_API_KEY`) when a player reaches them, five per request, one batch ahead. They are cached in the player's browser so replays stay the same, and the game labels them as AI-written and not fact-checked. Players can ask for a different question if one looks wrong. The count and batch size are set in [`src/fib-lab/aiLevels.js`](src/fib-lab/aiLevels.js).

Progress is stored in the browser only.

## Today (eighth tab)

`/today` opens on a looping video of a misty morning road, revealed through a soft warm-light fade, then two lines: *"The beginning of everything…"* and *"Starts today."* After that, a small box asks for one thing to begin today. The answer is kept in the browser for that day only. **↺ watch the morning again** replays the opening. If the device asks for reduced motion, the video stays still on its first frame and the words appear at once. The page is in [`src/today/`](src/today/). The video is [`public/today/morning-road.mp4`](public/today/morning-road.mp4): 720×1280, no audio, with its last two seconds crossfaded into the first so the loop has no jump. `morning-road.jpg` is the poster shown while it loads.

## Warships (ninth tab)

`/two-thousand-metres` is **Two Thousand Metres**, a naval gunnery game fought at 2 to 6 km. Shells take 7 to 21 seconds to land, wind and powder throw them off by a steady amount, and the radar plot shows where they fell so you can correct the next salvo.

- It is one standalone page, [`public/warships.html`](public/warships.html), shown inside the site; `/warships.html` also works on its own. It loads three.js from cdnjs and needs WebGL.
- **Phones** get a scope to aim with and a Salvo button. The crew steers, launches torpedoes and makes smoke; everything else is under Menu. **Bigger screens** get a full console with a radar map, or the same simple view if you prefer it.
- **Patrol** strings contacts together: damage carries over, and each win offers three refits. **Single battle** lets you pick the enemy, range and weather.
- Ships, enemies, weather, refits and the patrol route are tables at the top of the script (`OWN`, `FOE`, `CONTACTS`, `SKIES`, `REFITS`, `ROUTE`).
- **Graphics:** drawn to look like anime. Our shells burn blue and theirs crimson, with a star at the tip and a long tail; hits get rings, speed lines and a black-and-white impact frame (never more than one a second), and the last kill plays in slow motion. Devices that ask for reduced motion get no impact frames, speed lines or slow motion. The sky and its clouds are painted once per battle into a map, and the sea, ships and smoke all take their light from it. There are five levels of detail. On Automatic the game drops a level when frames come too slowly and remembers what the device can manage; Graphics under Menu can hold it at Best or Fastest. Weather looks are set in `SKIES`, ship paint in `LOOKS` and the two sides' colours in `SIDE`.
- The game pauses and goes quiet when you switch to another tab. Settings, records and the current patrol are kept in the browser.

## Anime Guess

`/anime-guess` shows the original animeguess.com app from 2021, kept as it was: a wall of anime covers, a search box, a pop-up personality reading with a "secret" switch, likes, share buttons, and the News and FAQ pages behind the menu button.

- The code lives in [`legacy/anime-guess`](legacy/anime-guess) with its old libraries (MUI 5, React Router 5, flatlist-react) and runs as a page of its own, at `/legacy/anime-guess/`, which the tab shows in a frame. That keeps the site's styles from changing how it looks. Its images are in `public/legacy/anime-guess`.
- Keep it as the old code. Every change from the original is marked with a `Promes:` comment; the commit that copied it over unchanged is the baseline to diff against.

## Boat Lanes

`/boat-lanes` is a puzzle game: twelve little boats in twelve lanes at uneven speeds. Drag a lane sideways to change its boat's speed, and get all twelve bows onto one straight line before anyone reaches the shore. Holding the water slows everything down. In levels 1 to 6 the line goes straight across; from level 7 it can lean.

- **Rules** are in [`src/boat-lanes/engine`](src/boat-lanes/engine): plain JavaScript with no drawing and no clock, tested by `npm test`. Levels are a table in `levels.js`, and each level always gives the same puzzle.
- **Drawing** is in [`src/boat-lanes/render`](src/boat-lanes/render), all in code on one canvas. `layout.js` turns metres and lanes into pixels, `boat.js` draws a boat and `pool.js` draws everything else from `game.view()`.
- The tip of the bow is a boat's true position. Boats are drawn larger than life so that the numbers can be read on a phone.
- Levels 1, 3 and 7 and free play are open. The other levels show as closed until they are balanced; `OPEN` in `BoatLanes.jsx` lists the open ones.
- Devices that ask for reduced motion get no ripples, bobbing or slow-motion win. The game pauses when you switch to another tab. Stars are kept in the browser.

## Square Cup

`/square-cup` is a physics toy: hold to pour squares of colored glass into a giant cup above the clouds, and three of a color in a line pop.

- It is a standalone page in [`public/games/square-cup`](public/games/square-cup), shown inside the site; `/games/square-cup/index.html` also works on its own. It sits under `games/` because the build writes the tab's own page to `/square-cup/index.html`.
- `index.html` holds the rules and controls, `scene.js` draws everything with WebGL 2 (without it the game falls back to flat squares), and `matter.min.js` is the matter-js 0.20.0 physics library (MIT).
- `clouds.webp` looks odd on purpose: its red, green and blue channels hold sunlight, sky light and coverage, so one image serves day and night.
- Day or night follows the device's light or dark theme. The game stops while another tab is open.
- Pops within two seconds of each other chain (×2, ×3…), which makes the bursts bigger but adds nothing to the count. The small square beside the held one is the next color.
- The best is the most squares popped before the first spill, kept in the browser (`square-cup-best`). Empty starts a new run.

## Android apps

Every tab can also be installed as its own Android app: download links and build notes are in [`android/README.md`](android/README.md). When you add a tab, add it to `android/apps.json` too.

## Search engines and AI assistants (GEO)

The site is a single-page app, so without help every route would serve the same empty page to crawlers that don't run JavaScript, which includes most AI assistants. At build time [`scripts/seo.js`](scripts/seo.js) fixes that:

- **A page per app:** each tab gets its own `<path>/index.html` with its own title, description, canonical link, Open Graph and Twitter tags, and schema.org JSON-LD (`WebApplication`, `ShortStory` or `MusicPlaylist`, plus `FAQPage` and breadcrumbs where they apply). `vercel.json` points each tab's path at its page.
- **Readable text:** inside `#root` each page carries a plain-text summary, key facts, FAQs and links to the other apps. Endless Way's page includes the full story. React replaces this as soon as the app loads; the summary only becomes visible after 2 seconds, for visitors without JavaScript.
- **Site files:** `llms.txt` (a short guide to the site for AI assistants), `llms-full.txt` (every app in detail), `sitemap.xml` and `robots.txt`, which welcomes the main AI crawlers by name and keeps `/api/` out.

All of this text lives in [`src/seo/pages.js`](src/seo/pages.js), one entry per tab, and the app uses the same entries to update the title, description and canonical link when you switch tabs. When you add a tab, add an entry there and a rewrite in `vercel.json`. Keep the text factual: AI assistants quote it as it is. The site address is `SITE.url` in that file.

## License

MIT
