// What each app says about itself to search engines and AI assistants.
// One entry per tab. The build (scripts/seo.js) turns these into a page per
// route with its own title, description, structured data and a plain-text
// summary that crawlers can read without running JavaScript; the app keeps
// the title, description and canonical link in step when you switch tabs.
//
// Keep it factual: answers here get quoted by AI assistants as-is.

export const SITE = {
  name: "Promes",
  url: "https://promes.vercel.app",
  description:
    "Promes is a collection of small, free web apps: an AI problem-solving map, a fair team maker for pickup games, a science trivia game, a naval gunnery game, a boat puzzle, a glass-square stacking game, a 3D treetop chase, an anime personality quiz, a Japanese party game of embarrassing lines, a calendar maker, a morning page, a YOASOBI music player and two short stories.",
};

export const PAGES = [
  {
    id: "map",
    path: "/",
    name: "Promes Mindmap",
    title: "Promes Mindmap · explore any problem as a map of questions",
    description:
      "Describe a problem and Promes Mindmap turns it into a map of yes/no questions. Answer them to narrow down the cause, then get a short step-by-step plan. Free, in your browser.",
    type: "WebApplication",
    category: "LifestyleApplication",
    summary: [
      "Promes Mindmap is a free web app for thinking through a problem. You describe what is going on in your own words, and an AI suggests five short yes/no questions about possible causes.",
      "Each answer narrows the map: say yes to a question to branch deeper into it, or no to set it aside. Along the way you can ask for a plain-language explanation of any question or type your own answer. When the picture is clear, the app sums up what you found and gives three to six concrete steps you can take today.",
    ],
    facts: [
      "Works for everyday problems as well as technical ones: sleep, work, money, relationships, a slow laptop.",
      "Replies in the language you write in.",
      "Uses Google's Gemini model through the site's own server; there is no account or sign-up.",
      "You can undo a step or start over at any time.",
    ],
    faq: [
      ["What is Promes Mindmap?", "A free web app that turns a problem you describe into a branching map of yes/no questions, then gives a summary and a step-by-step plan."],
      ["How do I use it?", "Type what problem you are trying to solve and press “Map it”. Answer yes or no to the questions; each answer branches deeper or rules something out."],
      ["Do I need an account?", "No. Open the page and start typing."],
    ],
  },
  {
    id: "draft",
    path: "/draft-board",
    name: "Draft Board",
    title: "Draft Board · fair teams for pickup games",
    description:
      "Split a pickup group into fair teams for futsal, football, basketball, badminton or office game nights. Balances skill, positions and who plays together, and learns from every result. Free, no sign-up.",
    type: "WebApplication",
    category: "SportsApplication",
    summary: [
      "Draft Board splits a recurring pickup group into fair teams. Paste the roster from your group chat, give each player a rough 1–5 tier, and it builds balanced teams in a click.",
      "It balances more than skill: keep-apart and keep-together rules, positions (for example one goalkeeper per team), newcomers and rotating teammates week to week. After each game you log the result, and its ratings, which carry an uncertainty in the style of OpenSkill, get more accurate over time.",
    ],
    facts: [
      "Built for futsal and football, basketball, badminton, and office or club game nights.",
      "Players can rate each other privately by passing one phone around.",
      "Copy the teams as text for the group chat, or share a read-only link that shows names only.",
      "A built-in blind fairness test mixes in random splits, so you can check whether Draft Board games really are closer.",
      "Everything is stored in your browser. There is no account, no server and no AI.",
    ],
    faq: [
      ["How does Draft Board make fair teams?", "It balances player ratings, positions and your keep-apart and keep-together rules, and updates the ratings from the results you log."],
      ["Do players need to sign up?", "No. Only the organiser uses the app; players just receive the teams as text or a link."],
      ["Which sports does it work for?", "Any team game with a recurring group, such as futsal, football, basketball, badminton or office game nights."],
    ],
  },
  {
    id: "endless",
    path: "/endless-way",
    name: "Endless Way",
    title: "Endless Way · a travel story",
    description:
      "Endless Way is a short crossover travel story: Elaina, the traveling witch from Wandering Witch, rides with Kino and her talking motorrad Hermes from Kino's Journey. Read it free online.",
    type: "ShortStory",
    about: ["Wandering Witch: The Journey of Elaina", "Kino's Journey"],
    characters: ["Elaina", "Kino", "Hermes"],
    summary: [
      "Endless Way is a short travel story told by Elaina, the traveling witch from Wandering Witch: The Journey of Elaina. She meets Kino and the talking motorrad Hermes from Kino's Journey, climbs on the back of the motorcycle, and travels with them.",
      "It is fan fiction: a quiet, funny road story that becomes a romance, ending with the two travelers choosing the same road toward the horizon.",
    ],
    fullText: true,
  },
  {
    id: "amber",
    path: "/amber-heart",
    name: "The Amber Heart",
    title: "The Amber Heart · from the travel journal of Elaina, the Ashen Witch",
    description:
      "The Amber Heart is a short fantasy story from the travel journal of Elaina, the Ashen Witch: a stranger rains croissants on her, turns out to be a dragon, and asks for back something she sold two years ago.",
    type: "ShortStory",
    about: ["Wandering Witch: The Journey of Elaina"],
    characters: ["Elaina"],
    textUrl: "/stories/amber-heart.html",
    summary: [
      "The Amber Heart is a short story written as a page from the travel journal of Elaina, the Ashen Witch, the traveling witch from Wandering Witch: The Journey of Elaina. It is fan fiction.",
      "In a market town, a stranger casts a cake-creating spell that rains croissants on Elaina, turns out to be a dragon, and asks for back something she sold two years ago for a very good price. The story follows the road in order: the bakery, above the clouds, Estelia, the lighthouse, the southern sky, the singing valley and the last chapter.",
    ],
  },
  {
    id: "yoasobi",
    path: "/yoasobi",
    name: "YOASOBI music boxes",
    title: "YOASOBI music boxes · favourite songs and latest releases",
    description:
      "Play YOASOBI songs from a grid of colourful music boxes: a shelf of favourites, then the latest releases, in Spotify's player with previous, next and repeat. Free, in your browser.",
    type: "MusicPlaylist",
    summary: [
      "YOASOBI music boxes is a page for listening to the Japanese duo YOASOBI. Each song is a coloured box; click one and it plays straight away in Spotify's embedded player.",
      "The page has a shelf of favourites followed by the latest releases, newest first. The player has previous, next and repeat buttons, where repeat cycles between off, the whole shelf and the current song.",
    ],
    facts: [
      "Log in to Spotify in the same browser to hear full tracks instead of previews.",
      "On phones the player sits above the grid, and a small bar takes over once it scrolls away.",
    ],
    tracks: true,
  },
  {
    id: "fib",
    path: "/fib-lab",
    name: "Fib Lab",
    title: "Fib Lab · two truths and a lie, science edition",
    description:
      "Fib Lab is a free science trivia game: each level shows three statements, two true and one lie, and you spot the lie. 10,120 levels on life, chemistry, physics, space, the human body and Earth.",
    type: "WebApplication",
    category: "GameApplication",
    summary: [
      "Fib Lab is a science version of the party game “two truths and a lie”. Each level shows three short statements about science. Two are true and one is a lie, often a popular myth, and you pick the lie. After you answer, a short explanation says what is actually true.",
      "The game is written for people with no science background, like a quiz night rather than an exam.",
    ],
    facts: [
      "10,120 levels in six subjects: life, chemistry, physics, space, the human body and Earth.",
      "Levels 1–120 are written by hand.",
      "Levels 121–10,120 are written by AI when a player reaches them. The game labels them as AI-written and not fact-checked, and players can ask for a different question.",
      "Progress is saved in your browser; there is no account.",
    ],
    faq: [
      ["How do you play Fib Lab?", "Read the three statements, two true and one false, and tap the one you think is the lie. An explanation follows each answer."],
      ["How many levels does Fib Lab have?", "10,120: 120 hand-written levels, then 10,000 written by AI as you reach them."],
      ["Is Fib Lab free?", "Yes. It runs in the browser with no sign-up."],
    ],
  },
  {
    id: "calendar",
    path: "/calendar",
    name: "Calendar Maker · Lịch tháng",
    title: "Calendar Maker · Lịch tháng có âm lịch",
    description:
      "Make a printable monthly calendar with Vietnamese lunar dates (âm lịch). Choose fonts, colours and print margins, then download one month as PNG or all 12 months as a ZIP. Tạo lịch tháng có âm lịch, tải PNG.",
    type: "WebApplication",
    category: "UtilitiesApplication",
    lang: "vi",
    summary: [
      "Calendar Maker (Lịch tháng) makes a printable monthly calendar that shows both solar dates and Vietnamese lunar dates (âm lịch). Pick a month and year, then adjust the fonts, sizes, colours, bold text and print margins in the side panel and watch the preview update.",
      "When it looks right, download this month as a PNG in A4 landscape at 1× to 4× resolution, or all 12 months at once as a ZIP file.",
      "Tạo lịch tháng in được, có cả ngày dương và ngày âm lịch. Tùy chỉnh phông chữ, cỡ chữ, màu và lề in, rồi tải PNG tháng này hoặc cả 12 tháng (ZIP).",
    ],
    textUrl: "/calendar-maker.html",
  },
  {
    id: "today",
    path: "/today",
    name: "Today",
    title: "Today · the beginning of everything starts today",
    description:
      "A calm morning page: a misty sunrise road, the words “The beginning of everything… starts today”, and a place to write one small thing to begin today. Free, private, in your browser.",
    type: "WebApplication",
    category: "LifestyleApplication",
    image: "/today/morning-road.jpg",
    summary: [
      "Today is a short, calm page for starting the day. It opens on a looping video of a misty country road at sunrise, and two lines appear: “The beginning of everything…” and then “Starts today.”",
      "Below them, a small box asks for one small thing to begin today. What you write is kept only in your browser and only for that day; the next morning the box is empty again.",
    ],
  },
  {
    id: "ships",
    path: "/two-thousand-metres",
    name: "Two Thousand Metres",
    title: "Two Thousand Metres · a naval gunnery game fought by radar",
    description:
      "A free browser game about warships duelling from two to six kilometres apart. Fire a salvo, see on radar where the shells fell, correct your aim and fire again. On a phone it needs one thumb. No sign-up.",
    type: "WebApplication",
    category: "GameApplication",
    summary: [
      "Two Thousand Metres is a naval gunnery game set at long range. The enemy is two to six kilometres away and shells take 7 to 21 seconds to arrive, so each salvo is aimed at where the ship will be when they land.",
      "Wind and powder throw every salvo off by a steady amount. A radar plot shows where the shells fell around the target. Move the cross the other way, fire again, and repeat until you hit.",
    ],
    facts: [
      "On a phone there are two controls: a scope to aim with and a Salvo button. The crew steers, launches torpedoes and makes smoke. On a computer there is a full gunnery console with a radar map, rudder, engines and shell types.",
      "Play as a destroyer, a cruiser or a battleship, against single ships or squadrons of two or three.",
      "Fight at dusk, at midday, at night or in a storm.",
      "On a patrol one contact follows another. Damage carries over, and after each win you pick one of three refits.",
      "Progress is saved in your browser; there is no account.",
    ],
    faq: [
      ["How do you play Two Thousand Metres?", "Tap Salvo, see on the radar plot where the shells landed, drag the cross the other way, and fire again."],
      ["How realistic is it?", "Shells fly a ballistic arc at 300 metres per second, so flight times and angles of fall are right for that speed. Air drag is left out, and hits are more common than in real battles, so a fight lasts a minute or two."],
      ["Does Two Thousand Metres work on a phone?", "Yes. On a small screen it shows only the aiming scope and the Salvo button, and the crew handles the rest."],
    ],
    textUrl: "/warships.html",
  },
  {
    id: "sakura-sekai",
    path: "/sakura-sekai",
    name: "Sakura Sekai",
    title: "Sakura Sekai · a treetop chase with flying wolves",
    description:
      "A free 3D browser game. Jump through the branches of giant cherry trees, reach the treetops to catch the moon, and keep your necklace away from flying wolves. No sign-up.",
    type: "WebApplication",
    category: "GameApplication",
    summary: [
      "Sakura Sekai is a 3D game set at night among giant cherry trees (sakura) that stand in a mirror-still lake under a colossal moon. You play Ten-chan, a girl with small bat wings who jumps from branch to branch and can jump all the way to the top of a tree to catch the moon. Flying wolves chase her, and a run lasts until one of them steals her necklace.",
    ],
    facts: [
      "The aim is to catch the moon from as many treetops as you can in one run: a circle closes in on it, and you press when it fits. Each treetop counts once.",
      "It opens with a short illustrated story that is eight messages long and can be skipped.",
      "Play with keyboard and mouse on a computer, or with two thumbs on a phone held upright.",
      "The wolves are meant to be scary, but there is no blood and nobody is hurt.",
      "Your best is kept in your browser; there is no account.",
    ],
    faq: [
      ["How do you play Sakura Sekai?", "Jump between branches, go up to a treetop, press when the closing circle fits the moon, then move on to another tree. When a wolf dives at you, jump and it misses."],
      ["Is Sakura Sekai scary?", "A little. Wolves burst out of the blossom and chase you, but there is no blood and nobody is hurt."],
      ["Does Sakura Sekai work on a phone?", "Yes. It is made to be played with two thumbs on a phone held upright, as well as with keyboard and mouse."],
      ["Is Sakura Sekai free?", "Yes. It runs in the browser with no sign-up."],
    ],
  },
  {
    id: "anime-guess",
    path: "/anime-guess",
    name: "Anime Guess",
    title: "Anime Guess · pick your favourite anime, get a personality reading",
    description:
      "Pick your favourite anime of all time from a wall of covers, from Steins;Gate to Doraemon, and Anime Guess tells you what it says about your personality. The original 2021 site, free in your browser.",
    type: "WebApplication",
    category: "EntertainmentApplication",
    textUrl: "/legacy/anime-guess/",
    summary: [
      "Anime Guess is a light-hearted personality reading. Browse a wall of anime covers, or search by English or Japanese title, and click the one that is your favourite of all time; a pop-up then describes the kind of person whose favourite it is.",
      "This is the original animeguess.com site from 2021, kept as it was, with its News and FAQ pages.",
    ],
    facts: [
      "70 anime series; more covers load as you scroll.",
      "A switch next to the Japanese title shows a blunter “secret” version of many readings.",
      "Each reading has share buttons and a link to a comments page.",
      "It is for fun, not a psychological test. There is no account.",
    ],
  },
  {
    id: "nomikai-serifu",
    path: "/nomikai-serifu",
    name: "飲み会で彼氏・彼女に言わせたい恥ずかしい台詞 (Nomikai Serifu)",
    title: "飲み会の台詞 · 彼氏・彼女に言わせたい恥ずかしい台詞",
    description:
      "飲み会・罰ゲーム・王様ゲームで、彼氏や彼女に言わせたい恥ずかしい台詞をランダムに表示。甘い・ロマンチック・ホラーなど6つのトピック。A Japanese party game of embarrassing lines for your partner to say, in Japanese and English.",
    type: "WebApplication",
    category: "GameApplication",
    lang: "ja",
    summary: [
      "飲み会で彼氏・彼女に言わせたい恥ずかしい台詞は、飲み会や罰ゲーム、王様ゲームで遊ぶためのサイトです。ボタンを押すと、恋人に言わせたい恥ずかしい台詞がランダムに出てきます。甘い、ロマンチック、日常、ホラー、質問、ファンタジーの6つのトピックから選ぶこともできます。",
      "Nomikai Serifu is a party game from Japan: tap a button and it shows an embarrassing line for your boyfriend or girlfriend to say out loud, in Japanese or English. It first ran as nomikaiserifu.com in 2023.",
    ],
    facts: [
      "39 lines in six topics: sweet, romantic, daily words, horror, questions and fantasy.",
      "Japanese and English.",
      "Share the current line on X.",
    ],
  },
  {
    id: "boats",
    path: "/boat-lanes",
    name: "Boat Lanes",
    title: "Boat Lanes · line up twelve little boats",
    description:
      "A free browser puzzle game. Twelve little boats sail side by side at uneven speeds. Drag a lane to change its boat's speed until all twelve are in one straight line. No sign-up.",
    type: "WebApplication",
    category: "GameApplication",
    summary: [
      "Boat Lanes is a puzzle game about timing. Twelve little boats sail towards the shore, one in each lane, at uneven speeds. Drag a lane sideways to make its boat faster or slower, and get all twelve bows onto one straight line at some moment before anyone reaches the shore.",
      "In the early levels the line goes straight across. In the later, harder ones it can lean. Most boats are already on course for the line, and the puzzle is to spot the few that are not.",
    ],
    facts: [
      "The boats keep moving while you play. Press and hold on the water to slow everything down.",
      "Boats with a padlock can't be changed. They are always on course, so they are the clue to when and where the line will form.",
      "Using fewer drags earns more stars, up to three.",
      "In free play you choose how many boats are off course, how straight the line has to be, and whether it can be diagonal.",
      "Works with a mouse, a finger or a keyboard.",
      "Stars are saved in your browser; there is no account.",
    ],
    faq: [
      ["How do you play Boat Lanes?", "Watch the arrows, find the boats that are too fast or too slow, and drag their lanes left or right to change their speed until all twelve line up."],
      ["Does the line have to be straight across?", "In the early levels, yes. In the later levels, and in free play with diagonal lines on, any straight line counts, leaning up to 2 metres per lane."],
      ["Does Boat Lanes work on a phone?", "Yes. It is laid out for a phone held upright as well as for a computer."],
    ],
  },
  {
    id: "square-cup",
    path: "/square-cup",
    name: "Square Cup",
    title: "Square Cup · pour glass squares, pop three in a line",
    description:
      "A free browser physics toy. Hold to pour squares of colored glass into a giant cup above the clouds. They tumble, stack and spill, and three of a color in a line pop. No sign-up.",
    type: "WebApplication",
    category: "GameApplication",
    summary: [
      "Square Cup is a physics toy with a match-three twist. Hold anywhere to pour squares of colored glass into a giant square cup that stands in a sea of clouds. The squares tumble, stack and can spill over the rim.",
      "When three or more squares of one color touch in a line and settle, they pop, and whatever rested on them drops.",
    ],
    facts: [
      "It counts the squares you pop, the squares you spill and how full the cup is. There is no timer and no way to lose.",
      "Your best is the most squares popped before the first spill. It is kept in your browser; there is no account.",
      "Pops that follow each other within two seconds make a chain (×2, ×3 and so on) with bigger bursts.",
      "A small square beside the one you hold shows which color comes next.",
      "Squares come in four colors and three sizes.",
      "Shake jolts everything in the cup; Empty opens the floor and starts the counts again.",
      "By day the sun shines through the glass; if your device uses a dark theme, it is a moonlit night.",
      "Works with a mouse, a finger or a keyboard.",
    ],
    faq: [
      ["How do you play Square Cup?", "Press and hold above the cup to pour, and move sideways to aim. Get three squares of one color touching in a line to pop them."],
      ["Can you play Square Cup with a keyboard?", "Yes. The left and right arrow keys aim, and holding Space pours."],
      ["Does Square Cup work on a phone?", "Yes. Hold a finger on the screen to pour and slide it to aim."],
    ],
    textUrl: "/games/square-cup/index.html",
  },
];

export const pageById = Object.fromEntries(PAGES.map((p) => [p.id, p]));

// Point the description, canonical link and share tags at the open tab.
// The built pages already carry these tags; in dev they are created here.
export function syncHead(id) {
  const page = pageById[id];
  if (!page) return;
  const set = (selector, make, attr, value) => {
    let el = document.head.querySelector(selector);
    if (!el) {
      el = document.createElement(make.tag);
      for (const [k, v] of Object.entries(make.attrs)) el.setAttribute(k, v);
      document.head.appendChild(el);
    }
    el.setAttribute(attr, value);
  };
  const href = SITE.url + page.path;
  document.title = page.title;
  set('meta[name="description"]', { tag: "meta", attrs: { name: "description" } }, "content", page.description);
  set('link[rel="canonical"]', { tag: "link", attrs: { rel: "canonical" } }, "href", href);
  set('meta[property="og:url"]', { tag: "meta", attrs: { property: "og:url" } }, "content", href);
  set('meta[property="og:title"]', { tag: "meta", attrs: { property: "og:title" } }, "content", page.title);
  set('meta[property="og:description"]', { tag: "meta", attrs: { property: "og:description" } }, "content", page.description);
}
