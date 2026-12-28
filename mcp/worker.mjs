// Billy Loops Read-Only Streamable HTTP MCP Server (Cloudflare Worker).
// Zero auth, zero PII, zero database writes: serves edge-cached read-only JSON feeds
// from https://billyloops.com/assets/*.json over JSON-RPC 2.0 MCP (2025-03-26).

const SITE_ORIGIN = 'https://billyloops.com';
const PROTOCOL_VERSION = '2025-03-26';
const SERVER_INFO = Object.freeze({
  name: 'billy-loops',
  version: '1.0.0',
  websiteUrl: 'https://billyloops.com/pulse/',
});

const CORS_HEADERS = Object.freeze({
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, MCP-Protocol-Version',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
});

export function sanitizePublicUrl(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return '';
  try {
    const u = new URL(trimmed);
    const host = u.hostname.toLowerCase();
    if (u.protocol !== 'https:' || u.username || u.password) return '';
    if (
      host === 'github.com' ||
      host.endsWith('.github.com') ||
      host === 'github.io' ||
      host.endsWith('.github.io') ||
      host === 'githubusercontent.com' ||
      host.endsWith('.githubusercontent.com')
    ) {
      return '';
    }
    return u.href;
  } catch {
    return '';
  }
}

const PRESET_MATCHERS = Object.freeze({
  all: () => true,
  agents: (story, hay) =>
    story.category === 'AI Agents' || /\b(agents?|agentic|autonomous|human-in-the-loop|workflow|guardrails?)\b/i.test(hay),
  mcp_tools: (story, hay) =>
    story.category === 'AI Tools' || /\b(mcp|tools?|tooling|cli|sdk|database|vector|api|ide|open-source)\b/i.test(hay),
  open_local: (_story, hay) =>
    /\b(open[- ]weights?|open[- ]source|local|on[- ]device|embedded|int8|fp4|quantiz\w*|offline|privacy)\b/i.test(hay),
  models_research: (story) =>
    story.category === 'AI Models' || story.category === 'AI Research' || story.category === 'Open Models',
  high_impact: (story) => Number(story.impact_score) >= 75,
});

export const MCP_TOOLS = Object.freeze([
  {
    name: 'get_latest_signal',
    description:
      'Fetch the latest Billy Loops hourly autonomous AI Frontier Signal (arXiv/Hugging Face/engineering watch) and optional recent loop history.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        include_history: {
          type: 'boolean',
          description: 'Include recent autonomous signal loops from signal_history.json (default false).',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          description: 'Maximum number of historical loops to include when include_history is true (default 5).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_24h_pulse',
    description:
      'Search and filter Billy Loops 24-hour AI engineering & research Pulse stories by builder preset (agents, mcp_tools, open_local, models_research, high_impact) or keyword.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        preset: {
          type: 'string',
          enum: ['all', 'agents', 'mcp_tools', 'open_local', 'models_research', 'high_impact'],
          description: 'Builder topic preset filter (default "all").',
        },
        query: {
          type: 'string',
          maxLength: 120,
          description: 'Optional case-insensitive keyword filter across headlines, summaries, and sources.',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          description: 'Maximum stories to return (default 8).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_daily_briefing',
    description:
      'Fetch today’s 90-second plain-English Billy Loops AI Daily Briefing, Hype vs. Reality receipt, jargon decoder, starter prompt, and safety habit.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        depth: {
          type: 'string',
          enum: ['curious', 'power', 'builder'],
          description: 'Optional depth lens for headline/summary framing (default "builder").',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_frontier_models',
    description:
      'Fetch today’s Billy Loops Frontier Models snapshot comparing major AI labs with plain-English release notes and verification dates.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
]);

async function fetchFeed(path, fetcher) {
  const url = `${SITE_ORIGIN}/assets/${path}`;
  const opts = {
    headers: { Accept: 'application/json' },
    cf: { cacheTtl: 180, cacheEverything: true },
  };
  const res = fetcher ? await fetcher(url, opts) : await fetch(url, opts);
  if (!res.ok) throw new Error(`Upstream feed ${path} returned HTTP ${res.status}`);
  return res.json();
}

function clampInt(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

export async function runTool(name, args = {}, fetcher = null) {
  if (name === 'get_latest_signal') {
    const signal = await fetchFeed('signal.json', fetcher);
    const out = {
      loop_number: signal.loop_number ?? null,
      updated_at: signal.updated_at || '',
      category: signal.category || '',
      headline: signal.headline || '',
      builder_note: signal.builder_note || '',
      source_label: signal.source_label || '',
      source_url: sanitizePublicUrl(signal.source_url),
      hub_url: `${SITE_ORIGIN}/pulse/`,
    };
    if (args?.include_history) {
      const limit = clampInt(args.limit, 1, 20, 5);
      const history = await fetchFeed('signal_history.json', fetcher);
      const rows = Array.isArray(history?.loops) ? history.loops : Array.isArray(history) ? history : [];
      out.history = rows.slice(0, limit).map((item) => ({
        loop_number: item.loop_number ?? null,
        updated_at: item.updated_at || '',
        category: item.category || '',
        headline: item.headline || '',
        builder_note: item.builder_note || '',
        source_label: item.source_label || '',
        source_url: sanitizePublicUrl(item.source_url),
      }));
    }
    return out;
  }

  if (name === 'get_24h_pulse') {
    const pulse = await fetchFeed('pulse_24h.json', fetcher);
    const preset = Object.hasOwn(PRESET_MATCHERS, args?.preset) ? args.preset : 'all';
    const query = typeof args?.query === 'string' ? args.query.trim().toLowerCase().slice(0, 120) : '';
    const limit = clampInt(args?.limit, 1, 20, 8);
    const matcher = PRESET_MATCHERS[preset];

    const stories = (Array.isArray(pulse?.stories) ? pulse.stories : [])
      .filter((s) => {
        const hay = [s.headline, s.what_happened, s.why_it_matters, s.category, s.source_name]
          .filter((v) => typeof v === 'string')
          .join(' ');
        if (!matcher(s, hay)) return false;
        if (query && !hay.toLowerCase().includes(query)) return false;
        return true;
      })
      .slice(0, limit)
      .map((s) => ({
        rank: s.rank ?? null,
        category: s.category || '',
        impact_score: s.impact_score ?? null,
        headline: s.headline || '',
        what_happened: s.what_happened || '',
        why_it_matters: s.why_it_matters || '',
        source_name: s.source_name || '',
        source_url: sanitizePublicUrl(s.source_url),
        published_at: s.published_at || '',
      }));

    return {
      updated_at: pulse?.updated_at || '',
      edition_theme: pulse?.edition_theme || '',
      preset,
      query: query || null,
      count: stories.length,
      stories,
      hub_url: `${SITE_ORIGIN}/pulse/`,
    };
  }

  if (name === 'get_daily_briefing') {
    const daily = await fetchFeed('daily_loop.json', fetcher);
    const depth = ['curious', 'power', 'builder'].includes(args?.depth) ? args.depth : 'builder';
    const story = daily?.news_cards?.big_story || {};
    const layer = daily?.depth_layers?.[depth] || null;
    return {
      date: daily?.date || '',
      loop_number: daily?.loop_number ?? null,
      depth,
      headline: layer?.headline || story.headline || '',
      summary: layer?.summary || story.summary || '',
      why_care: layer?.why_care || story.why_care || '',
      reality_rating: story.reality_rating || null,
      limits: story.limits || '',
      source_url: sanitizePublicUrl(story.source_url),
      hype_vs_reality: daily?.hype_vs_reality || null,
      jargon_terms: Array.isArray(daily?.jargon_terms) ? daily.jargon_terms.slice(0, 4) : [],
      try_today: daily?.news_cards?.try_today || null,
      safety_watch: daily?.news_cards?.safety_watch || null,
      briefing_url: `${SITE_ORIGIN}/briefing/`,
    };
  }

  if (name === 'get_frontier_models') {
    const data = await fetchFeed('frontier_models.json', fetcher);
    const rows = Array.isArray(data?.models) ? data.models : Array.isArray(data?.labs) ? data.labs : [];
    return {
      edition_date: data?.edition_date || data?.updated_at || '',
      updated_at: data?.updated_at || '',
      count: rows.length,
      labs: rows.map((lab) => ({
        lab: lab.lab || lab.name || '',
        family: lab.family || '',
        flagship: lab.flagship || lab.flagship_model || lab.model || '',
        tier: lab.tier || '',
        status: lab.status || '',
        headline: lab.headline || '',
        summary: lab.summary || lab.plain_english || '',
        why_it_matters: lab.why_it_matters || '',
        verified_receipt: lab.verified_receipt || '',
        published_date: lab.published_date || lab.release_date || '',
        source_url: sanitizePublicUrl(lab.source_url),
      })),
      hub_url: `${SITE_ORIGIN}/pulse/`,
    };
  }

  throw Object.assign(new Error(`Unknown tool: ${name}`), { code: -32602 });
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function rpcResult(id, result) {
  return jsonResponse({ jsonrpc: '2.0', id, result });
}

function rpcError(id, code, message, status = 200) {
  return jsonResponse({ jsonrpc: '2.0', id: id ?? null, error: { code, message } }, status);
}

export async function handleMcpRequest(request, fetcher = null) {
  const url = new URL(request.url);
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/mcp' || url.pathname === '/health')) {
    return jsonResponse({
      name: SERVER_INFO.name,
      version: SERVER_INFO.version,
      protocolVersion: PROTOCOL_VERSION,
      transport: 'streamable-http',
      endpoint: '/mcp',
      readOnly: true,
      authRequired: false,
      tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
      docs: 'https://billyloops.com/pulse/#agent-feeds',
    });
  }

  if (url.pathname !== '/mcp' && url.pathname !== '/') {
    return jsonResponse({ error: 'Not found. Use POST /mcp for MCP JSON-RPC.' }, 404);
  }

  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed. Use POST /mcp.' }, 405);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return rpcError(null, -32700, 'Parse error: invalid JSON body.', 400);
  }

  if (!body || typeof body !== 'object' || Array.isArray(body) || body.jsonrpc !== '2.0' || typeof body.method !== 'string') {
    return rpcError(body?.id ?? null, -32600, 'Invalid JSON-RPC 2.0 request.', 400);
  }

  const { id, method, params } = body;

  // Notifications have no id and expect 202 Accepted with no body.
  if (id === undefined || id === null) {
    if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
      return new Response(null, { status: 202, headers: CORS_HEADERS });
    }
    return new Response(null, { status: 202, headers: CORS_HEADERS });
  }

  if (method === 'initialize') {
    const requestedVersion = typeof params?.protocolVersion === 'string' ? params.protocolVersion : PROTOCOL_VERSION;
    return rpcResult(id, {
      protocolVersion: requestedVersion === '2024-11-05' ? '2024-11-05' : PROTOCOL_VERSION,
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER_INFO,
      instructions:
        'Read-only Billy Loops AI signal & daily briefing MCP server. Use get_24h_pulse for ranked engineering news, get_latest_signal for the latest hourly arXiv/HF watch, get_daily_briefing for the 90s plain-English briefing, and get_frontier_models for major lab snapshots.',
    });
  }

  if (method === 'ping') {
    return rpcResult(id, {});
  }

  if (method === 'tools/list') {
    return rpcResult(id, { tools: MCP_TOOLS });
  }

  if (method === 'tools/call') {
    const toolName = params?.name;
    const toolArgs = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};
    if (typeof toolName !== 'string' || !MCP_TOOLS.some((t) => t.name === toolName)) {
      return rpcError(id, -32602, `Unknown tool: ${String(toolName)}`);
    }
    try {
      const payload = await runTool(toolName, toolArgs, fetcher);
      return rpcResult(id, {
        content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        structuredContent: payload,
        isError: false,
      });
    } catch (err) {
      return rpcResult(id, {
        content: [{ type: 'text', text: `Error fetching Billy Loops feed: ${err?.message || 'upstream unavailable'}` }],
        isError: true,
      });
    }
  }

  return rpcError(id, -32601, `Method not found: ${method}`);
}

export default {
  fetch(request) {
    return handleMcpRequest(request);
  },
};
