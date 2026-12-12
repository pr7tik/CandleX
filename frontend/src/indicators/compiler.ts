import type { IndicatorLanguage } from '@candlex/shared';

export interface IndicatorCompilerAdapter {
  readonly language: IndicatorLanguage;
  compile(source: string): Promise<string>;
}

const DISALLOWED_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\bimportScripts\b/, reason: 'importScripts is blocked in the indicator sandbox' },
  { pattern: /\bimport\s*\(/, reason: 'Dynamic import() is blocked in the indicator sandbox' },
  { pattern: /\brequire\s*\(/, reason: 'require() is blocked in the indicator sandbox' },
  { pattern: /\beval\b/, reason: 'eval is blocked in the indicator sandbox' },
  { pattern: /\bnew\s+Function\b|\bFunction\s*\(/, reason: 'Function() constructor is blocked in the indicator sandbox' },
  { pattern: /\bfetch\s*\(/, reason: 'Network fetch() is blocked in the indicator sandbox' },
  { pattern: /\bXMLHttpRequest\b/, reason: 'XMLHttpRequest is blocked in the indicator sandbox' },
  { pattern: /\bWebSocket\b/, reason: 'WebSocket is blocked in the indicator sandbox' },
  { pattern: /\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b/, reason: 'Browser storage is blocked in the indicator sandbox' },
  { pattern: /\bdocument\b|\bwindow\b/, reason: 'DOM access is blocked in the indicator sandbox' },
];

const compiledCache = new Map<string, string>();
let tsModulePromise: Promise<typeof import('typescript')> | null = null;

async function getTypeScriptCompiler(): Promise<typeof import('typescript')> {
  if (!tsModulePromise) {
    tsModulePromise = import('typescript');
  }
  return tsModulePromise;
}

export function assertSafeIndicatorSource(source: string): void {
  if (!source.trim()) {
    throw new Error('Indicator code cannot be empty.');
  }
  for (const rule of DISALLOWED_PATTERNS) {
    if (rule.pattern.test(source)) {
      throw new Error(rule.reason);
    }
  }
}

class TypeScriptIndicatorCompiler implements IndicatorCompilerAdapter {
  readonly language: IndicatorLanguage = 'typescript';

  async compile(source: string): Promise<string> {
    assertSafeIndicatorSource(source);

    const ts = await getTypeScriptCompiler();
    const result = ts.transpileModule(source, {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        strict: false,
        removeComments: false,
      },
      reportDiagnostics: true,
    });

    const errors = (result.diagnostics ?? []).filter(
      (d) => d.category === ts.DiagnosticCategory.Error,
    );
    if (errors.length > 0) {
      const first = errors[0];
      const msg = ts.flattenDiagnosticMessageText(first.messageText, '\n');
      if (first.file && first.start !== undefined) {
        const pos = first.file.getLineAndCharacterOfPosition(first.start);
        throw new Error(`Line ${pos.line + 1}, Col ${pos.character + 1}: ${msg}`);
      }
      throw new Error(msg);
    }

    return result.outputText;
  }
}

class JavaScriptIndicatorCompiler implements IndicatorCompilerAdapter {
  readonly language: IndicatorLanguage = 'javascript';

  async compile(source: string): Promise<string> {
    assertSafeIndicatorSource(source);
    return source;
  }
}

/**
 * Compiler registry keeping an extensible boundary so a Pine Script compatibility
 * transpiler could plug in cleanly in the future without altering the sandbox runtime.
 */
const COMPILERS: Record<IndicatorLanguage, IndicatorCompilerAdapter> = {
  typescript: new TypeScriptIndicatorCompiler(),
  javascript: new JavaScriptIndicatorCompiler(),
};

export async function compileIndicatorCode(
  language: IndicatorLanguage,
  source: string,
): Promise<string> {
  const cacheKey = `${language}:${source}`;
  const cached = compiledCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  const compiler = COMPILERS[language];
  const output = await compiler.compile(source);

  if (compiledCache.size >= 100) {
    const oldest = compiledCache.keys().next().value;
    if (oldest !== undefined) compiledCache.delete(oldest);
  }
  compiledCache.set(cacheKey, output);
  return output;
}
