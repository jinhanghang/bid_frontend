import { strict as assert } from 'node:assert'
import { chineseOrdinal, outlineTitleWithoutNumber, outlineDisplayTitle, outlineDisplayTitleMap } from './outlineDisplayNumbering.js'
for (const [value, text] of [[1,'一'],[10,'十'],[11,'十一'],[20,'二十'],[108,'一百零八'],[1010,'一千零一十']]) assert.equal(chineseOrdinal(value),text)
for (const title of ['图纸', '第一节 图纸', '（一）图纸', '1.1 图纸', '1.1.1图纸', '1. （一）图纸']) assert.equal(outlineDisplayTitle(title,1,2),'第二节 图纸')
assert.equal(outlineTitleWithoutNumber('3.55MW装机规模'),'3.55MW装机规模')
assert.equal(outlineTitleWithoutNumber('2026年度升级目标'),'2026年度升级目标')
const nodes=[{id:'a',title:'承包人建议书',children:[{id:'b',title:'图纸',children:[{id:'c',title:'编制依据'},{id:'d',title:'1.1.2 设计成果'}]}]}, {id:'e',title:'承包人实施计划',children:[{id:'f',title:'概述',children:[{id:'g',title:'一、项目概况'}]}]}]
const before=JSON.stringify(nodes)
let labels=outlineDisplayTitleMap(nodes)
for(const [key,title] of Object.entries({a:'第一章 承包人建议书',b:'第一节 图纸',c:'一、编制依据',d:'二、设计成果',e:'第二章 承包人实施计划',f:'第一节 概述',g:'一、项目概况'}))assert.equal(labels.get(key),title)
assert.equal(JSON.stringify(nodes),before)
labels=outlineDisplayTitleMap([...nodes].reverse())
assert.equal(labels.get('e'),'第一章 承包人实施计划')
assert.equal(labels.get('a'),'第二章 承包人建议书')
assert.equal(outlineDisplayTitle('第一章 承包人建议书',0,1),'第一章 承包人建议书')
console.log('PASS chapter/section numbering, sibling resets, existing prefixes, reorder and source preservation')
