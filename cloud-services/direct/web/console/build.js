// 版本信息在构建时写入后台页面，和镜像里的服务代码同一次构建，所以页面显示的就是正在运行的版本。
// web/ 在中继和直连两个项目里保持一致，服务类型按 package.json 的 name 区分。
import { name, version } from '../../package.json'

const direct = name === 'kiro-cloud-direct'

export const build = {
  version,
  /* global __KIRO_BUILD_TIME__ */
  time: __KIRO_BUILD_TIME__,
  mode: direct ? '直连' : '中继',
  service: direct ? 'kiro-cloud-services-direct' : 'kiro-cloud-services-relay',
  protocol: direct ? 'kiro-direct-v1' : 'kiro-tls-v1',
  /** 顶栏 GitHub 按钮打开的源码目录 */
  repository: 'https://github.com/lucks-cloud/kiro-manager-lite/tree/main/cloud-services/' + (direct ? 'direct' : 'relay')
}
