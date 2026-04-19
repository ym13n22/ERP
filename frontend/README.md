# ERP Frontend

ERP 前端系统 - 电子产品制造管理界面

## 技术栈

- Next.js 14 (App Router)
- TypeScript
- Tailwind CSS
- shadcn/ui 组件
- Axios

## 项目结构

```
frontend/
├── app/
│   ├── layout.tsx          # 根布局
│   ├── page.tsx            # 首页（导航页）
│   ├── globals.css         # 全局样式
│   ├── materials/          # 物料管理页面
│   ├── bom/                # BOM管理页面
│   ├── orders/             # 订单管理页面
│   ├── mrp/                # MRP计算页面
│   └── inventory/          # 库存管理页面
├── components/
│   └── ui/                 # shadcn/ui 组件
├── lib/
│   ├── api.ts              # API 调用函数
│   └── utils.ts            # 工具函数
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── next.config.js
```

## 功能页面

### 1. 首页 (`/`)
- 导航到各个功能模块

### 2. 物料管理 (`/materials`)
- 查看物料列表（名称 + 库存）
- 新增物料

### 3. BOM管理 (`/bom`)
- 创建产品BOM
- 添加多个物料及数量
- 查看现有BOM

### 4. 订单管理 (`/orders`)
- 创建订单（选择产品 + 数量）
- 查看订单列表
- 完成订单（状态为READY时）

### 5. MRP计算 (`/mrp`)
- 选择订单运行MRP
- 显示物料需求
- 显示当前库存
- 显示缺料清单
- 订单状态更新（READY / SHORTAGE）

### 6. 库存管理 (`/inventory`)
- 入库操作
- 出库操作
- 查看当前库存
- 查看库存流水

## 安装步骤

### 1. 安装依赖

```bash
npm install
```

### 2. 启动后端服务

确保后端服务已经启动在 `http://localhost:3000`

```bash
# 在后端目录 (../backend)
cd ../backend
npm run dev
```

### 3. 启动前端开发服务器

```bash
npm run dev
```

前端将运行在 `http://localhost:3000` (Next.js 默认端口)

## 配置

API 基础 URL 在 `lib/api.ts` 中配置：

```typescript
const API_BASE_URL = 'http://localhost:3000';
```

如果后端运行在不同端口，请修改此配置。

## 开发说明

- 所有页面使用 `use client` 指令，因为需要使用 React hooks
- 使用 axios 调用后端 REST API
- 使用 shadcn/ui 组件库构建 UI
- 使用 Tailwind CSS 进行样式设计

## 构建生产版本

```bash
npm run build
npm start
```
