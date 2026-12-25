# Public Svelte demo and Rust preview

The deployed demo is a static SvelteKit build with synthetic data. The public banner now
keeps the product name and demo label together. The size switcher offers only viewports
smaller than the available space. The build ID remains selectable on wide screens.

The local preview imports the Rust profile from
`rahmanef63/template-svelte-rust-starter` at the commit recorded in
`frontend/svelte/tooling/starter/starter-origin.json`. The bundled MIT notice covers
the starter files in that folder. It does not change the product license.

## Run from frontend/svelte

1. Run `bun install --frozen-lockfile --ignore-scripts`, then `MSO_DEMO_MODE=1 bun run build`.
2. Run `bun run check`, `bun run test` and `bun run test:api`.
3. In one shell, run `RUST_BIND=127.0.0.1:8788 bun run dev:api`.
4. In a second shell with `MSO_SVELTE_API_ORIGIN` unset, run `bun run preview:starter`.
5. Open `http://127.0.0.1:4173/` and check the device buttons and offline desktop.
   Request `GET /api/backend/health` on that origin. Expect the Axum version and status.
   Stop the starter API and expect 502 while the desktop still works.

The preview rejects a non-demo manifest, uses Vite's static preview on loopback and
loads no cockpit proxy configuration. The health request carries no cookies or user
parameters. The hosted demo still builds with its existing Vercel settings and frame
policy. No service installation or changes to host APIs, auth, native Rust host or
terminal are required. Revert the demo branch change to roll back.

## Static previews

The two Vercel projects start in different directories. The project under
`frontend/svelte` uses its own relative commands and output path. Both projects
build the same synthetic workspace. `tests/demo-vercel.test.ts` verifies that
both configurations retain the same routes, frame policy and install flags.

## CI on the Manef fork

Dispatch CI on the `integration/public-demo-` branch. The static checks fetch
the original annotated release tag into the runner and verify its object ID
and ancestry. No remote tag or Git origin is changed.

The native installer requires the upstream repository. The native matrix uses
the pinned upstream parent of this demo after checking host source equivalence
and comparing package manifests. A divergent host stops the job. The candidate
itself runs the existing build, unit, browser and security checks, plus a
separate demo preflight with the starter tests and both repository PR gates.
The workflow does not deploy the demo or update a running host.

The fork returned HTTP 403 from the dependency graph comparison. The demo
review compares existing manifests and locks to the target branch, allows
only the three new Svelte commands and the starter Cargo files, and checks
every resolved crate and version against GitHub reviewed advisories and
malware records. An unavailable advisory feed fails the check. Security Core
also inspects the locks with OSV and Trivy. The main-branch Dependency Review
workflow and project permissions are unchanged.
