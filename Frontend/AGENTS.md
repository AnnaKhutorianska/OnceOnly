<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Code style

- Use arrow functions for components, helpers and callbacks: `export const Foo = () => {}`, not `function Foo() {}`. Next.js special files use `const Page = () => {}; export default Page;`. Enforced by ESLint (`func-style`, `prefer-arrow-callback`); object and class method shorthand is still fine.

Do not add extra comments. Code should explain itself through names and structure. Only comment when the reason is not obvious from the code (a workaround, a security or framework constraint). Never add comments that restate what the code does, mark what was changed, or reference plan steps.
