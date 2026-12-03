// 文件引用仅在本标签页内存保存；页面恢复使用首页URL中的项目ID。
let uploaded = null
export function rememberHomeUpload(userId, file, projectId) {
  uploaded = { owner: String(userId || ''), file, projectId: String(projectId || '') }
}
export function clearHomeUpload(userId) {
  if (uploaded?.owner === String(userId || '')) uploaded = null
}
export function findHomeUpload(userId, file) {
  if (!uploaded || uploaded.owner !== String(userId || '')) { uploaded = null; return '' }
  return uploaded.file === file ? uploaded.projectId : ''
}
const homeCategoryOrder = ['OVERVIEW', 'TECH_OUTLINE', 'SCORE', 'BLIND', 'DISQUALIFICATION', 'SERVICE_LIST']

export function visibleHomeCategories(view) {
  const categories = new Map()
  for (const item of Array.isArray(view?.categories) ? view.categories : []) {
    const code = item?.code || item?.id
    if (!homeCategoryOrder.includes(code) || categories.has(code) || !item.id
        || !String(item.title || '').trim() || !String(item.content || '').trim()) continue
    categories.set(code, item)
  }
  if (!categories.has('BLIND') && view?.status === 'SUCCESS') {
    categories.set('BLIND', { id: 'BLIND', code: 'BLIND', title: '暗标要求', content: view.blindMode === 'NOT_APPLICABLE' ? '无暗标要求' : '暗标要求待核对', placeholder: true })
  }
  // 兼容已解析项目：只迁移旧版明确标注的页数限制，不改结构化目录或暗标判定。
  const directory = categories.get('TECH_OUTLINE')
  if (directory) {
    const limits = []
    const kept = String(directory.content).split(/(?=^#{1,3}[ \t])/m).filter(block => {
      const match = block.match(/^### 技术标页数限制[ \t]*\r?\n([\s\S]*)$/)
      if (!match) return true
      if (match[1].trim()) limits.push(match[1].trim())
      return false
    }).join('').trim()
    if (limits.length) {
      if (kept) categories.set('TECH_OUTLINE', { ...directory, content: kept })
      else categories.delete('TECH_OUTLINE')
      const blind = categories.get('BLIND') || { id: 'BLIND', code: 'BLIND', title: '暗标要求',
        content: view?.blindMode === 'NOT_APPLICABLE' ? '无暗标要求' : '暗标要求待核对', placeholder: true }
      const additions = [...new Set(limits)].filter(text => !String(blind.content).includes(text))
      let content = String(blind.content)
      if (additions.length) {
        if (!/^### 暗标要求[ \t]*$/m.test(content)) content = '### 暗标要求\n\n' + content
        if (!/^### 技术标编制要求[ \t]*$/m.test(content)) content += '\n\n### 技术标编制要求'
        content += '\n\n' + additions.map(text => '#### 技术标页数限制\n\n' + text).join('\n\n')
      }
      categories.set('BLIND', { ...blind, content, placeholder: Boolean(blind.placeholder) })
    }
  }
  return homeCategoryOrder.flatMap(code => categories.has(code) ? [categories.get(code)] : [])
}
export function homeParseRunning(view) {
  return ['WAITING', 'PARSING', 'EXTRACTING', 'RUNNING'].includes(String(view?.status || '').toUpperCase())
}
