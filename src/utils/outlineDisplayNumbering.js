// 目录编号仅用于展示，保留原始标题、节点ID和正文内容。
export function chineseOrdinal(value) {
  const n = Math.trunc(Number(value))
  if (!Number.isFinite(n) || n < 1 || n > 9999) return String(value)
  const digits = '零一二三四五六七八九'
  let result = '', pendingZero = false
  for (const [unit, label] of [[1000, '千'], [100, '百'], [10, '十'], [1, '']]) {
    const part = Math.floor(n / unit) % 10
    if (part) {
      if (pendingZero) result += '零'
      result += (unit === 10 && part === 1 && !result ? '' : digits[part]) + label
      pendingZero = false
    } else if (result) pendingZero = true
  }
  return result
}

export function outlineTitleWithoutNumber(title) {
  let text = String(title || '').trim()
  for (let i = 0; i < 4; i++) {
    const next = text
      .replace(/^第[零〇一二三四五六七八九十百千万两\d]+[章节篇部][\s、.．：:]*/, '')
      .replace(/^[（(][零〇一二三四五六七八九十百千万两\d]+[）)][\s、.．]*/, '')
      .replace(/^[零〇一二三四五六七八九十百千万两]+[、．.][\s]*/, '')
      .replace(/^\d+(?:[.．]\d+)+[、.．]?[\s]*(?=[\u3400-\u9fff]|\s)/, '')
      .replace(/^\d+[、.．][\s]*(?=[\u3400-\u9fff]|\s)/, '')
      .trim()
    if (next === text) break
    text = next
  }
  return text || String(title || '').trim()
}

export function outlineDisplayTitle(title, depth, position) {
  const number = chineseOrdinal(position)
  const prefix = depth === 0 ? `第${number}章 ` : depth === 1 ? `第${number}节 ` : `${number}、`
  return prefix + outlineTitleWithoutNumber(title)
}

export function outlineDisplayTitleMap(nodes) {
  const result = new Map()
  const visit = (items, depth) => (items || []).forEach((node, index) => {
    if (!node) return
    if (node.id !== undefined && node.id !== null) result.set(String(node.id), outlineDisplayTitle(node.title, depth, index + 1))
    visit(node.children, depth + 1)
  })
  visit(nodes, 0)
  return result
}
