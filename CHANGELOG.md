# Changelog

## 0.1.3 (2026-12-27)

**正式版**：与 `0.1.3-rc.1` 同构建转正（代码一致，经 rc 通道验证）。

- **DSH 0.4.0 适配（rc 预发布）**：`engines.dsh` 与 `@deepseek-ai/dsh-*` peer 上界抬到 `<0.5.0-0`（本仓只有 package.json 声明面改动）。

## 0.1.2 (2026-12-16)

- 元数据修正：删除残留 peer `@deepseek-ai/dsh-agent-presets`（宿主 0.3 已无此包，现名 `dsh-agent-preset-registry`，仍在 peers 中）。
- `@deepseek-ai/cordis-plugin-include` 由 peerDependencies 移入 devDependencies（1.0.6）：它是独立版本线的 cordis 插件（1.x），不随宿主 0.x 走，留在 peers 会让 host peer 门禁永远红；运行时仍动态导入，缺失时给出明确报错。

## 0.1.1 (2026-12-14)

**0.1.1：0.1.0 的 tag 已在远端但 npm 无包（CI 的 NPM_TOKEN 对该包无写权限，publish 返回 404），本版走本地发布。**

- 声明面：engines.dsh 与 11 条 dsh-* peer 上界统一到 <0.4.0-0，react peer 放宽为 ^18.2.0 || ^19.0.0。
- 0.1.0 的 CI 四连红根因不是代码：门禁与 build 全过，npm publish 报 E404 Not Found - PUT https://registry.npmjs.org/dsh-superagent-governance，即仓库 secrets 里的 token 对该包无写权限（本地 token 实测 whoami=drscrewdriver 且是该包 maintainer）。
- 发布方式改为本地 npm publish --registry https://registry.npmjs.org --tag latest，再补 GitHub Release。
- 验证：npm view dsh-superagent-governance@0.1.1 version 命中；gh release view v0.1.1 正文 ≥80 字符。
