const MAX_BYTES = 32000;

function toBase64(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/, '');
}

function fromBase64(value) {
  const padded = value.replaceAll('-', '+').replaceAll('_', '/');
  return Uint8Array.from(atob(padded), char => char.charCodeAt(0));
}

async function readLimited(stream) {
  const blocks = [];
  let total = 0;
  const reader = stream.getReader();
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_BYTES) {
      await reader.cancel();
      throw new Error('Letter data is too large.');
    }
    blocks.push(value);
  }
  return new Blob(blocks).text();
}

export async function encodeLetter(draft) {
  const utf8 = new TextEncoder().encode(JSON.stringify(draft));
  if (utf8.length > MAX_BYTES) throw new Error('Letter data is too large.');
  const raw = 'u' + toBase64(utf8);
  if (!globalThis.CompressionStream) return raw;
  try {
    const stream = new Blob([utf8]).stream().pipeThrough(new CompressionStream('deflate'));
    const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
    const compact = 'z' + toBase64(compressed);
    return compact.length < raw.length ? compact : raw;
  } catch {
    return raw;
  }
}

export async function decodeLetter(code) {
  if (!/^[uz][a-zA-Z0-9_-]{1,43000}$/.test(code)) throw new Error('Invalid letter link.');
  const bytes = fromBase64(code.slice(1));
  if (code[0] === 'u') {
    if (bytes.length > MAX_BYTES) throw new Error('Letter data is too large.');
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return JSON.parse(await readLimited(stream));
}
