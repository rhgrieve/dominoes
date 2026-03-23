# Monorepo + Engine Extraction Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restructure the project into a pnpm monorepo with the game engine as a shared package, preparing for multiplayer while keeping local play working.

**Architecture:** pnpm workspaces with two packages: `packages/engine` (pure game logic) and `apps/web` (SvelteKit app). The engine exports all types, functions, and constants. The web app imports from `@domino/engine` instead of `$lib/engine`. Tests move with their code.

**Tech Stack:** pnpm workspaces, TypeScript, Vitest, SvelteKit

**Spec:** `docs/superpowers/specs/2026-03-23-multiplayer-design.md`

---

## File Structure

### New structure after extraction:

```
domino/
  packages/
    engine/
      src/
        types.ts           — from src/lib/engine/types.ts
        tiles.ts           — from src/lib/engine/tiles.ts
        moves.ts           — from src/lib/engine/moves.ts
        game.ts            — from src/lib/engine/game.ts
        scoring.ts         — from src/lib/engine/scoring.ts
        index.ts           — barrel export
      tests/
        types.test.ts      — from tests/engine/types.test.ts
        tiles.test.ts      — from tests/engine/tiles.test.ts
        game.test.ts       — from tests/engine/game.test.ts
        scoring.test.ts    — from tests/engine/scoring.test.ts
      package.json         — @domino/engine
      tsconfig.json
      vitest.config.ts
  apps/
    web/
      src/
        lib/
          ai/              — unchanged (imports from @domino/engine)
          components/       — unchanged (imports from @domino/engine)
          stores/           — unchanged (imports from @domino/engine)
          sounds.ts
        routes/
          +page.svelte
          +layout.svelte
          +layout.ts
      tests/
        ai/
          easy.test.ts     — from tests/ai/easy.test.ts
          medium.test.ts
          hard.test.ts
      static/
        sounds/
      svelte.config.js
      vite.config.ts
      tsconfig.json
      package.json         — @domino/web
  pnpm-workspace.yaml
  package.json             — root workspace
```

### Key decisions:
- Engine tests live with the engine package (test the engine in isolation)
- AI tests stay with the web app (AI depends on the engine but lives in the app)
- Engine has its own vitest config (no SvelteKit, no `$lib` aliases)
- Web app's `$lib/engine/` directory is removed entirely — all imports switch to `@domino/engine`

---

### Task 1: Initialize pnpm Workspace

**Files:**
- Create: `pnpm-workspace.yaml`
- Modify: `package.json` (root)

- [ ] **Step 1: Create workspace config**

Create `pnpm-workspace.yaml`:
```yaml
packages:
  - 'packages/*'
  - 'apps/*'
```

- [ ] **Step 2: Update root package.json**

Replace root `package.json` with a minimal workspace root:
```json
{
  "name": "domino",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "pnpm --filter @domino/web dev",
    "build": "pnpm --filter @domino/engine build && pnpm --filter @domino/web build",
    "test": "pnpm -r test",
    "test:engine": "pnpm --filter @domino/engine test",
    "test:web": "pnpm --filter @domino/web test"
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add pnpm-workspace.yaml package.json
git commit -m "feat: initialize pnpm workspace"
```

---

### Task 2: Create Engine Package

**Files:**
- Create: `packages/engine/package.json`, `packages/engine/tsconfig.json`, `packages/engine/vitest.config.ts`, `packages/engine/src/index.ts`
- Move: `src/lib/engine/*.ts` → `packages/engine/src/`

- [ ] **Step 1: Create engine package.json**

Create `packages/engine/package.json`:
```json
{
  "name": "@domino/engine",
  "version": "0.0.1",
  "type": "module",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "devDependencies": {
    "vitest": "^4.1.0",
    "typescript": "^5.9.3"
  }
}
```

- [ ] **Step 2: Create engine tsconfig.json**

Create `packages/engine/tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*.ts"],
  "exclude": ["tests"]
}
```

- [ ] **Step 3: Create vitest config**

Create `packages/engine/vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts']
  }
});
```

- [ ] **Step 4: Move engine source files**

```bash
mkdir -p packages/engine/src
cp src/lib/engine/types.ts packages/engine/src/
cp src/lib/engine/tiles.ts packages/engine/src/
cp src/lib/engine/moves.ts packages/engine/src/
cp src/lib/engine/game.ts packages/engine/src/
cp src/lib/engine/scoring.ts packages/engine/src/
```

- [ ] **Step 5: Create barrel export**

Create `packages/engine/src/index.ts`:
```ts
export * from './types';
export * from './tiles';
export * from './moves';
export * from './game';
export * from './scoring';
```

- [ ] **Step 6: Fix internal imports in engine files**

The engine files currently import from `./types`, `./tiles`, etc. which is correct — no changes needed for the source files. But `game.ts` re-exports from `./moves` — verify this still works.

Check `packages/engine/src/game.ts` imports are all relative (e.g., `from './types'`, `from './tiles'`, `from './scoring'`). They should already be correct since they were relative in the original code. If any use `$lib/engine/`, update them to relative.

- [ ] **Step 7: Commit**

```bash
git add packages/engine/
git commit -m "feat: create @domino/engine package with source files"
```

---

### Task 3: Move Engine Tests

**Files:**
- Move: `tests/engine/*.test.ts` → `packages/engine/tests/`
- Modify: All test imports

- [ ] **Step 1: Move test files**

```bash
mkdir -p packages/engine/tests
cp tests/engine/types.test.ts packages/engine/tests/
cp tests/engine/tiles.test.ts packages/engine/tests/
cp tests/engine/game.test.ts packages/engine/tests/
cp tests/engine/scoring.test.ts packages/engine/tests/
```

- [ ] **Step 2: Update test imports**

In every test file in `packages/engine/tests/`, replace `$lib/engine/X` imports with relative imports to `../src/X`.

For example, `packages/engine/tests/types.test.ts`:
```ts
// Before:
import { createDomino, DOUBLE_SIX_SET } from '$lib/engine/types';
// After:
import { createDomino, DOUBLE_SIX_SET } from '../src/types';
```

`packages/engine/tests/tiles.test.ts`:
```ts
// Before:
import { shuffleTiles, dealTiles } from '$lib/engine/tiles';
import { DOUBLE_SIX_SET } from '$lib/engine/types';
// After:
import { shuffleTiles, dealTiles } from '../src/tiles';
import { DOUBLE_SIX_SET } from '../src/types';
```

`packages/engine/tests/game.test.ts`:
```ts
// Before:
import { createGame, getValidMoves, playMove, isBlocked } from '$lib/engine/game';
import { createDomino } from '$lib/engine/types';
import type { GameConfig, GameState, Player, BoardState } from '$lib/engine/types';
// After:
import { createGame, getValidMoves, playMove, isBlocked } from '../src/game';
import { createDomino } from '../src/types';
import type { GameConfig, GameState, Player, BoardState } from '../src/types';
```

`packages/engine/tests/scoring.test.ts`:
```ts
// Before:
import { scoreRound, isGameOver } from '$lib/engine/scoring';
import { createDomino } from '$lib/engine/types';
import type { GameState } from '$lib/engine/types';
// After:
import { scoreRound, isGameOver } from '../src/scoring';
import { createDomino } from '../src/types';
import type { GameState } from '../src/types';
```

- [ ] **Step 3: Run engine tests**

```bash
cd packages/engine && pnpm install && pnpm test
```
Expected: All engine tests pass (21 tests across 4 files)

- [ ] **Step 4: Commit**

```bash
git add packages/engine/tests/
git commit -m "feat: move engine tests to engine package"
```

---

### Task 4: Move Web App to apps/web

**Files:**
- Move: All SvelteKit files to `apps/web/`

- [ ] **Step 1: Create apps/web directory and move files**

```bash
mkdir -p apps/web
# Move SvelteKit app files
mv src apps/web/
mv static apps/web/
mv svelte.config.js apps/web/
mv vite.config.ts apps/web/
mv tsconfig.json apps/web/
mv .npmrc apps/web/ 2>/dev/null || true
```

- [ ] **Step 2: Create web app package.json**

Create `apps/web/package.json` (based on the old root package.json):
```json
{
  "name": "@domino/web",
  "private": true,
  "version": "0.0.1",
  "type": "module",
  "scripts": {
    "dev": "vite dev",
    "build": "vite build",
    "preview": "vite preview",
    "prepare": "svelte-kit sync || echo ''",
    "check": "svelte-kit sync && svelte-check --tsconfig ./tsconfig.json",
    "test": "vitest run"
  },
  "devDependencies": {
    "@sveltejs/adapter-auto": "^7.0.0",
    "@sveltejs/adapter-static": "^3.0.10",
    "@sveltejs/kit": "^2.50.2",
    "@sveltejs/vite-plugin-svelte": "^6.2.4",
    "svelte": "^5.51.0",
    "svelte-check": "^4.4.2",
    "typescript": "^5.9.3",
    "vite": "^7.3.1",
    "vitest": "^4.1.0"
  },
  "dependencies": {
    "@domino/engine": "workspace:*"
  }
}
```

- [ ] **Step 3: Move AI tests to web app**

```bash
mkdir -p apps/web/tests/ai
cp tests/ai/easy.test.ts apps/web/tests/ai/
cp tests/ai/medium.test.ts apps/web/tests/ai/
cp tests/ai/hard.test.ts apps/web/tests/ai/
```

- [ ] **Step 4: Clean up old directories**

```bash
rm -rf src tests node_modules .svelte-kit
# Keep: packages/, apps/, pnpm-workspace.yaml, root package.json, docs/, .gitignore, static sounds are already in apps/web/static/
```

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: move SvelteKit app to apps/web"
```

---

### Task 5: Update All Imports from $lib/engine to @domino/engine

**Files:**
- Modify: All files in `apps/web/src/lib/` and `apps/web/tests/` that import from `$lib/engine/`

The following files need import updates (change `$lib/engine/X` to `@domino/engine`):

**AI files (`apps/web/src/lib/ai/`):**

`apps/web/src/lib/ai/easy.ts`:
```ts
// Before:
import type { GameState, Move } from '$lib/engine/types';
import { getValidMoves } from '$lib/engine/moves';
// After:
import type { GameState, Move } from '@domino/engine';
import { getValidMoves } from '@domino/engine';
```

`apps/web/src/lib/ai/medium.ts`:
```ts
// Before:
import type { GameState, Move, PlayMove } from '$lib/engine/types';
import { getValidMoves } from '$lib/engine/moves';
// After:
import type { GameState, Move, PlayMove } from '@domino/engine';
import { getValidMoves } from '@domino/engine';
```

`apps/web/src/lib/ai/hard.ts`:
```ts
// Before:
import type { GameState, Move, PlayMove, Domino } from '$lib/engine/types';
import { getValidMoves } from '$lib/engine/moves';
import { DOUBLE_SIX_SET } from '$lib/engine/types';
// After:
import type { GameState, Move, PlayMove, Domino } from '@domino/engine';
import { getValidMoves, DOUBLE_SIX_SET } from '@domino/engine';
```

`apps/web/src/lib/ai/ai.ts`:
```ts
// Before:
import type { AIDifficulty, GameState, Move } from '$lib/engine/types';
import { getPlayMoves } from '$lib/engine/moves';
// After:
import type { AIDifficulty, GameState, Move } from '@domino/engine';
import { getPlayMoves } from '@domino/engine';
```

**Store (`apps/web/src/lib/stores/game-store.ts`):**
```ts
// Before:
import type { GameState, GameConfig, Move, PlayMove } from '$lib/engine/types';
import { createGame, playMove, startNextRound } from '$lib/engine/game';
import { getPlayMoves } from '$lib/engine/moves';
import { isGameOver } from '$lib/engine/scoring';
// After:
import type { GameState, GameConfig, Move, PlayMove } from '@domino/engine';
import { createGame, playMove, startNextRound, getPlayMoves, isGameOver } from '@domino/engine';
```

**Page (`apps/web/src/routes/+page.svelte`):**
```ts
// Before:
import { getValidMoves } from '$lib/engine/moves';
// After:
import { getValidMoves } from '@domino/engine';
```

**Components** — all Svelte files that import from `$lib/engine/types`:
- `Board.svelte`: `import type { BoardState, Domino, BoardEnd } from '$lib/engine/types'` → `from '@domino/engine'`
- `Hand.svelte`: `import type { Domino, Move } from '$lib/engine/types'` → `from '@domino/engine'`
- `Tile.svelte`: `import type { Domino } from '$lib/engine/types'` → `from '@domino/engine'`
- `Menu.svelte`: `import type { GameConfig, ... } from '$lib/engine/types'` → `from '@domino/engine'`
- `ScoreBar.svelte`: `import type { Player, GameMode, GameVariant } from '$lib/engine/types'` → `from '@domino/engine'`
- `RoundEnd.svelte`: `import type { Player, RoundResult } from '$lib/engine/types'` → `from '@domino/engine'`
- `GameOver.svelte`: `import type { Player } from '$lib/engine/types'` → `from '@domino/engine'`

**AI test files (`apps/web/tests/ai/`):**
- `easy.test.ts`: `$lib/ai/easy` stays as `$lib/ai/easy`, but `$lib/engine/types` → `@domino/engine`
- `medium.test.ts`: same pattern
- `hard.test.ts`: same pattern

- [ ] **Step 1: Update all AI source imports**

Update all 4 files in `apps/web/src/lib/ai/`.

- [ ] **Step 2: Update store imports**

Update `apps/web/src/lib/stores/game-store.ts`.

- [ ] **Step 3: Update page imports**

Update `apps/web/src/routes/+page.svelte`.

- [ ] **Step 4: Update component imports**

Update all 7 Svelte component files that import from `$lib/engine/`.

- [ ] **Step 5: Update AI test imports**

Update all 3 test files in `apps/web/tests/ai/` — change `$lib/engine/types` to `@domino/engine`.

- [ ] **Step 6: Remove old engine directory**

```bash
rm -rf apps/web/src/lib/engine/
```

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: switch all imports from \$lib/engine to @domino/engine"
```

---

### Task 6: Install Dependencies and Verify

**Files:**
- Modify: `apps/web/vite.config.ts` (may need adjustment for workspace)

- [ ] **Step 1: Install all dependencies**

From the repo root:
```bash
pnpm install
```

- [ ] **Step 2: Run engine tests**

```bash
pnpm test:engine
```
Expected: All 21 engine tests pass

- [ ] **Step 3: Run web app tests**

```bash
pnpm test:web
```
Expected: All AI tests pass (8 tests across 3 files)

- [ ] **Step 4: Build the web app**

```bash
pnpm build
```
Expected: Build succeeds

- [ ] **Step 5: Run dev server and smoke test**

```bash
pnpm dev
```
- Verify menu loads
- Start a local game (block mode, vs easy AI)
- Play a few moves
- Verify sounds work
- Verify hint works
- Check draw mode works

- [ ] **Step 6: Fix any issues found**

Address build errors, import resolution problems, or test failures.

- [ ] **Step 7: Commit any fixes**

```bash
git add -A
git commit -m "fix: resolve workspace dependency and build issues"
```

---

### Task 7: Update CI/Config Files

**Files:**
- Modify: `.gitignore`, `apps/web/vite.config.ts`

- [ ] **Step 1: Update .gitignore for monorepo**

Add to `.gitignore`:
```
# Workspace
packages/*/dist/
packages/*/node_modules/
apps/*/node_modules/
apps/*/.svelte-kit/
```

- [ ] **Step 2: Verify vite.config.ts allows cloudflare tunnel**

Ensure `apps/web/vite.config.ts` still has:
```ts
server: {
  allowedHosts: ['.trycloudflare.com']
}
```

- [ ] **Step 3: Run full test suite one more time**

```bash
pnpm test
```
Expected: All tests pass across both packages

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: update gitignore and configs for monorepo"
```
