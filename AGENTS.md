# Last Word Standing

Last Word Standing is a Reddit Devvit Web game inspired by Shiritori. The player and computer alternate words, using the last letter of the previous word as the first letter of the next. This is a vanilla TypeScript, HTML, and CSS client with an Express server and Devvit Redis. The repo pins Devvit Web and CLI at 0.12.14, uses Vite 6 and TypeScript 5.8, and targets Node 22 for the server bundle.

## Where to make changes

| Area | Files and responsibilities |
| --- | --- |
| Reddit entry points | `devvit.json` wires the inline splash, expanded game, server, media directory, install trigger, and moderator post menu. |
| Inline post | `src/client/splash.html` and `src/client/splash/splash.{ts,css}` render the Play button, current post challenge, and top three players. The preview polls the leaderboard every 30 seconds. Play calls Devvit's expanded-mode API and normally lands on the game home screen. |
| Expanded game | `src/client/game.html` contains the home, gameplay, game over, leaderboard, and scoring screens plus the exit dialog. `src/client/game/game.ts` owns screen navigation, input, turn state, timer, validation, score submission, and the admin panel. `src/client/game/game.css` styles the screens and responsive layouts. |
| Server | `src/server/index.ts` owns routes, post rules, starting words, score calculation, leaderboards, and analytics. `src/server/core/post.ts` submits the Reddit custom post, called by the install trigger and moderator menu. |
| Contracts and assets | `src/shared/types/api.ts` contains shared request and response types. `src/client/public/` holds Vite-served static images. `assets/` is the Devvit media directory. |
| Build | Client Vite builds both HTML entry points to `dist/client`. Server Vite bundles `dist/server/index.cjs`. Root TypeScript project references cover client, server, and shared code. `package-lock.json` records resolved dependencies. |

## Gameplay and scoring

- The player has seven seconds per turn. Invalid guesses show feedback and can be retried on the running timer. The clock stops during the computer's 600–1,400 ms delay and restarts for the next player turn. A timeout or a computer turn with no legal reply completes the run. Confirming an exit abandons it without a leaderboard entry. Keep the session-token guards around delayed replies and score updates when changing these flows.
- The starting word and all accepted words share a case-insensitive no-repeat set for the run. The player dictionary is `word-list-json/words.json`, filtered to lengths 2–10. Computer replies are randomly picked from eligible entries in `src/shared/computer-wordlist.json` after applying the required first letter, banned final letter, and used-word checks.
- The starting-word route uses `src/shared/wordlist.json` and prefers words the player has yet to receive on that post. On route failure, the client uses the same starter list bundled into the client, filtered to the active challenge.
- New posts created by the moderator menu or app install rotate through Animals, Food, and Nature using a subreddit theme counter and award +2 for each accepted matching word. The shared lists and match helper are in `src/shared/theme.ts`. Existing posts without theme metadata still ban one final letter. Subreddit-specific counters drive post numbering and deterministic shuffled cycles through S, E, M, R, D, Y, T, N, L, and G. A new post provides a fresh leaderboard and word frequencies. “Today” is UI language for the post, and the repo has no scheduled rollover.
- Score is one point per accepted player word, plus a chain bonus of one at 5 words or two at 10 or more. The server adds one point each for the first two recorded uses of a word on that post. Live points include the base, chain, and theme points. Rare points are resolved at run end. The expanded client gets a personal best from init, or loads the post leader for a new player. Update the client calculation, server calculation, and scoring-screen copy together when changing scoring.
- The game over screen appears immediately with a local breakdown. `POST /api/end-run-score` calculates the final breakdown and updates word frequencies and analytics. `POST /api/submit-score` then stores an improvement to the player's best and returns rank feedback for the run. Preserve compatibility with existing post data and both requests when modifying persistence.

## Devvit and Redis

- Game boot uses `GET /api/init` for identity and to record a game open. `GET /api/daily-rule` returns the theme or banned letter, `GET /api/start-word` returns the opening word, and `GET /api/leaderboard?top=N` supplies the splash and expanded leaderboard. Legacy increment/decrement routes and the init count are template remnants.
- `POST /api/analytics/event` records play clicks. `GET /api/analytics/summary` serves post metrics for the configured admin, with a server-side username check and matching client visibility check. Finished runs record accepted words and submission durations.
- Core post keys are `postmeta:<postId>`, `leaderboard:<postId>` (sorted set), `wordfreq:<postId>:<word>`, `startwords:<postId>:<username>`, and `analytics:{totals,players,words}:<postId>`. The numbering and rule sequence counters are keyed by subreddit. Use Devvit request context for the post and Reddit identity.

## Development and release

- Install locked dependencies with `npm ci` as needed. Run `npm run type-check` and `npm run build` for local verification. There is no automated test or lint script in `package.json`.
- Configure the dev subreddit via `.env` using `.env.template`. `npm run dev` watches the client and server builds and runs a retrying Devvit playtest process. The setup notes identify `r/lastwordstanding_dev` and the playtest URL `https://www.reddit.com/r/lastwordstanding_dev/?playtest=lastwordstanding`.
- For gameplay updates, check the inline splash and expanded game in Reddit Playtest. Exercise mobile and desktop input, valid and invalid words, timeout, replay, exit, and the game-over score against the same post's leaderboard. For post changes, verify a new post gets its own rule and leaderboard while existing posts retain theirs.
- `npm run deploy` builds and uploads, and `npm run launch` also publishes for review. The production subreddit in `01_lws_setup_readme.rtf` is `r/lastwordstanding`. Keep uploads, publishing, and production installs separate from routine local checks and perform them when requested.
- Use the source and scripts as the reference for current behavior. Some `.kiro/` guidance and hooks still describe the starter template, and the setup RTF includes historical CLI and version examples.
