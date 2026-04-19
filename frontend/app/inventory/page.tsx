'use client';

import { useState, useEffect } from 'react';
import { getMaterials, inventoryIn, inventoryOut, getInventoryLogs, getMaterialReservations, deleteMaterialReservation } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface Material {
  id: string;
  name: string;
  stockQty: number;
  reservedQty: number;
  type?: string;
}

interface InventoryLog {
  id: string;
  materialId: string;
  changeQty: number;
  type: string;
  createdAt: string;
  material: Material;
}

interface MaterialReservation {
  id: string;
  materialId: string;
  orderItemId: string;
  quantity: number;
  createdAt: string;
  material: Material;
  orderItem: {
    id: string;
    productName: string;
    quantity: number;
    order: {
      id: string;
      customerName: string;
      status: string;
    };
  };
}

export default function InventoryPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [reservations, setReservations] = useState<MaterialReservation[]>([]);
  const [selectedMaterialId, setSelectedMaterialId] = useState('');
  const [changeQty, setChangeQty] = useState(0);
  const [expandedMaterials, setExpandedMaterials] = useState<Set<string>>(new Set());

  const fetchMaterials = async () => {
    try {
      const response = await getMaterials();
      setMaterials(response.data);
    } catch (error) {
      console.error('Error fetching materials:', error);
    }
  };

  const fetchLogs = async () => {
    try {
      const response = await getInventoryLogs();
      setLogs(response.data);
    } catch (error) {
      console.error('Error fetching logs:', error);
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

  useEffect(() => {
    fetchMaterials();
    fetchLogs();
    fetchReservations();
  }, []);

  const handleInventoryIn = async () => {
    if (!selectedMaterialId || changeQty <= 0) {
      alert('请选择物料并输入数量');
      return;
    }

    try {
      await inventoryIn({ materialId: selectedMaterialId, changeQty });
      setSelectedMaterialId('');
      setChangeQty(0);
      fetchMaterials();
      fetchLogs();
    } catch (error) {
      console.error('Error inventory in:', error);
      alert('入库失败');
    }
  };

  const handleInventoryOut = async () => {
    if (!selectedMaterialId || changeQty <= 0) {
      alert('请选择物料并输入数量');
      return;
    }

    try {
      await inventoryOut({ materialId: selectedMaterialId, changeQty });
      setSelectedMaterialId('');
      setChangeQty(0);
      fetchMaterials();
      fetchLogs();
    } catch (error) {
      console.error('Error inventory out:', error);
      alert('出库失败，库存不足');
    }
  };

  const toggleMaterialExpansion = (materialId: string) => {
    const newExpanded = new Set(expandedMaterials);
    if (newExpanded.has(materialId)) {
      newExpanded.delete(materialId);
    } else {
      newExpanded.add(materialId);
    }
    setExpandedMaterials(newExpanded);
  };

  const handleReleaseReservation = async (reservationId: string) => {
    if (!confirm('确认要释放这个锁定吗？')) return;
    
    try {
      await deleteMaterialReservation(reservationId);
      fetchReservations();
      fetchMaterials();
      alert('锁定已释放');
    } catch (error) {
      console.error('Error releasing reservation:', error);
      alert('释放锁定失败');
    }
  };

  const handleReleaseDirectSaleLock = async (materialId: string) => {
    if (!confirm('确认要释放这个直卖成品的所有锁定吗？')) return;
    
    try {
      const materialReservations = reservations.filter(r => r.materialId === materialId);
      for (const reservation of materialReservations) {
        await deleteMaterialReservation(reservation.id);
      }
      fetchReservations();
      fetchMaterials();
      alert('锁定已释放');
    } catch (error) {
      console.error('Error releasing direct sale lock:', error);
      alert('释放锁定失败');
    }
  };

  const getReservationsForMaterial = (materialId: string) => {
    return reservations.filter(r => r.materialId === materialId);
  };

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-6">库存管理</h1>
      
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>库存操作</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <Label htmlFor="material">选择物料</Label>
              <select
                id="material"
                className="w-full h-10 rounded-md border border-input bg-background px-3"
                value={selectedMaterialId}
                onChange={(e) => setSelectedMaterialId(e.target.value)}
              >
                <option value="">选择物料</option>
                {materials.map((material) => (
                  <option key={material.id} value={material.id}>
                    {material.name} (库存: {material.stockQty})
                  </option>
                ))}
              </select>
            </div>
            <div className="w-32">
              <Label htmlFor="quantity">数量</Label>
              <Input
                id="quantity"
                type="number"
                value={changeQty}
                onChange={(e) => setChangeQty(parseInt(e.target.value) || 0)}
              />
            </div>
            <Button onClick={handleInventoryIn} className="bg-green-600 hover:bg-green-700">入库</Button>
            <Button onClick={handleInventoryOut} variant="destructive">出库</Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>材料库存</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>物料名称</TableHead>
                  <TableHead>库存数量</TableHead>
                  <TableHead>已锁定</TableHead>
                  <TableHead>操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {materials.filter(m => m.type !== '成品').map((material) => {
                  const materialReservations = getReservationsForMaterial(material.id);
                  const hasReservations = materialReservations.length > 0;
                  
                  return (
                    <>
                      <TableRow key={material.id}>
                        <TableCell>{material.name}</TableCell>
                        <TableCell className={material.stockQty < 10 ? 'text-red-600 font-semibold' : ''}>
                          {material.stockQty}
                        </TableCell>
                        <TableCell>{material.reservedQty || 0}</TableCell>
                        <TableCell>
                          {hasReservations && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => toggleMaterialExpansion(material.id)}
                            >
                              {expandedMaterials.has(material.id) ? '收起' : '查看锁定'}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                      {expandedMaterials.has(material.id) && hasReservations && (
                        <TableRow key={`${material.id}-reservations`}>
                          <TableCell colSpan={4}>
                            <div className="bg-gray-50 p-4 ml-4">
                              <h4 className="font-semibold mb-2">已锁定的订单</h4>
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>订单客户</TableHead>
                                    <TableHead>产品名称</TableHead>
                                    <TableHead>锁定数量</TableHead>
                                    <TableHead>订单状态</TableHead>
                                    <TableHead>操作</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {materialReservations.map((reservation) => (
                                    <TableRow key={reservation.id}>
                                      <TableCell>{reservation.orderItem.order.customerName || '-'}</TableCell>
                                      <TableCell>{reservation.orderItem.productName}</TableCell>
                                      <TableCell>{reservation.quantity}</TableCell>
                                      <TableCell>{reservation.orderItem.order.status}</TableCell>
                                      <TableCell>
                                        <Button
                                          size="sm"
                                          variant="destructive"
                                          onClick={() => handleReleaseReservation(reservation.id)}
                                        >
                                          释放锁定
                                        </Button>
                                      </TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>成品库存</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>产品名称</TableHead>
                  <TableHead>库存数量</TableHead>
                  <TableHead>已锁定</TableHead>
                  <TableHead>操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {materials.filter(m => (m.type === '成品' || m.type === '直卖成品') && m.stockQty > 0).map((material) => (
                  <TableRow key={material.id}>
                    <TableCell>{material.name}</TableCell>
                    <TableCell className={material.stockQty < 10 ? 'text-red-600 font-semibold' : ''}>
                      {material.stockQty}
                    </TableCell>
                    <TableCell>
                      {material.type === '直卖成品' ? (material.reservedQty || 0) : '-'}
                    </TableCell>
                    <TableCell>
                      {material.type === '直卖成品' && (material.reservedQty || 0) > 0 && (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => toggleMaterialExpansion(material.id)}
                          >
                            查看锁定
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleReleaseDirectSaleLock(material.id)}
                          >
                            释放锁定
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {materials.filter(m => (m.type === '成品' || m.type === '直卖成品') && m.stockQty > 0).map((material) => (
                  material.type === '直卖成品' && (material.reservedQty || 0) > 0 && expandedMaterials.has(material.id) && (
                    <TableRow key={`${material.id}-expanded`}>
                      <TableCell colSpan={4} className="p-4">
                        <div className="bg-gray-50 rounded p-4">
                          <h4 className="font-semibold mb-2">锁定详情</h4>
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>订单客户</TableHead>
                                <TableHead>产品名称</TableHead>
                                <TableHead>锁定数量</TableHead>
                                <TableHead>订单状态</TableHead>
                                <TableHead>操作</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {getReservationsForMaterial(material.id).map((reservation) => (
                                <TableRow key={reservation.id}>
                                  <TableCell>{reservation.orderItem.order.customerName || '-'}</TableCell>
                                  <TableCell>{reservation.orderItem.productName}</TableCell>
                                  <TableCell>{reservation.quantity}</TableCell>
                                  <TableCell>{reservation.orderItem.order.status}</TableCell>
                                  <TableCell>
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      onClick={() => handleReleaseReservation(reservation.id)}
                                    >
                                      释放锁定
                                    </Button>
                                  </TableCell>
                                </TableRow>
                              ))}
                              {getReservationsForMaterial(material.id).length === 0 && (
                                <TableRow>
                                  <TableCell colSpan={5} className="text-center text-gray-500">
                                    无锁定记录
                                  </TableCell>
                                </TableRow>
                              )}
                            </TableBody>
                          </Table>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                ))}
                {materials.filter(m => (m.type === '成品' || m.type === '直卖成品') && m.stockQty > 0).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-gray-500">
                      暂无成品库存
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>库存流水</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>物料</TableHead>
                <TableHead>类型</TableHead>
                <TableHead>数量</TableHead>
                <TableHead>时间</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.slice(0, 10).map((log) => (
                <TableRow key={log.id}>
                  <TableCell>{log.material.name}</TableCell>
                  <TableCell className={log.type === 'IN' ? 'text-green-600' : 'text-red-600'}>
                    {log.type === 'IN' ? '入库' : '出库'}
                  </TableCell>
                  <TableCell>{Math.abs(log.changeQty)}</TableCell>
                  <TableCell>{new Date(log.createdAt).toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
