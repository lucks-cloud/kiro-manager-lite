import { derive, type Selector } from '@/state/cell'

type Reader<T> = (item: T) => string

/** 只在搜索或批量查询订阅对应范围时保留小写索引。行对象替换后自动失效。 */
export function createScopedSearchText<T extends object, S extends string>(
  readers: Record<S, Reader<T>>
): Record<S, Selector<Reader<T>>> {
  const index = {} as Record<S, Selector<Reader<T>>>
  for (const scope of Object.keys(readers) as S[]) {
    const read = readers[scope]
    index[scope] = derive<Reader<T>>(() => {
      const cache = new WeakMap<T, string>()
      return item => {
        let text = cache.get(item)
        if (text === undefined) cache.set(item, (text = read(item).toLowerCase()))
        return text
      }
    })
  }
  return index
}
