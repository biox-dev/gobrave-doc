# Website

This website is built using [Docusaurus](https://docusaurus.io/), a modern static website generator.

## Installation

```bash
npm install
```

**Note**: feel free to use the package manager of your choice.

## Local Development

```bash
npm run start
```

This command starts a local development server and opens up a browser window. Most changes are reflected live without having to restart the server.

## Build

```bash
npm run build
```

This command generates static content into the `build` directory and can be served using any static contents hosting service.

## Deployment

Using SSH:

```bash
USE_SSH=true npm run deploy
```

Not using SSH:

```bash
GIT_USER=<Your GitHub username> npm run deploy
```

If you are using GitHub Pages for hosting, this command is a convenient way to build the website and push to the `gh-pages` branch.


```bash
# 更新父仓库 + 同步子模块到父仓库记录的版本
git pull
git submodule update --init --recursive

# 想追子模块各自远端最新提交
git submodule update --remote --merge --recursive

# 然后提交新的指针
git add .gitmodules docs/workflows docs/scripts
git commit -m "chore: update submodules"
git push
```