## Purpose & direction

**For:** Jazz only (the README names no other users): her own quick read on the stock market, in a browser.
**Job:** a fast, single-page executive read on the market (what's moving, why, where the opportunities and risks
sit), with a watchlist and a paper portfolio to track and simulate ideas.
**Direction:** unknown beyond `docs/PROJECT_BLUEPRINT.md` "Possible next steps": a live data provider behind an
API-key config, a real model behind the assistant, watchlist alerts and portfolio CSV export, historical charts in the
detail drawer. It stays separate from Jarvis's Markets page (`Jazz-H/Jarvis`).
**Never:** buy/sell picks or advice about her real money; real trades (the Portfolio Simulator is pretend money only,
no broker); demo figures passed off as real (mock data stays labelled "not investment advice").
**Constraints:** a zero-dependency, zero-build static site (plain HTML, CSS and scripts loaded in order under the `MP`
global); GitHub Pages from `main`'s root; offline mock data, no API keys; her state only in this browser's
`localStorage`.

Layout: By-Feature (four Areas: Overview, Markets, Intelligence, My Desk, one folder each under `assets/js/features/`;
the Provider, helpers and shell in `assets/js/shared/`; see `GLOSSARY.md`)

## Formatting

Every file you write or change is Prettier-formatted with its defaults (`.prettierrc.json` is `{}`, `.prettierignore`).
The Husky pre-commit hook (on after `npm ci`) formats staged files through lint-staged; `npm run format:check` shows
what's left. Never commit with `--no-verify`. `package.json` is dev tools only: nothing in it ships in the site, and a
runtime package needs her OK.

`npm test` (Node's own test runner, no packages) runs the Assistant smoke check in `tests/`: every built-in suggestion
chip gets a real answer, and buy, sell, avoid, opportunity and risk questions name no stocks. Run it after changing the
Assistant or the radars.

## Agent skills

Matt Pocock's skills come from the `mattpocock-skills` plugin (`claude-plugins-official`), turned on for every Claude Code session in this repo by `.claude/settings.json`; it updates itself.

### Issue tracker

Issues and specs live in this repo's GitHub Issues (gh CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels (needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root, created only when a term or decision gets settled. See `docs/agents/domain.md`.
