# SOX: launch, operations and growth plan

Working plan for the SOX owner and contributors. Checkboxes are tasks, not claims that work has been verified. The product is currently described as a beta; validate the live release before announcing availability.

## 1. Product and positioning

**SOX is Ultimate Tic-Tac-Toe: nine small boards form one larger match, and each move sends the opponent to a corresponding board.** Suggested message: “Tic-tac-toe, but every move changes where your opponent can play.” The primary audience is friends who enjoy quick competition, followed by puzzle and strategy players. Invite players to play a first match, finish it and challenge a friend.

Use real screenshots and accurate claims. Computer ratings are estimates; engine evaluations are bounded analysis, not proven perfect play. Payment setup is deferred: do not advertise an active paid subscription until it exists and has been tested.

## 2. Launch readiness

- [ ] Verify the live frontend and backend match the intended release; record the deployed revision and rollback version.
- [ ] Confirm production database, secrets, HTTPS origins, API and socket configuration, backups and restore procedure. Never put credentials in the repository.
- [ ] Check `/ready`, monitoring, logs, uptime alerts and an incident contact.
- [ ] Test registration, login, logout and configured OAuth providers; don't promise password recovery or email verification without verifying they exist.
- [ ] Play complete online, private and computer games on desktop and mobile; test reconnect, clocks, draw, resignation and saved results with two accounts.
- [ ] Check offline game clocks and replay, puzzle modes, review and daily quota, themes, bot personalities, tournament progression and account settings.
- [ ] Check navigation, custom 404, favicon, terms, cookie policy, privacy information, support contact and social-link previews.
- [ ] Test keyboard navigation, focus, contrast, zoom, screen readers and actual mobile browsers.
- [ ] Run automated client and server checks, integration tests and a staging load/soak test on the release revision. Verify production-like capacity before making capacity claims.
- [ ] Check that the first screen explains the core rule and leads clearly to play; observe five new players without coaching.
- [ ] Arrange launch-day coverage for support, moderation, errors and rollback. Resolve launch blockers before sending traffic.

The client tests and build passed during the earlier local check; server output showed passing tests but that run was not observed to completion. These are not proof of a live deployment. Read [deployment requirements](docs/DEPLOYMENT.md) and [readiness evidence](docs/READINESS.md); both contain historical verification and must be revalidated for the current revision. The README and readiness documents disagree on multiplayer persistence, so verify the deployed architecture and update documentation before relying on either description.

## 3. Technical operations

- [ ] Use Node 22.12 or later and the documented MongoDB transaction-capable deployment. Confirm environment settings and provider callbacks with the hosting owner.
- [ ] Run `npm ci --prefix server`, `npm ci --prefix client`, `npm test --prefix server`, `npm test --prefix client`, and `npm run build --prefix client`.
- [ ] Run `npm run test:integration --prefix server` and the documented staging soak; record results, environment and limits.
- [ ] Run dependency audits, triage actionable findings and document accepted risks.
- [ ] Verify database backups by restoring to an isolated environment; decide retention and access.
- [ ] Document deployment, rollback, incident response, key rotation and access ownership. Test provider callbacks with real test accounts.
- [ ] Confirm cookie, CORS and rate-limit behavior on the production domains; verify privacy and account-data handling.
- [ ] Reconcile README feature descriptions, bot names, theme list, persistence and API documentation with the actual release.
- [ ] Check review worker failure/retry, abuse controls, moderation/reporting and support workflows.
- [ ] Plan recovery and migration for interrupted games and a backend restart; validate actual behavior.

## 4. Marketing assets

- [ ] Prepare a recognisable logo and profile image, short description, live link and support contact.
- [ ] Capture real gameplay screenshots, a clear rules graphic and a 15–30 second introduction.
- [ ] Create three vertical videos: a surprising rule, a tactical puzzle and a friend challenge. Add readable captions.
- [ ] Prepare a launch announcement, founder story, FAQ, creator information and a social preview image.
- [ ] Check every screenshot, promise and link against the live product.

Suggested hook: “You know tic-tac-toe. You don't know SOX.” Follow immediately with the actual rule and a play link.

## 5. Distribution

1. **Personal invitations:** invite friends and small groups to play; ask what confused them and whether they would play again.
2. **Instagram Reels and YouTube Shorts:** show one trap, puzzle or reaction per video; end with a simple play or challenge prompt.
3. **Relevant Discord and game communities:** participate and request moderator permission where necessary before sharing or hosting a session.
4. **Reddit:** contribute useful puzzles or development discussion only where community rules allow. Read [Reddit's spam guidance](https://support.reddithelp.com/hc/en-us/articles/360043504051-Spam).
5. **TikTok where available:** reuse vertical clips, adapting the opening and captions to the audience.
6. **Schools, chess and board-game clubs:** invite interested groups to a friendly session; follow their rules and obtain permission.
7. **Small creators:** approach people who already cover strategy, puzzles or browser games with a personal, relevant invitation. Disclose material incentives when applicable.
8. **Product Hunt:** consider after the game and onboarding are stable; prepare the product page, playable link, real screenshots and maker comment using its [launch guide](https://help.producthunt.com/en/articles/17834537-4-build-your-product-page).

## 6. Content backlog

- [ ] Explain the key routing rule in under 30 seconds.
- [ ] Show three beginner mistakes and one practical tip.
- [ ] Post a “find the winning move” puzzle, then reveal the answer.
- [ ] Show a trap, a comeback and a surprising sacrifice from real games.
- [ ] Challenge a friend who thinks tic-tac-toe is easy.
- [ ] Show a real bot personality and an entertaining game moment.
- [ ] Share the story of building SOX and an improvement prompted by players.
- [ ] Run a weekly puzzle and a friendly community play session.
- [ ] Reuse successful footage across channels while adapting the caption and format.

## 7. Launch and first month

**Launch day:** test live play and links; publish the main announcement and best clip; invite a small group; monitor service health; respond to feedback; record obstacles and share status if there is a problem.

**Week 1:** observe first games, fix onboarding problems, publish several clips and organise a small play session.

**Week 2:** test different hooks (friend challenge, puzzle, strategy and bot personality); compare which bring actual players.

**Week 3:** host another session, share a puzzle, contact relevant small creators and invite feedback from returning players.

**Week 4:** repeat the best format, improve weak parts of onboarding and assess whether the product is ready for a broader launch.

## 8. Measurement and community

- [ ] Track visits by source, games started and completed, second games, return visits, friend challenges and repeated feedback. Use campaign links where useful.
- [ ] Collect only necessary data and explain analytics in the privacy information. Do not confuse views with retained players.
- [ ] Set up a manageable feedback channel, clear community rules and a report/moderation process before inviting a large audience.
- [ ] Review progress weekly: which audience returns, what prevents first-game completion and what single improvement should be prioritised?
- [ ] Keep paid advertising optional until onboarding and repeat play work. Set a fixed budget before spending; do not buy fake engagement.

## 9. Ownership and contribution decisions

- [ ] Confirm the correct legal copyright holder and rights to all included code, art, fonts and other assets; contributors retain rights to their own work unless they grant them.
- [ ] Select and add an appropriate software license. A public repository without a license does not grant broad reuse rights.
- [ ] Document how issues, pull requests, code review, attribution, security reports and conduct are handled. Explain any contributor license terms before asking for contributions.
- [ ] Confirm repository visibility, branch protection and administrator access on GitHub. Never publish secrets or private data.
- [ ] Add good first issues once maintainers can review them; invite contributions with clear scope and acceptance criteria.

## 10. Decisions and ownership log

Record the release date, deployment owner, support contact, license decision, copyright holder, launch channels, test evidence and remaining blockers here as they are confirmed. Avoid marking an item complete without evidence.
