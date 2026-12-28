# Billy Loops Read-Only MCP Server

A zero-dependency, zero-auth Streamable HTTP Model Context Protocol (MCP) Cloudflare Worker serving Billy Loops' hourly verified AI Signal, 24h Pulse, Daily Briefing, and Frontier Models feeds.

## Endpoint

`https://billyloops-mcp.billy-loops.workers.dev/mcp`

## Exposed Read-Only Tools

- `get_latest_signal` — Latest hourly Frontier Signal (`signal.json`) + optional loop history (`signal_history.json`)
- `get_24h_pulse` — Ranked 24-hour AI engineering & research stories (`pulse_24h.json`) with preset (`agents`, `mcp_tools`, `open_local`, `models_research`, `high_impact`) and keyword filters
- `get_daily_briefing` — Today's 90-second plain-English briefing (`daily_loop.json`), Hype vs. Reality receipt, jargon decoder, starter prompt, and safety watch
- `get_frontier_models` — Frontier Models snapshot (`frontier_models.json`) across major AI labs

## Client Config (Claude, Cursor, Antigravity)

```json
{
  "mcpServers": {
    "billy-loops": {
      "url": "https://billyloops-mcp.billy-loops.workers.dev/mcp"
    }
  }
}
```

## Local Verification

```bash
node --test tests/p2b-mcp-server.test.mjs
```
