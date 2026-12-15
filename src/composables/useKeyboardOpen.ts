import { onBeforeUnmount, onMounted, ref } from 'vue'

/** True while the on-screen keyboard is up (visualViewport noticeably shorter than the layout viewport). */
export function useKeyboardOpen() {
  const open = ref(false)
  const vv = window.visualViewport
  const update = () => { open.value = !!vv && window.innerHeight - vv.height - vv.offsetTop > 120 }
  onMounted(() => { vv?.addEventListener('resize', update); vv?.addEventListener('scroll', update); update() })
  onBeforeUnmount(() => { vv?.removeEventListener('resize', update); vv?.removeEventListener('scroll', update) })
  return open
}
