#!/usr/bin/env node
/* eslint-disable no-console */
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

const projectRoot = path.resolve(__dirname, '..');
const workflowsRoot = path.join(projectRoot, 'docs', 'workflows');
const generatedRoot = path.join(projectRoot, 'docs', 'workflows-gen');
const generatedScriptsRoot = path.join(projectRoot, 'src', 'generated-scripts');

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
        result += line.slice(i, close + count);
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

function writeWorkflowIndex(entries) {
  const rows = entries.length > 0
    ? entries
        .map(
          ({id, title, description}) =>
            `| [${escapeMarkdownLinkText(title)}](/workflows/${id}) | ${escapeMarkdownCell(
              description || '—',
            )} |`,
        )
        .join('\n')
    : '| — | 暂无流程 |';

  const content = `---
title: 流程仓库
sidebar_label: 流程仓库
slug: /workflows
sidebar_position: 1
---

{/* Auto-generated by scripts/generate-workflow-docs.js. Do not edit. */}

# 流程仓库

| 流程 | 说明 |
| --- | --- |
${rows}
`;

  fs.writeFileSync(path.join(workflowsRoot, 'index.md'), content, 'utf8');
  console.log('[workflows] generated docs/workflows/index.md');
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

  fs.mkdirSync(generatedRoot, {recursive: true});

  const workflowIds = fs
    .readdirSync(workflowsRoot, {withFileTypes: true})
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .filter((id) => fs.existsSync(path.join(workflowsRoot, id, 'README.md')))
    .sort();

  const expectedFiles = new Set(workflowIds.map((id) => `${id}.mdx`));
  for (const existing of fs.readdirSync(generatedRoot, {withFileTypes: true})) {
    if (existing.isDirectory()) {
      if (!workflowIds.includes(existing.name)) {
        fs.rmSync(path.join(generatedRoot, existing.name), {
          recursive: true,
          force: true,
        });
      }
      continue;
    }
    if (existing.name.endsWith('.mdx') && !expectedFiles.has(existing.name)) {
      fs.rmSync(path.join(generatedRoot, existing.name), {force: true});
    }
  }

  const submodules = parseGitSubmodules();

  fs.rmSync(generatedScriptsRoot, {recursive: true, force: true});

  const workflowIndexEntries = [];

  for (const id of workflowIds) {
    const workflowDir = path.join(workflowsRoot, id);
    // Convention: README.md is the English document; README.zh.md is the
    // optional Chinese document (falls back to README.md when missing).
    const enContent = fs.readFileSync(path.join(workflowDir, 'README.md'), 'utf8');
    const zhPath = path.join(workflowDir, 'README.zh.md');
    const zhExists = fs.existsSync(zhPath);
    const zhContent = zhExists ? fs.readFileSync(zhPath, 'utf8') : '';

    const title = getFirstHeading(enContent) || getFirstHeading(zhContent) || id;
    const description = getWorkflowDescription(
      workflowDir,
      zhExists ? zhContent : enContent,
    );
    workflowIndexEntries.push({id, title, description});

    const imports = [
      `import ReadmeEn from '@site/docs/workflows/${id}/README.md';`,
    ];
    if (zhExists) {
      imports.push(
        `import ReadmeZh from '@site/docs/workflows/${id}/README.zh.md';`,
      );
    }
    const dagDefinitionPath = path.join(workflowDir, 'dag_definition.json');
    const hasDagDefinition = fs.existsSync(dagDefinitionPath);
    if (hasDagDefinition) {
      imports.push(
        `import dagDefinition from '@site/docs/workflows/${id}/dag_definition.json';`,
      );
    }

    const githubUrl = submodules
      .get(`docs/workflows/${id}`)
      ?.replace(/\.git$/, '');
    const defaultBranch = githubUrl ? getDefaultBranch(workflowDir) : 'main';

    // Collect README.md files of every script under script/<scriptId>/.
    const scriptRoot = path.join(workflowDir, 'script');
    const generatedScriptDocDir = path.join(generatedRoot, id);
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

    fs.rmSync(generatedScriptDocDir, {recursive: true, force: true});
    if (scriptIds.length > 0) {
      scriptIds.forEach((scriptId) => {
        const readmePath = path.join(scriptRoot, scriptId, 'README.md');
        const readmeContent = fs.readFileSync(readmePath, 'utf8');
        const scriptTitle = getFirstHeading(readmeContent) || scriptId;
        const scriptLabel = getSidebarLabel(scriptTitle, scriptId);
        const generatedScriptDir = path.join(generatedScriptsRoot, id);
        fs.mkdirSync(generatedScriptDir, {recursive: true});
        fs.writeFileSync(
          path.join(generatedScriptDir, `${scriptId}.mdx`),
          sanitizeMarkdownForMdx(readmeContent),
          'utf8',
        );

        // Standalone doc page so the script README shows as a sidebar item
        // nested under the workflow.
        fs.mkdirSync(generatedScriptDocDir, {recursive: true});
        const scriptGithubUrl = githubUrl
          ? `${githubUrl}/tree/${defaultBranch}/script/${scriptId}`
          : undefined;
        const scriptImports = [
          `import ScriptReadme from '@site/src/generated-scripts/${id}/${scriptId}.mdx';`,
        ];
        if (scriptGithubUrl) {
          scriptImports.push(
            `import GithubLink from '@site/src/components/GithubLink';`,
          );
        }
        if (hasDagDefinition) {
          scriptImports.push(
            `import dagDefinition from '@site/docs/workflows/${id}/dag_definition.json';`,
            `import WorkflowDag from '@site/src/components/WorkflowDag';`,
          );
        }
        const scriptGithubLink = scriptGithubUrl
          ? `\n<GithubLink url={${JSON.stringify(scriptGithubUrl)}} />\n`
          : '';
        const scriptDag = hasDagDefinition
          ? `\n<WorkflowDag dag={dagDefinition} scripts={${JSON.stringify(
              scriptMeta,
            )}} activeScriptId=${JSON.stringify(scriptId)} />\n`
          : '';
        const scriptDoc = `---
title: "${escapeYamlValue(scriptTitle)}"
sidebar_label: "${escapeYamlValue(scriptLabel)}"
hide_title: true
slug: /workflows/${id}/script/${scriptId}
---

${scriptImports.join('\n')}
${scriptDag}${scriptGithubLink}
<ScriptReadme />
`;
        fs.writeFileSync(
          path.join(generatedScriptDocDir, `${scriptId}.mdx`),
          scriptDoc,
          'utf8',
        );
      });
    }

    imports.push(`import WorkflowDoc from '@site/src/components/WorkflowDoc';`);

    const dagProps = [];
    if (hasDagDefinition) {
      dagProps.push('dag={dagDefinition}');
      if (Object.keys(scriptMeta).length > 0) {
        dagProps.push(`scripts={${JSON.stringify(scriptMeta)}}`);
      }
    }

    const usage = `<WorkflowDoc en={ReadmeEn}${
      zhExists ? ' zh={ReadmeZh}' : ''
    }${githubUrl ? ` githubUrl={${JSON.stringify(githubUrl)}}` : ''}${
      dagProps.length > 0 ? ` ${dagProps.join(' ')}` : ''
    } />`;

    const mdx = `---
title: "${escapeYamlValue(title)}"
sidebar_label: "${escapeYamlValue(title)}"
hide_title: true
slug: /workflows/${id}
---

${imports.join('\n')}

${usage}
`;

    fs.writeFileSync(path.join(generatedRoot, `${id}.mdx`), mdx, 'utf8');
    console.log(
      `[workflows] generated docs/workflows-gen/${id}.mdx (zh README: ${
        zhExists ? 'yes' : 'fallback to README.md'
      })`,
    );
  }

  writeWorkflowIndex(workflowIndexEntries);
}

generate();
