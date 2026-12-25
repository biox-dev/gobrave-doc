#!/usr/bin/env node
/* eslint-disable no-console */
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {removePath: removePathSafe} = require('./lib/remove-safe');

const projectRoot = path.resolve(__dirname, '..');
const workflowsRoot = path.join(projectRoot, 'docs', 'workflows');
const scriptsRoot = path.join(projectRoot, 'docs', 'scripts');
const generatedScriptsRoot = path.join(projectRoot, 'src', 'generated-scripts');
const defaultLocale = 'en';

// Docusaurus i18n layout:
// - default locale (en) docs live in docs/
// - other locales live in i18n/<locale>/docusaurus-plugin-content-docs/current/
// Convention in workflow/script repositories:
// - README.md is the English (default) document
// - README.zh.md is the optional Chinese document (falls back to README.md)
const locales = [
  {
    locale: 'en',
    readmeFile: 'README.md',
    docsRoot: path.join(projectRoot, 'docs'),
  },
  {
    locale: 'zh-cn',
    readmeFile: 'README.zh.md',
    docsRoot: path.join(
      projectRoot,
      'i18n',
      'zh-cn',
      'docusaurus-plugin-content-docs',
      'current',
    ),
  },
].map((entry) => ({
  ...entry,
  generatedRoot: path.join(entry.docsRoot, 'workflows-gen'),
  generatedScriptsDocsRoot: path.join(entry.docsRoot, 'scripts-gen'),
  generatedScriptsRoot: path.join(generatedScriptsRoot, entry.locale),
}));

function getLocaleReadmePath(dir, locale) {
  const localizedPath = path.join(dir, locale.readmeFile);
  if (fs.existsSync(localizedPath)) {
    return {path: localizedPath, fallback: false};
  }
  if (locale.locale !== defaultLocale) {
    const fallbackPath = path.join(dir, 'README.md');
    if (fs.existsSync(fallbackPath)) {
      return {path: fallbackPath, fallback: true};
    }
  }
  return null;
}

function escapePlainMdx(text) {
  return text
    .replace(/<(https?:\/\/[^>\s]+)>/g, (match, url) => `\u0000${url}\u0001`)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/\{/g, '&#123;')
    .replace(/\}/g, '&#125;')
    .replace(/\u0000([^\u0001]+)\u0001/g, '<$1>');
}

function findClosingBackticks(text, from, count) {
  const ticks = '`'.repeat(count);
  let index = text.indexOf(ticks, from);
  while (index !== -1) {
    const before = text[index - 1];
    const after = text[index + count];
    if (before !== '`' && after !== '`') {
      return index;
    }
    index = text.indexOf(ticks, index + 1);
  }
  return -1;
}

function sanitizeMdxLine(line) {
  // GFM tables split cells on `|` even inside inline code spans, which would
  // break a span like `<analysis_name>|<geneset>` into stray `<...>` text that
  // MDX then reads as JSX. Escaping the pipe keeps the span intact.
  const isTableRow = /^\s*\|/.test(line);
  let result = '';
  let plain = '';
  let i = 0;
  while (i < line.length) {
    if (line[i] === '`') {
      let j = i;
      while (j < line.length && line[j] === '`') {
        j++;
      }
      const count = j - i;
      const close = findClosingBackticks(line, j, count);
      if (close !== -1) {
        result += escapePlainMdx(plain);
        plain = '';
        const span = line.slice(i, close + count);
        result += isTableRow ? span.replace(/(?<!\\)\|/g, '\\|') : span;
        i = close + count;
        continue;
      }
    }
    plain += line[i];
    i++;
  }
  return result + escapePlainMdx(plain);
}

// Script READMEs are plain GitHub markdown and may contain characters (e.g.
// "<1%", "{...}") that MDX treats as JSX. Write an MDX-safe copy so the docs
// can import and render them.
function sanitizeMarkdownForMdx(markdown) {
  const output = [];
  let fence = null;
  for (const line of markdown.split(/\r?\n/)) {
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (fence) {
        if (marker[0] === fence[0] && marker.length >= fence.length) {
          fence = null;
        }
      } else {
        fence = marker;
      }
      output.push(line);
      continue;
    }
    output.push(fence ? line : sanitizeMdxLine(line));
  }
  return output.join('\n');
}

function getFirstHeading(markdown) {
  let inFence = false;
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) {
      continue;
    }
    const match = line.match(/^\s*#\s+(.+?)\s*#*\s*$/);
    if (match) {
      return match[1].trim();
    }
  }
  return null;
}

function escapeYamlValue(value) {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function getSidebarLabel(heading, fallback) {
  if (!heading) {
    return fallback;
  }
  const short = heading.split('：')[0].trim();
  return short || heading;
}

function normalizeInlineText(text) {
  return text.replace(/\s+/g, ' ').trim();
}

function escapeMdxText(text) {
  return normalizeInlineText(text)
    .replace(/\\/g, '\\\\')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\{/g, '&#123;')
    .replace(/\}/g, '&#125;');
}

function escapeMarkdownCell(text) {
  return escapeMdxText(text).replace(/\|/g, '\\|');
}

function escapeMarkdownLinkText(text) {
  return escapeMdxText(text).replace(/[[\]]/g, '\\$&');
}

function getFirstParagraph(markdown) {
  let fence = null;
  const lines = [];
  for (const line of markdown.split(/\r?\n/)) {
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      if (fence) {
        if (fenceMatch[1][0] === fence[0] && fenceMatch[1].length >= fence.length) {
          fence = null;
        }
      } else {
        fence = fenceMatch[1];
      }
      continue;
    }
    if (fence) {
      continue;
    }
    const trimmed = line.trim();
    if (
      !trimmed ||
      trimmed.startsWith('#') ||
      trimmed.startsWith('|') ||
      trimmed.startsWith('- ') ||
      trimmed.startsWith('* ') ||
      trimmed.startsWith('>')
    ) {
      if (lines.length > 0) {
        break;
      }
      continue;
    }
    lines.push(trimmed);
  }
  return lines.length > 0 ? normalizeInlineText(lines.join(' ')) : '';
}

function getWorkflowDescription(workflowDir, fallbackMarkdown) {
  const workflowJsonPath = path.join(workflowDir, 'workflow.json');
  if (fs.existsSync(workflowJsonPath)) {
    try {
      const data = JSON.parse(fs.readFileSync(workflowJsonPath, 'utf8'));
      const description = data?.workflow?.description ?? data?.description;
      if (typeof description === 'string' && description.trim()) {
        return normalizeInlineText(description);
      }
    } catch {
      // Ignore invalid workflow.json and fall back to README content.
    }
  }
  return getFirstParagraph(fallbackMarkdown);
}

function getScriptDescription(scriptDir, fallbackMarkdown) {
  const scriptJsonPath = path.join(scriptDir, 'script.json');
  if (fs.existsSync(scriptJsonPath)) {
    try {
      const data = JSON.parse(fs.readFileSync(scriptJsonPath, 'utf8'));
      const description = data?.script?.description ?? data?.description;
      if (typeof description === 'string' && description.trim()) {
        return normalizeInlineText(description);
      }
    } catch {
      // Ignore invalid script.json and fall back to README content.
    }
  }
  return getFirstParagraph(fallbackMarkdown);
}

/** Resolve the container image name (image_name) declared in script.json. */
function getScriptImageName(scriptDir) {
  const scriptJsonPath = path.join(scriptDir, 'script.json');
  if (!fs.existsSync(scriptJsonPath)) {
    return null;
  }
  try {
    const data = JSON.parse(fs.readFileSync(scriptJsonPath, 'utf8'));
    const templateId = data?.script?.container_template_id;
    const definitions = Array.isArray(data?.container_template_definitions)
      ? data.container_template_definitions
      : [];
    const matched =
      definitions.find(
        (item) =>
          String(item?.id ?? item?.spec_id ?? '') === String(templateId ?? ''),
      ) || definitions[0];
    const imageName = matched?.image_name;
    if (typeof imageName === 'string' && imageName.trim()) {
      return imageName.trim();
    }
  } catch {
    // Ignore invalid script.json.
  }
  return null;
}

const SCRIPT_TYPE_EXTENSIONS = {
  r: ['R', 'r'],
  python: ['py'],
  py: ['py'],
  shell: ['sh', 'bash'],
  bash: ['sh', 'bash'],
  sh: ['sh', 'bash'],
};

const SCRIPT_EXT_LANGUAGES = {
  r: 'r',
  py: 'python',
  sh: 'bash',
  bash: 'bash',
};

function getScriptType(scriptDir) {
  const scriptJsonPath = path.join(scriptDir, 'script.json');
  if (!fs.existsSync(scriptJsonPath)) {
    return null;
  }
  try {
    const data = JSON.parse(fs.readFileSync(scriptJsonPath, 'utf8'));
    const type = data?.script?.script_type ?? data?.script_type;
    return typeof type === 'string' && type.trim() ? type.trim() : null;
  } catch {
    return null;
  }
}

/**
 * Locate the main script file (main.R / main.py / main.sh) in a script
 * directory. Prefers the main.<ext> name derived from script_type in
 * script.json, then falls back to scanning the directory.
 */
function getScriptSource(scriptDir) {
  if (!fs.existsSync(scriptDir)) {
    return null;
  }

  const candidates = [];
  const scriptType = getScriptType(scriptDir);
  if (scriptType) {
    const key = scriptType.toLowerCase();
    const extensions = SCRIPT_TYPE_EXTENSIONS[key] || [key];
    for (const ext of extensions) {
      candidates.push(`main.${ext}`);
    }
  }

  let entries = [];
  try {
    entries = fs
      .readdirSync(scriptDir, {withFileTypes: true})
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name);
  } catch {
    entries = [];
  }

  for (const name of entries) {
    if (/^main\.[^.]+$/i.test(name)) {
      candidates.push(name);
    }
  }
  const scriptFiles = entries.filter((name) =>
    Object.prototype.hasOwnProperty.call(
      SCRIPT_EXT_LANGUAGES,
      path.extname(name).slice(1).toLowerCase(),
    ),
  );
  if (scriptFiles.length === 1) {
    candidates.push(scriptFiles[0]);
  }

  const seen = new Set();
  for (const name of candidates) {
    if (seen.has(name)) {
      continue;
    }
    seen.add(name);
    const ext = path.extname(name).slice(1).toLowerCase();
    const language = SCRIPT_EXT_LANGUAGES[ext];
    if (!language) {
      continue;
    }
    const filePath = path.join(scriptDir, name);
    if (!fs.existsSync(filePath)) {
      continue;
    }
    try {
      return {
        filename: name,
        language,
        content: fs.readFileSync(filePath, 'utf8'),
      };
    } catch {
      // Ignore unreadable script files.
    }
  }
  return null;
}

function getWorkflowScriptMeta(workflowDir) {
  const workflowJsonPath = path.join(workflowDir, 'workflow.json');
  if (!fs.existsSync(workflowJsonPath)) {
    return {};
  }
  try {
    const data = JSON.parse(fs.readFileSync(workflowJsonPath, 'utf8'));
    const scripts = Array.isArray(data?.scripts) ? data.scripts : [];
    const meta = {};
    for (const script of scripts) {
      const componentId = script?.component_id;
      if (!componentId) {
        continue;
      }
      meta[componentId] = {
        name: script.name || '',
        script_type: script.script_type || '',
      };
    }
    return meta;
  } catch {
    return {};
  }
}

function writeWorkflowIndex(locale, entries) {
  const isZh = locale.locale === 'zh-cn';
  const labels = isZh
    ? {title: '流程仓库', workflow: '流程', description: '说明', empty: '暂无流程'}
    : {title: 'Workflows', workflow: 'Workflow', description: 'Description', empty: 'No workflows yet'};
  const rows = entries.length > 0
    ? entries
        .map(
          ({id, title, description}) =>
            `| [${escapeMarkdownLinkText(title)}](../workflows-gen/${id}.mdx) | ${escapeMarkdownCell(
              description || '—',
            )} |`,
        )
        .join('\n')
    : `| — | ${labels.empty} |`;

  const content = `---
title: ${labels.title}
sidebar_label: ${labels.title}
slug: /workflows
sidebar_position: 1
---

{/* Auto-generated by scripts/generate-workflow-docs.js. Do not edit. */}

# ${labels.title}

| ${labels.workflow} | ${labels.description} |
| --- | --- |
${rows}
`;

  const indexPath = path.join(locale.docsRoot, 'workflows', 'index.md');
  fs.mkdirSync(path.dirname(indexPath), {recursive: true});
  fs.writeFileSync(indexPath, content, 'utf8');
  console.log(
    `[workflows] generated ${path.relative(projectRoot, indexPath)}`,
  );
}

function writeScriptIndex(locale, entries) {
  const isZh = locale.locale === 'zh-cn';
  const labels = isZh
    ? {title: '脚本仓库', script: '脚本', description: '说明', empty: '暂无脚本'}
    : {title: 'Scripts', script: 'Script', description: 'Description', empty: 'No scripts yet'};
  const rows = entries.length > 0
    ? entries
        .map(
          ({id, title, description}) =>
            `| [${escapeMarkdownLinkText(title)}](../scripts-gen/${id}.mdx) | ${escapeMarkdownCell(
              description || '—',
            )} |`,
        )
        .join('\n')
    : `| — | ${labels.empty} |`;

  const content = `---
title: ${labels.title}
sidebar_label: ${labels.title}
slug: /scripts
sidebar_position: 1
---

{/* Auto-generated by scripts/generate-workflow-docs.js. Do not edit. */}

# ${labels.title}

| ${labels.script} | ${labels.description} |
| --- | --- |
${rows}
`;

  const indexPath = path.join(locale.docsRoot, 'scripts', 'index.md');
  fs.mkdirSync(path.dirname(indexPath), {recursive: true});
  fs.writeFileSync(indexPath, content, 'utf8');
  console.log(
    `[scripts] generated ${path.relative(projectRoot, indexPath)}`,
  );
}

function parseGitSubmodules() {
  const gitmodulesPath = path.join(projectRoot, '.gitmodules');
  const submodules = new Map();
  if (!fs.existsSync(gitmodulesPath)) {
    return submodules;
  }
  let currentPath = null;
  for (const line of fs.readFileSync(gitmodulesPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*(path|url)\s*=\s*(.+?)\s*$/);
    if (!match) {
      continue;
    }
    if (match[1] === 'path') {
      currentPath = match[2];
    } else if (match[1] === 'url' && currentPath) {
      submodules.set(currentPath, match[2]);
      currentPath = null;
    }
  }
  return submodules;
}

function getDefaultBranch(repoDir) {
  if (!fs.existsSync(repoDir)) {
    return 'main';
  }
  const run = (args) => {
    try {
      return execFileSync('git', ['-C', repoDir, ...args], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
    } catch {
      return '';
    }
  };
  const originHead = run([
    'symbolic-ref',
    '--short',
    'refs/remotes/origin/HEAD',
  ]);
  if (originHead) {
    return originHead.replace(/^origin\//, '') || 'main';
  }
  const head = run(['rev-parse', '--abbrev-ref', 'HEAD']);
  if (head && head !== 'HEAD') {
    return head;
  }
  return 'main';
}

function generate() {
  if (!fs.existsSync(workflowsRoot)) {
    return;
  }

  const workflowIds = fs
    .readdirSync(workflowsRoot, {withFileTypes: true})
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .filter((id) => fs.existsSync(path.join(workflowsRoot, id, 'README.md')))
    .sort();

  for (const locale of locales) {
    fs.mkdirSync(locale.generatedRoot, {recursive: true});
    const expectedFiles = new Set(workflowIds.map((id) => `${id}.mdx`));
    for (const existing of fs.readdirSync(locale.generatedRoot, {
      withFileTypes: true,
    })) {
      if (existing.isDirectory()) {
        if (!workflowIds.includes(existing.name)) {
          removePathSafe(path.join(locale.generatedRoot, existing.name));
        }
        continue;
      }
      if (
        existing.name.endsWith('.mdx') &&
        !expectedFiles.has(existing.name)
      ) {
        removePathSafe(path.join(locale.generatedRoot, existing.name));
      }
    }
  }

  const submodules = parseGitSubmodules();

  // Clear per-locale subdirectories instead of the whole root: keeps the
  // window small and avoids removing entries that are not generated here.
  fs.mkdirSync(generatedScriptsRoot, {recursive: true});
  for (const entry of fs.readdirSync(generatedScriptsRoot, {
    withFileTypes: true,
  })) {
    if (entry.isDirectory() && locales.some((l) => l.locale === entry.name)) {
      removePathSafe(path.join(generatedScriptsRoot, entry.name));
    }
  }

  const workflowIndexEntries = new Map(
    locales.map((locale) => [locale.locale, []]),
  );

  for (const id of workflowIds) {
    const workflowDir = path.join(workflowsRoot, id);
    const dagDefinitionPath = path.join(workflowDir, 'dag_definition.json');
    const hasDagDefinition = fs.existsSync(dagDefinitionPath);
    const githubUrl = submodules
      .get(`docs/workflows/${id}`)
      ?.replace(/\.git$/, '');
    const defaultBranch = githubUrl ? getDefaultBranch(workflowDir) : 'main';

    // Collect README.md files of every script under script/<scriptId>/.
    const scriptRoot = path.join(workflowDir, 'script');
    const scriptIds = fs.existsSync(scriptRoot)
      ? fs
          .readdirSync(scriptRoot, {withFileTypes: true})
          .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
          .map((entry) => entry.name)
          .filter((scriptId) =>
            fs.existsSync(path.join(scriptRoot, scriptId, 'README.md')),
          )
          .sort()
      : [];

    const scriptMeta = getWorkflowScriptMeta(workflowDir);
    for (const scriptId of scriptIds) {
      if (!scriptMeta[scriptId]) {
        scriptMeta[scriptId] = {};
      }
      scriptMeta[scriptId].href = `/workflows/${id}/script/${scriptId}`;
    }

    for (const locale of locales) {
      const readme = getLocaleReadmePath(workflowDir, locale);
      if (!readme) {
        continue;
      }
      const readmeContent = fs.readFileSync(readme.path, 'utf8');
      const readmeImport = `@site/docs/workflows/${id}/${path.basename(
        readme.path,
      )}`;

      // Convention: README.md is English (default); README.zh.md is Chinese.
      const title = getFirstHeading(readmeContent) || id;
      const description = getWorkflowDescription(workflowDir, readmeContent);
      workflowIndexEntries.get(locale.locale).push({id, title, description});

      const imports = [`import Readme from '${readmeImport}';`];
      if (hasDagDefinition) {
        imports.push(
          `import dagDefinition from '@site/docs/workflows/${id}/dag_definition.json';`,
        );
      }
      imports.push(`import WorkflowDoc from '@site/src/components/WorkflowDoc';`);

      const scriptDocDir = path.join(locale.generatedRoot, id);
      removePathSafe(scriptDocDir);

      const localeScriptIds = scriptIds.filter((scriptId) =>
        getLocaleReadmePath(path.join(scriptRoot, scriptId), locale),
      );
      for (const scriptId of localeScriptIds) {
        const scriptReadme = getLocaleReadmePath(
          path.join(scriptRoot, scriptId),
          locale,
        );
        const readmeContent = fs.readFileSync(scriptReadme.path, 'utf8');
        const scriptTitle = getFirstHeading(readmeContent) || scriptId;
        const scriptLabel = getSidebarLabel(scriptTitle, scriptId);

        const generatedScriptDir = path.join(
          locale.generatedScriptsRoot,
          id,
        );
        fs.mkdirSync(generatedScriptDir, {recursive: true});
        fs.writeFileSync(
          path.join(generatedScriptDir, `${scriptId}.mdx`),
          sanitizeMarkdownForMdx(readmeContent),
          'utf8',
        );

        // Standalone doc page so the script README shows as a sidebar item
        // nested under the workflow.
        fs.mkdirSync(scriptDocDir, {recursive: true});
        const scriptGithubUrl = githubUrl
          ? `${githubUrl}/tree/${defaultBranch}/script/${scriptId}`
          : undefined;
        const scriptIOSchemaPath = path.join(
          scriptRoot,
          scriptId,
          'io_schema.json',
        );
        const hasScriptIOSchema = fs.existsSync(scriptIOSchemaPath);
        const scriptImageName = getScriptImageName(
          path.join(scriptRoot, scriptId),
        );
        const scriptSource = getScriptSource(path.join(scriptRoot, scriptId));
        if (scriptSource) {
          fs.writeFileSync(
            path.join(generatedScriptDir, `${scriptId}.script.json`),
            JSON.stringify(scriptSource),
            'utf8',
          );
        }
        const scriptImports = [
          `import ScriptReadme from '@site/src/generated-scripts/${locale.locale}/${id}/${scriptId}.mdx';`,
          `import ScriptDoc from '@site/src/components/ScriptDoc';`,
        ];
        if (hasDagDefinition) {
          scriptImports.push(
            `import dagDefinition from '@site/docs/workflows/${id}/dag_definition.json';`,
          );
        }
        if (hasScriptIOSchema) {
          scriptImports.push(
            `import ioSchema from '@site/docs/workflows/${id}/script/${scriptId}/io_schema.json';`,
          );
        }
        if (scriptSource) {
          scriptImports.push(
            `import scriptSource from '@site/src/generated-scripts/${locale.locale}/${id}/${scriptId}.script.json';`,
          );
        }
        const scriptDocProps = ['readme={ScriptReadme}'];
        if (scriptGithubUrl) {
          scriptDocProps.push(
            `githubUrl={${JSON.stringify(scriptGithubUrl)}}`,
          );
        }
        if (scriptImageName) {
          scriptDocProps.push(
            `containerImage={${JSON.stringify(scriptImageName)}}`,
          );
        }
        if (hasScriptIOSchema) {
          scriptDocProps.push('ioSchema={ioSchema}');
        }
        if (scriptSource) {
          scriptDocProps.push('scriptSource={scriptSource}');
        }
        if (hasDagDefinition) {
          scriptDocProps.push(
            'dag={dagDefinition}',
            `scripts={${JSON.stringify(scriptMeta)}}`,
            `activeScriptId=${JSON.stringify(scriptId)}`,
          );
        }
        const scriptDoc = `---
title: "${escapeYamlValue(scriptTitle)}"
sidebar_label: "${escapeYamlValue(scriptLabel)}"
hide_title: true
slug: /workflows/${id}/script/${scriptId}
---

${scriptImports.join('\n')}

<ScriptDoc ${scriptDocProps.join(' ')} />
`;
        fs.writeFileSync(
          path.join(scriptDocDir, `${scriptId}.mdx`),
          scriptDoc,
          'utf8',
        );
      }

      const dagProps = [];
      if (hasDagDefinition) {
        dagProps.push('dag={dagDefinition}');
        if (Object.keys(scriptMeta).length > 0) {
          dagProps.push(`scripts={${JSON.stringify(scriptMeta)}}`);
        }
      }

      const usage = `<WorkflowDoc readme={Readme}${
        githubUrl ? ` githubUrl={${JSON.stringify(githubUrl)}}` : ''
      }${dagProps.length > 0 ? ` ${dagProps.join(' ')}` : ''} />`;

      const mdx = `---
title: "${escapeYamlValue(title)}"
sidebar_label: "${escapeYamlValue(title)}"
hide_title: true
slug: /workflows/${id}
---

${imports.join('\n')}

${usage}
`;

      const outputPath = path.join(locale.generatedRoot, `${id}.mdx`);
      fs.writeFileSync(outputPath, mdx, 'utf8');
      console.log(
        `[workflows] generated ${path.relative(projectRoot, outputPath)} (README: ${path.relative(
          projectRoot,
          readme.path,
        )}${readme.fallback ? ' [fallback]' : ''})`,
      );
    }
  }

  for (const locale of locales) {
    writeWorkflowIndex(locale, workflowIndexEntries.get(locale.locale));
  }

  generateScripts(submodules);
}

function generateScripts(submodules) {
  const scriptIds = fs.existsSync(scriptsRoot)
    ? fs
        .readdirSync(scriptsRoot, {withFileTypes: true})
        .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
        .map((entry) => entry.name)
        .filter((id) => fs.existsSync(path.join(scriptsRoot, id, 'README.md')))
        .sort()
    : [];

  for (const locale of locales) {
    fs.mkdirSync(locale.generatedScriptsDocsRoot, {recursive: true});
    const expectedFiles = new Set(scriptIds.map((id) => `${id}.mdx`));
    for (const existing of fs.readdirSync(locale.generatedScriptsDocsRoot, {
      withFileTypes: true,
    })) {
      if (existing.isDirectory() && !scriptIds.includes(existing.name)) {
        removePathSafe(path.join(locale.generatedScriptsDocsRoot, existing.name));
        continue;
      }
      if (existing.name.endsWith('.mdx') && !expectedFiles.has(existing.name)) {
        removePathSafe(path.join(locale.generatedScriptsDocsRoot, existing.name));
      }
    }
  }

  const scriptIndexEntries = new Map(
    locales.map((locale) => [locale.locale, []]),
  );

  for (const id of scriptIds) {
    const scriptDir = path.join(scriptsRoot, id);
    const githubUrl = submodules
      .get(`docs/scripts/${id}`)
      ?.replace(/\.git$/, '');
    const defaultBranch = githubUrl ? getDefaultBranch(scriptDir) : 'main';

    for (const locale of locales) {
      const readme = getLocaleReadmePath(scriptDir, locale);
      if (!readme) {
        continue;
      }
      const readmeContent = fs.readFileSync(readme.path, 'utf8');
      const title = getFirstHeading(readmeContent) || id;
      const sidebarLabel = getSidebarLabel(title, id);
      const description = getScriptDescription(scriptDir, readmeContent);
      scriptIndexEntries.get(locale.locale).push({id, title, description});

      const sanitizedDir = path.join(
        locale.generatedScriptsRoot,
        'scripts',
      );
      fs.mkdirSync(sanitizedDir, {recursive: true});
      fs.writeFileSync(
        path.join(sanitizedDir, `${id}.mdx`),
        sanitizeMarkdownForMdx(readmeContent),
        'utf8',
      );

      const ioSchemaPath = path.join(scriptDir, 'io_schema.json');
      const hasIOSchema = fs.existsSync(ioSchemaPath);
      const imageName = getScriptImageName(scriptDir);
      const scriptSource = getScriptSource(scriptDir);
      const imports = [
        `import ScriptReadme from '@site/src/generated-scripts/${locale.locale}/scripts/${id}.mdx';`,
        `import ScriptDoc from '@site/src/components/ScriptDoc';`,
      ];
      if (hasIOSchema) {
        imports.push(
          `import ioSchema from '@site/docs/scripts/${id}/io_schema.json';`,
        );
      }
      if (scriptSource) {
        fs.writeFileSync(
          path.join(sanitizedDir, `${id}.script.json`),
          JSON.stringify(scriptSource),
          'utf8',
        );
        imports.push(
          `import scriptSource from '@site/src/generated-scripts/${locale.locale}/scripts/${id}.script.json';`,
        );
      }
      const usage = `<ScriptDoc readme={ScriptReadme}${
        githubUrl ? ` githubUrl={${JSON.stringify(githubUrl)}}` : ''
      }${hasIOSchema ? ' ioSchema={ioSchema}' : ''}${
        imageName
          ? ` containerImage={${JSON.stringify(imageName)}}`
          : ''
      }${scriptSource ? ' scriptSource={scriptSource}' : ''} />`;
      const mdx = `---
title: "${escapeYamlValue(title)}"
sidebar_label: "${escapeYamlValue(sidebarLabel)}"
hide_title: true
slug: /scripts/${id}
---

${imports.join('\n')}

${usage}
`;

      const outputPath = path.join(locale.generatedScriptsDocsRoot, `${id}.mdx`);
      fs.writeFileSync(outputPath, mdx, 'utf8');
      console.log(
        `[scripts] generated ${path.relative(projectRoot, outputPath)} (README: ${path.relative(
          projectRoot,
          readme.path,
        )}${readme.fallback ? ' [fallback]' : ''})`,
      );
    }
  }

  for (const locale of locales) {
    writeScriptIndex(locale, scriptIndexEntries.get(locale.locale));
  }
}

generate();
