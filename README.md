# krillion

**Remember when** is a two-person memory trivia game for couples, with scoring by rarity.

One person writes questions such as "Name a place we've eaten together" and lists every accepted answer, rarest first. The other person types an answer to each question and scores more for rarer memories: the top answer is worth 100 points, the last is worth 10, and the rows between are spaced evenly.

## Files

- `index.html`: the whole app in one file (styles, script and the question data).

## How it runs

The page is hosted as a Claude artifact. The question editor is shown only to people who can edit the artifact; everyone else sees the game. Pressing Save in the editor republishes the page with the new questions embedded in the `game-data` script block, so the copy in this repository holds only the two starter questions.

Opened as a local file, the page shows the game only, because the editor and saving depend on the artifact host.
