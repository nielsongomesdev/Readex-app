<script setup lang="ts">
import { computed } from 'vue'

defineOptions({ name: 'RichText' })

const props = withDefaults(defineProps<{ text: string; compact?: boolean }>(), { compact: false })

interface Segment {
  text: string
  bold: boolean
}

type Block =
  | { type: 'heading'; segments: Segment[] }
  | { type: 'paragraph'; segments: Segment[] }
  | { type: 'list'; ordered: boolean; items: Segment[][] }

function parseInline(line: string): Segment[] {
  const segments: Segment[] = []
  const pattern = /\*\*(.+?)\*\*/g
  let last = 0
  let match: RegExpExecArray | null
  while ((match = pattern.exec(line)) !== null) {
    if (match.index > last) segments.push({ text: line.slice(last, match.index), bold: false })
    segments.push({ text: match[1] ?? '', bold: true })
    last = match.index + match[0].length
  }
  if (last < line.length) segments.push({ text: line.slice(last), bold: false })
  return segments.length ? segments : [{ text: line, bold: false }]
}

function parseBlocks(source: string): Block[] {
  const blocks: Block[] = []
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  let paragraph: string[] = []
  let list: { ordered: boolean; items: Segment[][] } | null = null

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ type: 'paragraph', segments: parseInline(paragraph.join(' ')) })
      paragraph = []
    }
  }
  const flushList = () => {
    if (list) {
      blocks.push({ type: 'list', ordered: list.ordered, items: list.items })
      list = null
    }
  }

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) {
      flushParagraph()
      flushList()
      continue
    }
    const heading = line.match(/^#{1,3}\s+(.*)$/)
    if (heading) {
      flushParagraph()
      flushList()
      blocks.push({ type: 'heading', segments: parseInline(heading[1] ?? '') })
      continue
    }
    const bullet = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/)
    if (bullet) {
      flushParagraph()
      const ordered = /^\d/.test(line)
      if (!list || list.ordered !== ordered) {
        flushList()
        list = { ordered, items: [] }
      }
      list.items.push(parseInline(bullet[1] ?? ''))
      continue
    }
    flushList()
    paragraph.push(line)
  }
  flushParagraph()
  flushList()
  return blocks
}

const blocks = computed(() => parseBlocks(props.text || ''))
</script>

<template>
  <div class="rich-text" :class="compact ? 'space-y-2 text-xs' : 'space-y-3 text-sm'">
    <template v-for="(block, index) in blocks" :key="index">
      <h3 v-if="block.type === 'heading'" class="text-xs font-bold uppercase tracking-widest text-primary">
        <template v-for="(segment, sIndex) in block.segments" :key="sIndex">
          <strong v-if="segment.bold">{{ segment.text }}</strong>
          <template v-else>{{ segment.text }}</template>
        </template>
      </h3>
      <p v-else-if="block.type === 'paragraph'" class="leading-relaxed">
        <template v-for="(segment, sIndex) in block.segments" :key="sIndex">
          <strong v-if="segment.bold" class="font-bold">{{ segment.text }}</strong>
          <template v-else>{{ segment.text }}</template>
        </template>
      </p>
      <component :is="block.ordered ? 'ol' : 'ul'" v-else class="space-y-1.5 pl-5 leading-relaxed" :class="block.ordered ? 'list-decimal' : 'list-disc'">
        <li v-for="(item, iIndex) in block.items" :key="iIndex">
          <template v-for="(segment, sIndex) in item" :key="sIndex">
            <strong v-if="segment.bold" class="font-bold">{{ segment.text }}</strong>
            <template v-else>{{ segment.text }}</template>
          </template>
        </li>
      </component>
    </template>
  </div>
</template>
