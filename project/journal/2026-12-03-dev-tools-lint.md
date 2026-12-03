# sdk 0.9.13, the author lint base, no-shard-runtime back on (DT3b)

- Moved the sdk pins from 0.7.0 to 0.9.13 with `wildshard upgrade`. Its
  codemods: 0.8.0 (MeleeProfile's legacySlot) found nothing here; 0.9.0
  wrote src/shard.json with shardVersion 0.0.0. CLAUDE.md, which the
  upgrade writes again, stays out (repo-kit dropped it).
- `.oxlintrc.author.json` is now the extend of the sdk's base
  (`@wildshard/sdk/lint/author.json`): the repo's ignorePatterns and an
  empty overrides block, nothing switched off (meta DEV-TOOLS D6).
- `wildshard/no-shard-runtime` was off because src/shard.config.ts was
  the generate program itself; the rule wants a config that declares.
  The program moved to src/generators/shard.ts (imports re-pointed) and
  the config now only names it, the gate's behaviour and the build
  options. The recipe is meta's support/dev-tools/dt3b-brasscap.md.
- Proof: `wildshard build` wrote the same 223 output files, byte for
  byte, before and after the move. The hero went stale (upgrade and
  move both change the content hash), so it was captured again headless
  from `wildshard dev` (muted, mock keychain); the three images show the
  mesa from the porch as before. `wildshard check .` passes.
