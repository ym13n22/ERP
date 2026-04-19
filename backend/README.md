# ERP Backend

ERP backend system for electronics manufacturing (e.g., computer assembly).

## Tech Stack

- Node.js + Express
- Prisma ORM
- PostgreSQL (local)

## Project Structure

```
backend/
├── prisma/
│   ├── schema.prisma    # Database schema
│   └── seed.js          # Seed data script
├── src/
│   └── index.js         # Express API routes
├── test/
│   └── test.js          # Integration test script
├── .env                 # Environment configuration
├── package.json         # Dependencies
└── README.md            # This file
```

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure PostgreSQL

Make sure PostgreSQL is running locally and create a database:

```bash
# Using psql
createdb erp_mvp
```

Update `.env` with your PostgreSQL credentials if different from default:

```
DATABASE_URL="postgresql://postgres:password@localhost:5432/erp_mvp"
PORT=3000
```

### 3. Run Database Migration

```bash
npx prisma migrate dev --name init
```

Or use db push for development:

```bash
npx prisma db push
```

### 4. Seed Initial Data (Optional)

```bash
npm run seed
```

This creates:
- Materials: CPU, Motherboard, Graphics Card
- BOM: Computer (1 CPU + 1 Motherboard + 1 Graphics Card)

### 5. Start the Server

```bash
npm run dev
```

Server will start on `http://localhost:3000`

### 6. Run Tests

In a separate terminal:

```bash
npm run test
```

## API Endpoints

### Materials

**Create Material**
```bash
POST /materials
Content-Type: application/json

{
  "name": "CPU",
  "stockQty": 10
}
```

**Get All Materials**
```bash
GET /materials
```

### BOM (Bill of Materials)

**Create BOM**
```bash
POST /boms
Content-Type: application/json

{
  "productName": "Computer",
  "items": [
    { "materialId": "uuid-1", "quantity": 1 },
    { "materialId": "uuid-2", "quantity": 1 }
  ]
}
```

**Get All BOMs**
```bash
GET /boms
```

### Orders

**Create Order**
```bash
POST /orders
Content-Type: application/json

{
  "productName": "Computer",
  "quantity": 10
}
```

**Get All Orders**
```bash
GET /orders
```

**Fulfill Order**
```bash
POST /orders/:id/fulfill
```

### MRP (Material Requirements Planning)

**Run MRP Calculation**
```bash
POST /mrp/run
Content-Type: application/json

{
  "orderId": "uuid"
}
```

### Inventory

**Inventory In**
```bash
POST /inventory/in
Content-Type: application/json

{
  "materialId": "uuid",
  "changeQty": 10
}
```

**Inventory Out**
```bash
POST /inventory/out
Content-Type: application/json

{
  "materialId": "uuid",
  "changeQty": 5
}
```

**Get Inventory Logs**
```bash
GET /inventory/logs
```
