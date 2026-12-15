---
title: 快速开始
slug: /
sidebar_position: 1
---

# 快速开始

**gobrave** 是一个使用 Go 构建的生物信息学响应式分析与可视化引擎，提供流程编排、运行时管理与数据追踪能力。

## 下载

选择适合你的平台，前往 GitHub Releases 下载最新版本：

<div className="download-grid">
  <a className="download-card" href="https://github.com/biox-dev/gobrave/releases" target="_blank" rel="noopener noreferrer">
    <span className="download-card-icon">🪟</span>
    <span className="download-card-title">Windows Desktop</span>
    <span className="download-card-desc">Windows 桌面版</span>
  </a>
  <a className="download-card" href="https://github.com/biox-dev/gobrave/releases" target="_blank" rel="noopener noreferrer">
    <span className="download-card-icon">🐧</span>
    <span className="download-card-title">Linux Desktop</span>
    <span className="download-card-desc">Linux 桌面版</span>
  </a>
  <a className="download-card" href="https://github.com/biox-dev/gobrave/releases" target="_blank" rel="noopener noreferrer">
    <span className="download-card-icon">🖥️</span>
    <span className="download-card-title">Linux Server</span>
    <span className="download-card-desc">Linux 服务器版</span>
  </a>
</div>

## 运行方式

### Windows Desktop

下载并解压后，双击 `gobrave.exe` 即可启动。首次运行会在当前目录生成配置文件，按需修改后重启生效。

### Linux Desktop

下载并解压后，为可执行文件添加执行权限并启动：

```bash
chmod +x gobrave
./gobrave
```

### Linux Server

下载并解压后，直接运行或注册为系统服务：

```bash
chmod +x gobrave
./gobrave
```

如需后台常驻运行，可使用 `nohup ./gobrave > gobrave.log 2>&1 &`，或通过 `systemd` 托管服务。

## 下一步

- 前往 [流程仓库](/workflows) 了解可由 DAG 编排的分析流程。
- 前往 [脚本仓库](/scripts) 了解可复用的分析脚本。
