import {
  type Component,
  cloneVNode,
  computed,
  defineAsyncComponent,
  defineComponent,
  h,
  type InjectionKey,
  inject,
  isVNode,
  normalizeClass,
  onBeforeMount,
  onServerPrefetch,
  type PropType,
  provide,
  type SlotsType,
  type VNode,
} from 'vue'
import type { Params, RouteRecord } from './matcher.js'
import { PARAMS, useMatch, useRouter } from './router.js'

export const DEPTH: InjectionKey<number> = Symbol('wouter-vue depth')
const lazy = new WeakMap<object, Component>()

/** A function component value is a loader (`() => import(...)`), like in vue-router. */
export const resolve = (c: RouteRecord['component']): Component | undefined => {
  if (typeof c !== 'function') return c
  let r = lazy.get(c)
  if (!r) lazy.set(c, (r = defineAsyncComponent(c as () => Promise<Component>)))
  return r
}

/**
 * Renders the component of the matched route at its nesting depth. Re-renders
 * only when the record at this depth changes, not on param changes.
 * Slot `{ Component, route }` lets you wrap it (Transition, KeepAlive).
 */
export const View = /* @__PURE__ */ defineComponent({
  name: 'View',
  slots: Object as SlotsType<{
    default: { Component: VNode | null; route: RouteRecord | undefined }
  }>,
  setup(_, { slots }) {
    const router = useRouter()
    const depth = inject(DEPTH, 0)
    provide(DEPTH, depth + 1)
    // pages under this View read the table's params, not an enclosing <Route>'s
    provide(
      PARAMS,
      computed(() => router.match.value?.params ?? {})
    )
    const record = computed(() => router.match.value?.chain[depth])
    return () => {
      const route = record.value
      const C = route && resolve(route.component)
      const vnode = C ? h(C) : null
      return slots.default ? slots.default({ Component: vnode, route }) : vnode
    }
  },
})

/** Renders its content when `path` matches; params go to the slot and to `useParams()`. */
export const Route = /* @__PURE__ */ defineComponent({
  name: 'Route',
  props: {
    path: { type: String, required: true },
    component: [Object, Function] as PropType<RouteRecord['component']>,
  },
  slots: Object as SlotsType<{ default: { params: Params } }>,
  setup(props, { slots }) {
    const params = useMatch(() => props.path)
    provide(
      PARAMS,
      computed(() => params.value || {})
    )
    return () => {
      const p = params.value
      if (!p) return null
      const C = resolve(props.component)
      return C ? h(C) : (slots.default?.({ params: p }) ?? null)
    }
  },
})

const isModified = (e: MouseEvent) => e.button || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey
/** `https:`, `mailto:`, `//host`: not an app path. */
const isExternal = (to: string) => /^([a-z][\w+.-]*:|\/\/)/i.test(to)
/** Never rendered as a live href. */
const isUnsafe = (to: string) => /^\s*(javascript|data|vbscript):/i.test(to)

/**
 * `<a>` that navigates without reload. Leaves to the browser: modified clicks,
 * `target` other than `_self`, `download`, external URLs (`https:`, `mailto:`,
 * `//host`) and clicks a `@click` listener prevented.
 * `asChild` puts href/onClick on the single slot element instead. Active
 * (exact, or with `prefix` also under the target): `activeClass`,
 * `aria-current` (`page`, or `true` for an ancestor) and slot `{ active }`.
 */
export const Link = /* @__PURE__ */ defineComponent({
  name: 'Link',
  inheritAttrs: false,
  props: {
    href: String,
    to: String,
    replace: Boolean,
    state: null,
    asChild: Boolean,
    activeClass: String,
    /** Also active under the target: `/users` on `/users/7`. */
    prefix: Boolean,
  },
  emits: { click: (_: MouseEvent) => true },
  slots: Object as SlotsType<{ default: { active: boolean } }>,
  setup(props, { slots, attrs, emit }) {
    const router = useRouter()
    const target = () => props.href ?? props.to ?? ''
    const onClick = (e: MouseEvent) => {
      emit('click', e)
      const t = attrs.target as string | undefined
      if (e.defaultPrevented || isModified(e) || (t && t !== '_self')) return
      if (attrs.download != null || isExternal(target())) return
      e.preventDefault()
      router.navigate(target(), { replace: props.replace, state: props.state })
    }
    return () => {
      // flags are refs: render depends on them alone, no per-link computed
      const to = target()
      const ext = isExternal(to)
      const a = !ext && router.isActive(to, props.prefix).value
      const own: Record<string, unknown> = {
        ...attrs,
        href: isUnsafe(to) ? undefined : ext ? to : router.href(to),
        onClick,
      }
      if (a) {
        own['aria-current'] = !props.prefix || router.isActive(to).value ? 'page' : 'true'
        own.class = normalizeClass([attrs.class, props.activeClass])
      }
      const content = slots.default?.({ active: a })
      if (!props.asChild) return h('a', own, content)
      const child = content?.find(isVNode)
      return child ? cloneVNode(child, own, true) : null
    }
  },
})

/** Navigates on mount; during SSR stores the target in `router.redirectTo`. */
export const Redirect = /* @__PURE__ */ defineComponent({
  name: 'Redirect',
  props: {
    to: { type: String, required: true },
    replace: Boolean,
    state: null,
  },
  setup(props) {
    const router = useRouter()
    onServerPrefetch(() => {
      router.redirectTo = router.href(props.to)
    })
    onBeforeMount(() => router.navigate(props.to, { replace: props.replace, state: props.state }))
    return () => null
  },
})
