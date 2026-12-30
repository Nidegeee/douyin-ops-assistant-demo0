// server-express.mjs —— 同一个聊天后端，用 Express 重写一遍，和原生版对照看框架到底省了什么
// 业务逻辑（调 DeepSeek、解析 SSE 碎片）和原生版一字不差，变的只有"外壳"：
// 路由不用再手写 if 判断、请求体不用自己攒字符串、返回 JSON 不用手写状态行
import express from "express";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json()); // 一行搞定请求体解析——原生版要自己写 readBody 攒字符串再 JSON.parse

async function askDeepSeek(messages) {
  const res = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({ model: "deepseek-chat", messages }),
  });
  const data = await res.json();
  if (!data.choices) {
    throw new Error("DeepSeek 返回错误 " + res.status + ": " + JSON.stringify(data));
  }
  return data;
}

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.post("/api/chat", async (req, res) => {
  try {
    const data = await askDeepSeek(req.body.messages);
    res.json({ content: data.choices[0].message.content, usage: data.usage });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
});

app.post("/api/chat-stream", async (req, res) => {
  let upstream;
  try {
    upstream = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: req.body.messages,
        stream: true,
        stream_options: { include_usage: true },
      }),
    });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
    return;
  }
  if (!upstream.ok) {
    const data = await upstream.json().catch(() => ({}));
    res.status(upstream.status).json({ error: "DeepSeek 返回错误 " + upstream.status + ": " + JSON.stringify(data) });
    return;
  }
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, idx).trim();
        buffer = buffer.slice(idx + 1);
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const json = JSON.parse(payload);
          const delta = json.choices?.[0]?.delta?.content;
          if (delta) res.write("data: " + JSON.stringify({ content: delta }) + "\n\n");
          if (json.usage) res.write("data: " + JSON.stringify({ usage: json.usage }) + "\n\n");
        } catch {}
      }
    }
  } catch (e) {
    res.write("data: " + JSON.stringify({ error: String(e.message || e) }) + "\n\n");
  }
  res.end();
});

app.listen(3001, () => {
  console.log("Express 版已启动：http://localhost:3001");
});

const roiFields = ["cost", "price", "otherCost"];
const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const roundTwo = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

async function extractRoi(text, retry = false) {
  const response = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: "deepseek-chat",
      response_format: { type: "json_object" },
      temperature: 0,
      messages: [
        {
          role: "system",
          content: '从用户文本提取单笔成本 cost、售价 price、每单杂成本 otherCost。只输出 JSON，例如 {"cost":4.3,"price":9.9,"otherCost":1.8}。未提供的字段填 null，不要编造，不要计算。' +
            (retry ? "上次提取结果无效，请仔细检查原文并按指定字段输出 JSON。" : ""),
        },
        { role: "user", content: text },
      ],
    }),
  });
  const data = await response.json();
  if (!response.ok || !data.choices) throw new Error("DeepSeek 返回错误 " + response.status);
  let params;
  try {
    const parsed = JSON.parse(data.choices[0].message.content);
    params = Object.fromEntries(roiFields.map((field) => [field, isNumber(parsed?.[field]) ? parsed[field] : null]));
  } catch {
    params = { cost: null, price: null, otherCost: null };
  }
  return { params, usage: data.usage };
}

function calculateRoi({ cost, price, otherCost }) {
  const margin = price - cost - otherCost;
  if (price === 0 || margin === 0) return null;
  return {
    margin: roundTwo(margin),
    marginRate: roundTwo(margin / price * 100),
    breakEvenRoi: roundTwo(price / margin),
  };
}

app.post("/api/roi", async (req, res) => {
  if (typeof req.body?.text !== "string" || !req.body.text.trim()) {
    res.status(400).json({ error: "请输入报数文本" });
    return;
  }
  try {
    let extracted = await extractRoi(req.body.text);
    if (!isNumber(extracted.params.cost) && !isNumber(extracted.params.price)) {
      extracted = await extractRoi(req.body.text, true);
      if (!isNumber(extracted.params.cost) && !isNumber(extracted.params.price)) {
        res.json({ ok: false, missing: [...roiFields], params: null });
        return;
      }
    }
    const { params, usage } = extracted;
    const missing = roiFields.filter((field) => !isNumber(params[field]));
    if (missing.length) {
      res.json({ ok: false, missing, params });
      return;
    }
    const result = calculateRoi(params);
    if (!result) {
      res.status(422).json({ error: "售价或单笔毛利为零，无法计算保本 ROI 或毛利率" });
      return;
    }
    res.json({ ok: true, params, result, usage });
  } catch (error) {
    res.status(500).json({ error: String(error.message || error) });
  }
});
