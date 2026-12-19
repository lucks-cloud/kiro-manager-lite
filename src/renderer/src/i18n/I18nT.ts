// 句中嵌组件的翻译：文案里写 {name} 占位，同名插槽填进去，语序由各语言的文案自己决定。
//
//   zh-CN: tipOpenSettings: '可在{link}中修改'
//   en:    tipOpenSettings: 'You can change it in {link}'
//
//   <I18nT keypath="settings.tipOpenSettings">
//     <template #link><a @click="open">{{ $t('app.navSettings') }}</a></template>
//   </I18nT>
//
// params 里给了的名字按普通插值替换，剩下的 {name} 才交给插槽；没有对应插槽的原样输出。
import { defineComponent, h, type PropType, type VNodeChild } from 'vue'
import type { TranslateParams } from '@shared/i18n'
import type { MessageKey } from '@/locales/types'
import { t } from './index'

export default defineComponent({
  name: 'I18nT',
  props: {
    keypath: { type: String as PropType<MessageKey>, required: true },
    params: { type: Object as PropType<TranslateParams>, default: undefined },
    tag: { type: String, default: 'span' }
  },
  setup(props, { slots }) {
    return () => {
      const text = t(props.keypath, props.params)
      const children: VNodeChild[] = []
      let last = 0
      for (const match of text.matchAll(/\{(\w+)\}/g)) {
        const index = match.index ?? 0
        if (index > last) children.push(text.slice(last, index))
        const slot = slots[match[1]]
        children.push(slot ? slot() : match[0])
        last = index + match[0].length
      }
      if (last < text.length) children.push(text.slice(last))
      return h(props.tag, null, children)
    }
  }
})
