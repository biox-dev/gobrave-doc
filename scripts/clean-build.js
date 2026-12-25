#!/usr/bin/env node
/* eslint-disable no-console */
const path = require('node:path');
const {removePath} = require('./lib/remove-safe');

// Pre-clean the build output with an NFS-tolerant removal so Docusaurus's own
// `fs.rmSync(build, {recursive: true})` does not trip over a stale directory
// listing (see scripts/lib/remove-safe.js).
const projectRoot = path.resolve(__dirname, '..');
const buildDir = path.join(projectRoot, 'build');

if (removePath(buildDir)) {
  console.log(`[cleanup] removed ${path.relative(projectRoot, buildDir)}`);
} else {
  process.exitCode = 1;
}
