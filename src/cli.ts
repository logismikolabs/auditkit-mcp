#!/usr/bin/env node
import { createTools } from './tools.js';
import { McpServer, startStdioServer } from './server.js';

const VERSION = '0.1.0';

const server = new McpServer({
  name: 'auditkit-mcp',
  version: VERSION,
  tools: createTools(),
});

startStdioServer(server);
