// Client files and listener settings share a snapshot. Keep their writes in
// one queue across both pages.
let clientWrites = Promise.resolve()

export function withClientWrite<T>(fn: () => Promise<T>): Promise<T> {
  const task = clientWrites.then(fn)
  clientWrites = task.then(() => undefined, () => undefined)
  return task
}
