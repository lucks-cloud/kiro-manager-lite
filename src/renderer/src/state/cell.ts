// 窗口级任务和 React 界面共享的可观察状态。整批替换的大表保留原始行对象，
// 表单和任务进度则需要观察字段的局部变更。
import { computed, configure, observable, transaction } from 'mobx'

configure({ enforceActions: 'never' })

export interface Cell<T> {
  value: T
}
export type Selector<T> = Readonly<Cell<T>>

function createCell<T>(initial: T, deep: boolean): Cell<T> {
  const box = observable.box(initial, { deep })
  return {
    get value() {
      return box.get()
    },
    set value(value) {
      box.set(value)
    }
  }
}

export function cell<T>(): Cell<T | undefined>
export function cell<T>(initial: T): Cell<T>
export function cell<T>(initial?: T): Cell<T | undefined> {
  return createCell(initial, true)
}

export function snapshot<T>(): Cell<T | undefined>
export function snapshot<T>(initial: T): Cell<T>
export function snapshot<T>(initial?: T): Cell<T | undefined> {
  return createCell(initial, false)
}

export function derive<T>(read: () => T): Selector<T> {
  const result = computed(read)
  // 让无订阅的命令式读取也在批次结束时释放 computed 的最后一次结果。
  const get = () => result.get()
  return {
    get value() {
      return transaction(get)
    }
  }
}

/** 仅增量列表需要跨计算复用结果。普通选择器在无订阅时由 MobX 释放缓存。 */
export function deriveWithPrevious<T>(read: (previous?: T) => T): Selector<T> {
  let previous: T | undefined
  return derive(() => (previous = read(previous)))
}

/** 按不可变快照复用纯计算结果。只缓存最近一次计算，表被替换后无需再读取即可回收。 */
export function deriveSnapshot<T extends object, U extends object>(
  source: Selector<T>,
  project: (snapshot: T) => U
): Selector<U> {
  let cache: WeakMap<T, U> | undefined
  return derive(() => {
    const data = source.value
    const hit = cache?.get(data)
    if (hit) return hit
    const value = project(data)
    cache = new WeakMap([[data, value]])
    return value
  })
}

/** 延迟初始化窗口中的全局业务状态，避免无关页面触发数据加载。 */
export function singleton<T extends object>(create: () => T): () => T {
  let instance: T | undefined
  return () => (instance ??= create())
}
