import { createOpenAI } from '@ai-sdk/openai';
import {
  streamText,
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
} from 'ai';
import axios from 'axios';
import Ajv from 'ajv';

export const runtime = 'nodejs';

const MODEL = 'partai/dorna-llama3:8b-instruct-q4_0';

const OLLAMA = 'http://localhost:11434';
const MCP = 'http://127.0.0.1:8001/mcp';
const API = 'http://localhost:8000/api';

const ollama = createOpenAI({
  baseURL: `${OLLAMA}/v1`,
  apiKey: 'ollama',
});

const ajv = new Ajv({
  strict: false,
  allErrors: true,
});

const SYSTEM = `
تو دستیار هوشمند پلتفرم متا هستی.
متا سامانه مدیریت، شناسایی، ارزش‌گذاری،
حفاظت، توسعه و دوقلوی دیجیتال دارایی‌های نامشهود است.
متا ارتباطی با شرکت فیسبوک ندارد.
به فارسی روان، دقیق و مختصر پاسخ بده.
اطلاعات واقعی کاربران را حدس نزن.
`;

function reply(text: string) {
  const stream = createUIMessageStream({
    execute: ({ writer }) => {
      writer.write({
        type: 'text-start',
        id: 'response',
      });

      writer.write({
        type: 'text-delta',
        id: 'response',
        delta: text,
      });

      writer.write({
        type: 'text-end',
        id: 'response',
      });
    },
  });

  return createUIMessageStreamResponse({ stream });
}


function replyData(kind: string, data: unknown) {
  const stream = createUIMessageStream({
    execute: ({ writer }) => {
      writer.write({
        type: 'data-meta',
        data: {
          kind,
          payload: data,
        },
      });
    },
  });

  return createUIMessageStreamResponse({ stream });
}

export async function POST(req: Request) {
  const started = Date.now();
  let stage = 'request_received';

  console.log('[META TRACE]', stage);

  try {
    const { messages } = await req.json();

    if (!Array.isArray(messages)) {
      return reply('درخواست نامعتبر است.');
    }

    const authorization = req.headers.get('authorization');

    if (!authorization?.startsWith('Bearer ')) {
      return reply('لطفاً ابتدا وارد حساب کاربری شوید.');
    }

    const headers = {
      Authorization: authorization,
    };

    stage = 'django_auth';
    console.log('[META TRACE]', stage);

    // Validate user session
    await axios.get(`${API}/auth/me/`, {
      headers,
      timeout: 10000,
    });

    const lastMessage = [...messages]
      .reverse()
      .find((m: any) => m.role === 'user');

    const question = lastMessage?.parts
      ?.filter((p: any) => p.type === 'text')
      .map((p: any) => p.text)
      .join(' ') || '';

    if (!question.trim()) {
      return reply('لطفاً درخواست خود را وارد کنید.');
    }

    console.log('[META] Authenticated request');

    // Fast path for simple greetings
    const normalized = question.trim()
      .replace(/[!؟?.،]/g, '')
      .trim();

    if (['سلام', 'درود', 'سلام علیکم'].includes(normalized)) {
      return reply(
        'سلام! من دستیار هوشمند متا هستم. ' +
        'چطور می‌توانم در مدیریت دارایی‌های نامشهود به شما کمک کنم؟'
      );
    }

    stage = 'mcp_discovery';
    console.log('[META TRACE]', stage);

    // Dynamic tool discovery
    const discovery = await axios.post(
      MCP,
      { method: 'tools/list' },
      { headers, timeout: 5000 }
    );

    const tools = discovery.data.tools;

    if (!Array.isArray(tools)) {
      return reply('دریافت ابزارهای متا ناموفق بود.');
    }

    console.log(
      '[META] Available tools:',
      tools.length
    );

    const routerPrompt = `
You are a tool router for META,
an intangible asset management platform.

Available tools:
${JSON.stringify(tools)}

Select the appropriate tool for the user request.

IMPORTANT DOMAIN RULES:

For qualitative assessment, questionnaire results,
dimension scores, or weighted scores, use:
intangible_valuation_asset_summary_retrieve.

For economic valuation, monetary value, financial value,
ارزش اقتصادی، مبلغ ارزش‌گذاری، ارزش ریالی، ارزش مالی,
use:
get_asset_economic_valuation.

Never confuse assessment scores with monetary valuation.
Preserve the exact asset identifier provided by the user.
Never replace it with another identifier.

Use null for general conversation.

For asset lists, select the screened assets list tool.
Use page 1 by default.
For asset details, use the numeric ID only when known.
Never invent IDs.
If the required ID is missing, return a clarification.

Return only JSON:

{
  "tool": null,
  "arguments": {},
  "clarification": null
}
`;

    stage = 'ollama_routing';
    console.log('[META TRACE]', stage);

    const routing = await axios.post(
      `${OLLAMA}/api/chat`,
      {
        model: MODEL,
        stream: false,
        format: 'json',
        keep_alive: '30m',
        options: {
          temperature: 0,
          num_predict: 128,
          num_ctx: 4096,
        },
        messages: [
          {
            role: 'system',
            content: routerPrompt,
          },
          {
            role: 'user',
            content: question,
          },
        ],
      },
      {
        timeout: 300000,
        signal: req.signal,
      }
    );

    let decision;

    try {
      decision = JSON.parse(
        routing.data.message.content
      );
    } catch {
      return reply('تشخیص درخواست ناموفق بود. لطفاً دوباره تلاش کنید.');
    }

    if (!decision || typeof decision !== 'object') {
      return reply('پاسخ مسیریاب نامعتبر بود.');
    }

    console.log('[ROUTER] Selected:', decision.tool);

    if (decision.clarification) {
      return reply('لطفاً شناسه عددی دارایی موردنظر را مشخص کنید.');
    }

    // Tool execution
    if (decision.tool !== null) {
      const tool = tools.find(
        (t: any) => t.name === decision.tool
      );

      if (!tool) {
        return reply('ابزار انتخاب‌شده در دسترس نیست.');
      }

      stage = 'tool_validation';

      const args = decision.arguments || {};

      console.log('[META TRACE]', {
        stage,
        tool: tool.name,
      });
      const validate = ajv.compile(tool.inputSchema);

      if (!validate(args)) {
        return reply('پارامترهای درخواست معتبر نیستند.');
      }

      stage = 'mcp_execution';

      console.log('[META TRACE]', {
        stage,
        tool: tool.name,
      });

      const result = await axios.post(
        MCP,
        {
          method: 'tools/call',
          params: {
            name: tool.name,
            arguments: args,
          },
        },
        {
          headers,
          timeout: 90000,
          signal: req.signal,
        }
      );

      const content = result.data.content?.find(
        (item: any) => item.type === 'text'
      );

      if (!content) {
        return reply('اطلاعاتی از ابزار دریافت نشد.');
      }

      stage = 'response_parsing';

      console.log('[META TRACE]', stage);

      const data = JSON.parse(content.text);

      console.log(
        '[MCP] Completed:',
        tool.name,
        Date.now() - started,
        'ms'
      );

      // No second LLM inference
      return replyData(tool.name, data);
    }

    // General conversation
    const result = streamText({
      model: ollama.chat(MODEL),
      messages: await convertToModelMessages(messages),
      system: SYSTEM + `
      در این درخواست هیچ ابزار داده‌ای اجرا نشده است.
      ادعای مشاهده اطلاعات حساب کاربر نکن.
      `,
      temperature: 0.2,
      maxOutputTokens: 128,
      abortSignal: req.signal,
    });

    return result.toUIMessageStreamResponse({
      onError: () => 'خطا در تولید پاسخ',
    });

  } catch (error: any) {
    const status = error.response?.status;

    console.error('[META ERROR]', {
      stage,
      status: status ?? null,
      code: error.code ?? null,
      name: error.name ?? null,
      endpoint: error.config?.url ?? null,
      method: error.config?.method ?? null,
      elapsed_ms: Date.now() - started,
    });

    if (status === 401) {
      return reply('نشست کاربری منقضی شده است. دوباره وارد شوید.');
    }

    if (status === 403) {
      return reply('شما مجوز دسترسی به این اطلاعات را ندارید.');
    }

    if (status === 404) {
      return reply('اطلاعات موردنظر یافت نشد.');
    }

    return reply('ارتباط با سرویس‌های متا ناموفق بود.');
  }
}
