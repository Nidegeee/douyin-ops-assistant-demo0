export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface Usage {
  prompt_tokens: number
  completion_tokens: number
  total_tokens: number
}

export interface RoiParams {
  cost: number
  price: number
  otherCost: number
}

export interface RoiResult {
  margin: number
  marginRate: number
  breakEvenRoi: number
}

export type RoiResponse =
  | { ok: true; params: RoiParams; result: RoiResult; usage: Usage }
  | { ok: false; missing: (keyof RoiParams)[]; params: Partial<{ [K in keyof RoiParams]: number | null }> | null }
