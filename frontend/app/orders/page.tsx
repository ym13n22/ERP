'use client';

import { useState, useEffect } from 'react';
import { getOrders, createOrder, fulfillOrder, getBOMs, getMaterials, updateOrderItemStatus, fulfillOrderItem, lockInventory, unlockInventory, cancelOrder, updateOrder, addFinishedProduct, getMaterialReservations } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface BOM {
  id: string;
  productName: string;
  version?: string;
  isTemplate?: boolean;
  bomItems: Array<{
    id: string;
    material: {
      id: string;
      name: string;
      type?: string;
    };
    quantity: number;
  }>;
}

interface Order {
  id: string;
  customerName?: string;
  customerRequirements?: string;
  status: string;
  createdAt: string;
  orderItems: Array<{
    id: string;
    productName: string;
    quantity: number;
    bomId: string | null;
    status: string;
    bom?: {
      bomItems?: Array<{
        quantity: number;
        material: {
          name: string;
        };
      }>;
    };
  }>;
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [boms, setBOMs] = useState<BOM[]>([]);
  const [allBOMs, setAllBOMs] = useState<BOM[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [selectedBOM, setSelectedBOM] = useState<BOM | null>(null);
  const [editableMaterials, setEditableMaterials] = useState<Array<{ materialId: string; quantity: number; type?: string }>>([]);
  const [productName, setProductName] = useState('');
  const [customProductName, setCustomProductName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [editingAddedProductIndex, setEditingAddedProductIndex] = useState<number | null>(null);
  const [editingBomId, setEditingBomId] = useState<string | null>(null);
  const [orderItems, setOrderItems] = useState<Array<{ productName: string; quantity: number; bomId: string | null }>>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerRequirements, setCustomerRequirements] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [expandedOrderItems, setExpandedOrderItems] = useState<Set<string>>(new Set());
  const [expandedAddedProducts, setExpandedAddedProducts] = useState<Set<number>>(new Set());
  const [showInventoryModal, setShowInventoryModal] = useState(false);
  const [inventoryData, setInventoryData] = useState<any>(null);
  const [lockedOrderItems, setLockedOrderItems] = useState<Set<string>>(new Set());
  const [showCancelledOrders, setShowCancelledOrders] = useState(false);
  const [showCompletedOrders, setShowCompletedOrders] = useState(false);
  const [showFinishedProductModal, setShowFinishedProductModal] = useState(false);
  const [reservations, setReservations] = useState<any[]>([]);

  const fetchOrders = async () => {
    try {
      const response = await getOrders();
      setOrders(response.data);
    } catch (error) {
      console.error('Error fetching orders:', error);
    }
  };

  const fetchBOMs = async () => {
    try {
      const response = await getBOMs();
      // Store all BOMs for material display
      setAllBOMs(response.data);
      // Filter for dropdown to show only templates
      const filteredBOMs = response.data.filter((bom: BOM) => bom.isTemplate !== false || bom.isTemplate === undefined);
      setBOMs(filteredBOMs);
      return response.data;
    } catch (error) {
      console.error('Error fetching BOMs:', error);
      return [];
    }
  };

  const getAvailableProducts = () => {
    const bomProductNames = boms.map(b => b.productName);
    const directSaleProducts = materials.filter(m => m.type === '直卖成品').map(m => m.name);
    // Combine BOM product names and direct sale product names, remove duplicates
    return Array.from(new Set([...bomProductNames, ...directSaleProducts]));
  };

  const fetchMaterials = async () => {
    console.log('fetchMaterials called');
    try {
      const response = await getMaterials();
      console.log('Materials fetched:', response.data);
      setMaterials(response.data);
    } catch (error) {
      console.error('Error fetching materials:', error);
    }
  };

  const fetchReservations = async () => {
    try {
      const response = await getMaterialReservations();
      setReservations(response.data);
    } catch (error) {
      console.error('Error fetching reservations:', error);
    }
  };

  const handleProductSelect = (productName: string) => {
    const bom = boms.find(b => b.productName === productName);
    const isDirectSale = materials.find(m => m.name === productName && m.type === '直卖成品');
    
    setSelectedBOM(bom || null);
    setCustomProductName('');
    
    if (isDirectSale) {
      // Direct sale product, no BOM needed
      setEditableMaterials([]);
    } else if (bom) {
      setEditableMaterials(bom.bomItems.map(item => ({
        materialId: item.material.id,
        quantity: item.quantity,
        type: item.material.type
      })));
    } else {
      setEditableMaterials([]);
    }
  };

  const updateEditableMaterial = (index: number, field: 'materialId' | 'quantity' | 'type', value: string | number) => {
    const updated = [...editableMaterials];
    updated[index] = { ...updated[index], [field]: value };
    setEditableMaterials(updated);
  };

  const removeEditableMaterial = (index: number) => {
    setEditableMaterials(editableMaterials.filter((_, i) => i !== index));
  };

  const addEditableMaterial = () => {
    setEditableMaterials([...editableMaterials, { materialId: '', quantity: 1, type: '' }]);
  };

  useEffect(() => {
    fetchOrders();
    fetchBOMs();
    fetchMaterials();
    fetchReservations();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Check if a direct-sale product (直卖成品) is selected
    const isDirectSale = materials.find(m => m.name === productName && m.type === '直卖成品');
    
    // When editing an added product, allow saving without selectedBOM
    // Also allow adding direct-sale products without BOM
    if (editingAddedProductIndex === null && !selectedBOM && !isDirectSale) {
      alert('请选择产品');
      return;
    }

    // When editing, use the existing bomId if no BOM is selected
    let bomId: string | null = selectedBOM?.id || null;
    if (!bomId && editingAddedProductIndex !== null) {
      bomId = editingBomId || null;
    }
    
    // For direct-sale products, bomId should be null
    if (isDirectSale) {
      bomId = null;
    }
    
    // Skip BOM modification logic when editing without selectedBOM or for direct-sale products
    if (selectedBOM && !isDirectSale) {
      // Check if materials were modified (additions, removals, or changes)
      const isModified = editableMaterials.length !== selectedBOM.bomItems.length ||
        editableMaterials.some((item, index) => {
          const originalItem = selectedBOM.bomItems[index];
          if (!originalItem) return true;
          return item.materialId !== originalItem.material.id || item.quantity !== originalItem.quantity;
        });
    
      if (isModified && selectedBOM) {
        console.log('Entering BOM variant creation logic');
        
        // Validate all materials have valid materialId
        const invalidMaterial = editableMaterials.find(item => !item.materialId);
        if (invalidMaterial) {
          alert('请确保所有物料都已选择');
          return;
        }

        // Validate no duplicate materialIds
        const materialIds = editableMaterials.map(item => item.materialId);
        const duplicateIds = materialIds.filter((id, index) => materialIds.indexOf(id) !== index);
        if (duplicateIds.length > 0) {
          alert('不能添加重复的物料');
          return;
        }

        const shouldSave = confirm('物料已修改，是否保存到原始配置？\n\n点击"保存"更新原始配置\n点击"不保存"创建临时配置');
        
        if (shouldSave) {
          // Update original BOM with modified materials
          try {
            // Delete existing BOM items
            for (const bomItem of selectedBOM.bomItems) {
              await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/bom-items/${bomItem.id}`, {
                method: 'DELETE'
              });
            }
            
            // Create new BOM items with modified materials
            for (const item of editableMaterials) {
              await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/bom-items`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  bomId: selectedBOM.id,
                  materialId: item.materialId,
                  quantity: item.quantity
                })
              });
            }
            
            bomId = selectedBOM.id;
            await fetchBOMs();
            alert('已更新原始配置');
          } catch (error: any) {
            console.error('BOM update failed:', error);
            alert('更新配置失败，将使用原始配置创建订单');
            bomId = selectedBOM.id;
          }
        } else {
          // Create new BOM variant with isTemplate=false
          try {
            const timestamp = Date.now();
            const newVersion = `v${timestamp}`;
            
            console.log('Creating temporary config with version:', newVersion);
            console.log('ProductName:', productName);
            console.log('ParentBOMId:', selectedBOM.id);
            console.log('Items:', editableMaterials);
            
            const createBOMData = {
              productName,
              version: newVersion,
              isTemplate: false,
              items: editableMaterials.map(item => ({
                materialId: item.materialId,
                quantity: item.quantity
              })),
              parentBomId: selectedBOM.id
            };

            console.log('Sending BOM creation data:', JSON.stringify(createBOMData, null, 2));

            const bomResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/boms`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(createBOMData)
            });

            console.log('BOM response status:', bomResponse.status);
            
            if (!bomResponse.ok) {
              const errorData = await bomResponse.json();
              console.error('BOM creation error response:', errorData);
              throw new Error(errorData.error || 'Failed to create BOM variant');
            }

            const bom = await bomResponse.json();
            console.log('BOM created successfully:', bom);
            bomId = bom.id;
            await fetchBOMs();
          } catch (error: any) {
            console.error('BOM creation failed:', error);
            alert('创建临时配置失败，将使用原始配置');
            bomId = selectedBOM.id;
          }
        }
      }
    }

    // Add or update product in orderItems
    const finalProductName = customProductName || productName || (selectedBOM?.productName || '');
    
    const newItem = {
      productName: finalProductName,
      quantity: quantity,
      bomId: bomId
    };

    if (editingAddedProductIndex !== null) {
      // Update existing product - replace at the index
      const newItems = [...orderItems];
      newItems[editingAddedProductIndex] = newItem;
      setOrderItems(newItems);
    } else {
      // Add new product
      setOrderItems([...orderItems, newItem]);
    }
    
    // Reset form
    setProductName('');
    setCustomProductName('');
    setQuantity(1);
    setSelectedBOM(null);
    setEditableMaterials([]);
    setEditingAddedProductIndex(null);
    setEditingBomId(null);
  };

  const toggleOrderItem = (orderItemId: string) => {
    const newExpanded = new Set(expandedOrderItems);
    if (newExpanded.has(orderItemId)) {
      newExpanded.delete(orderItemId);
    } else {
      newExpanded.add(orderItemId);
    }
    setExpandedOrderItems(newExpanded);
  };

  const handleAddFinishedProductToOrder = (productName: string) => {
    setOrderItems([...orderItems, { productName, quantity, bomId: '' }]);
    setShowFinishedProductModal(false);
  };

  const handleViewInventory = (item: any) => {
    setInventoryData(item);
    setShowInventoryModal(true);
  };

  const handleLockInventory = async (orderItemId: string) => {
    try {
      await lockInventory(orderItemId);
      alert('库存锁定成功');
      const newLocked = new Set(lockedOrderItems);
      newLocked.add(orderItemId);
      setLockedOrderItems(newLocked);
      fetchOrders();
      fetchReservations();
      // Refresh inventory data
      const updatedOrder = await getOrders();
      const updatedOrderItem = updatedOrder.data.find((o: any) => o.orderItems.find((i: any) => i.id === orderItemId))?.orderItems.find((i: any) => i.id === orderItemId);
      if (updatedOrderItem) {
        setInventoryData(updatedOrderItem);
      }
    } catch (error) {
      console.error('Error locking inventory:', error);
      alert('锁定库存失败');
    }
  };

  const handleUnlockInventory = async (orderItemId: string) => {
    try {
      await unlockInventory(orderItemId);
      alert('库存解锁成功');
      const newLocked = new Set(lockedOrderItems);
      newLocked.delete(orderItemId);
      setLockedOrderItems(newLocked);
      fetchOrders();
      fetchReservations();
      // Refresh inventory data
      const updatedOrder = await getOrders();
      const updatedOrderItem = updatedOrder.data.find((o: any) => o.orderItems.find((i: any) => i.id === orderItemId))?.orderItems.find((i: any) => i.id === orderItemId);
      if (updatedOrderItem) {
        setInventoryData(updatedOrderItem);
      }
    } catch (error) {
      console.error('Error unlocking inventory:', error);
      alert('解锁库存失败');
    }
  };

  const handleFulfill = async (orderId: string, currentStatus?: string) => {
    // Show confirmation dialog for non-就绪 orders
    if (currentStatus && currentStatus !== '就绪' && currentStatus !== '待发货') {
      const confirmed = confirm(`订单当前状态为"${currentStatus}"，确认要完成订单吗？\n\n库存不足的物料将扣除到0。`);
      if (!confirmed) return;
    }
    try {
      await fulfillOrder(orderId);
      fetchOrders();
      if (currentStatus === '待发货') {
        alert('发货成功');
      } else {
        alert('订单已完成');
      }
    } catch (error: any) {
      console.error('Error fulfilling order:', error);
      alert(`完成订单失败: ${error.response?.data?.error || error.message}`);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      await cancelOrder(orderId);
      fetchOrders();
      alert('订单已取消');
    } catch (error) {
      console.error('Error cancelling order:', error);
      alert('取消订单失败');
    }
  };

  const handleEditOrder = (order: any) => {
    setIsEditing(true);
    setEditingOrderId(order.id);
    setCustomerName(order.customerName || '');
    setCustomerRequirements(order.customerRequirements || '');
    setOrderItems(order.orderItems?.map((item: any) => ({
      productName: item.productName,
      quantity: item.quantity,
      bomId: item.bomId || null
    })) || []);
    // Scroll to top of page
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditingOrderId(null);
    setCustomerName('');
    setCustomerRequirements('');
    setOrderItems([]);
    setEditingAddedProductIndex(null);
    setEditingBomId(null);
  };

  const handleCompleteOrder = async () => {
    if (!customerName) {
      alert('请填写客户名称');
      return;
    }

    if (orderItems.length === 0) {
      alert('请至少添加一个产品');
      return;
    }

    try {
      if (isEditing && editingOrderId) {
        // Update existing order
        await updateOrder(editingOrderId, {
          customerName,
          customerRequirements,
          items: orderItems
        });
        alert('订单修改成功');
      } else {
        // Create new order
        await createOrder({ 
          items: orderItems,
          customerName,
          customerRequirements 
        });
        alert('订单创建成功');
      }
      
      // Reset form
      handleCancelEdit();
      fetchOrders();
      fetchBOMs();
    } catch (error) {
      console.error('Error saving order:', error);
      alert(isEditing ? '订单修改失败' : '订单创建失败');
    }
  };

  const toggleAddedProduct = (index: number) => {
    const newExpanded = new Set(expandedAddedProducts);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedAddedProducts(newExpanded);
  };

  const handleEditAddedProduct = async (index: number) => {
    const item = orderItems[index];
    const bom = allBOMs.find(b => b.id === item.bomId);
    setProductName(bom?.productName || item.productName);
    setCustomProductName(item.productName);
    setQuantity(item.quantity);
    setEditingAddedProductIndex(index);
    setEditingBomId(item.bomId);
    setSelectedBOM(bom || null);
    if (bom && bom.bomItems) {
      setEditableMaterials(bom.bomItems.map((bi: any) => ({
        materialId: bi.materialId,
        quantity: bi.quantity,
        type: bi.material?.type
      })));
    } else {
      setEditableMaterials([]);
    }
    // Don't remove the item from orderItems - we'll replace it when saving
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case '就绪': return 'text-green-600';
      case '缺料': return 'text-red-600';
      case '已完成': return 'text-blue-600';
      case '取消': return 'text-gray-500';
      default: return 'text-gray-600';
    }
  };

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-6">订单管理</h1>
      
      <div className="grid grid-cols-2 gap-6 mb-6">
        <Card>
          <CardHeader>
            <CardTitle>订单信息</CardTitle>
          </CardHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="customerName">客户名称</Label>
              <Input
                id="customerName"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                disabled={isEditing}
                className={isEditing ? 'bg-gray-100' : ''}
              />
            </div>
            <div>
              <Label htmlFor="customerRequirements">客户需求</Label>
              <Input
                id="customerRequirements"
                value={customerRequirements}
                onChange={(e) => setCustomerRequirements(e.target.value)}
              />
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>产品信息</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="flex gap-4 items-end">
                <div className="flex-1">
                  <Label htmlFor="productName">产品名称</Label>
                  <select
                    className="w-full h-10 rounded-md border border-input bg-background px-3"
                    value={productName}
                    onChange={(e) => {
                      setProductName(e.target.value);
                      handleProductSelect(e.target.value);
                    }}
                  >
                    <option value="">选择产品</option>
                    {getAvailableProducts().map((productName) => (
                      <option key={productName} value={productName}>{productName}</option>
                    ))}
                  </select>
                </div>
                <div className="w-32">
                  <Label htmlFor="quantity">数量</Label>
                  <Input
                    id="quantity"
                    type="number"
                    value={quantity}
                    onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
                    required
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="customProductName">自定义产品名称（可选）</Label>
                <Input
                  id="customProductName"
                  value={customProductName}
                  onChange={(e) => setCustomProductName(e.target.value)}
                  placeholder="留空则使用原产品名称"
                />
              </div>

              {selectedBOM && (
                <div>
                  <Label>物料清单（可修改）</Label>
                  {editableMaterials.map((item, index) => (
                    <div key={index} className="flex gap-2 mt-2">
                      <select
                        className="w-32 h-10 rounded-md border border-input bg-background px-3"
                        value={item.type}
                        onChange={(e) => updateEditableMaterial(index, 'type', e.target.value)}
                      >
                        <option value="">选择类型</option>
                        {Array.from(new Set(materials.map(m => m.type).filter(Boolean))).map((type, idx) => (
                          <option key={idx} value={type}>{type}</option>
                        ))}
                      </select>
                      <select
                        className="flex-1 h-10 rounded-md border border-input bg-background px-3"
                        value={item.materialId}
                        onChange={(e) => updateEditableMaterial(index, 'materialId', e.target.value)}
                        disabled={!item.type}
                        required
                      >
                        <option value="">选择物料</option>
                        {item.type ? materials.filter(m => m.type === item.type).map((m) => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        )) : []}
                      </select>
                      <Input
                        type="number"
                        value={item.quantity}
                        onChange={(e) => updateEditableMaterial(index, 'quantity', parseInt(e.target.value) || 1)}
                        className="w-24"
                        required
                      />
                      <Button type="button" variant="destructive" onClick={() => removeEditableMaterial(index)}>
                        删除
                      </Button>
                    </div>
                  ))}
                  <Button type="button" variant="outline" onClick={addEditableMaterial} className="mt-2">
                    添加物料
                  </Button>
                </div>
              )}

              <Button type="submit">{editingAddedProductIndex !== null ? '保存产品订单' : '添加产品到订单'}</Button>
            </form>

            {orderItems.length > 0 && (
              <div className="border-t pt-4">
                <h3 className="text-lg font-semibold mb-2">已添加的产品</h3>
                {orderItems.map((item, index) => {
                  const isDirectSale = !item.bomId || item.bomId === '';
                  return (
                    <div key={index} className="border rounded mb-2">
                      <div 
                        className="flex justify-between items-center p-2 cursor-pointer hover:bg-gray-50"
                        onClick={() => !isDirectSale && toggleAddedProduct(index)}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{item.productName}</span>
                          <span className="text-gray-600">x {item.quantity}</span>
                          {!isDirectSale && (
                            <span className="text-gray-500 text-sm ml-2">
                              {expandedAddedProducts.has(index) ? '▼' : '▶'}
                            </span>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditAddedProduct(index);
                            }}
                          >
                            修改
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              const newItems = orderItems.filter((_, i) => i !== index);
                              setOrderItems(newItems);
                            }}
                          >
                            删除
                          </Button>
                        </div>
                      </div>
                      {expandedAddedProducts.has(index) && !isDirectSale && (
                        <div className="p-4 bg-gray-50 border-t">
                          <h4 className="font-semibold mb-2">物料清单</h4>
                          {item.bomId && (() => {
                            const bom = allBOMs.find(b => b.id === item.bomId);
                            if (bom && bom.bomItems) {
                              return bom.bomItems.map((bomItem: any, idx: number) => (
                                <div key={idx} className="flex justify-between text-sm py-1">
                                  <span>{bomItem.material?.name || '未知物料'}</span>
                                  <span>x {bomItem.quantity * item.quantity}</span>
                                </div>
                              ));
                            }
                            return <p className="text-gray-500 text-sm">无物料信息</p>
                          })()}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex gap-4">
        {isEditing && (
          <Button onClick={handleCancelEdit} variant="outline" className="w-full">取消编辑</Button>
        )}
        <Button onClick={handleCompleteOrder} className="w-full">{isEditing ? '保存修改' : '完成订单'}</Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>订单列表</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>客户名称</TableHead>
                <TableHead>产品配置</TableHead>
                <TableHead>状态</TableHead>
                <TableHead>创建时间</TableHead>
                <TableHead>操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.filter(o => o.status !== '已完成' && o.status !== '取消').map((order) => (
                <>
                  <TableRow key={order.id}>
                    <TableCell>{order.customerName || '-'}</TableCell>
                    <TableCell>
                      {order.orderItems && order.orderItems.length > 0 ? (
                        order.orderItems.map((item, idx) => (
                          <div key={item.id} className="flex items-center gap-2">
                            <button
                              onClick={() => toggleOrderItem(item.id)}
                              className="text-blue-500 hover:text-blue-700 text-sm"
                            >
                              {expandedOrderItems.has(item.id) ? '▼' : '▶'}
                            </button>
                            <span>{item.productName} x {item.quantity}</span>
                            <span className={getStatusColor(item.status)}>({item.status})</span>
                          </div>
                        ))
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell className={getStatusColor(order.status)}>
                      {order.status}
                    </TableCell>
                    <TableCell>{new Date(order.createdAt).toLocaleString()}</TableCell>
                    <TableCell>
                    {order.status === '待处理' && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => handleEditOrder(order)}>修改</Button>
                        <Button size="sm" variant="outline" onClick={() => handleCancelOrder(order.id)}>取消</Button>
                        <Button size="sm" variant="outline" onClick={() => handleFulfill(order.id, order.status)}>已完成</Button>
                      </>
                    )}
                    {order.status === '就绪' && (
                      <Button size="sm" variant="destructive" onClick={() => handleFulfill(order.id, order.status)}>已完成</Button>
                    )}
                    {order.status === '待发货' && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => handleCancelOrder(order.id)}>取消</Button>
                        <Button size="sm" variant="destructive" onClick={() => handleFulfill(order.id, order.status)}>发货</Button>
                      </>
                    )}
                  </TableCell>
                  </TableRow>
                  {order.orderItems && order.orderItems.map((item) => {
                    const isDirectSale = !item.bomId || item.bomId === '';
                    return expandedOrderItems.has(item.id) ? (
                      <TableRow key={`${order.id}-${item.id}-materials`}>
                        <TableCell colSpan={5}>
                          <div className="bg-gray-50 p-4 ml-8">
                            <div className="flex justify-between items-center mb-2">
                              <h4 className="font-semibold">{item.productName} - {isDirectSale ? '直卖成品' : '物料清单'}</h4>
                              <div className="flex gap-2">
                                {!isDirectSale && item.status === '待处理' && !lockedOrderItems.has(item.id) && (
                                  <Button size="sm" onClick={() => handleViewInventory(item)}>
                                    查看仓储
                                  </Button>
                                )}
                                {!isDirectSale && item.status === '待处理' && lockedOrderItems.has(item.id) && (
                                  <Button size="sm" onClick={() => fulfillOrderItem(item.id)}>
                                    完成配置
                                  </Button>
                                )}
                                {!isDirectSale && item.status === '就绪' && (
                                  <Button size="sm" onClick={() => fulfillOrderItem(item.id)}>
                                    完成配置
                                  </Button>
                                )}
                                {isDirectSale && item.status === '待处理' && (
                                  <Button size="sm" onClick={() => handleViewInventory(item)}>
                                    查看仓储
                                  </Button>
                                )}
                                {isDirectSale && item.status === '就绪' && (
                                  <Button size="sm" onClick={() => fulfillOrderItem(item.id)}>
                                    完成
                                  </Button>
                                )}
                              </div>
                            </div>
                            {!isDirectSale && item.bom && item.bom.bomItems && item.bom.bomItems.length > 0 ? (
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>物料名称</TableHead>
                                    <TableHead>数量</TableHead>
                                    <TableHead>锁定状态</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {item.bom.bomItems.map((bomItem, idx) => {
                                    const materialReservations = reservations.filter((r: any) => {
                                      const material = materials.find(m => m.id === r.materialId);
                                      return material && material.name === bomItem.material.name && r.orderItemId === item.id;
                                    });
                                    const isLocked = materialReservations.length > 0;
                                    return (
                                      <TableRow key={idx}>
                                        <TableCell>{bomItem.material.name}</TableCell>
                                        <TableCell>{bomItem.quantity * item.quantity}</TableCell>
                                        <TableCell>
                                          {isLocked ? (
                                            <span className="text-green-600 font-semibold">已锁定</span>
                                          ) : (
                                            <span className="text-gray-500">未锁定</span>
                                          )}
                                        </TableCell>
                                      </TableRow>
                                    );
                                  })}
                                </TableBody>
                              </Table>
                            ) : !isDirectSale ? (
                              <p>无物料信息</p>
                            ) : (
                              <p>直卖成品，无需物料清单</p>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : null;
                  })}
                </>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="flex gap-4 mb-6">
        <Button 
          variant={showCancelledOrders ? "default" : "outline"}
          onClick={() => setShowCancelledOrders(!showCancelledOrders)}
        >
          {showCancelledOrders ? '隐藏已取消订单' : '查看已取消订单'}
        </Button>
        <Button 
          variant={showCompletedOrders ? "default" : "outline"}
          onClick={() => setShowCompletedOrders(!showCompletedOrders)}
        >
          {showCompletedOrders ? '隐藏已完成订单' : '查看已完成订单'}
        </Button>
      </div>

      {showCancelledOrders && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>已取消订单</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>客户名称</TableHead>
                  <TableHead>产品配置</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>创建时间</TableHead>
                  <TableHead>操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.filter(o => o.status === '取消').map((order) => (
                  <TableRow key={order.id}>
                    <TableCell>{order.customerName || '-'}</TableCell>
                    <TableCell>
                      {order.orderItems && order.orderItems.length > 0 ? (
                        order.orderItems.map((item, idx) => (
                          <div key={item.id}>
                            {item.productName} x {item.quantity}
                            {idx < order.orderItems.length - 1 && ', '}
                          </div>
                        ))
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell className={getStatusColor(order.status)}>
                      {order.status}
                    </TableCell>
                    <TableCell>{new Date(order.createdAt).toLocaleString()}</TableCell>
                    <TableCell>-</TableCell>
                  </TableRow>
                ))}
                {orders.filter(o => o.status === '取消').length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-gray-500">暂无已取消订单</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {showCompletedOrders && (
        <Card>
          <CardHeader>
            <CardTitle>已完成订单</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>客户名称</TableHead>
                  <TableHead>产品配置</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>创建时间</TableHead>
                  <TableHead>操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.filter(o => o.status === '已完成').map((order) => (
                  <TableRow key={order.id}>
                    <TableCell>{order.customerName || '-'}</TableCell>
                    <TableCell>
                      {order.orderItems && order.orderItems.length > 0 ? (
                        order.orderItems.map((item, idx) => (
                          <div key={item.id}>
                            {item.productName} x {item.quantity}
                            {idx < order.orderItems.length - 1 && ', '}
                          </div>
                        ))
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell className={getStatusColor(order.status)}>
                      {order.status}
                    </TableCell>
                    <TableCell>{new Date(order.createdAt).toLocaleString()}</TableCell>
                    <TableCell>-</TableCell>
                  </TableRow>
                ))}
                {orders.filter(o => o.status === '已完成').length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-gray-500">暂无已完成订单</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {showInventoryModal && inventoryData && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold">{inventoryData.productName} - 仓储信息</h3>
              <Button onClick={() => setShowInventoryModal(false)} variant="outline">关闭</Button>
            </div>
            {(() => {
              const isDirectSale = !inventoryData.bomId || inventoryData.bomId === '';
              if (isDirectSale) {
                // Show direct-sale product inventory
                const directSaleProduct = materials.find(m => m.name === inventoryData.productName && m.type === '直卖成品');
                return (
                  <>
                    <div className="flex items-center gap-4 mb-4">
                      <span className="font-semibold">锁定状态: </span>
                      <span className={lockedOrderItems.has(inventoryData.id) ? 'text-green-600' : 'text-gray-600'}>
                        {lockedOrderItems.has(inventoryData.id) ? '已锁定' : '未锁定'}
                      </span>
                      {!lockedOrderItems.has(inventoryData.id) && (
                        <Button onClick={() => handleLockInventory(inventoryData.id)}>锁定</Button>
                      )}
                      {lockedOrderItems.has(inventoryData.id) && (
                        <Button onClick={() => handleUnlockInventory(inventoryData.id)} variant="outline">取消</Button>
                      )}
                    </div>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>产品名称</TableHead>
                          <TableHead>需求数量</TableHead>
                          <TableHead>当前库存</TableHead>
                          <TableHead>已锁定</TableHead>
                          <TableHead>可用库存</TableHead>
                          <TableHead>状态</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        <TableRow>
                          <TableCell>{inventoryData.productName}</TableCell>
                          <TableCell>{inventoryData.quantity}</TableCell>
                          <TableCell>{directSaleProduct ? directSaleProduct.stockQty : 0}</TableCell>
                          <TableCell>{directSaleProduct ? directSaleProduct.reservedQty || 0 : 0}</TableCell>
                          <TableCell>{directSaleProduct ? directSaleProduct.stockQty - (directSaleProduct.reservedQty || 0) : 0}</TableCell>
                          <TableCell className={directSaleProduct && directSaleProduct.stockQty - (directSaleProduct.reservedQty || 0) < inventoryData.quantity ? 'text-red-600' : 'text-green-600'}>
                            {directSaleProduct && directSaleProduct.stockQty - (directSaleProduct.reservedQty || 0) < inventoryData.quantity ? '缺货' : '充足'}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </>
                );
              } else if (inventoryData.bom && inventoryData.bom.bomItems && inventoryData.bom.bomItems.length > 0) {
                // Show material list inventory for regular products
                return (
                  <>
                    <div className="flex items-center gap-4 mb-4">
                      <span className="font-semibold">锁定状态: </span>
                      <span className={lockedOrderItems.has(inventoryData.id) ? 'text-green-600' : 'text-gray-600'}>
                        {lockedOrderItems.has(inventoryData.id) ? '已锁定' : '未锁定'}
                      </span>
                      {!lockedOrderItems.has(inventoryData.id) && (
                        <Button onClick={() => handleLockInventory(inventoryData.id)}>锁定</Button>
                      )}
                      {lockedOrderItems.has(inventoryData.id) && (
                        <Button onClick={() => handleUnlockInventory(inventoryData.id)} variant="outline">取消</Button>
                      )}
                    </div>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>物料名称</TableHead>
                          <TableHead>需求数量</TableHead>
                          <TableHead>当前库存</TableHead>
                          <TableHead>已锁定</TableHead>
                          <TableHead>可用库存</TableHead>
                          <TableHead>状态</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {inventoryData.bom.bomItems.map((bomItem: any, idx: number) => (
                          <TableRow key={idx}>
                            <TableCell>{bomItem.material.name}</TableCell>
                            <TableCell>{bomItem.quantity * inventoryData.quantity}</TableCell>
                            <TableCell>{bomItem.material.stockQty}</TableCell>
                            <TableCell>{bomItem.material.reservedQty || 0}</TableCell>
                            <TableCell>{bomItem.material.stockQty - (bomItem.material.reservedQty || 0)}</TableCell>
                            <TableCell className={bomItem.material.stockQty - (bomItem.material.reservedQty || 0) < bomItem.quantity * inventoryData.quantity ? 'text-red-600' : 'text-green-600'}>
                              {bomItem.material.stockQty - (bomItem.material.reservedQty || 0) < bomItem.quantity * inventoryData.quantity ? '缺料' : '充足'}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </>
                );
              } else {
                return <p>无物料信息</p>;
              }
            })()}
          </div>
        </div>
      )}

      {showFinishedProductModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold">选择直卖成品</h3>
              <Button onClick={() => setShowFinishedProductModal(false)} variant="outline">关闭</Button>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>直卖成品名称</TableHead>
                  <TableHead>当前库存</TableHead>
                  <TableHead>操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {materials.filter(m => m.type === '直卖成品').map((material) => (
                  <TableRow key={material.id}>
                    <TableCell>{material.name}</TableCell>
                    <TableCell>{material.stockQty}</TableCell>
                    <TableCell>
                      <Button size="sm" onClick={() => handleAddFinishedProductToOrder(material.name)}>
                        添加到订单
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {materials.filter(m => m.type === '直卖成品').length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-gray-500">暂无直卖成品</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
