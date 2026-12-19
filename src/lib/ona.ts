const root = "/ona-v1/";
const cacheName = "meowords-ona-v1";
interface Manifest {
  sizes: number[];
  index: Record<string, [number, number, number]>;
}

// Only request numbered packs. Imported words never leave the device as lookup strings.
export function clipKey(text: string) {
  let hash = 2166136261;
  for (const c of text.normalize("NFC").trim().replace(/’/g, "'").replace(/\s+/g, " "))
    hash = Math.imul(hash ^ c.codePointAt(0)!, 16777619);
  return (hash >>> 0).toString(36);
}

async function asset(name: string, size?: number, offline = false) {
  const url = root + name;
  const cache = await window.caches?.open(cacheName).catch(() => undefined);
  if (!cache && offline) throw new Error("Cache unavailable");
  const cached = await cache?.match(url);
  if (cached) return cached;
  const response = await fetch(url);
  if (!response.ok || response.headers.get("content-type")?.includes("text/html"))
    throw new Error("Audio unavailable");
  const bytes = await response.arrayBuffer();
  if (size !== undefined && bytes.byteLength !== size) throw new Error("Incomplete audio");
  if (cache) {
    try {
      await cache.put(url, new Response(bytes));
    } catch (error) {
      if (offline) throw error;
    }
  }
  return new Response(bytes);
}

let manifest: Promise<Manifest> | undefined;
export async function onaClip(text: string) {
  manifest ??= asset("index.json").then(r => r.json()).catch(error => {
    manifest = undefined;
    throw error;
  });
  const { sizes, index } = await manifest;
  const entry = index[clipKey(text)];
  if (!entry) return;
  const [pack, start, length] = entry;
  const data = await (await asset(pack + ".bin", sizes[pack])).blob();
  return data.slice(start, start + length, "audio/mpeg");
}

export async function downloadOna(progress: (percent: number) => void) {
  const { sizes }: Manifest = await (await asset("index.json", undefined, true)).json();
  for (let i = 0; i < sizes.length; i++) {
    await asset(i + ".bin", sizes[i], true);
    progress(Math.floor((i + 1) * 100 / sizes.length));
  }
}
