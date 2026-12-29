import { auditUrl, formatText as formatHeaderText } from '@logismikolabs/headerscheck';
import { checkBaseLocale, compareLocales, flattenLocale, formatText as formatLocaleText } from '@logismikolabs/localecheck';
import type { CheckSummary as LocaleSummary } from '@logismikolabs/localecheck';
import { sortFindings as sortLocaleFindings } from '@logismikolabs/localecheck';
import { loadTokens, runChecks, formatText as formatTokenText } from '@logismikolabs/tokencheck';
import type { ContrastPair } from '@logismikolabs/tokencheck';
import type { ToolDefinition, ToolResult } from './server.js';

export interface ToolOptions {
  /** Optional fetch implementation for the header check; defaults to global fetch. */
  fetchImpl?: typeof fetch;
}

function requireString(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Argument "${key}" must be a non-empty string`);
  }
  return value;
}

function optionalString(args: Record<string, unknown>, key: string): string | undefined {
  const value = args[key];
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

function parseJson(text: string, label: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Cannot parse ${label} as JSON: ${reason}`);
  }
}

function parsePairs(text: string): ContrastPair[] {
  const doc = parseJson(text, 'pairsJson');
  if (!Array.isArray(doc)) throw new Error('pairsJson must be a JSON array of {fg, bg} pairs');
  return doc.map((entry, index) => {
    if (typeof entry !== 'object' || entry === null) throw new Error(`Invalid pair at index ${index}`);
    const record = entry as Record<string, unknown>;
    if (typeof record.fg !== 'string' || typeof record.bg !== 'string') {
      throw new Error(`Pair ${index} needs string "fg" and "bg" token paths`);
    }
    const pair: ContrastPair = { fg: record.fg, bg: record.bg };
    if (typeof record.min === 'number') pair.min = record.min;
    if (typeof record.label === 'string') pair.label = record.label;
    return pair;
  });
}

interface LocaleTarget {
  locale: string;
  json: string;
}

function parseTargets(value: unknown): LocaleTarget[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error('Argument "targets" must be a non-empty array of {locale, json}');
  }
  return value.map((entry, index) => {
    if (typeof entry !== 'object' || entry === null) throw new Error(`Invalid target at index ${index}`);
    const record = entry as Record<string, unknown>;
    if (typeof record.locale !== 'string' || record.locale.trim() === '') {
      throw new Error(`Target ${index} needs a locale name`);
    }
    if (typeof record.json !== 'string') throw new Error(`Target ${index} needs a json string`);
    return { locale: record.locale, json: record.json };
  });
}

async function checkHeadersTool(args: Record<string, unknown>, options: ToolOptions): Promise<ToolResult> {
  const url = requireString(args, 'url');
  const result = await auditUrl(url, options.fetchImpl ? { fetchImpl: options.fetchImpl } : {});
  return { text: formatHeaderText([result]) };
}

async function checkTokensTool(args: Record<string, unknown>): Promise<ToolResult> {
  const tokensJson = requireString(args, 'tokensJson');
  const tokens = loadTokens(parseJson(tokensJson, 'tokensJson'), 'tokens.json');
  if (tokens.length === 0) throw new Error('tokensJson contains no tokens');
  const pairsJson = optionalString(args, 'pairsJson');
  const pairs = pairsJson ? parsePairs(pairsJson) : undefined;
  const css = optionalString(args, 'css');
  const result = runChecks({
    tokens,
    ...(pairs ? { pairs } : {}),
    ...(css ? { css: [css] } : {}),
  });
  return { text: formatTokenText(result) };
}

async function checkLocalesTool(args: Record<string, unknown>): Promise<ToolResult> {
  const baseLocale = optionalString(args, 'baseLocale') ?? 'en';
  const baseJson = requireString(args, 'baseJson');
  const base = flattenLocale(parseJson(baseJson, 'baseJson'));
  const targets = parseTargets(args.targets);
  const findings = [...checkBaseLocale(baseLocale, base)];
  const locales: string[] = [];
  for (const target of targets) {
    locales.push(target.locale);
    findings.push(...compareLocales(baseLocale, base, target.locale, flattenLocale(parseJson(target.json, `${target.locale} json`))));
  }
  const summary: LocaleSummary = {
    baseLocale,
    locales,
    keys: base.size,
    findings: sortLocaleFindings(findings),
  };
  return { text: formatLocaleText(summary) };
}

export function createTools(options: ToolOptions = {}): ToolDefinition[] {
  return [
    {
      name: 'check_headers',
      description:
        'Fetch a URL and audit HTTP security headers and cookie flags: HSTS, CSP, frame isolation, referrer and permissions policy, content-type sniffing, and Set-Cookie attributes.',
      inputSchema: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'http or https URL to audit' },
        },
        required: ['url'],
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
      handler: (args) => checkHeadersTool(args, options),
    },
    {
      name: 'check_tokens',
      description:
        'Validate a W3C Design Tokens or plain nested JSON token document: broken aliases, invalid colours, CSS custom property drift, and WCAG contrast pairs.',
      inputSchema: {
        type: 'object',
        properties: {
          tokensJson: { type: 'string', description: 'Token document as a JSON string' },
          pairsJson: { type: 'string', description: 'Optional JSON array of {fg, bg, min?, label?} contrast pairs' },
          css: { type: 'string', description: 'Optional stylesheet text to check custom property drift' },
        },
        required: ['tokensJson'],
      },
      annotations: { readOnlyHint: true },
      handler: checkTokensTool,
    },
    {
      name: 'check_locales',
      description:
        'Compare translation catalogs against a base locale: missing keys, empty values, placeholder mismatches, untranslated strings, and extra keys.',
      inputSchema: {
        type: 'object',
        properties: {
          baseLocale: { type: 'string', description: 'Base locale name, defaults to en' },
          baseJson: { type: 'string', description: 'Base catalog JSON string' },
          targets: {
            type: 'array',
            description: 'Target catalogs to compare',
            items: {
              type: 'object',
              properties: {
                locale: { type: 'string' },
                json: { type: 'string' },
              },
              required: ['locale', 'json'],
            },
          },
        },
        required: ['baseJson', 'targets'],
      },
      annotations: { readOnlyHint: true },
      handler: checkLocalesTool,
    },
  ];
}
