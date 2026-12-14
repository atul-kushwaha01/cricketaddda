# Contributing to CricFlow

Thanks for considering a contribution.

## Development setup

Follow the setup instructions in [README.md](README.md). Use separate terminals for the backend and frontend.

## Before opening a pull request

- Keep changes focused and explain the motivation.
- Add or update tests for behavior changes, especially authentication and authorization.
- Run backend tests and build: `cd backend && npm test && npm run build`.
- Run frontend checks: `cd frontend && npm run lint && npm run build`.
- Never commit credentials, real environment files, or production data.
- Document new environment variables and setup steps.

## Pull requests

Include a concise summary, implementation details, test results, and screenshots for user-interface changes. Avoid bundling unrelated refactors with security fixes.
