import { registerHooks } from 'node:module'

// Match the bundler's extensionless TypeScript imports in the Node test runner,
// and declare sources as ES modules so Node does not re-parse them with a warning.
const typed = result =>
  result.url.endsWith('.ts') && !result.format ? { ...result, format: 'module-typescript' } : result
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return typed(nextResolve(specifier, context))
    } catch (error) {
      if (error.code !== 'ERR_MODULE_NOT_FOUND' || !specifier.startsWith('.')) throw error
      return typed(nextResolve(specifier + '.ts', context))
    }
  }
})
