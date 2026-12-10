// 只规范展示标记，不摘要、推演、按相似度删除或改写解析结果；编辑仍保存原文。
export function overviewMarkdown(content) {
  return String(content ?? '').replace(/\r\n?/g, '\n')
    .split('\n')
    .map(line => line.replace(/^(\s*)[●•]\s*/u, '$1- '))
    .join('\n')
}
