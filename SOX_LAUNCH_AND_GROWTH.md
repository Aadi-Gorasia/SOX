# SOX: launch, operations and growth plan

Working plan for the SOX owner and contributors. Checkboxes are tasks, not claims that work has been verified. The product is currently described as a beta; validate the live release before announcing availability.

For the 90-day marketing strategy, funnel targets and channel plan, see
[SOX_MARKETING_PLAN.md](SOX_MARKETING_PLAN.md).

## 1. Product and positioning

**SOX is Ultimate Tic-Tac-Toe: nine small boards form one larger match, and each move sends the opponent to a corresponding board.** Suggested message: “Tic-tac-toe, but every move changes where your opponent can play.” The primary audience is friends who enjoy quick competition, followed by puzzle and strategy players. Invite players to play a first match, finish it and challenge a friend.

Use real screenshots and accurate claims. Computer ratings are estimates; engine evaluations are bounded analysis, not proven perfect play. Payment setup is deferred: do not advertise an active paid subscription until it exists and has been tested.

## 2. Launch readiness

- [ ] Verify the live frontend and backend match the intended release; record the deployed revision and rollback version.
- [ ] Confirm production database, secrets, HTTPS origins, API and socket configuration, backups and restore procedure. Never put credentials in the repository.
- [ ] Check `/ready`, monitoring, logs, uptime alerts and an incident contact.
- [ ] Test registration, login, logout and configured OAuth providers; don't promise password recovery or email verification without verifying they exist.
- [ ] Verify cross-tab refresh and logout in real browsers. Refresh is coordinated where Web Locks is supported; simultaneous refreshes can still race in browsers without it. Verify cross-site cookies on real browsers, especially Safari.
- [ ] Play complete online, private and computer games on desktop and mobile; test reconnect, clocks, draw, resignation and saved results with two accounts.
- [ ] Check offline game clocks and replay, puzzle modes, review and daily quota, themes, bot personalities, tournament progression and account settings.
- [ ] Check navigation, custom 404, favicon, terms, cookie policy, privacy information, support contact and social-link previews.
- [ ] Test keyboard navigation, focus, contrast, zoom, screen readers and actual mobile browsers.
- [ ] Run automated client and server checks, integration tests and a staging load/soak test on the release revision. Verify production-like capacity before making capacity claims.
- [ ] Check that the first screen explains the core rule and leads clearly to play; observe five new players without coaching.
- [ ] Arrange launch-day coverage for support, moderation, errors and rollback. Resolve launch blockers before sending traffic.

The public frontend was reachable and the backend reported healthy and ready at revision `61b88a4`; the frontend's exact revision and authenticated flows were not independently verified. A local browser check started an offline game and confirmed turn and board routing. Client tests and build passed; a disposable replica-set integration passed, and a 60-second local soak with 20 clients completed 1,769 moves and 33 saved games with no reported errors (move p95 922 ms). This is not hosted or multi-hour capacity evidence. The earlier server suite passed 59 tests, with one timing-sensitive failure in a separate concurrent run that passed when isolated. Read [deployment requirements](docs/DEPLOYMENT.md), [operations checklist](docs/OPERATIONS_CHECKLIST.md) and [readiness evidence](docs/READINESS.md); historical results must be revalidated on each release.

## 3. Technical operations

- [ ] Use Node 22.12 or later and the documented MongoDB transaction-capable deployment. Confirm environment settings and provider callbacks with the hosting owner.
- [ ] Run `npm ci --prefix server`, `npm ci --prefix client`, `npm test --prefix server`, `npm test --prefix client`, and `npm run build --prefix client`.
- [ ] Run `npm run test:integration --prefix server` and the documented staging soak; record results, environment and limits.
- [x] Run dependency audits and address reported findings: production server audit found none; client Axios was updated and its full audit reported none. Repeat for each release.
- [ ] Verify database backups by restoring to an isolated environment; decide retention and access.
- [ ] Document deployment, rollback, incident response, key rotation and access ownership. Test provider callbacks with real test accounts.
- [ ] Confirm cookie, CORS and rate-limit behavior on the production domains; verify privacy and account-data handling.
- [ ] Reconcile README feature descriptions and API documentation with the actual release. The multiplayer persistence description, Jeff's name and interface list have been corrected; verify the rest.
- [ ] Check review worker failure/retry, abuse controls, moderation/reporting and support workflows.
- [ ] Plan recovery and migration for interrupted games and a backend restart; validate actual behavior.

## 4. Marketing assets

- [ ] Prepare a recognisable logo and profile image, short description, live link and support contact.
- [ ] Capture real gameplay screenshots and a 15–30 second introduction. A shareable rules graphic is prepared in `marketing/`.
- [ ] Create three vertical videos: a surprising rule, a tactical puzzle and a friend challenge. Add readable captions.
- [ ] Prepare a founder story, FAQ and creator information. Draft launch and outreach copy is included below; a launch graphic is prepared in `marketing/`.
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
- [x] Add the MIT software license and contribution terms. Confirm rights to all existing third-party material separately.
- [ ] Finalize attribution, security reporting and conduct policies and explain contributor license terms. Contribution guidance, issue forms and a pull request template are prepared.
- [ ] Confirm branch protection and administrator access on GitHub. The repository's public API is accessible; never publish secrets or private data.
- [ ] Add good first issues once maintainers can review them; invite contributions with clear scope and acceptance criteria.

## 10. Decisions and ownership log

**Marketing lead: SOX owner (Aadi).** The lead chooses the channels and schedule, approves messaging, posts from SOX accounts, responds to the community and reviews the weekly results. Codex can prepare drafts, creative briefs and checklists when asked; it does not independently manage accounts or post. A trusted collaborator can take over specific responsibilities if Aadi assigns them.

Record the release date, deployment owner, support contact, license decision, copyright holder, launch channels, test evidence and remaining blockers here as they are confirmed. Avoid marking an item complete without evidence.

## 11. Ready-to-adapt launch copy

These are drafts for review, not published posts. The public URL is https://soxc.vercel.app; check the live experience again immediately before posting. SOX remains a beta until the remaining launch checks are complete.

### Short profile description

SOX is Ultimate Tic-Tac-Toe: nine boards, one match, and every move sends your opponent to their next board.

### Launch post

I've been building SOX, a strategy game based on Ultimate Tic-Tac-Toe. There are nine connected boards, and the square you choose decides which board your opponent plays on next.

Try a match at https://soxc.vercel.app and tell me: did the routing rule make sense in your first game? Honest feedback will help me improve it.

### Personal playtest invitation

Hey! I've been building SOX, a strategy game based on Ultimate Tic-Tac-Toe. Would you try a game at https://soxc.vercel.app and tell me where the rules or controls feel confusing? Honest feedback would help a lot.

### Creator introduction

Hi [name], I enjoyed your [specific video or stream]. I'm building SOX, a strategy game where each move sends your opponent to their next board. I thought a match with a friend or your viewers might be fun. If you're interested, here's the game: [verified SOX link]. I'd love your honest feedback either way.

### Product page description

Nine boards. One game. SOX turns Ultimate Tic-Tac-Toe into a browser game: claim small boards to win the larger board, while each square you choose determines where your opponent plays next. Try it with a friend or practise against a computer opponent. https://soxc.vercel.app

### First comment

I built SOX because I wanted a familiar game to reveal a deeper layer of strategy. The key twist is that your move sends your opponent to another board. I'd love feedback on your first match: which rule was clearest, what felt confusing, and what would make you want a rematch?

### Short video scripts

**The rule, 20 seconds:** Show a real board immediately. On-screen: “Tic-tac-toe, but your move controls their next board.” Highlight a square, then the corresponding destination board. Show the opponent's response. End: “Can you plan one move ahead? Play SOX.”

**The puzzle:** Show a real position with side to move, state the goal, and pause. Ask “Which move wins?” Reveal the move and explain why it routes the opponent into trouble. Verify the answer before publishing.

**The friend challenge:** Show the opening, a friend's surprising move, then the result or rematch. Caption: “I challenged a friend to nine-board tic-tac-toe.” Get permission before sharing another person's name, voice or gameplay.

## 12. First-week publishing worksheet

| Day | Post | Follow-up |
| --- | --- | --- |
| Launch | Introduction video and launch announcement | Reply to questions and record problems |
| 2 | One-rule tutorial | Ask what remains unclear |
| 3 | Tactical puzzle | Reveal and explain the answer |
| 4 | Friend challenge | Invite a rematch or play session |
| 5 | Bot game moment | Ask who players want to face |
| 6 | Beginner tip | Link to the playable game |
| 7 | Player-feedback update | Share the next play session |

Adapt cadence to available time. Don't represent drafts, example results or unverified features as live. For outreach, check each community's promotion rules and don't send bulk unsolicited messages.

## 13. First campaign: invite people to play

Start with a small beta invitation while the outstanding account, device and operational checks are completed. The aim is to learn whether people understand their first game and return for another; do not claim a fully verified launch.

**Primary audience:** people who enjoy quick strategy games and challenging friends. **Primary call to action:** try a game at https://soxc.vercel.app. **Feedback question:** “What confused you during your first game?”

### Ready-to-post caption: introduction

Tic-tac-toe, but every move changes where your opponent plays next.

I've been building SOX, a nine-board strategy game. Win three small boards in a row to take the match—but pay attention to the square you choose, because it sends your opponent to their next board.

Try it: https://soxc.vercel.app

I'd love honest feedback: what made sense immediately, and what should I explain better?

Suggested visual: `marketing/sox-launch-card.png`. Its board is illustrative, not a game position.

### Ready-to-post caption: rules

SOX in three steps:

1. Play a square in an open board.
2. That square sends your opponent to the matching board.
3. Claim three small boards in a row to win the big board.

If the destination board is already closed, your opponent can choose any open board. Try it at https://soxc.vercel.app

Suggested visual: `marketing/sox-rules-card.png`.

### Ready-to-post caption: challenge

Think tic-tac-toe is simple? Try planning your move *and* where it sends your opponent.

Challenge someone to a game of SOX: https://soxc.vercel.app

After you've played, tell me which move changed the game.

### A 20-second demo to record

Record actual gameplay in a vertical screen recording; crop tightly enough to read the board. Do not add music unless you have the rights to use it.

| Time | Show | On-screen text |
| --- | --- | --- |
| 0–3 s | A real SOX board before a move | “Tic-tac-toe has a twist.” |
| 3–8 s | Select the centre square of an open small board | “Your square chooses their next board.” |
| 8–13 s | Highlight the centre small board and show the opponent's legal reply | “They play in the matching board.” |
| 13–17 s | Show the larger board and the goal | “Claim three boards in a row to win.” |
| 17–20 s | Show the SOX name and URL | “Try SOX: soxc.vercel.app” |

Use a legal move sequence recorded from the actual game. Keep captions away from platform controls; check that all text is readable on a phone. Export a copy without a platform watermark if your editor allows it.

### First-week actions

- [ ] Invite five people individually, ask them to play without coaching, and record their permission before sharing any gameplay.
- [ ] Post the introduction caption and launch card on the account you choose.
- [ ] Record and post the rule demo as a Reel and Short.
- [ ] Post the rules card and challenge caption on separate days.
- [ ] Reply to questions and log recurring problems; do not argue with feedback.
- [ ] Ask a relevant community's moderators before sharing a challenge where its rules are unclear.
- [ ] Review visits, finished games and repeat games if reliable analytics exist; otherwise record what is actually observable rather than inventing numbers.
- [ ] After a week, repeat whichever format brought people who completed games, and improve the clearest point of confusion.

Do not use these drafts as proof that an event happened, a creator endorsed SOX, or players achieved a result. Nothing has been published by this plan.
