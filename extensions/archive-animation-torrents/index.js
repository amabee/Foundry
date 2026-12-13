const collection = "animationandcartoons";

export function activate({ host }) {
  return {
    async searchTorrents(query) {
      if (typeof query !== "string" || query.length > 200)
        throw Error("Invalid torrent query.");
      const title = query.replace(/["\\]/g, " ").trim();
      if (title.length < 2) return [];
      const search =
        "collection:" +
        collection +
        ' AND format:"Archive BitTorrent" AND title:"' +
        title +
        '"';
      const response = await host.fetch({
        url:
          "https://archive.org/advancedsearch.php?rows=30&output=json&fl%5B%5D=identifier&fl%5B%5D=title&q=" +
          encodeURIComponent(search),
        headers: { Accept: "application/json" },
      });
      if (response.status !== 200)
        throw Error("Internet Archive returned HTTP " + response.status + ".");
      if (
        typeof response.body !== "string" ||
        response.body.length > 128 * 1024
      )
        throw Error(
          "Internet Archive returned an invalid torrent search response.",
        );
      const docs = JSON.parse(response.body)?.response?.docs;
      if (!Array.isArray(docs) || docs.length > 30)
        throw Error(
          "Internet Archive returned an invalid torrent search response.",
        );
      const items = new Map();
      for (const doc of docs) {
        const id = doc?.identifier;
        const name =
          typeof doc?.title === "string" ? doc.title.trim().slice(0, 300) : "";
        if (
          !name ||
          typeof id !== "string" ||
          !/^[a-z0-9][a-z0-9._-]{0,99}$/i.test(id) ||
          id.includes("..")
        )
          continue;
        items.set(id, {
          name,
          link:
            "https://archive.org/download/" +
            id +
            "/" +
            id +
            "_archive.torrent",
          seeds: null,
        });
      }
      return [...items.values()];
    },
  };
}
