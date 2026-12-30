import type { RoiResponse } from '../types'

export async function calcRoi(text: string): Promise<RoiResponse> {
  const response = await fetch('/api/roi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || '请求失败（HTTP ' + response.status + '）')
  return data as RoiResponse
}
