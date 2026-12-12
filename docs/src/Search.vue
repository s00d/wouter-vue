<script setup lang="ts">
// Full-text search over the docs: ⌘K / Ctrl+K or `/`. The markdown sources are
// loaded on the first open (a separate chunk), split into sections by `##`,
// and every result links to the same anchor the page renders.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useRouter } from 'wouter-vue'
import { headings } from '../slug'
import { pages } from './nav'

interface Section {
  path: string
  page: string
  heading: string
  id: string
  text: string
}

const sources = import.meta.glob<string>('./pages/**/*.md', { query: '?raw', import: 'default' })

/** Markdown → plain text, enough for matching and snippets */
const plain = (s: string) =>
  s
    .replace(/`+/g, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_|>#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const parse = (path: string, md: string): Section[] => {
  const page = pages.find((p) => p.path === path)?.title ?? path
  const lines = md.split('\n')
  // the text before the first `##` belongs to the page itself
  const h2 = headings(md).filter((h) => h.level === 2)
  const cuts = [{ text: '', id: '', line: 0 }, ...h2]
  return cuts.map((h, k) => ({
    path,
    page,
    heading: h.id ? plain(h.text) : page,
    id: h.id,
    text: plain(
      lines
        .slice(h.id ? h.line + 1 : 0, cuts[k + 1]?.line ?? lines.length)
        .filter((l) => !l.startsWith('# ') && !l.startsWith('```'))
        .join(' ')
    ),
  }))
}

let index: Promise<Section[]> | undefined
const load = () =>
  (index ||= Promise.all(
    Object.entries(sources).map(async ([file, get]) =>
      parse(file.slice('./pages'.length, -'.md'.length), await get())
    )
  ).then((all) => all.flat()))

const router = useRouter()
const dialog = useTemplateRef('dialog')
const input = useTemplateRef('input')
const query = ref('')
const sections = ref<Section[]>([])
const active = ref(0)

const terms = computed(() => query.value.toLowerCase().split(/\s+/).filter(Boolean))
const results = computed(() => {
  const t = terms.value
  if (!t.length) return []
  return sections.value
    .map((s, order) => {
      const head = `${s.page} ${s.heading}`.toLowerCase()
      const all = `${head} ${s.text.toLowerCase()}`
      if (!t.every((w) => all.includes(w))) return null
      const score = t.filter((w) => head.includes(w)).length * 10 - order / 1000
      return { s, score }
    })
    .filter((r) => r !== null)
    .toSorted((a, b) => b.score - a.score)
    .slice(0, 12)
    .map((r) => r.s)
})
watch(results, () => (active.value = 0))

/** A piece of text around the first hit, split into marked and plain parts */
const snippet = (text: string) => {
  const lower = text.toLowerCase()
  const at = Math.min(...terms.value.map((w) => lower.indexOf(w)).filter((i) => i >= 0))
  if (!Number.isFinite(at)) return [{ t: text.slice(0, 110), hit: false }]
  const start = Math.max(0, at - 40)
  const piece = (start ? '…' : '') + text.slice(start, at + 90)
  const re = new RegExp(
    `(${terms.value.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
    'gi'
  )
  return piece.split(re).map((t, i) => ({ t, hit: i % 2 === 1 }))
}

const open = async () => {
  dialog.value?.showModal()
  await nextTick()
  input.value?.select()
  sections.value = await load()
}
const go = (s: Section | undefined) => {
  if (!s) return
  dialog.value?.close()
  const hash = s.id ? `#${s.id}` : ''
  if (s.path === router.path.value) {
    history.replaceState(history.state, '', hash || location.pathname)
    if (s.id) document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth' })
    else scrollTo({ top: 0, behavior: 'smooth' })
  } else router.navigate(s.path + hash)
}
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    const n = results.value.length
    if (n) active.value = (active.value + (e.key === 'ArrowDown' ? 1 : n - 1)) % n
    document.querySelector('.search .on')?.scrollIntoView({ block: 'nearest' })
  } else if (e.key === 'Enter') go(results.value[active.value])
}

// ⌘K / Ctrl+K anywhere; `/` when not typing
const shortcut = (e: KeyboardEvent) => {
  const typing = (e.target as HTMLElement).closest?.('input, textarea, [contenteditable]')
  if (((e.metaKey || e.ctrlKey) && e.key === 'k') || (e.key === '/' && !typing)) {
    e.preventDefault()
    void open()
  }
}
const mac = ref(false)
onMounted(() => {
  mac.value = /Mac|iPhone|iPad/.test(navigator.platform)
  addEventListener('keydown', shortcut)
})
onBeforeUnmount(() => removeEventListener('keydown', shortcut))
</script>

<template>
  <button class="search-btn" aria-label="Search the docs" @click="open">
    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
      <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2" />
      <path d="m13 13 4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </svg>
    <span>Search</span>
    <kbd>{{ mac ? '⌘' : 'Ctrl' }} K</kbd>
  </button>
  <dialog ref="dialog" class="search" aria-label="Search" @click.self="dialog?.close()">
    <div class="search-box">
      <input
        ref="input"
        v-model="query"
        type="search"
        placeholder="Search the docs"
        aria-label="Search the docs"
        aria-controls="search-results"
        :aria-activedescendant="results.length ? `search-${active}` : undefined"
        @keydown="onKey"
      />
      <ul v-if="results.length" id="search-results" role="listbox">
        <li
          v-for="(s, i) in results"
          :id="`search-${i}`"
          :key="s.path + s.id"
          role="option"
          :aria-selected="i === active"
          :class="{ on: i === active }"
          @mousemove="active = i"
          @click="go(s)"
        >
          <small>{{ s.page }}</small>
          <strong>{{ s.id ? s.heading : s.page }}</strong>
          <p>
            <template v-for="(p, k) in snippet(s.text)" :key="k"
              ><mark v-if="p.hit">{{ p.t }}</mark><template v-else>{{ p.t }}</template></template
            >
          </p>
        </li>
      </ul>
      <p v-else-if="terms.length" class="empty">Nothing found for “{{ query }}”.</p>
      <p v-else class="empty">Pages, sections and code: try “redirect” or “useParams”.</p>
      <footer><kbd>↑</kbd><kbd>↓</kbd> select <kbd>↵</kbd> open <kbd>esc</kbd> close</footer>
    </div>
  </dialog>
</template>
