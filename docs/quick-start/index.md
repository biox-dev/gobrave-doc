---
title: 快速开始
slug: /
sidebar_position: 1
---

# 快速开始

**gobrave** 是一个使用 Go 构建的生物信息学响应式分析与可视化引擎，提供流程编排、运行时管理与数据追踪能力。

## 环境要求

- Go **≥ 1.25**
- MySQL **8.0+**
- Docker / Kubernetes / k3s（用于容器化执行）

## 获取与启动

```bash
# 获取代码
git clone https://github.com/biox-dev/gobrave.git
cd gobrave

# 准备配置
cp config.example.yml config.yml
# 按需修改 config.yml 中的数据库与运行参数

# 启动
go run .
```

## 构建可执行文件

```bash
# 构建服务器二进制
go build -o gobrave .
./gobrave
```

如需将前端资源打包进单一可执行文件：

```bash
go build -tags embed_frontend -o gobrave .
./gobrave
```

## 使用 Docker 运行

```bash
docker build -t gobrave:latest .
docker run -d -p 8082:8082 --name gobrave gobrave:latest
```

## 下一步

- 前往 [脚本仓库](/scripts) 了解可复用的分析脚本。
- 前往 [流程仓库](/workflows) 了解可由 DAG 编排的分析流程。
