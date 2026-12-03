import { strict as assert } from 'node:assert'
import { getBidHomeDraft, saveBidHomeDraft, clearBidHomeDraftFiles, markBidHomeDraftPending, consumeBidHomeDraft } from './bidHomeDraft.js'
import { rememberHomeUpload, findHomeUpload, clearHomeUpload } from './bidHomeParse.js'
const file={name:'旧文件.pdf',size:100}, checklist={name:'清单.xlsx',size:10}
const preferences={...getBidHomeDraft('user-a'),file,checklistFile:checklist,pageCount:300,projectType:'ENGINEERING',tableDensity:'MORE',knowledgeIds:['kb1'],knowledgeOptions:[{id:'kb1',name:'项目资料'}]}
saveBidHomeDraft('user-a',preferences)
markBidHomeDraftPending('user-a')
rememberHomeUpload('user-a',file,'old-project')
assert.equal(findHomeUpload('user-a',file),'old-project')
const fresh=clearBidHomeDraftFiles('user-a');clearHomeUpload('user-a')
assert.equal(fresh.file,null);assert.equal(fresh.checklistFile,null)
assert.equal(getBidHomeDraft('user-a').file,null)
assert.equal(consumeBidHomeDraft('user-a'),null)
assert.equal(findHomeUpload('user-a',file),'')
assert.equal(fresh.pageCount,300);assert.equal(fresh.projectType,'ENGINEERING');assert.equal(fresh.tableDensity,'MORE')
assert.deepEqual(fresh.knowledgeIds,['kb1'])
const nextFile={name:'新文件.pdf',size:200}
saveBidHomeDraft('user-a',{...fresh,file:nextFile})
rememberHomeUpload('user-a',nextFile,'new-project')
assert.equal(findHomeUpload('user-a',nextFile),'new-project')
clearHomeUpload('user-b');assert.equal(findHomeUpload('user-a',nextFile),'new-project')
console.log('PASS home file reset, upload cache release, pending handoff reset, retained preferences and fresh upload')
