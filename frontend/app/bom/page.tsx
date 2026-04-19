'use client';

import { useState, useEffect } from 'react';
import { getBOMs, createBOM, getMaterials, getTypes } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface Material {
  id: string;
  name: string;
  type?: string;
  stockQty: number;
}

interface Type {
  id: string;
  name: string;
}

interface BOMItem {
  id: string;
  materialId: string;
  quantity: number;
  material: Material;
}

interface BOM {
  id: string;
  productName: string;
  version?: string;
  isTemplate?: boolean;
  bomItems: BOMItem[];
}

export default function BOMPage() {
  const [boms, setBOMs] = useState<BOM[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [types, setTypes] = useState<Type[]>([]);
  const [productName, setProductName] = useState('');
  const [selectedMaterials, setSelectedMaterials] = useState<Array<{ materialId: string; quantity: number; type?: string }>>([]);
  const [editingBOM, setEditingBOM] = useState<BOM | null>(null);

  const fetchBOMs = async () => {
    try {
      const response = await getBOMs();
      // Filter out only BOMs where isTemplate is explicitly false
      setBOMs(response.data.filter((bom: BOM) => bom.isTemplate !== false || bom.isTemplate === undefined));
    } catch (error) {
      console.error('Error fetching BOMs:', error);
    }
  };

  const fetchMaterials = async () => {
    try {
      const response = await getMaterials();
      setMaterials(response.data);
    } catch (error) {
      console.error('Error fetching materials:', error);
    }
  };

  const fetchTypes = async () => {
    try {
      const response = await getTypes();
      setTypes(response.data);
    } catch (error) {
      console.error('Error fetching types:', error);
    }
  };

  useEffect(() => {
    fetchBOMs();
    fetchMaterials();
    fetchTypes();
  }, []);

  const addMaterialItem = () => {
    setSelectedMaterials([...selectedMaterials, { materialId: '', quantity: 1, type: '' }]);
  };

  const updateMaterialItem = (index: number, field: 'materialId' | 'quantity' | 'type', value: string | number) => {
    const updated = [...selectedMaterials];
    updated[index] = { ...updated[index], [field]: value };
    if (field === 'type') {
      updated[index].materialId = ''; // Reset materialId when type changes
    }
    setSelectedMaterials(updated);
  };

  const removeMaterialItem = (index: number) => {
    setSelectedMaterials(selectedMaterials.filter((_, i) => i !== index));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createBOM({ productName, items: selectedMaterials, version: 'v1.0', isTemplate: true });
      setProductName('');
      setSelectedMaterials([]);
      fetchBOMs();
    } catch (error) {
      console.error('Error creating BOM:', error);
    }
  };

  const handleEdit = (bom: BOM) => {
    setEditingBOM(bom);
    setProductName(bom.productName);
    setSelectedMaterials(bom.bomItems.map(item => ({
      materialId: item.materialId,
      quantity: item.quantity,
      type: item.material.type
    })));
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBOM) return;
    
    try {
      // Delete existing BOM items
      for (const bomItem of editingBOM.bomItems) {
        await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/bom-items/${bomItem.id}`, {
          method: 'DELETE'
        });
      }
      
      // Create new BOM items with modified materials
      for (const item of selectedMaterials) {
        await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/bom-items`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bomId: editingBOM.id,
            materialId: item.materialId,
            quantity: item.quantity
          })
        });
      }
      
      setEditingBOM(null);
      setProductName('');
      setSelectedMaterials([]);
      fetchBOMs();
    } catch (error) {
      console.error('Error updating BOM:', error);
    }
  };

  const handleCancelEdit = () => {
    setEditingBOM(null);
    setProductName('');
    setSelectedMaterials([]);
  };

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-6">配置 管理</h1>
      
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>{editingBOM ? '编辑 配置' : '创建 配置'}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={editingBOM ? handleUpdate : handleCreate} className="space-y-4">
            <div>
              <Label htmlFor="productName">产品名称</Label>
              <Input
                id="productName"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                required
                disabled={!!editingBOM}
              />
            </div>

            <div>
              <Label>物料清单</Label>
              {selectedMaterials.map((item, index) => (
                <div key={index} className="flex gap-2 mt-2">
                  <select
                    className="w-32 h-10 rounded-md border border-input bg-background px-3"
                    value={item.type}
                    onChange={(e) => updateMaterialItem(index, 'type', e.target.value)}
                  >
                    <option value="">选择类型</option>
                    {types.map((type) => (
                      <option key={type.id} value={type.name}>{type.name}</option>
                    ))}
                  </select>
                  <select
                    className="flex-1 h-10 rounded-md border border-input bg-background px-3"
                    value={item.materialId}
                    onChange={(e) => updateMaterialItem(index, 'materialId', e.target.value)}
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
                    onChange={(e) => updateMaterialItem(index, 'quantity', parseInt(e.target.value) || 1)}
                    className="w-24"
                    required
                  />
                  <Button type="button" variant="destructive" onClick={() => removeMaterialItem(index)}>
                    删除
                  </Button>
                </div>
              ))}
              <Button type="button" variant="outline" onClick={addMaterialItem} className="mt-2">
                添加物料
              </Button>
            </div>

            <div className="flex gap-2">
              <Button type="submit">{editingBOM ? '更新 配置' : '创建 配置'}</Button>
              {editingBOM && (
                <Button type="button" variant="outline" onClick={handleCancelEdit}>
                  取消
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>配置 列表</CardTitle>
        </CardHeader>
        <CardContent>
          {boms.map((bom) => (
            <div key={bom.id} className="mb-6 p-4 border rounded-lg">
              <div className="flex justify-between items-center mb-2">
                <h3 className="text-xl font-semibold">{bom.productName}</h3>
                <Button type="button" variant="outline" onClick={() => handleEdit(bom)}>
                  编辑
                </Button>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>物料名称</TableHead>
                    <TableHead>类型</TableHead>
                    <TableHead>数量</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bom.bomItems.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>{item.material.name}</TableCell>
                      <TableCell>{item.material.type || '-'}</TableCell>
                      <TableCell>{item.quantity}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
