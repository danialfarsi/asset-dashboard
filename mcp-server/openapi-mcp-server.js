import {
  economicValuationTool,
  getEconomicValuation
} from './tools/economic-valuation.js';

import express from 'express';
import axios from 'axios';
import Ajv from 'ajv';

const app = express();

app.use(express.json({ limit: '256kb' }));

const PORT = 8001;
const API_ORIGIN = 'http://localhost:8000';
const OPENAPI_URL = `${API_ORIGIN}/api/schema/`;

const ajv = new Ajv({
  allErrors: true,
  strict: false,
});

const registry = new Map();

const validateEconomicValuation = ajv.compile(
  economicValuationTool.inputSchema
);


// Explicit read-only security policy
const ALLOWED_OPERATIONS = new Set([
  'auth_me_retrieve',
  'intangible_screened_assets_list',
  'intangible_screened_assets_retrieve',
  'intangible_assets_full_detail_retrieve',
  'intangible_valuation_asset_summary_retrieve',
  'intangible_dashboard_portfolio_retrieve',
]);

// Semantic metadata for Persian tool retrieval
const DESCRIPTIONS = {
  auth_me_retrieve:
    'مشاهده اطلاعات پروفایل کاربر واردشده',

  intangible_screened_assets_list:
    'دریافت لیست دارایی‌های نامشهود قابل دسترسی کاربر با صفحه‌بندی',

  intangible_screened_assets_retrieve:
    'دریافت جزئیات یک دارایی نامشهود با شناسه عددی',

  intangible_assets_full_detail_retrieve:
    'دریافت اطلاعات جامع یک دارایی نامشهود',

  intangible_valuation_asset_summary_retrieve:
    'دریافت خلاصه ارزش‌گذاری یک دارایی',

  intangible_dashboard_portfolio_retrieve:
    'مشاهده سبد دارایی‌های نامشهود',
};

async function loadRegistry() {
  const response = await axios.get(OPENAPI_URL, {
    headers: {
      Accept: 'application/json',
    },
    timeout: 30000,
  });

  const schema = response.data;

  let discovered = 0;

  for (const [path, methods] of Object.entries(schema.paths)) {
    for (const [method, operation] of Object.entries(methods)) {

      if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) {
        continue;
      }

      discovered++;

      const name = operation.operationId;

      if (method !== 'get') continue;
      if (!ALLOWED_OPERATIONS.has(name)) continue;

      const parameters = [
        ...(methods.parameters || []),
        ...(operation.parameters || []),
      ];

      // Unsupported parameter definitions are excluded.
      if (parameters.some(p =>
        p.$ref ||
        !['path', 'query'].includes(p.in) ||
        !p.schema ||
        p.schema.$ref ||
        !['integer', 'number', 'string', 'boolean'].includes(p.schema.type)
      )) {
        console.warn('[SKIPPED]', name);
        continue;
      }

      const properties = {};
      const required = [];

      for (const param of parameters) {
        properties[param.name] = {
          ...param.schema,
          description: param.description || param.name,
        };

        if (param.required || param.in === 'path') {
          required.push(param.name);
        }
      }

      const inputSchema = {
        type: 'object',
        properties,
        required,
        additionalProperties: false,
      };

      registry.set(name, {
        name,
        description:
          DESCRIPTIONS[name] ||
          operation.summary ||
          operation.description ||
          name,
        inputSchema,
        method,
        path,
        parameters,
        validate: ajv.compile(inputSchema),
      });
    }
  }

  
registry.set(
  economicValuationTool.name,
  {
    ...economicValuationTool,
    validate: validateEconomicValuation,
    composite: true,
  }
);

const assessmentTool = registry.get(
  'intangible_valuation_asset_summary_retrieve'
);

if (assessmentTool) {
  assessmentTool.description =
    'Qualitative asset assessment and questionnaire scores. ' +
    'ارزیابی کیفی و امتیازدهی دارایی. ' +
    'Not monetary or economic valuation.';
}

console.log('[OpenAPI] Discovered operations:', discovered);
  console.log('[Registry] Enabled tools:', registry.size);

  for (const tool of registry.values()) {
    console.log('  +', tool.name);
  }
}

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    tools: registry.size,
    mode: 'read-only',
  });
});

app.post('/mcp', async (req, res) => {
  const { method, params } = req.body || {};

  console.log('[MCP INCOMING]', {
    pid: process.pid,
    method,
    tool: params?.name ?? null,
  });


  try {
    if (method === 'tools/list') {
      return res.json({
        tools: Array.from(registry.values()).map(tool => ({
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema,
        })),
      });
    }

    if (method !== 'tools/call') {
      return res.status(400).json({
        error: 'Unknown method',
      });
    }

    const authorization = req.headers.authorization;

    if (!authorization?.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Authentication required',
      });
    }

    const name = params?.name;
    const args = params?.arguments || {};
    const tool = registry.get(name);

    if (!tool) {
      return res.status(403).json({
        error: 'Tool unavailable or forbidden',
      });
    }

    if (!tool.validate(args)) {
      return res.status(400).json({
        error: 'Invalid tool arguments',
        details: tool.validate.errors,
      });
    }

    
if (tool.composite === true) {
  console.log('[MCP] Executing composite:', tool.name);

  const result = await getEconomicValuation(
    args.asset_id,
    authorization,
    API_ORIGIN
  );

  return res.json({
    content: [{
      type: 'text',
      text: JSON.stringify(result),
    }],
  });
}

let path = tool.path;
    const query = {};

    for (const param of tool.parameters) {
      const value = args[param.name];

      if (value === undefined) continue;

      if (param.in === 'path') {
        if (
          param.schema.type === 'integer' &&
          (!Number.isSafeInteger(value) || value <= 0)
        ) {
          return res.status(400).json({
            error: 'Invalid identifier',
          });
        }

        path = path.replace(
          `{${param.name}}`,
          encodeURIComponent(String(value))
        );
      }

      if (param.in === 'query') {
        if (param.name === 'page' && value < 1) {
          return res.status(400).json({
            error: 'Invalid page number',
          });
        }

        query[param.name] = value;
      }
    }

    if (path.includes('{')) {
      return res.status(400).json({
        error: 'Missing path parameter',
      });
    }

    console.log('[MCP] Executing:', name);

    const started = Date.now();

    const response = await axios.get(
      `${API_ORIGIN}${path}`,
      {
        headers: {
          Authorization: authorization,
          Accept: 'application/json',
        },
        params: query,
        timeout: 15000,
        maxRedirects: 0,
        maxContentLength: 5 * 1024 * 1024,
      }
    );

    console.log(
      '[MCP] Completed:',
      name,
      `${Date.now() - started}ms`
    );

    return res.json({
      content: [
        {
          type: 'text',
          text: JSON.stringify(response.data),
        },
      ],
    });

  } catch (error) {
    const status = error.response?.status;

    console.error('[MCP ERROR DETAILS]', {
      name: error.name,
      message: error.message,
      code: error.code ?? null,
      status: status ?? null,
      endpoint: error.config?.url ?? null,
      stack: error.stack,
    });

    return res.status(
      [400, 401, 403, 404, 429].includes(status)
        ? status
        : 502
    ).json({
      error: 'Backend request failed',
    });
  }
});

async function start() {
  try {
    await loadRegistry();

    app.listen(PORT, '127.0.0.1', () => {
      console.log('');
      console.log('====================================');
      console.log(' META DYNAMIC MCP SERVER');
      console.log('====================================');
      console.log(` URL: http://localhost:${PORT}`);
      console.log(` Tools: ${registry.size}`);
      console.log(' Mode: READ ONLY');
      console.log('====================================');
    });

  } catch (error) {
    console.error('[Startup failed]', error.message);
    process.exit(1);
  }
}

start();
