export function queryText(value) {
  if (typeof value !== "string" || value.length > 200)
    throw Error("Invalid torrent query.");
  return value.trim();
}

export async function readFeed(host, url, accept) {
  const response = await host.fetch({ url, headers: { Accept: accept } });
  if (response.status !== 200)
    throw Error("The torrent source returned HTTP " + response.status + ".");
  if (typeof response.body !== "string" || response.body.length > 512 * 1024)
    throw Error("Invalid torrent feed.");
  return response.body;
}

export function torrentRows(rows) {
  const result = new Map();
  for (const { name, hash, seeds } of rows) {
    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof hash !== "string" ||
      !/^(?:[a-f0-9]{40}|[a-z2-7]{32})$/i.test(hash)
    )
      continue;
    const identity = hash.toUpperCase();
    if (result.has(identity)) continue;
    result.set(identity, {
      name: name.trim().slice(0, 300),
      link: "magnet:?xt=urn:btih:" + identity,
      seeds: Number.isSafeInteger(seeds) && seeds >= 0 ? seeds : null,
    });
    if (result.size === 50) break;
  }
  return [...result.values()];
}
