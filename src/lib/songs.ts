import { parseSong, type ParsedSong } from "@/lib/parseSong"

const songFiles = import.meta.glob("../../songs/*.txt", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>

export const songs: ParsedSong[] = Object.entries(songFiles)
  .map(([path, source]) => {
    const fileName = path.split("/").at(-1) ?? path
    return parseSong(fileName, source)
  })
  .filter((song) => !/^readme$/i.test(song.id))
  .sort((a, b) => a.meta.title.localeCompare(b.meta.title))

export function getSong(id: string): ParsedSong | undefined {
  return songs.find((song) => song.id === id)
}
