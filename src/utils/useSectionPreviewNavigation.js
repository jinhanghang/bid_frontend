import { computed, nextTick, ref } from 'vue'

// Follow displayed tree order, including empty sections, so navigation never skips an outline item.
export function useSectionPreviewNavigation({ nodes, selected, select, viewport, blocked, onSelected }) {
  const busy = ref(false)
  const leaves = computed(() => {
    const visit = items => (items || []).flatMap(node => node.children?.length ? visit(node.children) : [node])
    return visit(nodes.value)
  })
  const index = computed(() => selected.value?.id == null ? -1
    : leaves.value.findIndex(node => String(node.id) === String(selected.value.id)))
  const previous = computed(() => index.value > 0 ? leaves.value[index.value - 1] : null)
  const next = computed(() => index.value >= 0 ? leaves.value[index.value + 1] || null : null)
  const disabled = computed(() => busy.value || Boolean(blocked?.value))
  const position = computed(() => index.value < 0 ? 0 : index.value + 1)
  const total = computed(() => leaves.value.length)
  async function navigate(direction) {
    if (disabled.value) return false
    const target = direction === -1 ? previous.value : direction === 1 ? next.value : null
    if (!target) return false
    busy.value = true
    try {
      // Reuse existing selection, including its unsaved-edit confirmation and manual preview lock.
      await select(target)
      if (String(selected.value?.id) !== String(target.id)) return false
      await nextTick()
      if (viewport.value) {
        viewport.value.scrollTop = 0
        viewport.value.scrollLeft = 0
      }
      await onSelected?.(target)
      return true
    } finally { busy.value = false }
  }
  return { previous, next, disabled, position, total, navigate }
}
