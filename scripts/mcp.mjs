// MCP clients can launch this from any working directory.
import { fileURLToPath } from 'node:url'
import { tsImport } from 'tsx/esm/api'
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
await tsImport('../server/mcp.ts', import.meta.url)
