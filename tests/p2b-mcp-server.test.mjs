import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MCP_TOOLS, handleMcpRequest, sanitizePublicUrl } from '../mcp/worker.mjs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const MOCK_FEEDS = {
  'https://billyloops.com/assets/signal.json': {
    loop_number: 349,
    updated_at: '2026-12-28T16:00:00Z',
    category: 'AI Models',
    headline: 'Automating prompt updates while balancing costs and accuracy',
    builder_note: 'Useful for evaluating prompt tuning tradeoffs.',
    source_label: 'arXiv cs.AI',
    source_url: 'https://arxiv.org/abs/2612.00001',
  },
  'https://billyloops.com/assets/signal_history.json': {
    loops: [
      {
        loop_number: 348,
        updated_at: '2026-12-28T15:00:00Z',
        category: 'AI Agents',
        headline: 'Sandboxed MCP tool budgets',
        builder_note: 'Prevents runaway tool loops.',
        source_label: 'Example Research',
        source_url: 'https://github.com/leaked/repo',
      },
    ],
  },
  'https://billyloops.com/assets/pulse_24h.json': {
    updated_at: '2026-12-28T16:00:00Z',
    edition_theme: 'Agent guardrails and local inference',
    stories: [
      {
        rank: 1,
        category: 'AI Agents',
        impact_score: 84,
        headline: 'Deterministic MCP approval budgets for coding agents',
        what_happened: 'New runtime enforces per-tool ceilings.',
        why_it_matters: 'Cuts prompt-injection blast radius.',
        source_name: 'Engineering Blog',
        source_url: 'https://example.org/mcp-budgets',
        published_at: '2026-12-28T14:00:00Z',
      },
      {
        rank: 2,
        category: 'AI Industry',
        impact_score: 62,
        headline: 'Regional datacenter grid update',
        what_happened: 'Utility expands substation capacity.',
        why_it_matters: 'Longer lead times for training clusters.',
        source_name: 'Energy News',
        source_url: 'https://example.org/grid',
        published_at: '2026-12-28T12:00:00Z',
      },
    ],
  },
  'https://billyloops.com/assets/daily_loop.json': {
    date: '2026-12-28',
    loop_number: 339,
    news_cards: {
      big_story: {
        headline: 'Agent spending limits go mainstream',
        summary: 'Teams add strict budgets to autonomous workflows.',
        why_care: 'Reduces surprise bills and runaway loops.',
        reality_rating: 'Real Shift',
        source_url: 'https://example.org/budget-story',
      },
      try_today: { title: 'Test a budget prompt', starter_prompt: 'Cap actions at 3 steps.' },
      safety_watch: { quick_fix: 'Always require approval for external sends.' },
    },
    hype_vs_reality: { the_buzz: 'Fully autonomous ops', the_receipt: 'Works best with strict caps.' },
    jargon_terms: [{ term: 'MCP', plain_english: 'A standard way AI tools connect to data.' }],
  },
  'https://billyloops.com/assets/frontier_models.json': {
    edition_date: '2026-12-28',
    updated_at: '2026-12-28T00:32:48Z',
    models: [
      {
        lab: 'Example Lab',
        family: 'Example',
        flagship: 'Example-4',
        tier: 'closed',
        headline: 'Example Lab releases Example-4',
        summary: 'Improved reasoning reliability.',
        published_date: '2026-12-20',
        source_url: 'https://example.org/model-4',
      },
    ],
  },
};

const mockFetch = async (url) => {
  const data = MOCK_FEEDS[String(url)];
  if (!data) return new Response('Not found', { status: 404 });
  return new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
};

const mcpPost = (body) =>
  new Request('https://billyloops-mcp.billy-loops.workers.dev/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

test('MCP server supports initialize, tools/list, and GET discovery with CORS headers', async () => {
  const getRes = await handleMcpRequest(new Request('https://billyloops-mcp.billy-loops.workers.dev/mcp'), mockFetch);
  assert.equal(getRes.status, 200);
  assert.equal(getRes.headers.get('access-control-allow-origin'), '*');
  const info = await getRes.json();
  assert.equal(info.name, 'billy-loops');
  assert.equal(info.readOnly, true);
  assert.equal(info.tools.length, 4);

  const initRes = await handleMcpRequest(
    mcpPost({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } }),
    mockFetch
  );
  const initJson = await initRes.json();
  assert.equal(initJson.result.protocolVersion, '2025-03-26');
  assert.equal(initJson.result.serverInfo.name, 'billy-loops');

  const listRes = await handleMcpRequest(mcpPost({ jsonrpc: '2.0', id: 2, method: 'tools/list' }), mockFetch);
  const listJson = await listRes.json();
  assert.equal(listJson.result.tools.length, MCP_TOOLS.length);
});

test('MCP tools/call filters 24h pulse accurately and strips github URLs for OpSec', async () => {
  const pulseRes = await handleMcpRequest(
    mcpPost({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'get_24h_pulse', arguments: { preset: 'agents', query: 'mcp' } },
    }),
    mockFetch
  );
  const pulseJson = await pulseRes.json();
  assert.equal(pulseJson.result.isError, false);
  assert.equal(pulseJson.result.structuredContent.count, 1);
  assert.match(pulseJson.result.structuredContent.stories[0].headline, /MCP approval budgets/);

  const sigRes = await handleMcpRequest(
    mcpPost({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'get_latest_signal', arguments: { include_history: true, limit: 3 } },
    }),
    mockFetch
  );
  const sigJson = await sigRes.json();
  assert.equal(sigJson.result.structuredContent.loop_number, 349);
  assert.equal(sigJson.result.structuredContent.history[0].source_url, '');

  assert.equal(sanitizePublicUrl('https://github.com/org/repo'), '');
  assert.equal(sanitizePublicUrl('https://billyloops.github.io/test'), '');
  assert.equal(sanitizePublicUrl('javascript:alert(1)'), '');
  assert.equal(sanitizePublicUrl('https://arxiv.org/abs/2612.00001'), 'https://arxiv.org/abs/2612.00001');
});

test('/pulse/ and agent beacons advertise the read-only Billy Loops MCP endpoint', () => {
  const pulseHtml = read('pulse/index.html');
  const llms = read('llms.txt');
  const agent = JSON.parse(read('.well-known/agent.json'));
  const endpoint = 'https://billyloops-mcp.billy-loops.workers.dev/mcp';

  assert.ok(pulseHtml.includes(endpoint), 'pulse/index.html must include MCP endpoint');
  assert.match(pulseHtml, /id="copyMcpConfigBtn"/);
  assert.ok(llms.includes(endpoint), 'llms.txt must advertise MCP endpoint');
  assert.equal(agent.endpoints.mcp_server, endpoint);

  const manifest = JSON.parse(read('mcp/server.json'));
  assert.equal(manifest.name, 'com.billyloops/billy-loops');
  assert.equal(manifest.remotes[0].type, 'streamable-http');
  assert.equal(manifest.remotes[0].url, endpoint);
  assert.match(read('.well-known/mcp-registry-auth'), /^v=MCPv1; k=ed25519; p=[A-Za-z0-9+/=]+/);
});
