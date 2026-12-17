# Chalkbox

22 free tools for teachers, trainers and students. Every tool runs in the visitor's browser, so the server only sends static pages.

## Look at it on your computer

Open `public/index.html` in Chrome. No install is needed.

## Change the basics

Edit `site.config.json`, then run `npm install` once and `npm run build`.

| Setting | What it does |
|---|---|
| `name` | The site name on every page |
| `url` | Your real address. Until you set it, search engines are told to stay away |
| `email` | Shows your contact address and opens the sponsor space |
| `supportUrl` | Adds a "Support this site" link |
| `mentiPulseUrl` | The quiz banner on the home page. Leave empty to hide it |
| `sponsors` | A list such as `[{"name":"Brand","line":"What they do","url":"https://example.com"}]` |

## Put it on Coolify

1. Push this folder to a Git repository.
2. In Coolify: New Resource, choose the repository, and set Build Pack to **Dockerfile**.
3. Set the port to **80** and add your domain with `https://`.
4. Point the domain's A record at your VPS IP address, then press Deploy.

Coolify rebuilds `public` on the server, so changes to `site.config.json` go live with each deploy.

## Add a tool

1. Add one entry to `src/tools.mjs`.
2. Add `CB.tools['your-slug'] = root => { … }` to a file in `src/js/`.
3. Run `npm run build`. The page, the home page link, the search and the sitemap update themselves.

## Other people's work in this site

pdf-lib (MIT), qrcode-generator (MIT), fflate (MIT), Lexend font (SIL Open Font License).
