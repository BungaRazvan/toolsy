import { Track } from "../constants";
import { AudioPlayer, createAudioResource, demuxProbe } from "@discordjs/voice";
import { create as createYoutubeDl } from "youtube-dl-exec";

export async function fetchTracksByTitleOrUrl(song: string) {
  const trimmedSong = song?.trim();

  if (!trimmedSong) {
    throw new Error("Song title or URL is required");
  }

  const url = URL.canParse(trimmedSong) ? new URL(trimmedSong) : null;

  if (url) {
    return await fetchTracks(url.href);
  }

  return await fetchTracks(null, trimmedSong);
}

export async function fetchTracks(
  url: string | null = null,
  title: string | null = null,
): Promise<Track[]> {
  if (!process.env.API_URL) {
    throw new Error("Missing API_URL environment variable");
  }

  let params: URLSearchParams;

  if (url) {
    params = new URLSearchParams({ url });
  } else if (title) {
    params = new URLSearchParams({ title });
  } else {
    throw new Error("Missing url or title for fetchTracks");
  }

  const response = await fetch(
    `${process.env.API_URL}/discord/get-youtube-tracks?${params}`,
  );

  if (!response.ok) {
    const errorText = await response
      .text()
      .catch(() => "<unable to read response>");

    throw new Error(
      `Failed to fetch tracks: ${response.status} ${response.statusText} - ${errorText}`,
    );
  }

  return response.json();
}

export function playYoutube(
  player: AudioPlayer,
  track: Track,
  onDownloadError: (error: unknown) => void,
): void {
  const youtubedl = createYoutubeDl(process.env.YTDL_PATH!);
  const audio = youtubedl.exec(
    track.url,
    {
      format: "bestaudio/best",
      noPlaylist: true,
      quiet: true,
      noWarnings: true,
      output: "-",
    },
    {
      stdio: ["ignore", "pipe", "pipe"],
    },
  );

  void audio
    .then(({ error }) => {
      if (error) {
        onDownloadError(error);
      }
    })
    .catch(onDownloadError);

  if (!audio || !audio.stdout) {
    throw new Error("Unable to create audio stream from URL");
  }

  const handleStreamError =
    (source: string) => (err: NodeJS.ErrnoException) => {
      if (err.code === "EPIPE") {
        console.warn(
          `[playYoutube] EPIPE on ${source} (downstream closed early)`,
        );
        return;
      }
      onDownloadError(err);
    };

  audio.stdout?.on("error", handleStreamError("yt-dlp.stdout"));
  audio.stderr?.on("data", (chunk: Buffer) => {
    const msg = chunk.toString().trim();
    if (msg) console.warn(`[yt-dlp stderr] ${msg}`);
  });
  audio.stderr?.on("error", handleStreamError("yt-dlp.stderr"));

  demuxProbe(audio.stdout)
    .then(({ stream, type }) => {
      stream.on("error", handleStreamError("demuxProbe.stream"));

      const resource = createAudioResource(stream, {
        inputType: type,
      });

      resource.playStream.on("error", handleStreamError("resource.playStream"));
      player.play(resource);
    })
    .catch(onDownloadError);
}
