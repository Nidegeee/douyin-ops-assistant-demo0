import type { ChatMessage, Usage } from '../types'

export async function streamChat(
  messages: ChatMessage[],
  onDelta: (text: string) => void,
  onUsage: (usage: Usage) => void,
): Promise<void> {
  const response = await fetch('/api/chat-stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify({ messages }),
  })
  if (!response.ok) throw new Error('请求失败（HTTP ' + response.status + '）')
  if (!response.body) throw new Error('响应不包含流')

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let pending = ''

  function parseLine(line: string) {
    if (!line.startsWith('data:')) return
    const payload = JSON.parse(line.slice(5).trim()) as {
      content?: string; usage?: Usage; error?: string
    }
    if (payload.error !== undefined) throw new Error(payload.error)
    if (payload.content !== undefined) onDelta(payload.content)
    if (payload.usage !== undefined) onUsage(payload.usage)
  }

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      pending += decoder.decode(value, { stream: true })
      const lines = pending.split('\n')
      pending = lines.pop() ?? ''
      for (const line of lines) parseLine(line.replace(/\r$/, ''))
    }
    pending += decoder.decode()
    if (pending) parseLine(pending.replace(/\r$/, ''))
  } catch (error) {
    await reader.cancel().catch(() => {})
    throw error
  } finally {
    reader.releaseLock()
  }
}
