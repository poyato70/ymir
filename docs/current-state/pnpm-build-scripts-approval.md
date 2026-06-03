# Ymir PNPM Build Scripts Approval

Date: 2026-06-03

Scope: ETAPA 11.4f - resolve Vercel warning for ignored pnpm build scripts.

## Warning

Vercel reported:

```text
Ignored build scripts: @prisma/engines, esbuild, prisma.
Run "pnpm approve-builds" to pick which dependencies should be allowed to run scripts.
```

## Action Taken

`pnpm ignored-builds` was executed locally:

```text
Automatically ignored builds during installation:
  None
```

`pnpm approve-builds` was executed locally:

```text
There are no packages awaiting approval
```

Because no local packages were awaiting interactive approval, the equivalent versioned allowlist was added manually to `pnpm-workspace.yaml`.

Approved build-script dependencies:

- `@prisma/engines`
- `esbuild`
- `prisma`

No other dependency build scripts were approved.

## Files Changed

`pnpm-workspace.yaml` now contains:

```yaml
onlyBuiltDependencies:
  - "@prisma/engines"
  - "esbuild"
  - "prisma"
```

This keeps the approval explicit and versioned for Vercel installs.

## Validation

Commands executed:

```text
pnpm install
pnpm --filter @ymir/web build
pnpm --filter @ymir/api build
pnpm ignored-builds
```

Results:

| Check | Result |
| --- | --- |
| `pnpm install` | PASS |
| `pnpm --filter @ymir/web build` | PASS |
| `pnpm --filter @ymir/api build` | PASS |
| `pnpm ignored-builds` after install | PASS, none ignored locally |

Notes:

- Web build completed with the existing Vite chunk-size warning for the main bundle.
- No Ymir runtime functionality was changed.
- `pnpm-lock.yaml` did not require changes.

## Conclusion

The Vercel pnpm build-script warning should be resolved by the committed `onlyBuiltDependencies` allowlist. The approval is limited to the three dependencies required by Ymir's Prisma and Vite/esbuild toolchain.
