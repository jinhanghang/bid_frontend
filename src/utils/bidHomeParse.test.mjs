import { strict as assert } from 'node:assert'
import { visibleHomeCategories } from './bidHomeParse.js'

const status = 'SUCCESS'
assert.equal(visibleHomeCategories({ status, reviewState: 'PARTIAL' })[0].content, '暗标要求待核对')
assert.equal(visibleHomeCategories({ status, blindMode: 'NOT_APPLICABLE' })[0].content, '无暗标要求')

const limit = '技术标总页数不得超过800页，否则按评分因素满分值的40%计取。'
const oldDirectory = { id: 'TECH_OUTLINE', code: 'TECH_OUTLINE', title: '技术方案目录',
  content: '### 必含章节\n\n- 承包人建议书\n\n### 技术标页数限制\n\n' + limit + '\n\n### 待核对事项\n\n- 核对附件' }
const oldView = { status, blindMode: 'NOT_APPLICABLE', categories: [oldDirectory] }
const migrated = visibleHomeCategories(oldView)
assert(!migrated.find(item => item.code === 'TECH_OUTLINE').content.includes(limit))
assert(migrated.find(item => item.code === 'TECH_OUTLINE').content.includes('待核对事项'))
const constraints = migrated.find(item => item.code === 'BLIND')
assert(constraints.content.includes('无暗标要求'))
assert(constraints.content.includes('技术标编制要求'))
assert(constraints.content.includes(limit))
assert.equal(oldDirectory.content.includes(limit), true, 'Presentation must not mutate saved source')
assert.equal(oldView.blindMode, 'NOT_APPLICABLE')
assert.deepEqual(visibleHomeCategories({ ...oldView, categories: migrated }), migrated, 'Repeated rendering must be stable')
const required = visibleHomeCategories({ status, blindMode: 'REQUIRED', categories: [oldDirectory,
  { id: 'BLIND', code: 'BLIND', title: '暗标要求', content: '不得出现投标人名称' }] })
assert(required.find(item => item.code === 'BLIND').content.includes('不得出现投标人名称'))
assert(required.find(item => item.code === 'BLIND').content.includes(limit))
const onlyLimit = visibleHomeCategories({ status, blindMode: 'NOT_APPLICABLE', categories: [
  { ...oldDirectory, content: '### 技术标页数限制\n\n' + limit }] })
assert(!onlyLimit.some(item => item.code === 'TECH_OUTLINE'))
assert(onlyLimit.find(item => item.code === 'BLIND').content.includes(limit))
console.log('PASS technical limits migration, blind-mode isolation, source immutability and repeat-render checks')
