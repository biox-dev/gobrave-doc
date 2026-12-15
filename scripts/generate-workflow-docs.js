#!/usr/bin/env node
/* eslint-disable no-console */
const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const workflowsRoot = path.join(projectRoot, 'docs', 'workflows');
const generatedRoot = path.join(projectRoot, 'docs', 'workflows-gen');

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
  for (const existing of fs.readdirSync(generatedRoot)) {
    if (existing.endsWith('.mdx') && !expectedFiles.has(existing)) {
      fs.rmSync(path.join(generatedRoot, existing), {force: true});
    }
  }

  for (const id of workflowIds) {
    const workflowDir = path.join(workflowsRoot, id);
    // Convention: README.md is the English document; README.zh.md is the
    // optional Chinese document (falls back to README.md when missing).
    const enContent = fs.readFileSync(path.join(workflowDir, 'README.md'), 'utf8');
    const zhPath = path.join(workflowDir, 'README.zh.md');
    const zhExists = fs.existsSync(zhPath);
    const zhContent = zhExists ? fs.readFileSync(zhPath, 'utf8') : '';

    const title = getFirstHeading(enContent) || getFirstHeading(zhContent) || id;

    const imports = [
      `import ReadmeEn from '@site/docs/workflows/${id}/README.md';`,
    ];
    if (zhExists) {
      imports.push(
        `import ReadmeZh from '@site/docs/workflows/${id}/README.zh.md';`,
      );
    }
    imports.push(`import WorkflowDoc from '@site/src/components/WorkflowDoc';`);

    const usage = zhExists
      ? '<WorkflowDoc en={ReadmeEn} zh={ReadmeZh} />'
      : '<WorkflowDoc en={ReadmeEn} />';

    const mdx = `---
title: "${escapeYamlValue(title)}"
sidebar_label: "${escapeYamlValue(title)}"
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
}

generate();
