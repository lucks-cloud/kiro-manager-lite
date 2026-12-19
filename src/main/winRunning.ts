// One process lookup per client list, shared across parallel GUI checks.
let current: { at: number; paths: Promise<string[]> } | undefined

export function winProcessPaths(load: () => Promise<string[]>): Promise<string[]> {
  if (current && Date.now() - current.at < 3_000) return current.paths
  const snapshot = { at: Infinity, paths: load() }
  current = snapshot
  // The three seconds begin on completion. An old query can finish after
  // a client has opened but must never publish itself as current again.
  void snapshot.paths.then(() => {
    snapshot.at = Date.now()
  })
  return snapshot.paths
}

export function resetRunningCache(): void {
  current = undefined
}
