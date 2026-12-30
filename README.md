# 抖店运营助手 · Demo 0

一个把大模型接进真实电商运营场景的最小可用产品：运营用大白话报数，系统直接给结构化结果，不绕弯子。

![算保本 ROI 面板](docs/roi.png)

## 功能

- **流式聊天**：SSE 逐字输出，顶部实时显示本轮 token 用量；历史只带最近几轮，控制上下文成本
- **Markdown 渲染**：助手回复支持列表 / 加粗 / 表格，渲染前过 DOMPurify 防 XSS，用户消息保持纯文本
- **算保本 ROI 面板**：一句话输入（如「成本4.3，卖9.9，每单杂成本1.8」），后端用结构化提取 + 代码校验算出单笔毛利、毛利率、保本 ROI；缺参数明确提示缺哪项，不硬编结果
  - 验收例：毛利 ¥3.80、毛利率 38.38%、保本 ROI 2.61

![流式聊天与 Markdown 渲染](docs/chat.png)

## 技术栈

- 前端：Vue 3 + TypeScript + Vite（`/api` 代理到后端，避免跨域）
- 后端：Node.js + Express（3001 端口），API key 只从环境变量读取，不进前端、不进仓库
- 模型：DeepSeek API（流式接口）

## 设计取舍

- 长会话用「摘要 + 最近几轮」而不是硬截断：截断会丢掉关键结论，回答全是废话，用户一眼看不到结果
- 算账不交给模型自由发挥：模型只负责抽参数，计算和校验在代码里，缺参就拒绝出结果——模型按概率生成，算术不可靠；代码确定性计算，可审计
- 渲染与流式放前端，密钥与计算放后端：前端代码全公开，key 放前端等于公开；前端算的数用户可篡改，后端才是可信侧
- 模型返回内容是不可信输入：Markdown 渲染前必须过 DOMPurify 净化，防 XSS

## 本地运行

```bash
npm install

# 终端 1：后端（先设置自己的 DeepSeek API key）
export DEEPSEEK_API_KEY=你的key
npm run server        # http://localhost:3001

# 终端 2：前端
npm run dev           # http://localhost:5173
```

## 项目结构

```
src/
  api/          # chat.ts 流式请求与 SSE 解析、roi.ts ROI 接口
  components/   # Chat.vue 聊天组件、RoiPanel.vue ROI 面板
  utils/        # markdown.ts（marked + DOMPurify）
  types.ts      # ChatMessage / Usage / Roi 相关类型
server/
  server.mjs    # Express 后端：/api/chat、/api/chat-stream、/api/roi
```
