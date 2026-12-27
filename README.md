# Guitar Songbook

A GitHub Pages site for reading guitar chord charts and lyrics while you play.

The live site is meant to publish from this repository to:

https://eprouver.github.io/guitar/

## Use it

- Open the song list and search by title, artist, or key.
- Open a chart to see chords above the lyrics.
- Transpose up or down, change type size, and auto-scroll while you play.

## Add songs

Put each chart in `songs/` as a `.txt` file. The site accepts:

- `Title:`, `Artist:`, `Key:`, and `Capo:` headers
- chords on the line above the lyrics
- inline ChordPro chords such as `[Am]lyric [F]line`
- section labels like `[Chorus]` or `Chorus:`

See `songs/FORMAT.md` for examples. Two original practice charts are included so the site is usable before your downloads land.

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
