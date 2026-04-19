# ERP 系统 - 电子产品制造管理

电子产品制造管理系统，包含独立的前端和后端包。

## 项目结构

```
ERP/
├── backend/             # 后端包 (Node.js + Express + Prisma)
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── src/
│   │   └── index.js
│   ├── .env
│   ├── package.json
│   └── README.md
├── frontend/            # 前端包 (Next.js + Tailwind + shadcn/ui)
│   ├── app/
│   │   ├── materials/   # 物料管理
│   │   ├── bom/         # 配置管理
│   │   ├── orders/      # 订单管理
│   │   └── inventory/   # 库存管理
│   ├── components/
│   │   ├── ui/          # shadcn/ui 组件
│   │   └── sidebar.tsx
│   ├── lib/
│   │   └── api.ts
│   ├── package.json
│   └── README.md
├── .gitignore
├── package.json         # 根 package.json (monorepo)
└── README.md            # 本文件
```

## 快速开始

### 安装所有依赖

```bash
npm run install:all
```

### 启动后端

```bash
npm run dev:backend
```

或直接运行：
```bash
cd backend
npm install
npx prisma migrate dev
npm run dev
```

后端运行在 `http://localhost:3000`

### 启动前端

```bash
npm run dev:frontend
```

或直接运行：
```bash
cd frontend
npm install
npm run dev
```

前端运行在 `http://localhost:3001`（Next.js 默认端口，如果 3000 被占用会自动切换）

## 功能特性

### 1. 物料管理
- 创建、更新和删除物料
- 跟踪物料库存和预留数量
- 查看物料规格（品牌、SKU 等）

### 2. 配置管理（BOM）
- 创建产品配置（物料清单）
- 定义每个产品的物料需求
- 支持组装产品（成品）和直卖成品

### 3. 订单管理
- 创建包含多个项目的客户订单
- 跟踪订单状态：待处理 → 就绪 → 待发货 → 已完成/取消
- 单独的订单项目状态跟踪
- 锁定订单库存
- 取消订单时自动恢复库存

### 4. 库存管理
- 物料库存跟踪及预留
- 成品库存（包括组装产品和直卖产品）
- 库存出入库操作及交易记录
- 查看库存历史和锁定订单

## 业务规则

### 订单流程
1. **待处理**：订单已创建，未进行任何操作
2. **就绪**：BOM 产品的库存已锁定，或直卖产品已完成
3. **待发货**：所有订单项目已完成，准备发货
4. **已完成**：订单已发货，库存已扣除
5. **取消**：订单已取消，库存已释放/恢复

### 产品类型
- **成品**：从 BOM 物料组装而成
- **直卖成品**：直接销售的预制成品
- **临时直卖成品**：由于订单取消从成品转换而来，售完时恢复为成品

### 库存规则
- 物料可以为订单锁定（预留）
- 订单项目完成时将成品添加到库存
- 取消订单时：
  - BOM 产品：将类型从成品改为直卖成品（标记为临时）
  - 直卖产品：仅释放锁定，不恢复库存
- 发货时：
  - 扣除成品库存
  - 如果临时直卖产品库存达到 0，将类型恢复为成品

## API 端点

### 物料
- `GET /materials` - 获取所有物料
- `POST /materials` - 创建物料
- `PUT /materials/:id` - 更新物料
- `DELETE /materials/:id` - 删除物料

### 配置（BOM）
- `GET /boms` - 获取所有配置
- `POST /boms` - 创建配置
- `PUT /boms/:id` - 更新配置
- `DELETE /boms/:id` - 删除配置

### 订单
- `GET /orders` - 获取所有订单
- `POST /orders` - 创建订单
- `PUT /orders/:id` - 更新订单
- `DELETE /orders/:id` - 删除订单
- `POST /orders/:id/cancel` - 取消订单
- `POST /orders/:id/fulfill` - 完成/发货订单

### 订单项目
- `PUT /order-items/:id/status` - 更新订单项目状态
- `POST /order-items/:id/fulfill` - 完成单个订单项目
- `POST /order-items/:id/lock-inventory` - 锁定订单项目库存
- `POST /order-items/:id/unlock-inventory` - 解锁订单项目库存

### 库存
- `GET /inventory/logs` - 获取库存交易记录
- `POST /inventory/in` - 入库
- `POST /inventory/out` - 出库

### 物料预留
- `GET /material-reservations` - 获取所有预留
- `DELETE /material-reservations/:id` - 删除预留

## 数据模型

### Material（物料）
- id (UUID)
- name（名称）
- sku（唯一，可选）
- spec（规格，可选）
- brand（品牌，可选）
- type（物料类型："CPU", "Motherboard", "RAM", "成品", "直卖成品"）
- stockQty（库存数量，默认：0）
- reservedQty（预留数量，默认：0）
- isTemporaryDirectSale（是否临时直卖成品，布尔值，默认：false）
- bomItems（关联）
- inventoryLogs（关联）
- materialReservations（关联）

### BOM（配置）
- id (UUID)
- productName（产品名称）
- version（版本，可选）
- isTemplate（是否模板，布尔值，默认：true）
- bomItems（关联）

### BomItem（配置项目）
- id (UUID)
- bomId（配置 ID）
- materialId（物料 ID）
- quantity（数量）

### Order（订单）
- id (UUID)
- customerName（客户名称）
- customerRequirements（客户需求，可选）
- status（状态：待处理 / 就绪 / 待发货 / 已完成 / 取消）
- orderItems（关联）
- createdAt（创建时间）
- updatedAt（更新时间）

### OrderItem（订单项目）
- id (UUID)
- orderId（订单 ID）
- productName（产品名称）
- quantity（数量）
- status（状态：待处理 / 就绪 / 已完成 / 取消）
- bomId（可选 - 直卖产品为 null）
- bom（关联，可选）

### InventoryLog（库存记录）
- id (UUID)
- materialId（物料 ID）
- changeQty（变化量，正/负）
- type（类型：IN / OUT）
- createdAt（创建时间）

### MaterialReservation（物料预留）
- id (UUID)
- materialId（物料 ID）
- orderItemId（订单项目 ID）
- quantity（数量）
- createdAt（创建时间）
