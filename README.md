# Ignoro

**An adaptive AI learning harness: guided teaching, active practice, and a persistent knowledge graph.**

Ignoro uses AI agents to map what you already understand, plan a dependency path to your goal, teach one reasoning step at a time, and run adaptive practice sessions backed by a persistent knowledge graph.

## How it works

1. **Measure.** Before teaching, the agent locates where your understanding ends on each prerequisite of your goal.
2. **Plan.** It constructs a dependency map from that starting point to your target, adapting dynamically as you respond.
3. **Teach.** Each step builds on concepts you already hold, using predictions, targeted explanations, and repair before moving forward.
4. **Practice.** Separate practice sessions pose varied problems and adapt hints to your reasoning.

## Getting started (with the Ignoro proxy)

Ignoro connects to the separate Ignoro OpenAI-compatible token proxy service (the hosted billing service, `https://api.magistro.education/v1`, by default) and makes no model settings of its own: the service decides which model runs and tells the app at startup. There is no provider list, no key editor and no model picker to configure.

### Local development

```bash
npm ci
npm run plugins:setup
npm run dev        # http://localhost:3000
npm test           # offline test suite
```

To connect a source checkout to your local Ignoro proxy, set your personal API token and the base URL in `.env.local` (never commit secrets) — that file is the developer seam, since the app itself has no provider screen:

```bash
IGNORO_API_BASE_URL=http://localhost:8000/v1
IGNORO_API_KEY=<your-personal-ignoro-token>
```

See [docs/README.md](docs/README.md) for architecture, plugin authoring, themes, keyboard shortcuts, and desktop build instructions.

## Desktop builds

```bash
npm run build
node scripts/build-server.mjs
npx electron-builder --linux --x64 --publish never   # or --win / --mac
```

## Attribution

Based on [learnharness](https://github.com/amosblomqvist/learnharness) by amosblomqvist, AGPL-3.0. This project is an independent fork and is not endorsed by or affiliated with the original author.

## License

Licensed under the [GNU Affero General Public License v3.0 (AGPL-3.0)](LICENSE). All modifications to this repository inherit AGPL-3.0, and all original copyright notices and license texts are preserved.
