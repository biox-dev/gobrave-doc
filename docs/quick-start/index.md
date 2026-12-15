---
title: Quick Start
slug: /
sidebar_position: 1
---

# Quick Start

**gobrave** is a bioinformatics reactive analysis and visualization engine built with Go, providing workflow orchestration, runtime management, and data traceability.

## Download

Choose the package for your platform and download the latest release from GitHub Releases:

<div className="download-grid">
  <a className="download-card" href="https://github.com/biox-dev/gobrave/releases" target="_blank" rel="noopener noreferrer">
    <span className="download-card-icon">🪟</span>
    <span className="download-card-title">Windows Desktop</span>
    <span className="download-card-desc">Windows desktop edition</span>
  </a>
  <a className="download-card" href="https://github.com/biox-dev/gobrave/releases" target="_blank" rel="noopener noreferrer">
    <span className="download-card-icon">🐧</span>
    <span className="download-card-title">Linux Desktop</span>
    <span className="download-card-desc">Linux desktop edition</span>
  </a>
  <a className="download-card" href="https://github.com/biox-dev/gobrave/releases" target="_blank" rel="noopener noreferrer">
    <span className="download-card-icon">🖥️</span>
    <span className="download-card-title">Linux Server</span>
    <span className="download-card-desc">Linux server edition</span>
  </a>
</div>

## Run

### Windows Desktop

Download and extract the archive, then double-click `gobrave.exe` to start. On first launch a configuration file is generated in the current directory; edit it as needed and restart.

### Linux Desktop

Download and extract the archive, make the executable runnable, and start it:

```bash
chmod +x gobrave
./gobrave
```

### Linux Server

Download and extract the archive, then run it directly or register it as a system service:

```bash
chmod +x gobrave
./gobrave
```

To run it in the background, use `nohup ./gobrave > gobrave.log 2>&1 &` or manage it with `systemd`.

## Next Steps

- Go to [Workflows](/workflows) to explore DAG-based analysis workflows.
- Go to [Scripts](/scripts) to explore reusable analysis scripts.
