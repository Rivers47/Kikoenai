<template>
  <div>
    <div class="row justify-between items-center q-mt-lg q-ml-md">
      <div class="col text-h5 text-weight-regular">{{ t('recentworks.recentPlayed') }}</div>
      <q-btn flat :icon="collapsed ? 'expand_more' : 'expand_less'" @click="toggleCollapsed" />
    </div>
    <q-virtual-scroll
      v-show="!collapsed"
      class="q-px-sm"
      :class="{'scroll-style-change': !$q.platform.has.touch}"
      :items="works"
      ref="scroll"
      virtual-scroll-horizontal
      @virtual-scroll="onVirtualScroll"
      @wheel.stop.prevent="onMouseWheel"
    >
      <template v-slot="{ item }">
        <div
          class="q-pa-sm"
          style="width: 500px; max-width: 80vw;"
          @click.stop.prevent="resumeThisHistory(item)"
        >
          <Cover
            class="card q-mx-sm shadow-4"
            :workid="item.id"
            :release="''"
            >
            <template v-slot:cover>
              <div class="playInfo absolute-bottom">
                <div class="ellipsis-2-lines audioText">
                  {{ getWorkHistoryInfo(item) }}
                </div>
                <div class="ellipsis workText" >
                  {{ item.title }}
                </div>
              </div>
            </template>
          </Cover>
        </div>
      </template>
    </q-virtual-scroll>
  </div>
</template>

<script>
import { useI18n } from 'vue-i18n'

import Cover from './Cover.vue';
import { resumeSecondsFor } from '../utils/positions';

export default {
  setup () {
    const { t } = useI18n() // global scope
    return { t }
  },
  name: 'RecentWorks',

  components: {
    Cover
},

  data () {
    return {
      currentPage: 0,
      pagination: { currentPage:0, pageSize:12, totalCount:0 },
      works: [],
      stopLoad: false,
      isLoading: false,
      collapsed: localStorage.recentCollapsed === '1',
    }
  },

  methods: {
    toggleCollapsed() {
      this.collapsed = !this.collapsed;
      localStorage.recentCollapsed = this.collapsed ? '1' : '0';
      if (!this.collapsed && this.works.length === 0) this.getHistory();
    },

    async getHistory() {
      if (this.stopLoad || this.isLoading) return;

      this.isLoading = true;

      const params = {
        page: this.pagination.currentPage + 1,
        sort: 'desc',
        excludeFinished: localStorage.hideFinishedHistory || 'listened',
      };

      // console.warn('load more page on: ', params.page);
      try {
        const response = await this.$axios.get('/api/history', { params });
        this.works = this.works.concat(response.data.works);
        this.pagination = response.data.pagination;
      } catch(err) {
        console.warn('load recent work failed: ', err);
      }
      this.isLoading = false;

      if (this.works.length >= this.pagination.totalCount) {
        this.stopLoad = true;
      }
    },

    async onVirtualScroll(details) {
      // console.log('virtual on virtual scroll: ', details.from, '->', details.to, ' index = ', details.index);
      const alreadyScrolledCount = details.index + 1;
      const loadMoreThres = 3; // 当剩余显示的数量小于这个数字时，加载更多播放历史
      if (loadMoreThres > (this.works.length - alreadyScrolledCount)) {
        this.getHistory();
      }
    },

    onMouseWheel(e) {
      // console.log('vmouse wheel = ', e);
      this.$refs.scroll.$el.scrollLeft += (e.deltaX || e.deltaY);
    },

    // 返回单个作品播放历史的简单信息
    getWorkHistoryInfo(work) {
      const state = work.state;
      const lastPlayItem = state.queue[state.index]
      // Same rule as the player and the file tree: the filled-in display name
      // when the work has one. Queues stored before track titles existed carry
      // no trackTitle and keep showing the filename until the queue is rebuilt
      // from the tree (i.e. the next time it is played from the work page).
      return lastPlayItem.trackTitle || lastPlayItem.title;
    },

    async resumeThisHistory(work) {
      const seconds = await resumeSecondsFor(work.id, work.state)
      this.$store.commit('AudioPlayer/SET_QUEUE', {
        workId: work.id,
        vas: work.vas,
        queue: work.state.queue,
        index: work.state.index,
        resetPlaying: false,
        resumeHistorySeconds: seconds,
        workLastTrackId: work.state.queue.length ? work.state.queue[work.state.queue.length - 1].trackId : ''
      })
    }

  },

  mounted() {
    // the first expand loads it; no point asking while it stays folded away
    if (!this.collapsed) this.getHistory();
  },
}
</script>

<style scoped lang="scss">

.card {
  border-radius: var(--md-sys-shape-corner-medium);
  overflow: hidden;
}

.playInfo {
  background: linear-gradient(to top, black, rgba(0, 0, 0, 0.5), transparent);
  width: 100%;
  padding: 0.5rem;
}

.audioText {
  font-weight: bold;
  font-size: larger;
}

.workText {
  font-weight: normal;
  font-size: small;
  color: lightgrey;

}

.scroll-style-change {
  scrollbar-color: gray transparent;
}

.scroll-style-change::-webkit-scrollbar {
  background: transparent;
  height: 0.5rem;
}

.scroll-style-change::-webkit-scrollbar-thumb {
  background: gray;
  min-width: 3rem;
  border-radius: 10px;
}

</style>