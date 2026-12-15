---
title: Quick Start
slug: /
sidebar_position: 1
---

# Quick Start

**gobrave** is a bioinformatics reactive analysis and visualization engine built in Go, providing workflow orchestration, runtime management, and data traceability.

## Prerequisites

- Go **≥ 1.25**
- MySQL **8.0+**
- Docker / Kubernetes / k3s (for containerized execution)

## Get Started

```bash
# Clone
git clone https://github.com/biox-dev/gobrave.git
cd gobrave

# Configure
cp config.example.yml config.yml
# Edit config.yml with your database and runtime settings

# Run
go run .
```

## Build a Binary

```bash
# Build server binary
go build -o gobrave .
./gobrave
```

To bundle frontend assets into a single executable:

```bash
go build -tags embed_frontend -o gobrave .
./gobrave
```

## Run with Docker

```bash
docker build -t gobrave:latest .
docker run -d -p 8082:8082 --name gobrave gobrave:latest
```

## Next Steps

- Go to [Scripts](../scripts/index.md) to explore reusable analysis scripts.
- Go to [Workflows](../workflows/index.md) to learn about DAG-based analysis workflows.
