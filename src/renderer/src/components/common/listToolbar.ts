// 两个列表的普通图标按钮共用一次样式注册，主题切换仍由 Ant 更新。
import { computed, provide, ref, type InjectionKey, type Ref } from 'vue'
import useButtonStyle from 'ant-design-vue/es/button/style'
import useDividerStyle from 'ant-design-vue/es/divider/style'
import useWaveStyle from 'ant-design-vue/es/_util/wave/style'

export const toolbarTheme: InjectionKey<{ hash: Ref<string>; waveClass: Ref<string> }> = Symbol('toolbar')

export function provideListToolbar(): Ref<string> {
  const [, hash] = useButtonStyle(ref('ant-btn'))
  const [, wave] = useWaveStyle(ref('ant-wave'))
  useDividerStyle(ref('ant-divider'))
  provide(toolbarTheme, { hash, waveClass: computed(() => 'ant-wave ' + wave.value) })
  return hash
}
