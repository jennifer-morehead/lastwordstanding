# Last Word Standing

## 🧠 How to Play

1. Start a run to get your opening word.
2. You have **7 seconds** to submit a valid English word that starts with the last letter of the previous word. For example, `FLAME` can lead to `EGG`.
3. You can’t reuse any word already in the chain. On a post with a banned final letter, your word must end in a different letter. Any valid word can keep the chain going on a bonus-category post.
4. After each valid guess, the computer takes a turn. The timer pauses while it thinks, then you get a fresh 7 seconds to answer.

If a guess is invalid, you can try again while the timer keeps running. The run ends when time runs out or the computer has no valid reply. If you choose to end a run early, its score won’t be saved.

## 🏆 Scoring & Leaderboards

- **Base points:** Earn 1 point for each word you successfully submit.
- **Chain bonus:** Earn 1 extra point for a chain of 5–9 player words, or 2 extra points for 10 or more.
- **Rare word bonus:** Earn 1 extra point when your submission is among the first two recorded uses of that word on the post.
- **Optional category bonus:** Earn 2 extra points for every accepted word matching the post’s bonus category, such as `TIGER` for Animals, `TACO` for Food, `CLOUD` for Nature, `SOCCER` for Sports, `GUITAR` for Music, or `LAMP` for Everyday Objects. Other valid words keep the chain going.

New game posts cycle through Animals, Food, Nature, Sports, Music, and Everyday Objects. Each post keeps its own challenge and leaderboard. During a run, you can see your personal best for the post, or the top score if you’re playing for the first time and someone else has scored. The live score includes base, chain, and category points. Rare word points are added at the end.

You can play as often as you like, and the leaderboard keeps your best score for that post.

💡 Inspired by the classic Japanese word game Shiritori.

## Development and release workflow

Every version submitted to Reddit must correspond to committed code on GitHub `main`.

1. Agree on the feature, objective, and validation criteria.
2. Fetch the latest GitHub `main` and create a dedicated branch from it.
3. Implement the change on that branch. Run `npm run type-check`, `npm run build`, and relevant gameplay checks.
4. Run `npm run dev` and validate on [r/lastwordstanding_dev](https://www.reddit.com/r/lastwordstanding_dev/?playtest=lastwordstanding). Confirm the playtest URL shown by Devvit and test the affected gameplay on mobile and desktop.
5. Confirm with the project owner that the iteration is ready to release.
6. Commit the tested changes and push the branch to GitHub.
7. Open a pull request targeting `main`, review the changes, and merge the pull request.
8. Switch to `main`, pull the merged changes, and verify that the working tree is clean and HEAD matches `origin/main`. Confirm the intended Reddit account with `npm run devvit -- whoami`. Build from that commit and run `npm run launch` to submit the release for review.
9. In the chat after every Reddit release submission, remind the owner to visit the [Last Word Standing developer portal](https://developers.reddit.com/apps/lastwordstanding) and update the app wherever it is installed once the new version is approved. Track review status in [App Versions](https://developers.reddit.com/apps/lastwordstanding/app-versions). After updating production on [r/lastwordstanding](https://www.reddit.com/r/lastwordstanding/), verify a new gameplay post.

### Branch naming

Use lowercase, descriptive, hyphenated names with a prefix that describes the work.

| Prefix | Purpose | Example |
| --- | --- | --- |
| `feature/` | New gameplay, UI, or analytics functionality | `feature/optional-bonus-feedback` |
| `fix/` | Bug fixes | `fix/mobile-keyboard` |
| `chore/` | Maintenance, dependencies, or documentation | `chore/release-workflow` |

Keep each branch focused on one update. The GitHub pull request is the release integration point. `npm run deploy` builds and uploads a version to Reddit. `npm run launch` builds, uploads, and submits for review. Use the workflow for all future gameplay releases.

### Devvit release toolchain

The app SDK remains pinned in the root lockfile. The release CLI is isolated in `tools/devvit-cli/` and locked with matching server and shared dependencies. Use `npm run devvit -- <command>` for CLI commands. It installs the locked toolchain on first use. If the toolchain lockfile changes, run `npm run setup:devvit` to reinstall it.
