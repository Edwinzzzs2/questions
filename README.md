# 📖 PDF Quiz AI - 智能刷题与错题本系统

![Next.js](https://img.shields.io/badge/Next.js-14.x-black?style=for-the-badge&logo=next.js)
![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688?style=for-the-badge&logo=fastapi)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?style=for-the-badge&logo=postgresql)
![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker)

PDF Quiz AI 是一个基于 **Next.js (React)** 和 **Python (FastAPI)** 构建的现代化全栈学习与考试系统。
它可以一键将你的 PDF 教材、试卷通过 DeepSeek 大语言模型 (LLM) 智能转化为可以反复交互练习的“题库”，并搭配内置的“错题本”和“记忆闪卡”追踪系统，帮你高效备考！

---

## ✨ 核心特性

- 📄 **PDF 智能提取**：支持上传本地 PDF，依靠 DeepSeek 引擎精准识别提取选择题、简答题等题型。
- 🎯 **沉浸式刷题体验**：极致流畅的移动优先设计，支持单选题连刷、实时判定错题与解析展示。
- 📚 **错题本与记忆模式**：错题自动记录，提供类似 Anki 的记忆力闪卡复习模式。
- ⚡ **简答速记模式**：为文科/概念型题目提供专有的“纯记忆”模式，自动保存背诵进度。
- 📦 **云原生设计**：开箱即用的 Docker Compose 微服务架构，几分钟内一键部署到任意服务器面板（如 1Panel）。

---

## 🛠️ 技术栈

*   **前端**: Next.js (App Router), React, Tailwind CSS, TypeScript
*   **后端**: FastAPI, Python 3.11, SQLAlchemy (ORM)
*   **数据库**: PostgreSQL 16
*   **AI 引擎**: DeepSeek API (PDF大模型抽取)

---

## 🚀 极速部署 (生产环境)

**如果你使用 1Panel 等现代主机面板，只需 3 步即可完成上线：**

1. **上传代码与环境变量配置：**
   将本库打包解压至服务器（比如 `/opt/1panel/data/questions`），然后在项目根目录下新建一个 `.env` 文件：
   ```env
   # .env 示例
   DATABASE_URL=postgresql://用户名:密码@外网IP或内部数据库:5432/你的数据库
   DEEPSEEK_API_KEY=your_deepseek_api_key
   ```

2. **启动 Docker 容器：**
   在 1Panel 左侧进入 **主机 -> 容器 -> 编排**，新建编排任务，挂载本项目目录。
   在 yaml 源选择 `docker-compose.yml`，一键拉起环境！
   *(此命令会从底向上独立构建前端和后端容器，相互隔绝并互通)*

3. **配置外网访问：**
   前端服务暴漏在内部的 `3000` 端口。只需在 1Panel 的**网站/反向代理**处，将你绑定的域名反向代理至 `http://127.0.0.1:3000` 即可正式营业！

---

## 💻 本地开发指南 (Local Development)

如果你想在本地机器上修改和开发代码：

1. **开启本地数据库**
   默认的本地环境也依赖 Postgres 数据库，可以在本地开发机安装 DB，或者手动将 `backend/requirements.txt` 和包都装好。
   在根目录运行 `npm run install-all` 配置依赖包。

2. **环境变量**
   本地可以直接在 `backend/.env` 配置连接字符，并保证有访问。如果本地没有，可以修改本地的 proxy。

3. **一键启动双端**
   项目根目录里写好了并行的 npm npm-scripts：
   ```bash
   # 在同一终端无差别启动 Next.js 与 FastAPI
   npm run dev
   ```
   > 提示：本地 Python 后端运行在 `http://127.0.0.1:7011`，Next.js 运行在 `http://localhost:3000`。浏览器访问 `3000` 端口即可开始开发！

---

## 📂 目录结构

```text
├── frontend/               # Next.js 前端应用
│   ├── app/                # 页面路由
│   ├── features/           # 页面业务组件与 API 绑定模块
│   └── components/         # 网站通用 UI 组件
├── backend/                # FastAPI 后端应用
│   ├── app/routes/         # 接口定义 (CRUD，上传识别逻辑)
│   ├── app/services/       # PDF 与大模型提取处理类
│   └── main.py             # 引擎主入口
├── docker-compose.yml      # 官方标准生产编排部署文件
└── package.json            # 全局工作流管理脚本
```

---

*Made with ❤️ and AI Code assistance.*
