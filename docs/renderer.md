# 桌面端 React 渲染进程

桌面主窗口使用 React 19、TypeScript、Ant Design 6.7.4 和 MobX，由 electron-vite 构建。本文中的源码路径相对于 [src/renderer/src](../src/renderer/src)。主进程、预加载脚本和云端服务各自有独立的入口。

## 类型与生命周期

主进程和渲染进程共用 [TypeScript 严格配置](../tsconfig.base.json)。`npm run typecheck` 检查两端代码。数组和字典按下标取值可能得到 `undefined`，处理空列表、越界下标及缺失字段后再使用。捕获的异常用 `errorMessage` 统一取文案。

主窗口使用 React `StrictMode`。开发环境会重复执行挂载检查，渲染和状态初始化只做纯计算。订阅和计时器在 effect 里创建，并在同一个 effect 的清理函数里释放。[窗口入口](../src/renderer/src/main.tsx)在根组件卸载后调用 `clearTimers()`，释放仍待清理的 MobX 观察者。

[状态钩子](../src/renderer/src/state/hooks.ts) 提供以下任务管理方式。

- `useInitialLoad` 用于挂载时的一次性读取。`useTaskEffect` 用于随依赖变更重新启动的异步任务，可返回清理函数。开发环境下，已在当前提交中取消的任务不会启动。
- 需要立即接收推送的监听器直接在 effect 中注册，返回取消订阅函数。
- 可取消的请求在清理时中止。无法中止的读取可用 `useRequestVersion`，提交结果时比对版本，丢弃切换目标或卸载后的迟到响应。

## 从启动到页面

- [main.tsx](../src/renderer/src/main.tsx) 先注册桌面事件，再并行读取设置、账号和 API Key。设置就绪后挂载 React。用户直接进入账号或 API Key 页时加载明细，其他入口优先读取摘要。
- [App.tsx](../src/renderer/src/App.tsx) 管理窗口布局、托盘事件、退出确认和刷新任务。`AppTheme` 为页面和命令式弹窗提供相同的语言、控件尺寸和主题。
- [router/pages.ts](../src/renderer/src/router/pages.ts) 维护页面名称、哈希路径、标题键与动态导入。需要预读数据的页面在 [router/index.ts](../src/renderer/src/router/index.ts) 的加载函数中处理。异步进入时检查 `request.signal`，取消或离开时释放本次订阅。
- 页面放在 `views/`，组件按业务放在 `components/`。在模块顶层用 [lazyComponent](../src/renderer/src/utils/lazyComponent.tsx) 声明按需加载的弹窗和抽屉，打开时挂载。并发打开共享一次导入，关闭即取消当前实例的订阅。组件代码可复用，表单状态随实例卸载。高频入口可用 `onPointerDown={Dialog.preloadOnPress}` 预读代码，打开操作留在 `onClick`，数据请求放在组件内。

## 状态与更新

窗口共享的数据由 `stores/` 中的单例管理，例如 `getSettingsStore()`。组件读取可观察值时用 `observer` 包裹。普通 React 局部状态可以使用 `useState`，只在事件和清理过程中需要的句柄用 `useRef`。

| 用途 | 选择 | 需要注意 |
| --- | --- | --- |
| 表单、嵌套字段 | `useCell`、`useFormState` | 需要跟踪嵌套字段时用深层观察 |
| 大表、外部返回的整批数据 | `useSnapshot` | 只跟踪 `.value` 的替换。修改一行时替换该行和外层数组，复用其他行 |
| 计算筛选结果、汇总或文案 | `useDerived` | MobX 跟踪计算中读取的可观察字段。普通 React 属性与状态要列入依赖数组 |
| 值变化后启动或清理任务 | `useChange`、`useChanges` | 默认跳过初次提交。传入第三个参数 `true` 可在初次提交时执行。用回调的第三个参数登记清理函数 |
| 按不可变快照计算的列表或索引 | `deriveSnapshot` | 计算仅依赖传入的快照，重复读取复用结果。快照释放后缓存可随之回收 |

例如，搜索词由 MobX 跟踪，父组件传入的 `rows` 由 React 跟踪。表格换页时需要用最新的数组重新创建计算。

```tsx
const query = useCell('')
const visible = useDerived(() => {
  const term = query.value.trim()
  return term ? rows.filter(row => row.name.includes(term)) : rows
}, [rows])
```

`useMemo` 只按 React 依赖更新。如果缓存值同时依赖打码配置或显示精度，先在 `observer` 组件里读取配置，再把读到的值放进依赖数组。可参考 [KeyCard](../src/renderer/src/components/keys/KeyCard.tsx)。

## 长列表与批量任务

- 首页读取汇总和可确认的当前账号或 API Key。会话标记有歧义时加载完整列表。需要编辑或查看明细时，先等待对应 store 的 `ensureRows()`。
- [VirtualGrid](../src/renderer/src/components/common/VirtualGrid.tsx) 只挂载视口和缓冲区内的行。测量值由整行成员和预估额外高度共同决定。行高会因错误提示变化时，请传入 `itemExtra`。
- [runPool](../src/renderer/src/utils/format.ts) 只对首次取任务的并发通道错峰。正常完成或取消时，任务池释放尚未启动的定时器，等待已开始的操作结束。
- [BatchList](../src/renderer/src/components/common/BatchList.tsx) 根据数据量选择普通布局或虚拟滚动。筛选后的行按源下标升序排列，传入 `sourceIndex` 可让进度跟随正确的行。
- [useBatchRows](../src/renderer/src/utils/batchRun.ts) 接收本批任务独立创建的行。通过 `batch.setState(row, next, fields)` 一次写入状态、结果字段与计数，用 `batch.reset(items)` 替换整批数据。`BatchList` 仅订阅可见行。汇总与筛选应读取 `batch.stat` 或对应的分组计数。
- [账号列表](../src/renderer/src/stores/accounts.ts)按 ID 读取最新行。托盘、侧栏共用回收站数量、可切换数量和当前 IDE、CLI 账号位置。单行修改走 `updateAccount`，整表变更替换数组，避免原地改写已发布的行导致统计或查找失效。
- API Key 用量刷新和批量测活通过 `keyUpdates` 合并列表更新，任务结束或取消时必须调用 `flush()`。进度仍逐项显示。
- 搜索框清空且没有批量查询时释放搜索索引。每个页面独立维护 [排序行号](../src/renderer/src/utils/listSort.ts)，刷新时从当前记录重新取值，最终按当前输入顺序处理并列项。
- [近期积分用量](../src/renderer/src/hooks/useRecentUsage.ts)按窗口续读。首读发送完整 ID，续读提交 `null` 和版本号，释放时提交空数组和版本号。主进程跟踪写入、删除和时间窗口变化。版本失效时重新获取全量数据。
- 日志行使用稳定的 ID 和渲染函数，复用重叠的可见行及实测高度。只有需要比较本轮与上轮结果的列表才使用 `useDerivedWithPrevious`，普通计算使用 `useDerived`。

## 界面约定

- 从 `antd` 和 `@ant-design/icons` 按名称导入。大量重复的单色卡片图标可复用 `components/common/cardIcons.tsx`，加载动画使用普通图标组件。
- 样式使用相邻的 CSS 文件。`@scope` 的根选择器与实际挂载的元素保持一致。弹窗和下拉框通常挂在 `body` 下，给弹层自己的根节点加类名，避免依赖页面祖先。
- 组件使用带类型的 props 和回调。受控组件由父级传入值和变更处理器。按钮存在时必需的回调设为必填，可独立使用的附加通知可以省略。
- [多语言约定](./i18n.md) 适用于普通 JSX、菜单、图表和弹窗。菜单标签等动态文案在观察范围内读取，以便即时切换语言。
- 只通过 `window.api` 调用已有桌面能力。订阅、定时器与异步请求要在切页或卸载时清理。仅在窗口可见时运行的轮询可复用 `utils/visibleInterval.ts`。

## 本地回归

`npm run check:renderer` 核对桌面端的框架依赖、锁文件中的传递依赖和源码文件扩展名。构建和打包会自动执行这项检查，发现旧框架的组件或依赖时会列出来源，并在清理现有产物前停止。

在仓库根目录执行。界面检查使用 [模拟数据](../scripts/docs-fixture.cjs)、临时 Electron 配置和打包后的预加载脚本，拦截外部网络请求。更改源码后先重新构建。

```sh
npm ci
npm run build
npm run check:imports
npm run i18n:check
npm run docs:screenshots -- --check-renderer
```

其他[专项检查](../scripts/docs-screenshots.cjs)每次选择一项。例如，改动账号导入时执行 `npm run docs:screenshots -- --check-import`。

| 参数 | 检查内容 |
| --- | --- |
| `--check-renderer` | 窗口弹窗、明暗与布局、六种语言、路由切换、各工具子页首帧正文、积分工具和图表悬停 |
| `--check-deferred` | 菜单、按需加载、日志、抽屉、后台订阅的暂停和恢复 |
| `--check-import`、`--check-sort` | 文件、文本与 API Key 导入，排序、分组与筛选 |
| `--check-relay`、`--check-cloud` | 中转页面与云端设置的本地交互 |
| `--check-changelog` | 离线更新日志、版本定位和外部链接 |
| `--check-batch` | 勾选筛选出的 1,000 项，清空搜索后并发刷新和滚动，检查请求范围、重复请求、用量显示和空白帧 |
| `--benchmark-overlays` | 账号与 API Key 详情抽屉、本地反代 API 端点和管理 Key 弹窗的首次与再次打开耗时 |
| `--benchmark`、`--grid-heap` | 大列表滚动、行高和 JavaScript 堆占用，可加 `--rows=50000` 指定每张表的条数 |

大表检查默认生成 2,000 个账号和 2,000 个 API Key。`--rows` 接收 1,001 到 100,000 之间的整数，以覆盖带错误信息的变高行。滚动测试和堆测试分开执行，防止强制垃圾回收干扰帧间隔。

`--benchmark` 输出的 `p95` 是第 95 百分位帧间隔（毫秒），`peak` 是同时挂载的单元格峰值。`--grid-heap` 的 `usedSize` 是强制回收后渲染进程的 JavaScript 堆字节数，不包含主进程、GPU 或全部操作系统内存。比较两次结果时请保持设备、显示刷新率、窗口尺寸和条数一致。

`--benchmark-overlays` 为每个入口测量直接首开（`first`）、同页重开（`repeat`）以及重新加载页面后模拟主键按下 75 毫秒再点击（`press`）。以点击为起点，`layoutMs` 记录弹层首次具有布局高度的帧，`visibleMs` 记录弹层进入视口且可见的帧，单位为毫秒。两项都不等待入场动画结束。

```sh
npm run docs:screenshots -- --benchmark --rows=50000
npm run docs:screenshots -- --benchmark-overlays --rows=50000
npm run docs:screenshots -- --grid-heap --rows=50000
npm run docs:screenshots -- --check-batch --rows=50000
```

这些检查参数不会写入文档截图。单独执行 `npm run docs:screenshots` 会重新生成截图。临时检查可传入 `--output` 指定其他目录。模拟数据无法验证真实登录、第三方网络服务或系统安装包行为。
