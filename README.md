# 患者就诊实时指引 Web

门诊患者实时就诊指引 Web — 对接 HIS 叫号系统与检查预约数据，输入挂号ID，输出患者个性化下一步指引（去几楼、哪个窗口、等多久）。

## 项目概述

本项目为门诊患者提供实时就诊指引服务，解决患者在就诊过程中「不知道下一步去哪、等多久」的痛点。

**核心功能**：
- 患者扫码或输入挂号ID，自动获取个性化就诊指引
- 显示当前步骤、下一步目的地、楼层/窗口号、预计等待时间
- 等候时间实时倒计时，减少患者焦虑
- 支持多步骤切换（抽血→心电图→回诊室等复杂流程）
- 候诊大厅模式（大屏展示科室等待人数）

## 技术栈

- **后端**：Node.js + TypeScript + Express
- **数据库**：SQLite（模拟 HIS 数据）
- **前端**：原生 HTML/CSS/JavaScript（无框架依赖）
- **测试**：Jest + Playwright

## 核心模块

```
patient-guide-web/
├── src/
│   ├── adapters/       # HIS 数据适配器
│   ├── engine/         # 等候时间估算引擎 & 路径指引引擎
│   ├── api/            # Express API 服务器 & CLI
│   ├── web/            # 前端页面（患者端 + 大屏模式）
│   └── utils/          # 工具模块（日志、配置、验证、脱敏）
├── data/               # SQLite 模拟数据库
├── config/             # 科室配置、布局配置、i18n
├── templates/         # HTML 模板
└── tests/             # 单元测试、集成测试、E2E测试
```

## 安装使用

### 环境要求

- Node.js 18+
- npm

### 安装步骤

```bash
# 进入项目目录
cd patient-guide-web

# 安装依赖
npm install

# 初始化模拟数据库
npm run init-db

# 启动开发服务器
npm run dev

# 或构建生产版本
npm run build
node dist/api/server.js
```

### API 端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/guide/:patientId` | GET | 获取患者就诊指引 |
| `/api/queue/:dept` | GET | 获取科室排队状态 |
| `/api/patient/:patientId` | GET | 获取患者信息 |
| `/api/health` | GET | 健康检查 |

### CLI 命令

```bash
# 查询患者指引
npm run cli -- guide <patientId>

# 查询科室排队
npm run cli -- queue <dept>

# 列出所有患者
npm run cli -- list

# 导出就诊记录
npm run cli -- export <patientId> --format json|csv
```

## 配置说明

配置文件 `config.yaml` 包含：
- 数据库路径
- API 端口
- 科室平均接诊时长
- 科室楼层/检查室布局

可通过环境变量覆盖：
- `DATABASE_PATH`
- `API_PORT`

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |