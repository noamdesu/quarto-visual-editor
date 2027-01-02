## Local first

GitHub's runs are slow, so this machine comes first: `npm run verify` is green here before every push. The pre-push hook enforces it; a red hook means fix the cause and push again, with the hook always on.

GitHub then answers only for what this machine can't run, which `verify` lists as NOT RUN. When a run there fails, reproduce it here if this platform can, and push one fix that is green here.

### One GitHub run for several tickets

Batch tickets: they share one branch, with a commit or more for each, and one **draft** pull request, whose pushes start no run. Mark it ready (`gh pr ready`) once the last ticket of the batch is green here. That starts the run for all of them.

Ask for a run in mid-batch (`npm run github`, with `-- --only windows` or `-- --desktop` to narrow it) only when a ticket changes what this machine can't run, such as code only Windows uses, and later tickets build on it.

## Agent skills

### Issue tracker

Issues live in GitHub Issues for noamdesu/quarto-visual-editor, through the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the root. The approved spec is in `docs/spec/`. See `docs/agents/domain.md`.

### Quarto 2

Before changing how Markdown is read or written, read `docs/agents/quarto-2.md`: what Quarto 2 refuses or reads unlike Pandoc, and how to ask it.
