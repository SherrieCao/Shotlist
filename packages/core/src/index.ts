// @shotlist/core — public surface.
//
// The pure brain of Shotlist. No UI, no network, no Node APIs.
// Submodules are added bottom-up per docs/ARCHITECTURE.md §11:
//   ast/ · definitions/ · resolve/ · compile/ · config/ · staleness/ · serialize/
//
// Re-exports land here as each submodule comes online.

/** Package version marker — replaced by real exports as the core is built out. */
export const CORE_VERSION = '0.0.0';
