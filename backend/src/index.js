require('dotenv').config();
const express = require('express');
const { PrismaClient } = require('@prisma/client');
const cors = require('cors');

const prisma = new PrismaClient();
const app = express();

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

// Health check
app.get('/', (req, res) => {
  res.json({ message: 'ERP MVP API is running' });
});

// Get unique brands from materials
app.get('/brands', async (req, res) => {
  try {
    const materials = await prisma.material.findMany({
      where: {
        brand: {
          not: null
        }
      },
      select: {
        brand: true
      },
      distinct: ['brand']
    });
    const brands = materials.map(m => ({ id: m.brand, name: m.brand }));
    res.json(brands);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get unique types from materials
app.get('/types', async (req, res) => {
  try {
    const materials = await prisma.material.findMany({
      where: {
        type: {
          not: null
        }
      },
      select: {
        type: true
      },
      distinct: ['type']
    });
    const types = materials.map(m => ({ id: m.type, name: m.type }));
    res.json(types);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 1. Create Material
app.post('/materials', async (req, res) => {
  try {
    const { name, sku, spec, brand, type, stockQty = 0 } = req.body;
    
    const material = await prisma.material.create({
      data: {
        name,
        sku,
        spec,
        brand,
        type,
        stockQty
      }
    });
    
    res.json(material);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get all materials
app.get('/materials', async (req, res) => {
  try {
    const materials = await prisma.material.findMany();
    res.json(materials);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete material
app.delete('/materials/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.material.delete({
      where: { id }
    });
    res.json({ message: 'Material deleted successfully' });
  } catch (error) {
    // Handle foreign key constraint error
    if (error.code === 'P2003') {
      res.status(400).json({ error: '无法删除：该物料在 BOM 或库存记录中被引用' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// Update material
app.put('/materials/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, sku, spec, brand, type } = req.body;
    
    const material = await prisma.material.update({
      where: { id },
      data: {
        name,
        sku,
        spec,
        brand,
        type
      }
    });
    
    res.json(material);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// 2. Create BOM with BOM Items
app.post('/boms', async (req, res) => {
  try {
    const { productName, version, isTemplate, parentBomId, items } = req.body;
    
    console.log('Creating BOM with data:', { productName, version, isTemplate, parentBomId, items });
    
    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'BOM items are required' });
    }
    
    const bom = await prisma.bOM.create({
      data: {
        productName,
        version: version || 'v1.0',
        isTemplate: isTemplate || false,
        parentBomId,
        bomItems: {
          create: items.map(item => ({
            materialId: item.materialId,
            quantity: item.quantity
          }))
        }
      },
      include: {
        bomItems: {
          include: {
            material: true
          }
        }
      }
    });
    
    res.json(bom);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get all BOMs
app.get('/boms', async (req, res) => {
  try {
    const boms = await prisma.bOM.findMany({
      include: {
        bomItems: {
          include: {
            material: true
          }
        }
      }
    });
    res.json(boms);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete BOM item
app.delete('/bom-items/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.bomItem.delete({
      where: { id }
    });
    res.json({ success: true });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Create BOM item
app.post('/bom-items', async (req, res) => {
  try {
    const { bomId, materialId, quantity } = req.body;
    
    const bomItem = await prisma.bomItem.create({
      data: {
        bomId,
        materialId,
        quantity
      },
      include: {
        material: true
      }
    });
    
    res.json(bomItem);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// 3. Create Order
app.post('/orders', async (req, res) => {
  try {
    const { items, productName, quantity, bomId, bomVersion, customerName, customerRequirements } = req.body;
    
    console.log('Creating order with data:', JSON.stringify({ items, customerName, customerRequirements }, null, 2));
    
    // Support both old format (single product) and new format (multiple products)
    if (items && items.length > 0) {
      // New format: multiple products
      console.log('Creating order with items:', JSON.stringify(items, null, 2));
      
      const order = await prisma.order.create({
        data: {
          customerName,
          customerRequirements,
          status: '待处理',
          orderItems: {
            create: items.map(item => ({
              productName: item.productName,
              quantity: item.quantity,
              bomId: item.bomId
            }))
          }
        },
        include: {
          orderItems: true
        }
      });
      res.json(order);
    } else {
      // Old format: single product (backward compatibility)
      let bom;
      
      // If bomId is provided, use it directly
      if (bomId) {
        bom = await prisma.bOM.findUnique({
          where: { id: bomId }
        });
      } else if (bomVersion) {
        // If bomVersion is provided, find BOM by productName and version
        bom = await prisma.bOM.findFirst({
          where: {
            productName,
            version: bomVersion
          }
        });
      } else {
        // Otherwise, find the latest version of the BOM
        bom = await prisma.bOM.findFirst({
          where: { productName },
          orderBy: { createdAt: 'desc' }
        });
      }
      
      if (!bom) {
        return res.status(400).json({ error: 'BOM not found for this product' });
      }
      
      const order = await prisma.order.create({
        data: {
          customerName,
          customerRequirements,
          status: '待处理',
          orderItems: {
            create: {
              productName,
              quantity,
              bomId: bom.id
            }
          }
        },
        include: {
          orderItems: true
        }
      });
      
      res.json(order);
    }
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get all orders
app.get('/orders', async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      include: {
        orderItems: {
          include: {
            bom: {
              include: {
                bomItems: {
                  include: {
                    material: true
                  }
                }
              }
            }
          }
        }
      }
    });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update order item status
app.put('/order-items/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const orderItem = await prisma.orderItem.update({
      where: { id: req.params.id },
      data: { status }
    });
    res.json(orderItem);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// 4. MRP Calculation
app.post('/mrp/run', async (req, res) => {
  try {
    const { orderId, orderItemId } = req.body;
    
    let orderItem;
    
    if (orderItemId) {
      // Run MRP for a specific order item
      orderItem = await prisma.orderItem.findUnique({
        where: { id: orderItemId },
        include: {
          bom: {
            include: {
              bomItems: {
                include: {
                  material: true
                }
              }
            }
          }
        }
      });
      
      if (!orderItem) {
        return res.status(404).json({ error: 'Order item not found' });
      }
    } else {
      // Run MRP for all order items in the order
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: {
          orderItems: {
            include: {
              bom: {
                include: {
                  bomItems: {
                    include: {
                      material: true
                    }
                  }
                }
              }
            }
          }
        }
      });
      
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      
      const mrpResult = [];
      let hasShortage = false;
      
      // Aggregate material requirements from all order items
      const materialRequirements = new Map();
      
      for (const item of order.orderItems) {
        for (const bomItem of item.bom.bomItems) {
          const requiredQty = bomItem.quantity * item.quantity;
          const currentMaterial = bomItem.material;
          
          if (materialRequirements.has(currentMaterial.id)) {
            materialRequirements.get(currentMaterial.id).requiredQty += requiredQty;
          } else {
            materialRequirements.set(currentMaterial.id, {
              materialName: currentMaterial.name,
              materialId: currentMaterial.id,
              requiredQty,
              currentStock: currentMaterial.stockQty
            });
          }
        }
      }
      
      // Calculate shortages
      for (const [materialId, req] of materialRequirements) {
        const shortage = Math.max(0, req.requiredQty - req.currentStock);
        
        if (shortage > 0) {
          hasShortage = true;
        }
        
        mrpResult.push({
          materialName: req.materialName,
          materialId: req.materialId,
          requiredQty: req.requiredQty,
          currentStock: req.currentStock,
          shortage
        });
      }
      
      // Update order status
      const updatedOrder = await prisma.order.update({
        where: { id: orderId },
        data: {
          status: hasShortage ? '缺料' : '就绪'
        }
      });
      
      res.json({
        orderId,
        customerName: order.customerName,
        status: updatedOrder.status,
        materials: mrpResult
      });
      return;
    }
    
    // Calculate MRP for single order item
    const mrpResult = [];
    let hasShortage = false;
    
    for (const bomItem of orderItem.bom.bomItems) {
      const requiredQty = bomItem.quantity * orderItem.quantity;
      const currentMaterial = bomItem.material;
      const shortage = Math.max(0, requiredQty - currentMaterial.stockQty);
      
      if (shortage > 0) {
        hasShortage = true;
      }
      
      mrpResult.push({
        materialName: currentMaterial.name,
        materialId: currentMaterial.id,
        requiredQty,
        currentStock: currentMaterial.stockQty,
        shortage
      });
    }
    
    // Update order item status
    const updatedOrderItem = await prisma.orderItem.update({
      where: { id: orderItemId },
      data: {
        status: hasShortage ? '缺料' : '就绪'
      }
    });
    
    res.json({
      orderItemId,
      productName: orderItem.productName,
      status: updatedOrderItem.status,
      materials: mrpResult
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Lock inventory for an order item
app.post('/order-items/:id/lock-inventory', async (req, res) => {
  try {
    const orderItem = await prisma.orderItem.findUnique({
      where: { id: req.params.id },
      include: {
        bom: {
          include: {
            bomItems: {
              include: {
                material: true
              }
            }
          }
        }
      }
    });

    if (!orderItem) {
      return res.status(404).json({ error: 'Order item not found' });
    }

    // Check if this is a direct sale product (直卖成品)
    const directSaleProduct = await prisma.material.findFirst({
      where: {
        name: orderItem.productName,
        type: '直卖成品'
      }
    });

    if (directSaleProduct) {
      // Direct sale product - check stock and lock inventory
      const requiredQty = orderItem.quantity;
      const availableQty = directSaleProduct.stockQty - (directSaleProduct.reservedQty || 0);
      
      if (availableQty < requiredQty) {
        return res.status(400).json({ 
          error: `Insufficient available stock for direct sale product: ${directSaleProduct.name}. Required: ${requiredQty}, Available: ${availableQty}`
        });
      }

      // Create reservation for the direct sale product
      await prisma.materialReservation.create({
        data: {
          materialId: directSaleProduct.id,
          orderItemId: orderItem.id,
          quantity: requiredQty
        }
      });

      // Update material reservedQty
      await prisma.material.update({
        where: { id: directSaleProduct.id },
        data: {
          reservedQty: {
            increment: requiredQty
          }
        }
      });

      // Update order item status to 已完成 (direct sale products are already finished)
      await prisma.orderItem.update({
        where: { id: req.params.id },
        data: {
          status: '已完成'
        }
      });

      // Check if all order items in the order are completed
      const updatedOrder = await prisma.order.findUnique({
        where: { id: orderItem.orderId },
        include: {
          orderItems: true
        }
      });

      const allItemsCompleted = updatedOrder.orderItems.every(item => item.status === '已完成');
      
      if (allItemsCompleted) {
        // Update order status to 待发货
        await prisma.order.update({
          where: { id: orderItem.orderId },
          data: {
            status: '待发货'
          }
        });
      }

      res.json({ message: 'Direct sale product inventory locked and marked as completed' });
      return;
    }

    // Check if materials are sufficient for regular BOM products
    for (const bomItem of orderItem.bom.bomItems) {
      const requiredQty = bomItem.quantity * orderItem.quantity;
      const availableQty = bomItem.material.stockQty - bomItem.material.reservedQty;
      
      if (availableQty < requiredQty) {
        return res.status(400).json({ 
          error: `Insufficient available stock for material: ${bomItem.material.name}. Required: ${requiredQty}, Available: ${availableQty}`
        });
      }
    }

    // Create reservations and update material reservedQty
    for (const bomItem of orderItem.bom.bomItems) {
      const requiredQty = bomItem.quantity * orderItem.quantity;
      
      // Check if reservation already exists for this order item and material
      const existingReservation = await prisma.materialReservation.findFirst({
        where: {
          materialId: bomItem.material.id,
          orderItemId: orderItem.id
        }
      });
      
      if (existingReservation) {
        // Material already locked for this order item, skip
        console.log(`Material ${bomItem.material.name} already locked for this order item, skipping`);
        continue;
      }
      
      // Create reservation
      await prisma.materialReservation.create({
        data: {
          materialId: bomItem.material.id,
          orderItemId: orderItem.id,
          quantity: requiredQty
        }
      });

      // Update material reservedQty
      await prisma.material.update({
        where: { id: bomItem.material.id },
        data: {
          reservedQty: {
            increment: requiredQty
          }
        }
      });
    }

    // Update order item status to 就绪
    await prisma.orderItem.update({
      where: { id: req.params.id },
      data: {
        status: '就绪'
      }
    });

    res.json({ message: 'Inventory locked successfully' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Cancel inventory reservations for an order item
app.post('/order-items/:id/unlock-inventory', async (req, res) => {
  try {
    const orderItem = await prisma.orderItem.findUnique({
      where: { id: req.params.id },
      include: {
        materialReservations: true
      }
    });

    if (!orderItem) {
      return res.status(404).json({ error: 'Order item not found' });
    }

    // Delete reservations and update material reservedQty
    for (const reservation of orderItem.materialReservations) {
      // Update material reservedQty
      await prisma.material.update({
        where: { id: reservation.materialId },
        data: {
          reservedQty: {
            decrement: reservation.quantity
          }
        }
      });

      // Delete reservation
      await prisma.materialReservation.delete({
        where: { id: reservation.id }
      });
    }

    // Update order item status to 待处理
    await prisma.orderItem.update({
      where: { id: req.params.id },
      data: {
        status: '待处理'
      }
    });

    res.json({ message: 'Inventory unlocked successfully' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Cancel order
app.post('/orders/:id/cancel', async (req, res) => {
  try {
    // Fetch order with order items and their reservations
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        orderItems: {
          include: {
            materialReservations: true,
            bom: {
              include: {
                bomItems: {
                  include: {
                    material: true
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Release all material reservations for all order items
    for (const orderItem of order.orderItems) {
      if (orderItem.materialReservations && orderItem.materialReservations.length > 0) {
        for (const reservation of orderItem.materialReservations) {
          // Decrement reservedQty on material
          await prisma.material.update({
            where: { id: reservation.materialId },
            data: {
              reservedQty: {
                decrement: reservation.quantity
              }
            }
          });
          
          // Delete the reservation
          await prisma.materialReservation.delete({
            where: { id: reservation.id }
          });
        }
      }

      // If order item was completed, handle inventory and update status
      if (orderItem.status === '已完成') {
        const isDirectSale = !orderItem.bomId || orderItem.bomId === '';
        
        if (isDirectSale) {
          // Direct-sale product: release lock if exists, do not restore inventory
          // Lock is already released in the previous loop (step 1)
          // No additional inventory action needed
        } else if (orderItem.bom && orderItem.bom.bomItems) {
          // BOM product: change finished product type from 成品 to 直卖成品
          const finishedProduct = await prisma.material.findFirst({
            where: {
              name: orderItem.productName,
              type: '成品'
            }
          });
          
          if (finishedProduct) {
            // Change type from 成品 to 直卖成品 and mark as temporary
            await prisma.material.update({
              where: { id: finishedProduct.id },
              data: {
                type: '直卖成品',
                isTemporaryDirectSale: true
              }
            });
          }
        }

        // Update order item status to 取消
        await prisma.orderItem.update({
          where: { id: orderItem.id },
          data: {
            status: '取消'
          }
        });
      }
    }

    // Update order status to 取消
    const updatedOrder = await prisma.order.update({
      where: { id: req.params.id },
      data: {
        status: '取消'
      }
    });
    
    res.json(updatedOrder);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Update order
app.put('/orders/:id', async (req, res) => {
  try {
    const { customerName, customerRequirements, items } = req.body;
    
    // Update order basic info
    const order = await prisma.order.update({
      where: { id: req.params.id },
      data: {
        customerName,
        customerRequirements
      }
    });

    // If items are provided, update order items
    if (items && items.length > 0) {
      // Delete existing order items
      await prisma.orderItem.deleteMany({
        where: { orderId: req.params.id }
      });

      // Create new order items
      for (const item of items) {
        await prisma.orderItem.create({
          data: {
            orderId: req.params.id,
            productName: item.productName,
            quantity: item.quantity,
            bomId: item.bomId
          }
        });
      }
    }

    // Fetch updated order with items
    const updatedOrder = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        orderItems: {
          include: {
            bom: {
              include: {
                bomItems: {
                  include: {
                    material: true
                  }
                }
              }
            }
          }
        }
      }
    });

    res.json(updatedOrder);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Fulfill individual order item
app.post('/order-items/:id/fulfill', async (req, res) => {
  try {
    console.log('=== Fulfilling order item:', req.params.id);
    
    const orderItem = await prisma.orderItem.findUnique({
      where: { id: req.params.id },
      include: {
        bom: {
          include: {
            bomItems: {
              include: {
                material: true
              }
            }
          }
        },
        materialReservations: true,
        order: {
          include: {
            orderItems: true
          }
        }
      }
    });

    if (!orderItem) {
      return res.status(404).json({ error: 'Order item not found' });
    }

    console.log('Order item status:', orderItem.status);

    if (orderItem.status !== '就绪') {
      return res.status(400).json({ error: 'Order item must be in 就绪 status to fulfill' });
    }

    // Release material reservations for this order item
    if (orderItem.materialReservations && orderItem.materialReservations.length > 0) {
      console.log('Releasing', orderItem.materialReservations.length, 'reservations');
      for (const reservation of orderItem.materialReservations) {
        console.log('  Releasing reservation for material:', reservation.materialId, 'qty:', reservation.quantity);
        // Decrement reservedQty on material
        await prisma.material.update({
          where: { id: reservation.materialId },
          data: {
            reservedQty: {
              decrement: reservation.quantity
            }
          }
        });
        
        // Delete the reservation
        await prisma.materialReservation.delete({
          where: { id: reservation.id }
        });
      }
    }

    // Deduct inventory for each material
    console.log('Deducting inventory for', orderItem.bom.bomItems.length, 'materials');
    for (const bomItem of orderItem.bom.bomItems) {
      const requiredQty = bomItem.quantity * orderItem.quantity;
      
      const material = await prisma.material.findUnique({
        where: { id: bomItem.material.id }
      });

      if (!material) {
        return res.status(404).json({ error: 'Material not found' });
      }

      console.log('  Material:', material.name, 'required:', requiredQty, 'available:', material.stockQty);

      if (material.stockQty < requiredQty) {
        return res.status(400).json({ error: 'Insufficient stock for material: ' + material.name });
      }

      // Update stock
      await prisma.material.update({
        where: { id: bomItem.material.id },
        data: {
          stockQty: {
            decrement: requiredQty
          }
        }
      });

      // Log the transaction
      await prisma.inventoryLog.create({
        data: {
          materialId: bomItem.material.id,
          changeQty: -requiredQty,
          type: 'OUT'
        }
      });
    }

    // Update order item status
    console.log('Updating order item status to 已完成');
    await prisma.orderItem.update({
      where: { id: req.params.id },
      data: {
        status: '已完成'
      }
    });

    // Add finished product to inventory immediately for this order item
    console.log('Adding finished product to inventory:', orderItem.productName, 'qty:', orderItem.quantity);
    // Check if product material already exists by name (regardless of type)
    const existingProduct = await prisma.material.findFirst({
      where: {
        name: orderItem.productName,
        type: {
          in: ['成品', '直卖成品']
        }
      }
    });
    
    if (existingProduct) {
      // Update existing product stock
      await prisma.material.update({
        where: { id: existingProduct.id },
        data: {
          stockQty: {
            increment: orderItem.quantity
          }
        }
      });
      
      // Log the transaction
      await prisma.inventoryLog.create({
        data: {
          materialId: existingProduct.id,
          changeQty: orderItem.quantity,
          type: 'IN'
        }
      });
    } else {
      // Create new finished product material
      const newProduct = await prisma.material.create({
        data: {
          name: orderItem.productName,
          sku: `FINISHED-${orderItem.productName}`,
          type: '成品',
          stockQty: orderItem.quantity
        }
      });
      
      // Log the transaction
      await prisma.inventoryLog.create({
        data: {
          materialId: newProduct.id,
          changeQty: orderItem.quantity,
          type: 'IN'
        }
      });
    }

    // Fetch updated order items to check if all are completed
    const updatedOrder = await prisma.order.findUnique({
      where: { id: orderItem.orderId },
      include: {
        orderItems: true
      }
    });

    // Check if all order items in the order are completed
    const allItemsCompleted = updatedOrder.orderItems.every(item => item.status === '已完成');
    console.log('All items completed?', allItemsCompleted);
    console.log('Order items statuses:', updatedOrder.orderItems.map(i => ({ name: i.productName, status: i.status })));
    
    if (allItemsCompleted) {
      console.log('Updating order status to 待发货');
      // Update order status to 待发货
      await prisma.order.update({
        where: { id: orderItem.orderId },
        data: {
          status: '待发货'
        }
      });
    }

    res.json({
      orderItemId: req.params.id,
      productName: orderItem.productName,
      status: '已完成',
      materials: orderItem.bom.bomItems
    });
  } catch (error) {
    console.error('Error fulfilling order item:', error);
    res.status(400).json({ error: error.message });
  }
});

// 5. Inventory In
app.post('/inventory/in', async (req, res) => {
  try {
    const { materialId, changeQty } = req.body;
    
    if (changeQty <= 0) {
      return res.status(400).json({ error: 'Quantity must be positive' });
    }
    
    const material = await prisma.material.findUnique({
      where: { id: materialId }
    });
    
    if (!material) {
      return res.status(404).json({ error: 'Material not found' });
    }
    
    // Update stock
    const updatedMaterial = await prisma.material.update({
      where: { id: materialId },
      data: {
        stockQty: {
          increment: changeQty
        }
      }
    });
    
    // Log the transaction
    const log = await prisma.inventoryLog.create({
      data: {
        materialId,
        changeQty,
        type: 'IN'
      }
    });
    
    res.json({
      material: updatedMaterial,
      log
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// 5. Inventory Out
app.post('/inventory/out', async (req, res) => {
  try {
    const { materialId, changeQty } = req.body;
    
    if (changeQty <= 0) {
      return res.status(400).json({ error: 'Quantity must be positive' });
    }
    
    const material = await prisma.material.findUnique({
      where: { id: materialId }
    });
    
    if (!material) {
      return res.status(404).json({ error: 'Material not found' });
    }
    
    if (material.stockQty < changeQty) {
      return res.status(400).json({ error: 'Insufficient stock' });
    }
    
    // Update stock
    const updatedMaterial = await prisma.material.update({
      where: { id: materialId },
      data: {
        stockQty: {
          decrement: changeQty
        }
      }
    });
    
    // Log the transaction
    const log = await prisma.inventoryLog.create({
      data: {
        materialId,
        changeQty: -changeQty,
        type: 'OUT'
      }
    });
    
    res.json({
      material: updatedMaterial,
      log
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get inventory logs
app.get('/inventory/logs', async (req, res) => {
  try {
    const logs = await prisma.inventoryLog.findMany({
      include: {
        material: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get material reservations grouped by material
app.get('/material-reservations', async (req, res) => {
  try {
    const reservations = await prisma.materialReservation.findMany({
      include: {
        material: true,
        orderItem: {
          include: {
            order: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
    res.json(reservations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete material reservation
app.delete('/material-reservations/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const reservation = await prisma.materialReservation.findUnique({
      where: { id },
      include: {
        material: true,
        orderItem: true
      }
    });
    
    if (!reservation) {
      return res.status(404).json({ error: 'Reservation not found' });
    }
    
    // Decrement reservedQty on material
    await prisma.material.update({
      where: { id: reservation.materialId },
      data: {
        reservedQty: {
          decrement: reservation.quantity
        }
      }
    });
    
    // Delete the reservation
    await prisma.materialReservation.delete({
      where: { id }
    });
    
    // Revert order item status to 待处理 when reservation is released
    let statusReverted = false;
    if (reservation.material.type === '直卖成品' && reservation.orderItem.status === '已完成') {
      // Direct-sale product: revert from 已完成 to 待处理
      await prisma.orderItem.update({
        where: { id: reservation.orderItemId },
        data: {
          status: '待处理'
        }
      });
      statusReverted = true;
    } else if (reservation.material.type !== '直卖成品' && reservation.orderItem.status === '就绪') {
      // BOM product: revert from 就绪 to 待处理
      await prisma.orderItem.update({
        where: { id: reservation.orderItemId },
        data: {
          status: '待处理'
        }
      });
      statusReverted = true;
    }

    // If order item status was reverted, check if parent order status needs to be updated
    if (statusReverted) {
      const order = await prisma.order.findUnique({
        where: { id: reservation.orderItem.orderId },
        include: {
          orderItems: true
        }
      });

      if (order && order.status === '待发货') {
        // Check if all items are still completed
        const allItemsCompleted = order.orderItems.every(item => item.status === '已完成');
        if (!allItemsCompleted) {
          // Revert order status to 待处理
          await prisma.order.update({
            where: { id: order.id },
            data: {
              status: '待处理'
            }
          });
        }
      }
    }
    
    res.json({ success: true });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Add finished product to inventory manually
app.post('/finished-products', async (req, res) => {
  try {
    const { productName, quantity } = req.body;
    
    if (!productName || !quantity || quantity <= 0) {
      return res.status(400).json({ error: 'Invalid input' });
    }
    
    // Check if finished product material already exists
    const existingProduct = await prisma.material.findFirst({
      where: {
        name: productName,
        type: '成品'
      }
    });
    
    if (existingProduct) {
      // Update existing finished product stock
      await prisma.material.update({
        where: { id: existingProduct.id },
        data: {
          stockQty: {
            increment: quantity
          }
        }
      });
      
      // Log the transaction
      await prisma.inventoryLog.create({
        data: {
          materialId: existingProduct.id,
          changeQty: quantity,
          type: 'IN'
        }
      });
      
      res.json({
        success: true,
        product: existingProduct,
        newStockQty: existingProduct.stockQty + quantity
      });
    } else {
      // Create new finished product material
      const newProduct = await prisma.material.create({
        data: {
          name: productName,
          sku: `FINISHED-${productName}`,
          type: '成品',
          stockQty: quantity
        }
      });
      
      // Log the transaction
      await prisma.inventoryLog.create({
        data: {
          materialId: newProduct.id,
          changeQty: quantity,
          type: 'IN'
        }
      });
      
      res.json({
        success: true,
        product: newProduct,
        newStockQty: quantity
      });
    }
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// 6. Fulfill Order
app.post('/orders/:id/fulfill', async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log('Fulfilling order with ID:', id);
    
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        orderItems: {
          include: {
            bom: {
              include: {
                bomItems: {
                  include: {
                    material: true
                  }
                }
              }
            },
            materialReservations: true
          }
        }
      }
    });
    
    if (!order) {
      console.log('Order not found with ID:', id);
      return res.status(404).json({ error: 'Order not found' });
    }
    
    console.log('Order found:', order.id, 'status:', order.status);
    
    // If order is already in 待发货 status, ship it (deduct finished products)
    if (order.status === '待发货') {
      console.log('Shipping order, deducting finished products');
      
      // Release any remaining inventory reservations
      for (const orderItem of order.orderItems) {
        if (orderItem.materialReservations && orderItem.materialReservations.length > 0) {
          for (const reservation of orderItem.materialReservations) {
            // Decrement reservedQty on material
            await prisma.material.update({
              where: { id: reservation.materialId },
              data: {
                reservedQty: {
                  decrement: reservation.quantity
                }
              }
            });
            
            // Delete the reservation
            await prisma.materialReservation.delete({
              where: { id: reservation.id }
            });
          }
        }
      }
      
      // Deduct finished products from inventory
      for (const orderItem of order.orderItems) {
        console.log('Looking for finished product:', orderItem.productName);
        
        // Check for both '成品' and '直卖成品' types
        const finishedProduct = await prisma.material.findFirst({
          where: {
            name: orderItem.productName,
            type: {
              in: ['成品', '直卖成品']
            }
          }
        });
        
        console.log('Found finished product:', finishedProduct);
        
        if (finishedProduct) {
          const actualDeduction = Math.min(orderItem.quantity, finishedProduct.stockQty);
          console.log('Deducting', actualDeduction, 'from finished product', finishedProduct.name);
          
          const newStockQty = finishedProduct.stockQty - actualDeduction;
          
          await prisma.material.update({
            where: { id: finishedProduct.id },
            data: {
              stockQty: {
                decrement: actualDeduction
              }
            }
          });
          
          // Log the transaction only if there was an actual deduction
          if (actualDeduction > 0) {
            await prisma.inventoryLog.create({
              data: {
                materialId: finishedProduct.id,
                changeQty: -actualDeduction,
                type: 'OUT'
              }
            });
          }

          // If this is a temporary direct-sale product and stock is now 0, revert to 成品
          if (finishedProduct.isTemporaryDirectSale && newStockQty === 0) {
            await prisma.material.update({
              where: { id: finishedProduct.id },
              data: {
                type: '成品',
                isTemporaryDirectSale: false
              }
            });
          }
        } else {
          console.log('Finished product not found:', orderItem.productName);
        }
      }
      
      // Update order status to 已完成
      await prisma.order.update({
        where: { id },
        data: {
          status: '已完成'
        }
      });
      
      res.json({
        orderId: id,
        customerName: order.customerName,
        status: '已完成',
        message: '订单已发货'
      });
      return;
    }
    
    // Release material reservations and deduct inventory
    for (const orderItem of order.orderItems) {
      // Release all material reservations for this order item
      if (orderItem.materialReservations && orderItem.materialReservations.length > 0) {
        for (const reservation of orderItem.materialReservations) {
          // Decrement reservedQty on material
          await prisma.material.update({
            where: { id: reservation.materialId },
            data: {
              reservedQty: {
                decrement: reservation.quantity
              }
            }
          });
          
          // Delete the reservation
          await prisma.materialReservation.delete({
            where: { id: reservation.id }
          });
        }
      }
      
      // Deduct inventory for each material if BOM exists
      if (orderItem.bom && orderItem.bom.bomItems) {
        for (const bomItem of orderItem.bom.bomItems) {
          const requiredQty = bomItem.quantity * orderItem.quantity;
          
          const material = await prisma.material.findUnique({
            where: { id: bomItem.material.id }
          });
          
          // Calculate actual deduction (deduct to 0 if insufficient)
          const actualDeduction = Math.min(requiredQty, material.stockQty);
          
          // Update stock
          await prisma.material.update({
            where: { id: bomItem.material.id },
            data: {
              stockQty: {
                decrement: actualDeduction
              }
            }
          });
          
          // Log the transaction only if there was an actual deduction
          if (actualDeduction > 0) {
            await prisma.inventoryLog.create({
              data: {
                materialId: bomItem.material.id,
                changeQty: -actualDeduction,
                type: 'OUT'
              }
            });
          }
        }
      }
    }
    
    // Check if all order items are completed
    const allItemsCompleted = order.orderItems.every(item => item.status === '已完成');
    
    // Update order status
    let newStatus = '已完成';
    if (allItemsCompleted) {
      newStatus = '待发货';
      
      // Add finished products to inventory
      for (const orderItem of order.orderItems) {
        // Check if finished product material already exists
        const existingProduct = await prisma.material.findFirst({
          where: {
            name: orderItem.productName,
            type: '成品'
          }
        });
        
        if (existingProduct) {
          // Update existing finished product stock
          await prisma.material.update({
            where: { id: existingProduct.id },
            data: {
              stockQty: {
                increment: orderItem.quantity
              }
            }
          });
          
          // Log the transaction
          await prisma.inventoryLog.create({
            data: {
              materialId: existingProduct.id,
              changeQty: orderItem.quantity,
              type: 'IN'
            }
          });
        } else {
          // Create new finished product material
          const newProduct = await prisma.material.create({
            data: {
              name: orderItem.productName,
              sku: `FINISHED-${orderItem.productName}`,
              type: '成品',
              stockQty: orderItem.quantity
            }
          });
          
          // Log the transaction
          await prisma.inventoryLog.create({
            data: {
              materialId: newProduct.id,
              changeQty: orderItem.quantity,
              type: 'IN'
            }
          });
        }
      }
    }
    
    await prisma.order.update({
      where: { id },
      data: {
        status: newStatus
      }
    });
    
    res.json({
      orderId: id,
      customerName: order.customerName,
      status: newStatus,
      materials: order.orderItems.flatMap(item => item.bom?.bomItems || [])
    });
  } catch (error) {
    console.error('Error fulfilling order:', error);
    res.status(400).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`ERP MVP API is running on port ${PORT}`);
});
