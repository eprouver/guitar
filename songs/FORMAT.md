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

## Inline chords

```
[G]Lyric [C]line with [D]chords
Oh(D) give me a home where the(G) buffalo roam
```

## Bare title

If there are no `Title:` headers, a first line that matches the file name is treated as the title.

Section labels can be `[Chorus]`, `Chorus:`, or `VERSE I`.
