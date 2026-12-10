<template>
  <div v-if="category.code === 'OVERVIEW'" class="overview-result"><MarkdownContent :content="overviewContent" /></div>
  <div v-else-if="blocks.length" class="structured-result">
    <template v-for="(block, index) in blocks" :key="index">
      <h3 v-if="block.kind === 'heading'" class="score-group-title">{{ block.title }}</h3>
      <div v-else-if="block.kind === 'scoreDetails'" class="score-details">
        <section v-for="(item, itemIndex) in block.items" :key="itemIndex" class="score-detail">
          <h4>{{ item.title }} <span>满分 {{ item.points }} 分</span></h4>
          <ul><li v-for="(rule, ruleIndex) in item.rules" :key="ruleIndex">{{ rule }}</li></ul>
        </section>
      </div>
      <div v-else-if="block.columns" class="result-table-wrap" role="region" tabindex="0" aria-label="原文表格">
        <table class="result-table">
          <caption>原文表格</caption>
          <thead><tr><th v-for="column in block.columns" :key="column" scope="col">{{ column }}</th></tr></thead>
          <tbody>
            <tr v-for="(row, rowIndex) in block.items" :key="rowIndex">
              <td v-for="(cell, cellIndex) in row" :key="cellIndex">{{ cell || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <MarkdownContent v-else :content="block.items.join('\n\n')" />
    </template>
  </div>
  <MarkdownContent v-else :content="category.content" />
</template>

<script setup>
import { computed } from 'vue'
import MarkdownContent from '@/components/ai/MarkdownContent.vue'
import { buildHomeResultBlocks } from './bidHomeResultBlocks.js'
import { overviewMarkdown } from './bidHomeOverview.js'

const props = defineProps({ category: { type: Object, required: true } })
const overviewContent = computed(() => overviewMarkdown(props.category.content))
const blocks = computed(() => buildHomeResultBlocks(props.category))
</script>

<style scoped>
.overview-result { color: #30343d; font-size: 13px; overflow-wrap: anywhere; }
.overview-result :deep(.markdown-content) { font-size: 13px; line-height: 1.85; }
.overview-result :deep(.markdown-content h1), .overview-result :deep(.markdown-content h2), .overview-result :deep(.markdown-content h3), .overview-result :deep(.markdown-content h4) { margin: 16px 0 7px; font-size: 13px; line-height: 1.7; font-weight: 700; color: #252a32; }
.overview-result :deep(.markdown-content > :first-child) { margin-top: 0; }
.overview-result :deep(.markdown-content ul), .overview-result :deep(.markdown-content ol) { margin: 4px 0 10px; padding-inline-start: 1.8em; }
.overview-result :deep(.markdown-content li) { margin: 3px 0; padding-inline-start: 2px; line-height: 1.85; }
.overview-result :deep(.markdown-content p) { margin: 5px 0 9px; line-height: 1.85; white-space: pre-wrap; }
.overview-result :deep(.markdown-content .blank-line) { height: 3px; margin: 0; }

.structured-result { display: grid; gap: 16px; min-width: 0; }
.score-group-title { margin: 0; font-size: 15px; }
.score-detail { padding: 12px 0; border-bottom: 1px solid #eeeaf5; }
.score-detail:first-child { padding-top: 0; }
.score-detail h4 { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: baseline; margin: 0 0 6px; font-size: 14px; }
.score-detail h4 span { color: #5e43a7; white-space: nowrap; }
.score-detail ul { margin: 0; padding-inline-start: 1.4em; line-height: 1.7; }
.result-table-wrap { overflow-x: auto; border: 1px solid #e6e0ef; border-radius: 8px; }
.result-table-wrap:focus-visible { outline: 2px solid #8060ff; outline-offset: 2px; }
.result-table { width: 100%; min-width: 380px; border-collapse: collapse; font-size: 13px; line-height: 1.65; }
.result-table caption { padding: 9px 12px; text-align: left; background: #fff; color: #514071; font-weight: 600; }
.result-table th, .result-table td { padding: 8px 11px; vertical-align: top; text-align: left; border-top: 1px solid #eeeaf5; }
.result-table th { background: #f4f0fd; color: #514071; white-space: nowrap; }
.result-table td { white-space: pre-wrap; overflow-wrap: anywhere; }
.result-table tbody tr:nth-child(even) { background: #faf8fe; }
</style>
