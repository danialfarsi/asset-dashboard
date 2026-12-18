import express from 'express';
import cors from 'cors';
import axios from 'axios';

const app = express();
app.use(cors());
app.use(express.json());

const API_BASE = 'http://localhost:8000/api';

// ابزارها
const TOOLS = [
  {
    name: 'get_assets',
    description: 'لیست دارایی‌های نامشهود را برمی‌گرداند',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'حداکثر تعداد' },
      },
    },
  },
  {
    name: 'get_asset_detail',
    description: 'جزئیات یک دارایی خاص',
    inputSchema: {
      type: 'object',
      properties: {
        asset_id: { type: 'number', description: 'شناسه دارایی' },
      },
      required: ['asset_id'],
    },
  },
];

// Endpoint اصلی MCP
app.post('/mcp', async (req, res) => {
  const { method, params } = req.body;
  const token = req.headers['authorization']?.replace('Bearer ', '');

  try {
    if (method === 'tools/list') {
      return res.json({ tools: TOOLS });
    }

    if (method === 'tools/call') {
      const { name, arguments: args } = params;

      if (name === 'get_assets') {
        const response = await axios.get(`${API_BASE}/intangible/screened-assets/`, {
          headers: { Authorization: `Bearer ${token}` },
          params: { limit: args?.limit || 10 },
        });
        return res.json({
          content: [{ type: 'text', text: JSON.stringify(response.data.results || response.data, null, 2) }],
        });
      }

      if (name === 'get_asset_detail') {
        const response = await axios.get(`${API_BASE}/intangible/screened-assets/${args.asset_id}/`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        return res.json({
          content: [{ type: 'text', text: JSON.stringify(response.data, null, 2) }],
        });
      }

      return res.status(404).json({ error: 'ابزار پیدا نشد' });
    }

    res.status(400).json({ error: 'متد ناشناخته' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(8001, () => {
  console.log('✅ MCP Server running on http://localhost:8001');
});
