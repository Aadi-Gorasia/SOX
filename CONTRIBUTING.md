# Contributing to SOX

Thanks for helping improve SOX. Bug reports, accessibility feedback, ideas, and focused pull requests are welcome. For a substantial change, open an issue first so the maintainers and contributors can agree on the scope before work begins.

## Before contributing

The repository currently has no project-wide license file. The owner is deciding licensing and contribution terms; ask a maintainer if you need clarity about permission to reuse or submit material. Do not submit code, artwork, fonts, data, or other material unless you have the right to share it. Third-party dependencies and assets may have their own licenses. A pull request does not transfer ownership by itself.

## Set up locally

1. Fork the repository and create a branch for your change.
2. Install Node.js 22.12 or later and dependencies with `npm ci`, `npm ci --prefix server`, and `npm ci --prefix client` from the repository root.
3. Follow [deployment requirements](docs/DEPLOYMENT.md) for a local MongoDB deployment that supports transactions and the required environment settings. The [README](README.md) contains setup details, but where the documents differ, use the deployment requirements.
4. Run `npm run dev` from the repository root. Use separate local credentials and never commit environment files, tokens, user data, or production secrets.

## Make a change

- Keep the pull request focused and explain the problem and intended behavior.
- Preserve accessibility and check responsive layouts for visual changes.
- When changing game rules, clocks, ratings, matchmaking, security, or API behavior, include meaningful tests and consider saved games and compatibility.
- Update relevant documentation and describe configuration or migration steps.
- Do not include unrelated changes, generated dependency directories, or real player data.

## Verify and open a pull request

Run the checks appropriate for your changes, and report anything you could not run:

```sh
npm test --prefix client
npm run build --prefix client
npm test --prefix server
```

For database, socket, or deployment changes, also run `npm run test:integration --prefix server` and review the staging checks in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Integration tests provision a disposable MongoDB replica set and may need a MongoDB binary download.

Open a pull request against the repository's default branch. Describe what changed and why, link any issue, list the checks you ran and their outcomes, and attach screenshots for user-interface changes where helpful. A maintainer may ask for changes or decline a proposal; please keep discussions respectful and specific.

## Reporting problems

Use the bug report template for ordinary defects and the feature request template for ideas. Do not post credentials, private player information, or instructions for exploiting a security issue in a public issue. Use GitHub's private vulnerability reporting if the repository has it enabled; otherwise contact a repository maintainer privately through a known channel. Do not assume an issue is fixed until a maintainer confirms it.
