import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type DependencyList } from 'react'
import { observable } from 'mobx'
import { cell, derive, deriveWithPrevious, snapshot, type Cell, type Selector } from './cell'

// 与 useState 一致，可延迟创建批任务的初始行，避免每次进度更新重新遍历所有条目。
type Initial<T> = T | (() => T)

function initialize<T>(initial: Initial<T>): T {
  return typeof initial === 'function' ? (initial as () => T)() : initial
}

export function useCell<T>(): Cell<T | undefined>
export function useCell<T>(initial: Initial<T>): Cell<T>
export function useCell<T>(initial?: Initial<T>): Cell<T | undefined> {
  return useState(() => cell(initialize(initial)))[0]
}

export function useSnapshot<T>(): Cell<T | undefined>
export function useSnapshot<T>(initial: Initial<T>): Cell<T>
export function useSnapshot<T>(initial?: Initial<T>): Cell<T | undefined> {
  return useState(() => snapshot(initialize(initial)))[0]
}

export function useFormState<T extends object>(initial: T): T {
  return useState(() => observable(initial))[0]
}

export function useShallowState<T extends object>(initial: T): T {
  return useState(() => observable(initial, {}, { deep: false }))[0]
}

// 普通 React 输入由依赖数组控制，MobX 只跟踪读取到的可观察字段。
export function useDerived<T>(read: () => T, deps: DependencyList = []): Selector<T> {
  return useMemo(() => derive(read), deps)
}

export function useDerivedWithPrevious<T>(read: (previous?: T) => T, deps: DependencyList): Selector<T> {
  return useMemo(() => deriveWithPrevious(read), deps)
}

type ChangeHandler<T> = (value: T, previous: T | undefined, onCleanup: (dispose: () => void) => void) => unknown

/** 只处理已提交的变更，在下一次变更或卸载时释放本轮资源。 */
function useCommittedChange<T>(value: T, onChange: ChangeHandler<T>, initial: boolean, deps: DependencyList) {
  const previous = useRef<{ value: T } | null>(null)
  // 每次挂载独立判断首次提交，StrictMode 重挂时不触发仅监听变更的任务。
  useLayoutEffect(() => () => {
    previous.current = null
  }, [])
  useLayoutEffect(() => {
    const before = previous.current
    previous.current = { value }
    if (!before && !initial) return
    let cleanup: (() => void) | undefined
    onChange(value, before?.value, (dispose) => {
      cleanup = dispose
    })
    return () => cleanup?.()
  }, deps)
}

export function useChange<T>(value: T, onChange: ChangeHandler<T>, initial = false) {
  useCommittedChange(value, onChange, initial, [value])
}

export function useChanges<const T extends DependencyList>(
  values: T,
  onChange: ChangeHandler<T>,
  initial = false
) {
  useCommittedChange(values, onChange, initial, values)
}

/**
 * 生产环境在提交时启动任务。开发环境等待 StrictMode 的挂载检查，
 * 跳过同一轮已被清理的读取和轮询。即时推送监听器独立注册。
 */
export function useTaskEffect(setup: () => void | (() => void), deps: DependencyList): void {
  useEffect(() => {
    if (!import.meta.env.DEV) return setup()
    let active = true
    let stop: void | (() => void)
    queueMicrotask(() => {
      if (active) stop = setup()
    })
    return () => {
      active = false
      stop?.()
    }
  }, deps)
}

// 递增版本号使切换对象或卸载时尚未完成的读取失效。
export function useRequestVersion(key?: unknown) {
  const version = useRef(0)
  useLayoutEffect(() => () => {
    version.current++
  }, [key])
  return version
}

export function useInitialLoad(load: () => unknown): void {
  const start = useEffectEvent(load)
  useTaskEffect(() => void start(), [])
}
