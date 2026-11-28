<template>
  <q-dialog :model-value="visible" @update:model-value="onVisChange">
    <q-card class="sleep-mode-dialog" style="min-width: 300px">

      <!-- Header: title + current timer status -->
      <q-card-section class="row items-center q-pb-sm">
        <div class="text-h6">{{ t('sleepmode.title') }}</div>
        <div v-if="sleepMode" class="text-subtitle2 q-ml-auto">
          {{ timerStatusText }}
        </div>
      </q-card-section>

      <!-- Body -->
      <q-card-section>
        
        <!-- Mode toggle -->
        <div class="text-center">
          <q-btn-toggle
            toggle-color="primary-container"
            toggle-text-color="on-primary-container"
            color="surface-container-lowest"
            text-color="on-surface"
            no-caps
            rounded
            unelevated
            v-model="currentMode"
            :options="modeOptions"
          />
        </div>

        <!-- Minutes mode -->
        <div v-if="currentMode === 'minutes'" class="q-mt-md">
          <div class="text-center q-mb-sm">
            <span class="text-body1 slider-label-value">{{ sliderLabel }}</span>
          </div>
          <div class="row items-center no-wrap">
            <q-btn
              round
              flat
              dense
              icon="remove"
              color="primary"
              :disable="sliderValue <= MINUTES_MIN"
              @click="stepMinutes(-1)"
            />
            <q-slider
              v-model="sliderValue"
              :min="MINUTES_MIN"
              :max="MINUTES_MAX"
              :inner-min="MINUTES_MIN"
              :step="MINUTES_STEP"
              track-size="6px"
              :markers="15"
              :marker-labels="fnMarkerLabel"
              snap
              color="primary"
              class="picker-slider col"
            />
            <q-btn
              round
              flat
              dense
              icon="add"
              color="primary"
              :disable="sliderValue >= MINUTES_MAX"
              @click="stepMinutes(1)"
            />
          </div>
        </div>

        <!-- Tracks mode -->
        <div v-else class="q-mt-md">
          <div class="text-center q-mb-sm">
            <span class="text-body1 slider-label-value">{{ t('sleepmode.tracks', { n: trackValue }) }}</span>
          </div>
          <div class="row items-center no-wrap">
            <q-btn
              round
              flat
              dense
              icon="remove"
              color="primary"
              :disable="trackValue <= 0"
              @click="stepTracks(-1)"
            />
            <q-slider
              v-model="trackValue"
              :min="0"
              :max="fnGetRemainingTracks()"
              :step="1"
              snap
              :markers="1"
              color="primary"
              class="picker-slider col"
            />
            <q-btn
              round
              flat
              dense
              icon="add"
              color="primary"
              :disable="trackValue >= fnGetRemainingTracks()"
              @click="stepTracks(1)"
            />
          </div>
        </div>

      </q-card-section>

      <!-- Footer actions -->
      <div class="row justify-between items-center q-px-lg q-pb-md">
        <q-btn
          flat
          :label="t('sleepmode.clearTimer')"
          color="primary"
          @click="clearSleepTimer"
          :disable="!sleepMode"
        />
        <q-btn
          flat
          :label="t('common.cancel')"
          color="primary"
          @click="close"
        />
        <q-btn
          flat
          :label="t('common.ok')"
          color="primary"
          @click="confirm"
        />
      </div>

    </q-card>
  </q-dialog>
</template>

<script>
import { useI18n } from 'vue-i18n'
import { mapState, mapMutations } from 'vuex'

const MINUTES_MIN = 5
const MINUTES_MAX = 90
const MINUTES_STEP = 5

export default {
  setup () {
    const { t } = useI18n() // global scope
    return { t, MINUTES_MIN, MINUTES_MAX }
  },
  name: 'SleepMode',

  props: ['modelValue'],

  emits: ['update:modelValue'],
  
  data() {
    return {
      sliderValue: 45,
      trackValue: 0,
      currentMode: 'tracks'
    }
  },

  computed: {
    ...mapState('AudioPlayer', [
      'sleepMode',
      'sleepModeType',
      'sleepStopAt',
      'sleepTracksLeft'
    ]),

    visible: {
      get() {
        return this.modelValue
      },
      set(val) {
        this.$emit('update:modelValue', val)
      }
    },

    modeOptions() {
      return [
        { label: this.t('sleepmode.stopByMinutes'), value: 'minutes' },
        { label: this.t('sleepmode.stopByTracks'), value: 'tracks' }
      ]
    },

    sliderLabel() {
      const mins = Math.round(this.sliderValue)
      return this.t('sleepmode.minutesLabel', { n: mins })
    },

    minutesHint() {
      const mins = Math.round(this.sliderValue)
      const stopAt = new Date(Date.now() + mins * 60 * 1000)
      const h = stopAt.getHours().toString().padStart(2, '0')
      const m = stopAt.getMinutes().toString().padStart(2, '0')
      return `${mins} 分钟后停止（约 ${h}:${m}）`
    },

    tracksHint() {
      if (this.trackValue === 0) {
        return '当前曲目结束后停止'
      }
      return `当前曲目之后再播放 ${this.trackValue} 首`
    },

    timerStatusText() {
      if (this.sleepModeType === 'minutes' && this.sleepStopAt > Date.now()) {
        const stopAt = new Date(this.sleepStopAt)
        const h = stopAt.getHours().toString().padStart(2, '0')
        const m = stopAt.getMinutes().toString().padStart(2, '0')
        const remaining = this.remainingMinutes
        if (remaining > 0) {
          return this.t('sleepmode.timerStatusMinutes', { h, m, remaining })
        }
        return this.t('sleepmode.timerStatusMinutesShort', { h, m })
      }
      if (this.sleepModeType === 'tracks') {
        const left = Math.max(0, this.sleepTracksLeft)
        if (left === 0) {
          return this.t('sleepmode.timerStatusTracksCurrent')
        }
        return this.t('sleepmode.timerStatusTracks', { n: left })
      }
      return ''
    },

    remainingMinutes() {
      if (!this.sleepStopAt || this.sleepStopAt <= Date.now()) return 0
      return Math.max(0, Math.ceil((this.sleepStopAt - Date.now()) / 60000))
    }
  },

  methods: {
    ...mapMutations('AudioPlayer', [
      'SET_SLEEP_TIMER',
      'CLEAR_SLEEP_MODE'
    ]),

    onVisChange(val) {
      this.$emit('update:modelValue', val)
    },

    clear() {
      this.sliderValue = 45
      this.trackValue = 0
      this.currentMode = 'tracks'
    },

    open() {
      if (this.sleepMode && this.sleepModeType === 'minutes' && this.sleepStopAt) {
        const remaining = Math.round((this.sleepStopAt - Date.now()) / 60000)
        this.sliderValue = Math.min(MINUTES_MAX, Math.max(MINUTES_MIN, remaining))
        this.currentMode = 'minutes'
      } else if (this.sleepMode && this.sleepModeType === 'tracks') {
        this.trackValue = this.sleepTracksLeft
        this.currentMode = 'tracks'
      }
    },

    confirm() {
      if (this.currentMode === 'minutes') {
        const mins = Math.round(this.sliderValue)
        this.SET_SLEEP_TIMER({
          type: 'minutes',
          stopAt: Date.now() + mins * 60 * 1000
        })
      } else {
        this.SET_SLEEP_TIMER({
          type: 'tracks',
          tracksLeft: this.trackValue
        })
      }
      this.showSuccNotif(this.confirmMsg())
      this.close()
    },

    confirmMsg() {
      if (this.currentMode === 'minutes') {
        const mins = Math.round(this.sliderValue)
        return this.t('sleepmode.confirmMinutes', { n: mins })
      } else if (this.trackValue === 0) {
        return this.t('sleepmode.confirmTrackCurrent')
      }
      return this.t('sleepmode.confirmTracks', { n: this.trackValue })
    },

    close() {
      this.onVisChange(false)
    },

    clearSleepTimer() {
      this.CLEAR_SLEEP_MODE()
      this.showSuccNotif(this.t('sleepmode.timerCleared'))
    },

    fnMarkerLabel(val) {
      return `${val}`
    },

    stepMinutes(delta) {
      const next = this.sliderValue + delta * MINUTES_STEP
      this.sliderValue = Math.min(MINUTES_MAX, Math.max(MINUTES_MIN, next))
    },

    stepTracks(delta) {
      const next = this.trackValue + delta
      this.trackValue = Math.min(this.fnGetRemainingTracks(), Math.max(0, next))
    },

    fnGetRemainingTracks() {
      const queue = this.$store.state.AudioPlayer.queue
      const queueIndex = this.$store.state.AudioPlayer.queueIndex
      return Math.max(0, queue.length - queueIndex - 1)
    },

    showSuccNotif(message) {
      this.$q.notify({
        message,
        color: 'primary',
        icon: 'bedtime',
        timeout: 5000
      })
    }
  },

  mounted() {
    try {
      const saved = this.$q.sessionStorage.getItem('sleepTimer')
      if (saved) {
        if (saved.type === 'minutes' && saved.stopAt && saved.stopAt > Date.now()) {
          this.SET_SLEEP_TIMER({ type: 'minutes', stopAt: saved.stopAt })
        } else if (saved.type === 'tracks' && saved.tracksLeft >= 0) {
          this.SET_SLEEP_TIMER({ type: 'tracks', tracksLeft: saved.tracksLeft })
        } else {
          this.$q.sessionStorage.remove('sleepTimer')
        }
      }
    } catch {
      console.log('Web Storage API error')
    }
  },

  watch: {
    modelValue(visible) {
      this.clear()
      if (visible) this.open()
    }
  }
}
</script>

<style lang="sass" scoped>
.sleep-mode-dialog
  .picker-slider
    width: 100%
    // Quasar paints the marker ticks along the rail's top edge, not its centre
    :deep(.q-slider__markers)
      background-position-y: center
    // out of flow, so the box is exactly the track band and `items-center` puts
    // the +/- buttons on the rail's axis whatever the track-size
    :deep(.q-slider__marker-labels-container)
      position: absolute
      top: 100%

.slider-label-value
  display: inline-block
  min-width: 5em
  text-align: center

.slider-label-desc
  display: block
  margin-top: 4px
</style>
