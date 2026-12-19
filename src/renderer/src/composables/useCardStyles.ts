// Register Ant's styles once per list. Static badges and card shells need the
// active theme hash, but no close handlers, visibility watchers or animations.
import { computed, inject, provide, ref, type InjectionKey, type Ref } from 'vue'
import useTagStyle from 'ant-design-vue/es/tag/style'
import useCardStyle from 'ant-design-vue/es/card/style'
import { useSettingsStore } from '@/stores/settings'
import { maskGroupName, usePrivacy } from '@/composables/usePrivacy'
import { groupIdsOf, type Groupable } from '@shared/itemGroups'
import type { AccountGroup } from '@shared/types'
import { t } from '@/i18n'

const tags: InjectionKey<Ref<string>> = Symbol('list-tag-theme')
const cards: InjectionKey<Ref<string>> = Symbol('list-card-theme')
const display: InjectionKey<() => ReturnType<typeof cardDisplay>> = Symbol('list-card-display')

type GroupSource = { readonly groups: readonly AccountGroup[] }
type GroupHint = 'accounts.cardGroupTitle' | 'keysUi.cardGroupTitle'
const noNames: readonly string[] = []

// Pinia exposes the groups in display order. Track only their positions here.
// Names are read by the slots actually displaying them, never by the index.
function positionsOf(source: GroupSource) {
  return computed(() => {
    const positions = new Map<string, number>()
    const list = source.groups
    list.forEach((group, i) => positions.set(group.id, i))
    return { list, positions }
  })
}

// Only the positions are shared across cards. The previous visible labels
// belong to a mounted slot, so scrolling cannot accumulate entries by ID.
function groupTagsForList() {
  const sources = new WeakMap<GroupSource, ReturnType<typeof positionsOf>>()
  return (
    source: GroupSource,
    read: () => Groupable,
    mask: Readonly<Ref<{ group: boolean }>>,
    hint: GroupHint
  ) => {
    const names = computed<readonly string[]>(previous => {
      const ids = groupIdsOf(read())
      if (!ids.length) return noNames
      let index = sources.get(source)
      if (!index) {
        index = positionsOf(source)
        sources.set(source, index)
      }
      const { list, positions } = index.value
      if (!list.length) return noNames
      const hidden = mask.value.group
      if (ids.length === 1 && positions.size === list.length) {
        const at = positions.get(ids[0])
        if (at === undefined) return noNames
        const name = hidden ? maskGroupName() : list[at].name
        return previous?.length === 1 && previous[0] === name ? previous : [name]
      }
      // Dense selections and duplicate IDs in a legacy group table retain
      // the old linear scan, including every matching duplicate in order.
      const result: string[] = []
      if (positions.size !== list.length || ids.length * 4 >= list.length) {
        const selected = new Set(ids)
        list.forEach(group => {
          if (selected.has(group.id)) result.push(hidden ? maskGroupName() : group.name)
        })
      } else {
        const order: number[] = []
        for (const id of ids) {
          const at = positions.get(id)
          if (at !== undefined) order.push(at)
        }
        order.sort((a, b) => a - b)
        for (const at of order) result.push(hidden ? maskGroupName() : list[at].name)
      }
      if (!result.length) return noNames
      return previous?.length === result.length && result.every((name, i) => previous[i] === name)
        ? previous : result
    })
    // Even a literal "***" needs its tooltip removed when privacy is enabled.
    return computed(() => names.value.map(name => ({
      name,
      title: mask.value.group ? undefined : t(hint, { name })
    })))
  }
}

// Per-list options and group index only. Do not retain items or card instances.
function cardDisplay() {
  const settings = useSettingsStore()
  const { maskAccount, maskKey } = usePrivacy()
  return {
    groupTags: groupTagsForList(),
    precision: computed(() => settings.settings.usagePrecision),
    accountMask: computed(() => ({
      email: maskAccount('email'), nickname: maskAccount('nickname'),
      note: maskAccount('note'), group: maskAccount('group')
    })),
    keyMask: computed(() => ({
      apiKey: maskKey('apiKey'), email: maskKey('email'),
      note: maskKey('note'), group: maskKey('group')
    }))
  }
}

export function provideCardStyles(withCard = false): void {
  provide(tags, useTagStyle(ref('ant-tag'))[1])
  if (withCard) provide(cards, useCardStyle(ref('ant-card'))[1])
  // The home page only consumes theme styles.
  let options: ReturnType<typeof cardDisplay> | undefined
  provide(display, () => options ??= cardDisplay())
}

export function useCardDisplay(): ReturnType<typeof cardDisplay> {
  return inject(display)!()
}

export function useCardTheme(): Ref<string> {
  return inject(cards)!
}

export function useTagClass() {
  const tagTheme = inject(tags)!
  const tagClass = (color: string, borderless?: boolean) =>
    'ant-tag ' + tagTheme.value + (color && color !== 'default' ? ' ant-tag-' + color : '') +
    (borderless ? ' ant-tag-borderless' : '')
  return { tagClass, tagTheme }
}
