---
name: "pdf-preview-dev-flow"
description: "Scaffolds PDF preview-then-confirm import flow with local JSON storage and modular structure. Invoke when building or refactoring this workflow in dev stage."
---

# PDF Preview Dev Flow

## 目标

在开发阶段实现并维护以下业务链路：

- 上传 PDF 后先解析预览
- 用户二次确认后再导入
- 使用本地 JSON 模拟存储，避免污染数据库
- 代码按业务模块拆分，避免单文件膨胀

## 何时调用

在以下场景调用本技能：

- 新建 PDF 导入功能，且要求“先预览后确认”
- 从直写数据库改造为开发期本地 JSON 存储
- 现有页面或后端单文件过大，需要按业务模块重构
- 大文件（如 100MB+）上传解析链路需要稳定化改造

## 后端实现规范（FastAPI）

### 模块边界

- `app/routes`: 仅放接口入参校验、响应组装、状态码
- `app/services`: 放 PDF 解析、题目抽取等业务逻辑
- `app/repositories`: 放本地 JSON 读写与目录管理
- `app/settings`: 放路径与阈值配置
- `main.py`: 仅应用装配与启动入口

### 核心接口

- `POST /upload-pdf-preview`
  - 上传并保存 PDF（分块写盘）
  - 解析统计信息、样本页、候选题目预览
  - 产出 `preview_id` 与预览快照
- `POST /confirm-import`
  - 输入 `preview_id`
  - 将对应预览结果写入本地 JSON 模拟库
- `GET /imports`
  - 返回已导入记录列表

### 大文件处理要求

- 必须使用分块写入，禁止一次性读入内存
- 设置最大文件体积上限并返回明确错误
- 预览输出只返回统计与抽样，不返回全文

## 前端实现规范（Next.js）

### 模块边界

- `features/pdf-preview/types.ts`: 类型定义
- `features/pdf-preview/api.ts`: 请求封装
- `features/pdf-preview/hooks`: 状态与交互流程
- `features/pdf-preview/components`: 页面组件与展示
- `app/page.tsx`: 页面装配入口

### 页面流程

1. 选择 PDF
2. 点击“上传并解析预览”
3. 展示统计信息、样本页、候选题目
4. 点击“确认导入到本地 JSON”
5. 展示导入结果

## 存储与仓库约束

- 本地模拟数据目录示例：`backend/local_data/`
- 运行时数据应加入忽略规则
- 保留 `.gitkeep` 维持目录结构

## 变更检查清单

- 接口路径与前端调用一致
- 后端入口文件不承载业务实现
- 前端页面不直接堆叠业务逻辑
- 本地 JSON 写入发生在“确认导入”之后
- 大文件上传路径走分块写盘

