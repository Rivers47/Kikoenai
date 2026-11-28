// Drives the `--stuck` modifier of a page's `.sticky-toolbar`, which is what
// gives it its elevation cue. The window is the scroll container on every page
// (nothing between the page and the viewport clips), so one listener serves all.
export default {
  data () {
    return { toolbarStuck: false }
  },

  mounted () {
    this.onStickyScroll = () => {
      if (this._stickyRaf) return
      this._stickyRaf = requestAnimationFrame(() => {
        this._stickyRaf = 0
        this.updateToolbarStuck()
      })
    }
    window.addEventListener('scroll', this.onStickyScroll, { passive: true })
  },

  // Keep-alive: returning restores the scroll position without a scroll event,
  // and a cached page's detached toolbar must not report itself as stuck.
  activated () {
    this._stickyActive = true
    this.$nextTick(this.updateToolbarStuck)
  },

  deactivated () {
    this._stickyActive = false
    this.toolbarStuck = false
  },

  beforeUnmount () {
    window.removeEventListener('scroll', this.onStickyScroll)
    if (this._stickyRaf) cancelAnimationFrame(this._stickyRaf)
  },

  methods: {
    // Stuck once its top edge reaches the sticky offset: 0 while the header has
    // slid away, the header's height while it is showing.
    updateToolbarStuck () {
      // A ref on a component (Work.vue's q-tabs) is the instance, not the element.
      const ref = this.$refs.toolbar
      const toolbar = ref && (ref.$el || ref)
      if (this._stickyActive === false) return
      if (!toolbar || typeof toolbar.getBoundingClientRect !== 'function') return
      const offset = parseFloat(getComputedStyle(toolbar).top) || 0
      this.toolbarStuck = toolbar.getBoundingClientRect().top <= offset + 0.5
    },
  },
}
