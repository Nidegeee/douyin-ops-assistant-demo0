<script setup lang="ts">
import { ref } from 'vue'
import { calcRoi } from '../api/roi'
import type { RoiParams, RoiResponse } from '../types'

const text = ref('')
const loading = ref(false)
const response = ref<RoiResponse | null>(null)
const error = ref('')
const labels: Record<keyof RoiParams, string> = {
  cost: '成本', price: '售价', otherCost: '杂成本',
}

async function calculate() {
  if (!text.value.trim() || loading.value) return
  loading.value = true
  error.value = ''
  response.value = null
  try {
    response.value = await calcRoi(text.value.trim())
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section class="panel">
    <h2>算保本 ROI</h2>
    <form @submit.prevent="calculate">
      <input v-model="text" aria-label="报数文本" placeholder="一句话报数，如：成本4.3，卖9.9，每单杂成本1.8" />
      <button :disabled="loading || !text.trim()">{{ loading ? '计算中…' : '计算' }}</button>
    </form>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-else-if="response && !response.ok" class="error" role="alert">
      缺少参数：{{ response.missing.map(field => labels[field]).join('、') }}
    </p>
    <div v-else-if="response?.ok" class="results" aria-live="polite">
      <div><span>单笔毛利</span><strong>¥{{ response.result.margin.toFixed(2) }}</strong></div>
      <div><span>毛利率</span><strong>{{ response.result.marginRate.toFixed(2) }}%</strong></div>
      <div><span>保本 ROI</span><strong>{{ response.result.breakEvenRoi.toFixed(2) }}</strong></div>
    </div>
  </section>
</template>

<style scoped>
.panel { background: white; border: 1px solid #e1e5ec; border-radius: 16px; padding: 20px; margin-bottom: 20px; }
h2 { font-size: 18px; margin: 0 0 14px; }
form { display: flex; gap: 10px; }
input { flex: 1; min-width: 0; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px; font: inherit; }
button { background: #2563eb; color: white; border: 0; border-radius: 10px; padding: 10px 18px; cursor: pointer; white-space: nowrap; }
button:disabled { opacity: .55; cursor: not-allowed; }
.error { color: #b42318; margin-bottom: 0; }
.results { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 10px; margin-top: 16px; }
.results div { background: #f0f5ff; border-radius: 10px; padding: 12px; }
span, strong { display: block; }
span { color: #475569; font-size: 13px; }
strong { color: #1d4ed8; font-size: 24px; overflow-wrap: anywhere; }
</style>
