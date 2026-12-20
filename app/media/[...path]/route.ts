import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";

// `next start` only serves the files that were in public/ when it started, so
// clips dropped in or renamed afterwards would 404 until a rebuild — and a
// clip that can't load measures as 0s, which throws off every timing after it. Media is
// served from here instead, read from disk on every request.

const ROOT = path.join(process.cwd(), "public");

const TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path: parts } = await params;
  const file = path.join(ROOT, ...parts);
  // Nothing outside public/, however the path is spelled.
  if (!file.startsWith(ROOT + path.sep)) {
    return new Response("Not found", { status: 404 });
  }

  let size: number;
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile()) throw new Error("not a file");
    size = stat.size;
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const headers = {
    "Content-Type":
      TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-cache",
  };

  // Video asks for byte ranges, to read the length from the end of the file
  // and to seek; without them a rehearsal can't join a clip part way through.
  const range = request.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${size}` },
      });
    }
    return new Response(stream(file, start, end), {
      status: 206,
      headers: {
        ...headers,
        "Content-Length": String(end - start + 1),
        "Content-Range": `bytes ${start}-${end}/${size}`,
      },
    });
  }

  return new Response(stream(file, 0, size - 1), {
    headers: { ...headers, "Content-Length": String(size) },
  });
}

function stream(file: string, start: number, end: number) {
  return Readable.toWeb(
    fs.createReadStream(file, { start, end }),
  ) as ReadableStream<Uint8Array>;
}
