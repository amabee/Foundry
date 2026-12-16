# Vestra Foundry

Native extension sources and the extension registry for [Vestra](https://github.com/amabee/Vestra).

Registry URL — add it in **Extensions → Registries**:

```text
https://raw.githubusercontent.com/amabee/Foundry/main/extensions/registry.json
```

| Extension | Catalogue status |
| --- | --- |
| HentaiEra (18+) | Native manga source; paged search and reader metadata verified |
| Hentai2Read (18+) | Experimental native manga source; live metadata returned HTTP 403 |
| MangaBuddy (MangaK) | Native English manga source; paged search, chapters, reader metadata and sample image verified |
| MangaKatana | Native en manga; sandbox search, chapters, pages and sample image verified |
| MangaHub (Russian) | Native ru manga; sandbox search, chapters, pages and sample image verified |
| AsuraScans | Native en manga; sandbox search, chapters, pages and sample image verified |
| Atsumaru | Native en manga; sandbox search, chapters, pages and sample image verified |
| FanFox | Native en manga; sandbox search, chapters, pages and sample image verified |
| KuraManga | Native en manga; sandbox search, chapters, pages and sample image verified |
| LelManga (French) | Native fr manga; sandbox search, chapters, pages and sample image verified |
| MangaFreak | Native en manga; sandbox search, chapters, pages and sample image verified |
| RavenScans | Experimental native manga; Live metadata is blocked by an automated-access challenge. |
| MangaStash | Native en manga; sandbox search, chapters, pages and sample image verified |
| MangaBats (Manganato) | Experimental native manga; Live metadata is blocked by an automated-access challenge. |
| Komiku (Indonesian) | Native id manga; sandbox search, chapters, pages and sample image verified |
| MyNimeKu (Indonesian Manga) | Native id manga; sandbox search, chapters, pages and sample image verified |
| MangaWorldAdult (Italian, 18+) | Native it manga; reader metadata and image headers verified |
| AnimeSama (French Manga) | Native fr manga; sandbox search, chapters, pages and sample image verified |
| Taiyo (Portuguese Manga) | Native pt manga; sandbox search, chapters, pages and sample image verified |
| xComic | Native en manga; sandbox search, chapters, pages and sample image verified |
| MangaBall | Experimental native manga; Search and 4228 multilingual chapters verified; image CDN returns HTTP 403 |
| MangaDot | Experimental native manga; Direct API requires browser verification (HTTP 403) |
| MangaFire | Native multi manga; sandbox search, chapters, pages and sample image verified |
| AnimeGG | Native en anime; Metadata verified; CDN redirects to HTTP, so guarded HTTPS media verification fails |
| AnimeHeaven | Native en anime; sandbox search, episodes, streams and media signature verified |
| AnimeSaturn Mirror | Native it anime; sandbox search, episodes, streams and media signature verified |
| AnimeUnion | Native it anime; sandbox search, episodes, streams and media signature verified |
| AnimeUnity Mirror | Native it anime; sandbox search, episodes, streams and media signature verified |
| AnimeToast | Native de anime; Live metadata works; reviewed titles no longer expose the upstream MP4Upload mirror |
| Shonen | Native multi anime; sandbox search, episodes, streams and media signature verified |
| AniTube | Native pt anime; sandbox search, episodes, streams and media signature verified |
| MyNimeKu (Anime) | Native id anime; sandbox search, episodes, streams and media signature verified |
| DonghuaStream | Native en anime; Metadata verified; current titles use a newer StreamPlay mirror absent from the upstream extractor |
| NontonAnime | Native id anime; sandbox search, episodes, streams and media signature verified |
| AnimeAV1 | Native es anime; sandbox search, episodes, streams and media signature verified |
| HentaiSaturn (18+) | Native it anime; verified headers only; public metadata and media HEAD passed |
| HentaiWorld (18+) | Native it anime; verified headers only; public metadata and media HEAD passed |
| Shiro | Native en anime; sandbox search, episodes, streams and media signature verified |
| AniWorld | Native de anime; sandbox search, episodes, streams and media signature verified |
| AniTVPlus | Native multi anime; Public metadata endpoints time out; offline Astro, playlist and subtitle fixtures pass |
| MangaDex | Native English manga; public search, chapters, pages and raster bytes verified |
| WeebCentral | Native English manga; full chapter list, ordered reader pages and raster bytes verified |
| MangaPill | Native English manga; paged search, complete chapter lists and raster reader bytes verified |
| MovieBox | Available; previously verified guest playback |
| KissKH | Available; previously verified playback |
| Internet Archive | Available; previously verified archival playback |
| VixSrc | Available; requires Vestra's TMDb connection |
| DesiFlix | Available |
| Vidlink | Experimental; upstream playback checks have failed |
| StreamFlix | Source retained for development; excluded from the published registry |

Status records reflect earlier checks, not a guarantee that an upstream service is currently available. Sources remain optional and require Vestra's permission review before installation. Existing extension IDs and host grants are retained.

## Marketplace site

The [marketplace source](site/README.md) contains the Extensions and Plugins site. Run `pnpm site:test` to build and verify it, then `node site/serve.mjs` to preview it locally.

## Development

Use Node 22 or newer and pnpm 11.9.0:

```sh
pnpm install --frozen-lockfile
pnpm test
```

`pnpm build` bundles KissKH and the native manga/anime sources from their `src/` entries. Shared source utilities live in `lib/` and are compiled into each standalone payload. The other extensions are authored directly as standalone ES modules in `index.js`. `pnpm check` validates manifests, exact pinned registry payloads, method exports and offline activation. It does not test live streaming or replace Vestra's QuickJS sandbox tests.

The [Vestra SDK and runtime](https://github.com/amabee/Vestra/tree/main/packages/extension-host) stay in Vestra. This repository's compatibility workflow checks the sources against a pinned Vestra checkout and runs its sandbox/provider tests. Set `VESTRA_CHECKOUT` to a local Vestra checkout (defaults to sibling `../Vestra`) and run `pnpm test:sandbox` to replay all manga and anime fixture assertions inside QuickJS with permission and result-schema checks. This is offline. Use `pnpm test:manga:live --live <folder> --sample-image` for an explicit live reader check, or `--image-headers` to check metadata and image headers without downloading image bytes.

All 21 manga providers from the reviewed Seanime catalogue have native ports. Seventeen passed live search/chapter/reader checks (MangaWorldAdult used image headers only). RavenScans, MangaBats, MangaDot, and MangaBall remain experimental due to upstream access restrictions; MangaBall metadata works but its image CDN returns HTTP 403. See `manga-ports.json` for the reviewed upstream revision and per-source status. These are checks at a point in time, not ongoing availability guarantees.

LelManga, MangaKatana, and large AnimeSama pages also need Nova’s public-CDN, binary-raster, and image-size fixes in Vestra commit `1eea0bbc429670f167c7b37b2c4505960db4d7d6` (`codex/manga-port-runtime`). The previously published v0.2.6 installer predates those fixes.

Source logos are stored with each extension and served from Foundry. Sources without published artwork retain the app’s monogram fallback. MangaDex and WeebCentral add two further native readers beyond the reviewed port collection.

## Native anime sources

All 17 reviewed anime providers now have native Foundry ports. Thirteen passed live search, episode and stream checks; HentaiSaturn and HentaiWorld used media headers only. AnimeGG (HTTP CDN downgrade), AnimeToast (changed mirrors), DonghuaStream (new unsupported StreamPlay player), and AniTVPlus (metadata endpoints timing out) remain explicitly experimental. See [anime-verification.json](anime-verification.json) for sanitized check results and [anime-ports.json](anime-ports.json) for provenance.

Use `pnpm test:anime:live --live <folder> --sample-media` for an opt-in bounded media-signature check, or `--media-headers` for a HEAD-only check. Some catalogues require `--query` and `--episode`; see each source README. These commands never solve browser challenges or execute downloaded player scripts.

The anime collection requires Nova's SDK 1.7 runtime changes (extension-owned cookie consent, exact-host redirects and timeout cleanup). The published v0.2.7 installer predates those changes. Cookie access is separately reviewed; extensions never receive the browser's cookie jar. Manifest authors use Vestra branding, and standalone payloads retain required license notices.

## Native torrent sources

Install torrent sources from Foundry in Nova 0.2.23 or later, then search from **Downloads**. The [torrent port inventory](torrent-ports.json) maps all 30 community listings to native packages or records why a listing is pending or dropped. DarkMahou was dropped after no direct public torrent feed could be verified. Variant listings that use the same search backend share a package.

Tokyo Toshokan searches recent releases from its Anime and Raws RSS feeds. Torrentio searches films and first episodes by title and also accepts IMDb or Kitsu episode IDs. Foundry verifies search results in Nova's sandbox without starting transfers.

## Publishing a source change

1. Change the extension and bump its manifest version when behavior or permissions change. Run `pnpm build` when a source or shared helper changes.
2. Commit the source, manifest and generated payload together.
3. Run `pnpm registry:generate HEAD`. The registry references that complete commit SHA, never a mutable branch for executable code.
4. Run `pnpm test`, commit the registry update and open a pull request. Review host grants and catalogue status along with code changes.
5. Merge with a merge commit (or fast-forward), preserving the pinned source commit. Do not squash, rebase or force-rewrite published source history; CI checks that registry revisions remain ancestors of the current checkout.

`catalogue.json` records publication policy. StreamFlix stays blocked until its implementation and availability are verified. Vidlink remains explicitly experimental. Adding a source to the repository does not automatically make it installable from the registry.

Vestra retains a pinned, SHA-256-verified offline snapshot for bundled listings. Update that snapshot through Vestra's Foundry sync command after reviewing a Foundry commit; do not edit both repositories independently. Installed extensions and custom registry settings remain under the user's control.

## History and license

Extension history was extracted from `amabee/Vestra`'s `extensions/` directory at Vestra commit `1e319b70f5d98e3e42af0814109d9322c1804ce2`. Application code, account data, local configuration and unrelated Git history were not copied.

MIT; see [LICENSE](LICENSE). Preserve upstream attribution in source files. Never commit account tokens, credentials or private media URLs.

## Native plugins

Native Foundry plugins include **Anime News** (public RSS headlines) and **AniList Forums** (recent, active and release-discussion threads with paging and publisher links), and **AniList Timetable** (public UTC-day airings with day navigation and paging). All three use network access only. AniList Forums and AniList Timetable run in Nova v0.2.14 (SDK 1.8); Anime News v1.1 visual previews require SDK 1.9 in a newer Nova build. AniList Forums is read-only and does not use your account token. Plugins require SDK 1.8 support; install and permission review use the same flow as sources. Plugin code remains in the isolated runtime and contributes validated data rather than page scripts or HTML. See `plugin-ports.json` for the one-by-one port record.

Independent native manga implementations are recorded in `native-manga-ports.json`. Anime News’s reported installed-preview mismatch is tracked under `plugin-ports.json` follow-ups for the later stabilization pass.
