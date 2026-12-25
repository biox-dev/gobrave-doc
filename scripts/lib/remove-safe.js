'use strict';

/* eslint-disable no-console */
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

// This workspace lives on an NFSv4 mount (10.10.10.10:/ssd1) with the default
// directory attribute cache (acdirmin=30s / acdirmax=60s). A recursive remove
// can therefore fail with ENOTEMPTY: the client's cached listing is missing an
// entry that still exists on the server (or another client just created one).
// Touching the directory forces the client to revalidate it, so the entry shows
// up on the next listing and the retry can delete it.

const RETRYABLE_CODES = new Set([
  'ENOTEMPTY',
  'EEXIST',
  'EBUSY',
  'EPERM',
  'EACCES',
]);

const MAX_ATTEMPTS = 25;

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function bustDirCache(dir) {
  try {
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
      return;
    }
    const probe = path.join(dir, `.rm-probe-${process.pid}`);
    fs.writeFileSync(probe, '');
    fs.rmSync(probe, {force: true});
    // Re-read the listing so the refreshed view is cached for the next attempt.
    fs.readdirSync(dir);
  } catch {
    // Directory gone or not writable; the retry loop handles the rest.
  }
}

/**
 * Remove a file or directory tree, tolerating transient NFS errors.
 * Returns true when the target no longer exists.
 */
function removePath(target) {
  if (!target) {
    return true;
  }
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      fs.rmSync(target, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 50,
      });
      return true;
    } catch (error) {
      if (error.code === 'ENOENT') {
        return true;
      }
      if (!RETRYABLE_CODES.has(error.code)) {
        throw error;
      }
      // Refresh the directory the client failed to remove, plus its ancestors
      // so stale parent listings are revalidated too.
      const failing = error.path || target;
      let dir =
        fs.existsSync(failing) && fs.statSync(failing).isDirectory()
          ? failing
          : path.dirname(failing);
      for (let depth = 0; depth < 4 && dir && dir !== path.dirname(dir); depth++) {
        bustDirCache(dir);
        dir = path.dirname(dir);
      }
      sleepSync(Math.min(50 * (attempt + 1), 500));
    }
  }

  // Last resort: let the kernel rm(1) do it.
  try {
    execFileSync('rm', ['-rf', '--', target], {stdio: 'ignore'});
  } catch {
    // fall through to the existence check
  }
  if (!fs.existsSync(target)) {
    return true;
  }
  console.warn(`[cleanup] could not remove ${target}`);
  return false;
}

module.exports = {removePath};
