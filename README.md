# Bubillion

A two-person memory trivia game for couples. One of you writes the questions and ranks the answers; the other plays against the clock and scores more for the answers their partner least expected.

## How a round plays

- A round is seven questions such as "Name a place we've eaten together". Each is worth up to 100, so a full round is out of 700.
- Each question has its own clock: a 3 second lead-in, then 25 seconds (the author can change this, or switch the clock off).
- Guess as often as you like until the clock runs out. An answer that is not on the list costs only time.
- The first answer on the list locks. A near miss (a typo, a plural, part of the name) is asked back as "Did you mean …?" and locks only when confirmed.
- Whatever is in the box when the clock hits zero is handed in: an answer on the list counts, and a near miss is asked back one last time.
- If the clock runs out while the page is in the background or closed, that question gets one more go. The results mark it as a second go.
- The tier is hidden until the answer locks. Then the answer climbs a ladder of the six tiers, stops on its own, and the points are added to the score. A meter beside the game tracks the round's total.
- When the round is over you see every answer you could have given, and can copy a results row to send back:

```
Bubillion · Round 1 · 310/700 · In the drawer
💛🧡🧡➖💘💛🤍
```

  The copied text also lists what was answered and everything that was tried, so the author can add what they missed.
- A finished round can be played again for fun. The first go stays the score that counts.

### The six tiers

The author sorts answers by how sure they were that their partner would say each one.

| Points | Tier | Meaning for the author |
| --- | --- | --- |
| 100 | Only us | The one you hope they remember. Pick one. |
| 80 | Front row | They'd have to dig for it. |
| 60 | Keeper | Might come to them. |
| 40 | Good memory | Probably on their shortlist. |
| 20 | Called it | Their go-to story. You'd have bet on it. |
| 10 | No-brainer | The first thing they'll say. |

An answer that is not on the list scores 0, so the list should include the obvious answers too.

## Files

- `index.html`: the whole app in one file (styles, script, pixel art and typefaces). It loads nothing from other sites. It is built from `src/`.
- `src/`: what `index.html` is built from: the page head and styles (`head.html`), the script (`app.js`), the pixel art (`art.py`) and the typefaces (`fonts/`). After a change there, run `python3 src/build.py` to rebuild `index.html`.
- `questions.json`: the questions and ranked answers the website serves.
- `.nojekyll`: tells GitHub Pages to serve the files as they are.
- `tests/`: browser tests for the game and the editor. `node tests/run.js` runs them against `index.html` on a temporary copy of the site, so the real `questions.json` is never touched. They need Node and Playwright with Chromium. After an intended change in behaviour or wording, `node tests/run.js --update` records the new expected output. `node tests/run.js --screens` photographs every screen.
- `OFL.txt`: the licence of the three typefaces in `src/fonts/`, which are embedded in `index.html`.

## Look and credits

The game has a retro pixel-arcade look: a night city under the stars, a title scene, a score meter and hearts in the colour of each tier. The pixel art was drawn for this game.

The typefaces are Press Start 2P, Silkscreen and Jersey 10, each under the SIL Open Font License 1.1. Their copyright notices and the licence text are in `OFL.txt`.

## On GitHub Pages

Turn Pages on once: repository **Settings → Pages → Deploy from a branch → `main` / `(root)`**. The site is then at `https://<your-user>.github.io/<repository>/`.

- **Play:** send your partner the plain address. They see only the game. Progress is kept in their browser.
- **Write questions:** open the address with `#questions` on the end (bookmark it; the editor shows only in a tab opened that way, so the plain address is always the game). Edit, press **Publish changes**, copy the questions file, and paste it over `questions.json` on GitHub (the panel links straight to it). The site updates about a minute after the commit.

In the editor, list the answers with the most surprising at the top. Tiers follow the order until you change one, after which that question's tiers are set by hand. Each answer can also carry other names to accept and a short note the player sees when they get it. **Test an answer** shows how a guess would score. The **Play** tab is the author's own test run and is kept apart from the partner's game.

### Editing `questions.json` by hand

While it is not locked, the file can be edited directly:

```json
{
  "v": 2,
  "intro": "A line shown on the start screen",
  "seconds": 25,
  "reveal": true,
  "questions": [
    {
      "id": "q1",
      "prompt": "Name a place we've visited",
      "answers": [
        { "text": "Kyoto", "tier": 6, "note": "The bamboo forest at 6am." },
        { "text": "Lisbon", "tier": 4, "alts": "Portugal, Lisboa" },
        { "text": "The beach", "tier": 1 }
      ]
    }
  ]
}
```

- `seconds` is the clock for each question: `15`, `25`, `40` or `60`, or `0` for no clock and three tries.
- `reveal` set to `false` keeps the answers a player missed hidden after the round.
- `tier` runs from `6` (100 points) down to `1` (10 points). Leave `tier` off every answer of a question and the tiers follow the order of the list. If only some answers have one, the others take the tier of the answer above them. An answer can also be a plain string.
- Keep each `id` once it has been played: the player's progress is stored against it. A question with no `id` gets one derived from its prompt, so rewording it makes it count as a new question.
- A file written for the first version (answers listed rarest first, no tiers) still works as it is.

### Passphrase lock

The site is public, so without a lock anyone with the address can read `questions.json`, answers included.

In the editor, set a passphrase under **Passphrase lock** before publishing. The questions file is then encrypted in the browser (AES-256-GCM, key derived with PBKDF2-SHA256) and the game asks for the passphrase before it starts. The editor at `#questions` needs it too.

- The passphrase is never stored in the repository or on the site. It is remembered in each browser that has entered it, until someone uses **Forget the passphrase on this browser** on the start screen. Rounds already played stay stored in that browser.
- Capitals and extra spaces are ignored.
- The optional hint is stored unencrypted, so anyone can read it.
- The lock is as strong as the passphrase. The file is public, so anyone can try passphrases against it for as long as they like: use several unrelated words, not a name or a date.
- Set the passphrase before committing real answers: a file committed without a lock stays readable in the repository's history.

## As a Claude artifact

The same page also runs as a Claude artifact. There the editor is shown only to people who can edit the artifact, the questions are embedded in the page's `game-data` block, and Save republishes the page.
