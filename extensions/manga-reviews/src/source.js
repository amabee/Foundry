const API = "https://graphql.anilist.co/";
const LIMIT = 20;

const query = `query MangaReviews($sort: [ReviewSort], $limit: Int!, $mediaId: Int) {
  Page(perPage: $limit) {
    reviews(mediaType: MANGA, sort: $sort, mediaId: $mediaId) {
      id mediaId summary score private createdAt
      user { name }
      media { type isAdult title { english romaji native } }
    }
  }
}`;

function text(value, limit) {
  return typeof value === "string"
    ? value.replace(/\s+/g, " ").trim().slice(0, limit)
    : "";
}

function reviewItem(review) {
  if (
    !Number.isSafeInteger(review?.id) ||
    review.id < 1 ||
    review.private !== false ||
    review.media?.type !== "MANGA" ||
    review.media.isAdult !== false
  )
    return null;

  const titles = review.media.title;
  const title =
    text(titles?.english, 300) ||
    text(titles?.romaji, 300) ||
    text(titles?.native, 300);
  if (!title) return null;

  const summary = text(review.summary, 300);
  const author = text(review.user?.name, 100);
  const score = review.score;
  const timestamp = review.createdAt;
  return {
    id: "review-" + review.id,
    title,
    description: [summary, author && "Reviewed by " + author]
      .filter(Boolean)
      .join("\n"),
    url: "https://anilist.co/review/" + review.id,
    ...(Number.isInteger(score) && score >= 0 && score <= 100
      ? { badge: score + "/100" }
      : {}),
    ...(Number.isInteger(timestamp) &&
    timestamp > 0 &&
    timestamp <= 253402300799
      ? { publishedAt: new Date(timestamp * 1000).toISOString() }
      : {}),
  };
}

export function activate({ host }) {
  return {
    async getPanel(panelId, context) {
      if (panelId !== "title") throw Error("Unknown Manga Reviews panel.");
      const mediaId = context?.mangaId;
      if (mediaId === undefined) {
        return {
          title: "Reviews for this manga",
          items: [],
          emptyMessage:
            "Open an AniList manga and choose Manga tools → Manga reviews.",
        };
      }
      if (
        (!Number.isInteger(mediaId) || mediaId < 1 || mediaId > 2147483647)
      )
        throw Error("Invalid AniList manga ID.");
      if (!host.fetch)
        throw Error("Manga Reviews needs permission to connect to AniList.");
      const title = "Reviews for this manga";
      const response = await host.fetch({
        url: API,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          query,
          variables: { sort: ["RATING_DESC"], limit: LIMIT, mediaId },
        }),
      });
      if (response.status === 429)
        throw Error("AniList is rate limiting requests. Try again shortly.");
      if (response.status !== 200)
        throw Error("AniList returned HTTP " + response.status + ".");
      if (
        typeof response.body !== "string" ||
        response.body.length > 256 * 1024
      ) {
        throw Error("AniList returned an invalid review response.");
      }
      let payload;
      try {
        payload = JSON.parse(response.body);
      } catch {
        throw Error("AniList returned an invalid review response.");
      }
      const reviews = payload?.data?.Page?.reviews;
      if (
        payload?.errors?.length ||
        !Array.isArray(reviews) ||
        reviews.length > LIMIT
      ) {
        throw Error("AniList could not load manga reviews.");
      }

      const items = new Map();
      for (const review of reviews) {
        if (review?.mediaId !== mediaId) continue;
        const item = reviewItem(review);
        if (item && !items.has(item.id)) items.set(item.id, item);
      }
      return {
        title:
          items.size
            ? ("Reviews · " + items.values().next().value.title).slice(0, 120)
            : title,
        description:
          "Browse public AniList review summaries and scores. Reviews may contain spoilers.",
        items: [...items.values()],
        emptyMessage:
          "No public manga reviews to show. Refresh to check again.",
      };
    },
  };
}
