<script setup lang="ts">
import { computed } from 'vue'
import { overview, buildings, stale, requestError } from '../api'
import Icon from './Icon.vue'
const state = computed(() => {
  const events = overview.value?.events
  if (stale.value || requestError.value || !overview.value || overview.value.source.state !== 'ready' || events?.state !== 'ready') return { status:'pending', title:'网络状态正在确认', detail:'部分数据缺失或已过期，等待更新。' }
  if (events.items.some(e => e.scope === 'campus' && e.kind === 'offline')) return { status:'offline', title:'部分校区网络疑似中断', detail:'多个楼栋出现断网，影响范围见下方公告。' }
  if (events.items.some(e => e.severity === 'critical')) return { status:'offline', title:'部分网络出现异常', detail:'存在严重丢包或断网，详情见下方公告。' }
  if (events.items.length || buildings.value.some(b=>b.status==='unstable')) return { status:'unstable', title:'部分楼栋网络质量波动', detail:'存在丢包或探针状态波动。' }
  if (!events.monitoredBuildings || buildings.value.some(b=>['offline','pending'].includes(b.status))) return { status:'pending', title:'部分区域状态待确认', detail:'部分楼栋数据不完整，详情见楼栋状态。' }
  return { status:'online', title:'已监测楼栋运行正常', detail:'当前无告警，仅覆盖已部署探针的楼栋。' }
})
</script>
<template>
  <section class="global-status" :class="state.status" aria-label="全局网络状态"><Icon name="info" :size="28" /><div><h2>{{ state.title }}</h2><p>{{ state.detail }}</p></div><RouterLink to="/status" class="global-status-time">历史状态 →</RouterLink></section>
</template>
