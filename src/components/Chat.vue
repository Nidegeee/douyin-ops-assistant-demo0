<script setup lang="ts">
import { ref, nextTick } from 'vue'
import { streamChat } from '../api/chat'
import { renderMarkdown } from '../utils/markdown'
import type { ChatMessage, Usage } from '../types'

const messages = ref<ChatMessage[]>([
  { role: 'system', content: '你是抖店运营助手，回答简洁，涉及金额和 ROI 时给出计算过程' },
])
const input = ref('')
const streaming = ref(false)
const usage = ref<Usage | null>(null)
const list = ref<HTMLElement | null>(null)

async function scrollBottom() {
  await nextTick()
  if (list.value) list.value.scrollTop = list.value.scrollHeight
}

async function send() {
  const content = input.value.trim()
  if (!content || streaming.value) return
  messages.value.push({ role: 'user', content })
  const context = [messages.value[0]!, ...messages.value.slice(1).slice(-8)]
  messages.value.push({ role: 'assistant', content: '' })
  const index = messages.value.length - 1
  input.value = ''
  streaming.value = true
  usage.value = null
  void scrollBottom()
  try {
    await streamChat(context, (delta) => {
      messages.value[index]!.content += delta
      void scrollBottom()
    }, (value) => { usage.value = value })
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    messages.value[index]!.content += '\n请求出错：' + detail
    void scrollBottom()
  } finally {
    streaming.value = false
  }
}
</script>

<template>
  <section class="chat">
    <header class="usage">
      本轮 Token
      <span v-if="usage">输入 {{ usage.prompt_tokens }} · 输出 {{ usage.completion_tokens }} · 合计 {{ usage.total_tokens }}</span>
      <span v-else>—</span>
    </header>
    <div ref="list" class="messages" aria-live="polite">
      <p v-if="messages.length === 1" class="empty">输入你的抖店运营问题，开始对话。</p>
      <template v-for="(message, index) in messages" :key="index">
        <div v-if="message.role !== 'system'" class="row" :class="message.role">
          <div v-if="message.role === 'assistant' && message.content" class="bubble markdown" v-html="renderMarkdown(message.content)"></div>
          <div v-else class="bubble">{{ message.content || (streaming ? '正在输入…' : '') }}</div>
        </div>
      </template>
    </div>
    <form class="composer" @submit.prevent="send">
      <textarea v-model="input" placeholder="输入你的运营问题…" aria-label="消息内容" rows="3" @keydown.enter.exact.prevent="send" />
      <button type="submit" :disabled="streaming || !input.trim()">{{ streaming ? '正在输入…' : '发送' }}</button>
    </form>
  </section>
</template>

<style scoped>
.chat { display: flex; flex-direction: column; height: min(75vh, 760px); min-height: 340px; background: white; border: 1px solid #e1e5ec; border-radius: 16px; overflow: hidden; }
.usage { padding: 14px 20px; border-bottom: 1px solid #e8ebf0; font-size: 13px; color: #475569; display: flex; gap: 12px; flex-wrap: wrap; }
.usage span { color: #64748b; }
.messages { flex: 1; overflow-y: auto; padding: 20px; }
.empty { text-align: center; color: #64748b; margin-top: 40px; }
.row { display: flex; margin: 12px 0; }
.user { justify-content: flex-end; }
.bubble { max-width: 80%; padding: 12px 16px; border-radius: 14px; white-space: pre-wrap; overflow-wrap: anywhere; background: #f0f3f7; color: #172033; line-height: 1.6; }
.user .bubble { background: #2563eb; color: white; }
.markdown { white-space: normal; min-width: 0; }
.markdown :deep(p) { margin: 0 0 .65em; }
.markdown :deep(ul), .markdown :deep(ol) { padding-left: 1.6em; margin: .5em 0; }
.markdown :deep(strong) { font-weight: 700; }
.markdown :deep(code) { background: #dce3ed; border-radius: 4px; padding: .1em .3em; }
.markdown :deep(pre) { background: #dce3ed; border-radius: 8px; padding: 12px; overflow-x: auto; max-width: 100%; }
.markdown :deep(pre code) { padding: 0; background: transparent; }
.markdown :deep(img) { max-width: 100%; }
.markdown :deep(:last-child) { margin-bottom: 0; }
.composer { border-top: 1px solid #e8ebf0; padding: 16px; display: flex; gap: 12px; align-items: flex-end; }
textarea { flex: 1; min-width: 0; resize: vertical; padding: 10px; border: 1px solid #cbd5e1; border-radius: 10px; font: inherit; }
button { border: 0; background: #2563eb; color: white; padding: 10px 18px; border-radius: 10px; cursor: pointer; white-space: nowrap; }
button:disabled { opacity: .55; cursor: not-allowed; }
</style>
