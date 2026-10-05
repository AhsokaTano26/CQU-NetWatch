<script setup lang="ts">
import type { Source } from '../types'
import Icon from './Icon.vue'
defineProps<{ source?: Source; error?: string; stale?: boolean }>()
</script>
<template>
  <div v-if="error || stale || source && (source.state !== 'ready' || source.demo)" class="notice" :class="{ danger: source?.state === 'error' || error }" role="status">
    <Icon name="info" :size="18" />
    <div v-if="error">{{ error }}<span v-if="stale"> 当前数据已过期，楼栋状态暂时留空。</span></div>
    <div v-else-if="stale">当前数据已过期，等待监控服务更新。</div>
    <div v-else-if="source?.demo"><strong>模拟数据</strong><span>仅供页面预览。</span></div>
    <div v-else-if="source?.state === 'unconfigured'"><strong>等待连接监控数据</strong><span>数据源尚未配置，楼栋状态暂时留空。</span></div>
    <div v-else-if="source?.state === 'error'"><strong>暂时无法读取监控数据</strong><span>连接失败，相关楼栋状态暂时留空。</span></div>
    <div v-else><strong>部分监控数据暂不可用</strong><span>{{ source?.errors.length }} 项查询未成功，相关状态等待确认。</span></div>
  </div>
</template>
