/** 布局测量或滚动需要等待 React 提交本轮 DOM。 */
export function afterRender<T = void>(run?: () => T): Promise<T | void> {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve())).then(run)
}
