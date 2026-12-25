/**
 * Перевод интерфейса на кыргызский и английский.
 *
 * Тексты в коде написаны по-русски. Чтобы не переписывать сотни файлов, перевод
 * делается на странице: наблюдатель находит русский текст интерфейса (текст,
 * placeholder, title, aria-label, alt) и заменяет его по словарю из ./dom/*.json.
 * Словари собраны из всех строк исходного кода; шаблоны с {0} покрывают строки
 * с подставленными числами и именами.
 *
 * Пользовательский контент не переводится: заменяется только полное совпадение
 * со строкой словаря. Блоки с атрибутом data-no-translate или translate="no" пропускаются.
 */
import type { Locale } from './locale'

type Pack = { s: Record<string, string>; p: [string, string][] }
type Compiled = { re: RegExp; slots: number[]; out: string }

let dict: Record<string, string> = {}
let patterns: Compiled[] = []

const CYR = /[А-Яа-яЁё]/
const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'] as const
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'NOSCRIPT'])

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function compile(ru: string, out: string): Compiled {
  const slots: number[] = []
  const parts = ru.split(/\{(\d+)\}/)
  let src = '^'
  parts.forEach((part, i) => {
    if (i % 2 === 0) src += escapeRe(part)
    else {
      slots.push(Number(part))
      src += '(.*?)'
    }
  })
  return { re: new RegExp(src + '$', 's'), slots, out }
}

export async function loadLocalePack(locale: Locale): Promise<Record<string, string>> {
  if (locale === 'ru') return {}
  const mod = locale === 'ky' ? await import('./dom/ky.json') : await import('./dom/en.json')
  const pack = (mod.default ?? mod) as unknown as Pack
  dict = pack.s
  patterns = pack.p.map(([ru, out]) => compile(ru, out))
  return dict
}

/** Перевод одной строки: точное совпадение, затем шаблоны. null — переводить нечего. */
export function translateString(raw: string): string | null {
  if (!raw || !CYR.test(raw)) return null
  const core = raw.replace(/\s+/g, ' ').trim()
  const lead = raw.match(/^\s*/)![0] ? ' ' : ''
  const trail = raw.match(/\s*$/)![0] ? ' ' : ''
  const exact = dict[core]
  if (exact !== undefined) return lead + exact + trail
  for (const p of patterns) {
    const m = p.re.exec(core)
    if (!m) continue
    const values: Record<number, string> = {}
    p.slots.forEach((slot, i) => {
      const v = m[i + 1]
      values[slot] = dict[v.trim()] ?? v
    })
    return lead + p.out.replace(/\{(\d+)\}/g, (_, n: string) => values[Number(n)] ?? '') + trail
  }
  return null
}

// Исходный (русский) текст узлов и то, что мы туда записали, — чтобы отличать
// свои изменения от изменений React и переводить заново, когда React меняет текст.
const sourceText = new WeakMap<Text, string>()
const writtenText = new WeakMap<Text, string>()
const sourceAttr = new WeakMap<Element, Map<string, { src: string; written: string }>>()

function skipped(el: Element | null): boolean {
  for (let e = el; e; e = e.parentElement) {
    if (SKIP_TAGS.has(e.tagName)) return true
    if (e.hasAttribute('data-no-translate') || e.getAttribute('translate') === 'no') return true
    if ((e as HTMLElement).isContentEditable) return true
  }
  return false
}

function sourceOf(node: Text): string {
  const cur = node.data
  if (writtenText.get(node) !== cur) {
    sourceText.set(node, cur)
    writtenText.delete(node)
  }
  return sourceText.get(node) ?? cur
}

function write(node: Text, value: string) {
  writtenText.set(node, value)
  if (node.data !== value) node.data = value
}

function restore(node: Text) {
  const src = sourceOf(node)
  if (node.data !== src) write(node, src)
  else writtenText.set(node, src)
}

function translateTextNode(node: Text) {
  const src = sourceOf(node)
  const t = translateString(src)
  if (t !== null) write(node, t)
  else restore(node)
}

/** Элемент, в котором только текст (например «Пройдено {n} из {m}»): переводим строку целиком. */
function translateElementText(el: Element): boolean {
  const kids = el.childNodes
  if (kids.length < 2) return false
  const texts: Text[] = []
  for (const k of kids) {
    if (k.nodeType === Node.TEXT_NODE) texts.push(k as Text)
    else if (k.nodeType !== Node.COMMENT_NODE) return false
  }
  const combined = texts.map(sourceOf).join('')
  if (!CYR.test(combined)) return false
  const t = translateString(combined)
  if (t === null) return false
  write(texts[0], t)
  for (let i = 1; i < texts.length; i++) write(texts[i], '')
  return true
}

function translateAttrs(el: Element) {
  for (const a of ATTRS) {
    const cur = el.getAttribute(a)
    if (cur === null) continue
    let map = sourceAttr.get(el)
    const rec = map?.get(a)
    let src = cur
    if (rec && rec.written === cur) src = rec.src
    const t = translateString(src)
    if (t === null) {
      map?.delete(a)
      continue
    }
    if (!map) sourceAttr.set(el, (map = new Map()))
    map.set(a, { src, written: t })
    if (cur !== t) el.setAttribute(a, t)
  }
}

function translateElement(el: Element) {
  if (skipped(el)) return
  translateAttrs(el)
  if (!translateElementText(el)) {
    for (const k of el.childNodes) if (k.nodeType === Node.TEXT_NODE) translateTextNode(k as Text)
  }
}

function translateTree(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) {
    const parent = (root as Text).parentElement
    if (parent) translateElement(parent)
    return
  }
  if (root.nodeType !== Node.ELEMENT_NODE) return
  const el = root as Element
  if (skipped(el)) return
  translateElement(el)
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT, {
    acceptNode: (n) =>
      SKIP_TAGS.has((n as Element).tagName) || (n as Element).hasAttribute('data-no-translate') || (n as Element).getAttribute('translate') === 'no'
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  })
  for (let n = walker.nextNode(); n; n = walker.nextNode()) translateElement(n as Element)
}

export function startDomTranslation() {
  if (!patterns.length && !Object.keys(dict).length) return
  translateTree(document.documentElement)
  const observer = new MutationObserver((records) => {
    const elements = new Set<Element>()
    for (const r of records) {
      if (r.type === 'childList') {
        r.addedNodes.forEach((n) => translateTree(n))
        // удалённые соседи могли изменить «склеенный» текст элемента
        if (r.target.nodeType === Node.ELEMENT_NODE) elements.add(r.target as Element)
      } else if (r.type === 'characterData') {
        const p = (r.target as Text).parentElement
        if (p) elements.add(p)
      } else if (r.type === 'attributes') {
        elements.add(r.target as Element)
      }
    }
    elements.forEach((el) => el.isConnected && translateElement(el))
  })
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...ATTRS],
  })
}
