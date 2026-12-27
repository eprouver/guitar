# Song file format

Save each chart as a `.txt` file in this folder.

## Chords above lyrics

```
Title: Song Name
Artist: Artist Name
Key: G
Capo: 0

[Verse]
G              C
Lyric line under the chords
```

## Inline ChordPro

```
[G]Lyric [C]line with [D]chords
```

## Bare title

If there are no `Title:` headers, the first non-chord line is treated as the title and the next line as the artist.

Section labels can be `[Chorus]` or `Chorus:`.
