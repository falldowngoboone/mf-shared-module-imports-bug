# @module-federation/vite: MISSING_EXPORT for named imports from shared dependencies (Vite 8 / Rolldown)

Minimal reproduction for a bug where **named imports from shared dependencies fail with `MISSING_EXPORT` errors** when building with Vite 8 (which uses Rolldown under the hood).

## The Bug

`@module-federation/vite` generates `__loadShare__` virtual modules for shared dependencies. In the plugin's `load` hook, these modules use `syntheticNamedExports: "__moduleExports"` to tell the bundler how to resolve named imports.

**With Rollup (Vite <= 7)**, `syntheticNamedExports` works as expected -- the bundler resolves `import { greet } from "@repo/shared-lib"` by looking up `greet` on the `__moduleExports` object.

**With Rolldown (Vite 8)**, `syntheticNamedExports` is not supported. The bundler treats the virtual module literally and fails because it only sees `export default` and `export const __moduleExports` -- no named `greet` export.

### When does it trigger?

The plugin has a workaround (`getPackageNamedExports`) that `require()`s the package at config time to discover its named exports and generates explicit re-exports in the virtual module. This works for **npm packages with CJS entry points** (e.g., `react`).

The bug triggers when the shared dependency **cannot be `require()`d** at config time:

- **Workspace packages** resolved via tsconfig `paths` (e.g., `@repo/shared-lib` -> `./packages/shared-lib/src/index.ts`)
- **TypeScript-only libraries** in a monorepo (no compiled JS output)
- Any package where `getPackageNamedExports` returns `[]` and the fallback `export * from "__prebuild__..."` also fails to propagate named exports through Rolldown

The plugin already has a fix for **remote** module imports (`pluginRemoteNamedExports`) but does not apply the same rewriting for **shared** module imports.

## Reproduction

### Project structure

```
mf-shared-module-imports-bug/
  packages/shared-lib/        # Workspace lib (TypeScript source, no compiled output)
    src/index.ts              # Exports: greet, farewell
    package.json
  src/main.tsx                # Does: import { greet } from '@repo/shared-lib'
  vite.config.ts              # federation({ shared: { '@repo/shared-lib': { singleton: true } } })
  tsconfig.json               # paths: { "@repo/shared-lib": ["./packages/shared-lib/src/index.ts"] }
```

### Steps to reproduce

```bash
npm install
npm run build
```

### Expected behavior

Build succeeds. Named imports from shared dependencies resolve correctly.

### Actual behavior

Build fails with `MISSING_EXPORT`:

```
[Module Federation] Error: Cannot find module '@repo/shared-lib/package.json'
...

[MISSING_EXPORT] Error: "greet" is not exported by "node_modules/__mf__virtual/host__loadShare___mf_0_repo_mf_1_shared_mf_2_lib__loadShare__.mjs".
   ╭─[ src/main.tsx:3:10 ]
   │
 3 │ import { greet } from "@repo/shared-lib";
   │          ──┬──
   │            ╰──── Missing export
───╯
```

### Root cause

In the `load` hook, the plugin returns:

```js
return {
  code,
  syntheticNamedExports: "__moduleExports"
};
```

Rolldown ignores `syntheticNamedExports`, so named imports are unresolved.

For packages where `getPackageNamedExports()` succeeds (CJS packages like `react`), the plugin generates explicit destructured re-exports in the virtual module, which works around the issue. But for workspace/TypeScript packages where `require()` fails, the fallback path still relies on `syntheticNamedExports`.

## Versions

- `vite`: 8.0.3
- `@module-federation/vite`: 1.13.6
- `rolldown`: (bundled with Vite 8)
- Node.js: 22+
