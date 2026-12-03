import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const source = fs.readFileSync(new URL('../views/bid/project/index.vue', import.meta.url), 'utf8')
const guide = source.slice(source.indexOf('const WORKBENCH_GUIDE_KEY ='), source.indexOf('\nconst OutlineTree ='))
function setup({ direct = false, body = false, stored = false } = {}) {
  let timerId = 0
  const timers = new Map(), callbacks = {}, storage = new Map()
  if (stored) storage.set('ai-bid:technical-guide-disabled', '1')
  const state = {
    bodyEntryProjectId: direct ? 'existing-project' : '',
    bodyWorkspace: { value: body }, activeDoc: { value: 'TECHNICAL_SOLUTION' },
    ref: value => ({ value }), computed: get => ({ get value() { return get() } }),
    nextTick: () => Promise.resolve(),
    watch: (_, fn) => { callbacks.watch = fn },
    onMounted: fn => { callbacks.mount = fn }, onBeforeUnmount: fn => { callbacks.unmount = fn },
    document: { querySelector: () => null },
    window: {
      setTimeout: fn => { timers.set(++timerId, fn); return timerId },
      clearTimeout: id => timers.delete(id),
      localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
      addEventListener() {}, removeEventListener() {}
    }
  }
  const ctx = vm.createContext(state)
  vm.runInContext(guide, ctx)
  return { state, timers, callbacks, storage,
    run: code => vm.runInContext(code, ctx),
    fire: () => { const tasks = [...timers.values()]; timers.clear(); tasks.forEach(fn => fn()) }
  }
}
test('direct body entry does not show parsing guide even on fresh origin', () => {
  const s = setup({ direct: true }); s.callbacks.mount(); s.callbacks.watch(['TECHNICAL_SOLUTION', false]); s.fire()
  assert.equal(s.timers.size, 0); assert.equal(s.run('workbenchGuideVisible.value'), false)
})
test('completed body does not schedule the technical setup guide', () => {
  const s = setup({ body: true }); s.callbacks.watch(['TECHNICAL_SOLUTION', true]); s.fire()
  assert.equal(s.run('workbenchGuideVisible.value'), false)
})
test('body becoming ready during the delay prevents stale guide', () => {
  const s = setup(); s.callbacks.watch(['TECHNICAL_SOLUTION', false]); assert.equal(s.timers.size, 1)
  s.state.bodyWorkspace.value = true; s.fire()
  assert.equal(s.run('workbenchGuideVisible.value'), false)
})
test('switching documents during the delay prevents stale guide', () => {
  const s = setup(); s.callbacks.watch(['TECHNICAL_SOLUTION', false]); s.state.activeDoc.value = 'PARSE_REPORT'; s.fire()
  assert.equal(s.run('workbenchGuideVisible.value'), false)
})
test('new setup view retains guide and remembers opt out', () => {
  const s = setup(); s.callbacks.watch(['TECHNICAL_SOLUTION', false]); s.fire()
  assert.equal(s.run('workbenchGuideVisible.value'), true)
  s.run('disableWorkbenchGuide()'); s.callbacks.watch(['TECHNICAL_SOLUTION', false]); s.fire()
  assert.equal(s.run('workbenchGuideVisible.value'), false)
})
test('entering body closes an already visible setup guide', () => {
  const s = setup(); s.callbacks.watch(['TECHNICAL_SOLUTION', false]); s.fire()
  s.state.bodyWorkspace.value = true; s.callbacks.watch(['TECHNICAL_SOLUTION', true]); s.fire()
  assert.equal(s.run('workbenchGuideVisible.value'), false)
})
test('unmount cancels timers and prevents reopening', () => {
  const s = setup(); s.callbacks.watch(['TECHNICAL_SOLUTION', false]); s.callbacks.unmount()
  assert.equal(s.timers.size, 0); s.run('startTechnicalGuide()'); assert.equal(s.run('workbenchGuideVisible.value'), false)
})
