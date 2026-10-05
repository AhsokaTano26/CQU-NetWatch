<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { overview, getJSON, percent, time, statusNames, region } from '../api'
import type { StatusHistory, StatusSample, Status } from '../types'
import SourceNotice from '../components/SourceNotice.vue'
import Icon from '../components/Icon.vue'
const history = ref<StatusHistory | null>(null)
const loading = ref(false), error = ref(''), selectedDay = ref(''), selectedSample = ref('')
const page = ref(0), anchorEnd = ref<number | null>(null)
const duration = 7 * 86400
let controller: AbortController | undefined, timer: ReturnType<typeof setInterval> | undefined, sequence = 0
async function load() {
  controller?.abort()
  controller = new AbortController()
  const request = ++sequence, requestedPage = page.value
  loading.value = true
  const query = requestedPage && anchorEnd.value !== null ? `?end=${anchorEnd.value - requestedPage * duration}` : ''
  try {
    const result = await getJSON<StatusHistory>(`/api/status-history${query}`, controller.signal)
    if (request !== sequence) return
    history.value = result; error.value = ''
    if (requestedPage === 0) anchorEnd.value = result.end
  } catch (e) {
    if (request === sequence && (e as Error).name !== 'AbortError') error.value = '历史状态暂时无法读取，请稍后重试。'
  } finally { if (request === sequence) loading.value = false }
}
function turnPage(next: number) {
  if (loading.value || anchorEnd.value === null || next < 0) return
  if (anchorEnd.value - (next + 1) * duration < 0) return
  page.value = next; selectedDay.value = ''; selectedSample.value = ''; error.value = ''; history.value = null
  load()
}
onMounted(() => { load(); timer = setInterval(() => { if (!document.hidden && !page.value && !loading.value) load() }, 60000) })
onUnmounted(() => { sequence++; clearInterval(timer); controller?.abort() })

const dayKey = (timestamp: number) => new Intl.DateTimeFormat('sv-SE', { timeZone:'Asia/Shanghai' }).format(timestamp*1000)
const days = computed(() => {
  if (!history.value) return []
  const dates = new Set<string>()
  for (let t = history.value.start; t < history.value.end; t += 86400) dates.add(dayKey(t))
  dates.add(dayKey(history.value.end - 1))
  return [...dates]
})
const pageTime = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
const dateRange = computed(() => history.value ? `${pageTime.format(history.value.start * 1000)} — ${pageTime.format(history.value.end * 1000)}` : '正在读取时间范围…')
const campuses = computed(() => (history.value?.campuses || []).filter(c=>{
  const campus=overview.value?.campuses.find(x=>x.id===c.id)
  return region.value==='all'||region.value===c.id||region.value===campus?.region
}).map(c=>{
  const blocks: { time:number; status:Status; count:number; online:number | null }[]=[]
  const rank:Record<Status,number>={empty:0,online:1,pending:2,unstable:3,offline:4}
  for(let i=0;i<c.samples.length;i+=4){
    const list=c.samples.slice(i,i+4), observed=list.filter(s=>s.online!==null)
    const status=list.reduce((worst,s)=>rank[s.status]>rank[worst]?s.status:worst,'empty' as Status)
    blocks.push({time:list[0].time,status:observed.length<list.length && status==='online'?'pending':status,count:observed.length,online:observed.length?observed.reduce((sum,s)=>sum+s.online!,0)/observed.length:null})
  }
  return {...c,blocks}
}))
const incidents = computed(() => (history.value?.incidents || []).filter(e=>campuses.value.some(c=>c.id===e.campus)&&(!selectedDay.value || (dayKey(e.start)<=selectedDay.value && dayKey(e.end || history.value!.end)>=selectedDay.value))))
function sampleLabel(name: string, sample: Pick<StatusSample,'time'|'status'|'online'>) { return `${name} · ${time(sample.time)} · ${statusNames[sample.status]} · 在线观测率 ${percent(sample.online)}` }
</script>
<template>
  <section class="panel status-history-panel"><div class="panel-heading"><div><h2>校区历史状态</h2><p>每页 7 天 · 每条色块约 1 小时 · 空白表示无观测</p></div><button class="button" @click="load" :disabled="loading"><Icon name="refresh" :size="16" />{{ loading ? '读取中' : '刷新历史' }}</button></div>
    <nav class="history-pagination" aria-label="历史时间翻页"><div class="history-page-range"><span>{{ page ? `第 ${page + 1} 页` : '最近 7 天' }} · 北京时间</span><time>{{ dateRange }}</time></div><div class="history-page-actions"><button class="button" @click="turnPage(page + 1)" :disabled="loading || anchorEnd === null || anchorEnd - (page + 2) * duration < 0"><Icon name="back" :size="14" />更早</button><button class="button" @click="turnPage(page - 1)" :disabled="loading || anchorEnd === null || page === 0">更新<Icon name="arrow" :size="14" /></button><button class="text-button" @click="turnPage(0)" :disabled="loading || anchorEnd === null || page === 0">回到最近</button></div></nav>
    <SourceNotice v-if="error || history?.source.state !== 'ready'" :source="history?.source" :error="error" />
    <p v-if="!history" class="status-history-empty">{{ loading ? '正在读取历史状态…' : '本页暂不可用，请刷新历史重试。' }}</p>
    <div v-for="campus in campuses" :key="campus.id" class="uptime-row"><div class="uptime-heading"><h3>{{ campus.name }}</h3><span>{{ percent(campus.availability) }} <small>在线观测率</small></span></div><div class="uptime-track" :aria-label="`${campus.name}七天历史状态`"><button v-for="sample in campus.blocks" :key="sample.time" :class="sample.status" :aria-label="sampleLabel(campus.name,sample)" :title="`${sampleLabel(campus.name,sample)} · 有效采样 ${sample.count}/4`" @click="selectedSample = sampleLabel(campus.name,sample); selectedDay = dayKey(sample.time)"></button></div><div class="uptime-labels"><span>{{ history ? dayKey(history.start) : '—' }}</span><span>观测覆盖率 {{ percent(campus.coverage) }}</span><span>{{ history ? dayKey(history.end - 1) : '—' }}</span></div></div>
    <p v-if="selectedSample" class="selected-observation" role="status">{{ selectedSample }}</p>
    <p class="status-history-footnote">在线观测率是各采样点楼栋在线比例的平均值，不代表全校园 SLA。色块取该小时最差观测状态，部分缺失显示黄色；未采样时段保持空白。</p>
  </section>
  <section class="panel incident-history"><div class="panel-heading"><div><h2>历史监测事件</h2><p>{{ dateRange }} · 根据历史采样自动生成</p></div><button v-if="selectedDay" class="text-button" @click="selectedDay = ''; selectedSample = ''">显示全部日期</button></div>
    <div class="event-calendar" aria-label="事件日期筛选"><button v-for="day in days" :key="day" :aria-pressed="selectedDay === day" :class="{ selected:selectedDay === day, 'has-event':history?.incidents.some(e=>dayKey(e.start)<=day&&dayKey(e.end || history!.end)>=day) }" @click="selectedDay = selectedDay === day ? '' : day"><span>{{ day.slice(5).replace('-', ' / ') }}</span><i></i></button></div>
    <SourceNotice v-if="history?.source.state === 'partial' || history?.source.state === 'error'" :source="history.source" />
    <div v-for="incident in incidents" :key="incident.id" class="historical-incident"><div class="incident-timeline-dot"></div><div><span class="incident-outcome" :class="incident.outcome">{{ incident.outcome === 'resolved' ? '观测恢复' : incident.outcome === 'unknown' ? '后续观测缺失' : '截至最后采样仍异常' }}</span><h3>{{ incident.title }}</h3><p>{{ time(incident.start) }} — {{ incident.end ? time(incident.end) : '最后有效采样' }}</p><p>事件开始时涉及 {{ incident.affectedBuildings }} / {{ incident.monitoredBuildings }} 栋。{{ incident.kind === 'loss' ? '任一探针、任一目标丢包率大于 0 的楼栋范围满足校区异常条件。' : '探针未上报达到 30 分钟的楼栋范围满足校区异常条件；超过 24 小时的节点不参与。' }}</p></div></div>
    <p v-if="history && !incidents.length" class="status-history-empty">当前范围没有校区级事件；缺失数据的时段不计为正常。</p>
    <p class="status-history-footnote">历史规则：至少 3 栋且占近期有监控楼栋的 60% 出现断网或丢包。15 分钟采样可能遗漏短时异常，时间边界为采样精度，跨页事件按本页采样展示；当前丢包率大于 0 即告警，超过 max(5%, P99 + 2 个百分点) 判为严重。探针 30 分钟未上报视为断网，超过 24 小时退出故障统计。</p>
  </section>
</template>
