import { describe, expect, it } from 'vitest';
import { McpServer, createTools } from '../src/index.js';

const CLEAN_HEADERS = {
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'content-security-policy': "default-src 'self'",
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=()',
};

function fakeFetch(headers: Headers, url = 'https://example.com/'): typeof fetch {
  return (async () => ({ status: 200, url, headers })) as unknown as typeof fetch;
}

function serverWith(fetchImpl?: typeof fetch): McpServer {
  return new McpServer({ name: 'auditkit-mcp', version: '0.1.0', tools: createTools(fetchImpl ? { fetchImpl } : {}) });
}

async function call(server: McpServer, name: string, args: Record<string, unknown>): Promise<{ text: string; isError: boolean }> {
  const response = await server.handleMessage({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name, arguments: args },
  });
  const result = response?.result as { content: { type: string; text: string }[]; isError: boolean };
  return { text: result.content[0]?.text ?? '', isError: result.isError };
}

describe('protocol', () => {
  it('answers initialize with server info', async () => {
    const response = await serverWith().handleMessage({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-06-18' },
    });
    const result = response?.result as { protocolVersion: string; serverInfo: { name: string; version: string } };
    expect(result.protocolVersion).toBe('2025-06-18');
    expect(result.serverInfo).toEqual({ name: 'auditkit-mcp', version: '0.1.0' });
  });

  it('lists the three audit tools', async () => {
    const response = await serverWith().handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    const tools = (response?.result as { tools: { name: string }[] }).tools.map((tool) => tool.name);
    expect(tools).toEqual(['check_headers', 'check_tokens', 'check_locales']);
  });

  it('returns parse errors for invalid lines', async () => {
    const line = await serverWith().handleLine('not json');
    expect(line).toContain('-32700');
  });
});

describe('check_headers', () => {
  it('reports a clean page', async () => {
    const headers = new Headers({ ...CLEAN_HEADERS, 'set-cookie': 'sid=1; Secure; HttpOnly; SameSite=Lax' });
    const output = await call(serverWith(fakeFetch(headers)), 'check_headers', { url: 'https://example.com/' });
    expect(output.isError).toBe(false);
    expect(output.text).toContain('https://example.com/ (200)');
    expect(output.text).toContain('ok, no findings');
  });

  it('reports missing headers and rejects missing arguments', async () => {
    const output = await call(serverWith(fakeFetch(new Headers())), 'check_headers', { url: 'https://example.com/' });
    expect(output.text).toContain('missing-hsts');
    expect(output.text).toContain('missing-csp');
    const invalid = await call(serverWith(), 'check_headers', {});
    expect(invalid.isError).toBe(true);
  });
});

describe('check_tokens', () => {
  it('passes clean tokens and contrast pairs', async () => {
    const tokensJson = JSON.stringify({
      color: {
        bg: { $type: 'color', $value: '#080d17' },
        text: { $type: 'color', $value: '#f8fafc' },
      },
    });
    const pairsJson = JSON.stringify([{ fg: 'color.text', bg: 'color.bg', min: 4.5 }]);
    const output = await call(serverWith(), 'check_tokens', { tokensJson, pairsJson });
    expect(output.isError).toBe(false);
    expect(output.text).toContain('tokencheck');
    expect(output.text).toContain('No findings.');
  });

  it('reports contrast failures', async () => {
    const tokensJson = JSON.stringify({ color: { bg: '#888888', text: '#777777' } });
    const pairsJson = JSON.stringify([{ fg: 'color.text', bg: 'color.bg', min: 4.5 }]);
    const output = await call(serverWith(), 'check_tokens', { tokensJson, pairsJson });
    expect(output.isError).toBe(false);
    expect(output.text).toContain('contrast-failure');
  });

  it('rejects invalid token JSON', async () => {
    const output = await call(serverWith(), 'check_tokens', { tokensJson: '{' });
    expect(output.isError).toBe(true);
    expect(output.text).toContain('Cannot parse tokensJson');
  });
});

describe('check_locales', () => {
  it('passes matching catalogs', async () => {
    const baseJson = JSON.stringify({ nav: { home: 'Home' } });
    const targets = [{ locale: 'fr', json: JSON.stringify({ nav: { home: 'Accueil' } }) }];
    const output = await call(serverWith(), 'check_locales', { baseJson, targets });
    expect(output.isError).toBe(false);
    expect(output.text).toContain('localecheck');
    expect(output.text).toContain('No findings.');
  });

  it('reports missing keys', async () => {
    const baseJson = JSON.stringify({ nav: { home: 'Home', signIn: 'Sign in' } });
    const targets = [{ locale: 'fr', json: JSON.stringify({ nav: { home: 'Accueil' } }) }];
    const output = await call(serverWith(), 'check_locales', { baseJson, targets });
    expect(output.text).toContain('missing-key');
    expect(output.text).toContain('signIn');
  });
});
