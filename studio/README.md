# The studio

How the Sakura Sekai tab (`/sakura-sekai`) is made: eight roles, two approvers, one tester, and a rule that nothing ships without a yes from the right person.

| Role | Makes | Approves |
| --- | --- | --- |
| `art-director` | the look ([ART.md](ART.md), `art.js`) | every **art** decision |
| `storyteller` | the story ([STORY.md](STORY.md), `story.js`) | every **story** decision |
| `playtester` | the reports in `playtests/` | whether an **iteration** is good enough |
| `world-builder` | trees, ground, sky, moon and the city below | |
| `character-artist` | brings the client's character, Ten-chan, to life: movement, face, necklace | |
| `wolf-maker` | the flying wolves and how they hunt | |
| `game-designer` | movement, camera, controls, rules, balance and the screens around the game | |
| `petal-and-sound` | petals, wind, sound, and the opening told like a visual novel | |

A producer keeps the engine, the light and this folder, and rules on nothing.

[BRIEF.md](BRIEF.md) says what the game is, [CONTRACT.md](CONTRACT.md) how the parts fit together. An earlier concept is on the [shelf](shelf/where-no-petal-lands/README.md).

## Ringi: approval by seal

In a Japanese office a *ringi* slip travels from desk to desk and each person presses their seal on it. This works the same way.

1. **Slip.** Anyone who wants something the bibles (ART.md, STORY.md) don't already settle files a slip saying what and why.
2. **Seal or return.** Only the art director can rule on an art slip, only the storyteller on a story slip. A returned slip says what would make it a yes. The maker revises it and sends it back.
3. **Sealed files.** When a file's work is approved, its approver seals it. The seal is the file's fingerprint, so **changing one character breaks the seal** and the file has to be looked at again. Which file needs whose seal is in [domains.json](domains.json).
4. **Playtest.** Every iteration is played as a stranger would play it. The report carries the fingerprint of the whole build, so a later change makes it out of date.
5. **Check.** `npm run studio:check` passes only when no slip is open, every seal is intact, and the latest playtest passed on exactly this build.

If a decision is both art and story (a wolf's howl, say), it takes two slips. If the two approvers disagree, the player's report decides.

The names are a convention, not a login. A seal proves a file hasn't changed since approval, not who typed the command.

```sh
node studio/ringi.mjs propose --kind art --by petal-and-sound --title "…" --body "…" --files engine/petals.js
node studio/ringi.mjs review 007 --by art-director --verdict return --note "…"
node studio/ringi.mjs revise 007 --by petal-and-sound --note "…"
node studio/ringi.mjs seal --by art-director --note "…" engine/petals.js
node studio/ringi.mjs playtest --verdict pass --report report.md
node studio/ringi.mjs list
```

`node studio/shot.mjs out.png` takes a picture of the running game (`npm run dev` first); the options are at the top of the file.
