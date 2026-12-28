# Guitar Songbook

A GitHub Pages site for reading guitar chord charts and lyrics while you play.

The live site is meant to publish from this repository to:

https://eprouver.github.io/guitar/

## Use it

- Open the song list and search by title, artist, or key.
- Open a chart to see chords above the lyrics.
- Transpose up or down, change type size, and auto-scroll while you play.

## Songs

Downloaded charts live in `songs/` as `.txt` files. The current library was imported from a mix of plain-text and saved HTML charts.

The site accepts:

- `Title:`, `Artist:`, `Key:`, and `Capo:` headers
- chords on the line above the lyrics
- inline ChordPro chords such as `[Am]lyric [F]line`
- inline parenthetical chords such as `home(G)`
- section labels like `[Chorus]`, `Chorus:`, or `VERSE I`

See `songs/FORMAT.md` for examples.

To import another folder of `.txt` or `.html` charts:

```bash
python3 scripts/import-songs.py /path/to/Guitar
```

After you add files, commit and push to `main`. The Pages workflow rebuilds the site.

## Run locally

```bash
npm install
npm run dev
```

Then open the local URL Vite prints.

## Deploy to GitHub Pages

1. Push this repository to `https://github.com/eprouver/guitar`.
2. In the repo, open **Settings → Pages**.
3. Set **Source** to **GitHub Actions**.
4. Push to `main`, or run the **Deploy static content to Pages** workflow.

The production build uses the `/guitar/` base path so assets resolve on a project Pages site.
