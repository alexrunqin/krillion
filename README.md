# krillion

**Remember when** is a two-person memory trivia game for couples, with scoring by rarity.

One person writes questions such as "Name a place we've eaten together" and lists every accepted answer, rarest first. The other person types an answer to each question and scores more for rarer memories: the top answer is worth 100 points, the last is worth 10, and the rows between are spaced evenly.

## Files

- `index.html`: the whole app in one file (styles and script).
- `questions.json`: the questions and ranked answers the website serves.
- `.nojekyll`: tells GitHub Pages to serve the files as they are.

## On GitHub Pages

Turn Pages on once: repository **Settings → Pages → Deploy from a branch → `main` / `(root)`**. The site is then at `https://alexrunqin.github.io/krillion/`.

- **Play:** send your partner the plain address. They see only the game.
- **Write questions:** open the address with `#questions` on the end. Edit, press **Publish changes**, copy the questions file, and paste it over `questions.json` on GitHub (the panel links straight to it). The site updates about a minute after the commit.

While it is not locked, `questions.json` can also be edited by hand. An answer is either a string or `{ "text": "...", "alts": "other spellings, comma separated" }`, listed rarest first.

### Passphrase lock

The site is public, so without a lock anyone with the address can read `questions.json`, answers included.

In the editor, set a passphrase under **Passphrase lock** before publishing. The questions file is then encrypted in the browser (AES-256-GCM, key derived with PBKDF2-SHA256) and the game asks for the passphrase before it starts. The editor at `#questions` needs it too.

- The passphrase is never stored in the repository or on the site. It is remembered in each browser that has entered it.
- Capitals and extra spaces are ignored.
- The optional hint is stored unencrypted, so anyone can read it.
- The lock is as strong as the passphrase. A short or guessable one can be found by trial.
- Set the passphrase before committing real answers: a file committed without a lock stays readable in the repository's history.

## As a Claude artifact

The same page also runs as a Claude artifact. There the editor is shown only to people who can edit the artifact, the questions are embedded in the page's `game-data` block, and Save republishes the page.
