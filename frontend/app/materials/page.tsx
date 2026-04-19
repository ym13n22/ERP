'use client';

import { useState, useEffect } from 'react';
import { getMaterials, createMaterial, getBrands, getTypes, deleteMaterial, updateMaterial } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface Brand {
  id: string;
  name: string;
}

interface Type {
  id: string;
  name: string;
}

interface Material {
  id: string;
  name: string;
  sku: string;
  spec?: string;
  brand?: string;
  type?: string;
  stockQty: number;
  reservedQty: number;
}

export default function MaterialsPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [types, setTypes] = useState<Type[]>([]);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [spec, setSpec] = useState('');
  const [brand, setBrand] = useState('');
  const [type, setType] = useState('');
  const [isManualBrand, setIsManualBrand] = useState(false);
  const [manualBrand, setManualBrand] = useState('');
  const [brandError, setBrandError] = useState('');
  const [isManualType, setIsManualType] = useState(false);
  const [manualType, setManualType] = useState('');
  const [typeError, setTypeError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const fetchMaterials = async () => {
    try {
      const response = await getMaterials();
      setMaterials(response.data);
    } catch (error) {
      console.error('Error fetching materials:', error);
    }
  };

  const fetchBrands = async () => {
    try {
      const response = await getBrands();
      setBrands(response.data);
    } catch (error) {
      console.error('Error fetching brands:', error);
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
    fetchMaterials();
    fetchBrands();
    fetchTypes();
    const interval = setInterval(fetchMaterials, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    try {
      let selectedBrand = brand;
      if (isManualBrand) {
        selectedBrand = manualBrand;
        
        // Check for duplicate brand (case-insensitive)
        const existingBrand = brands.find(
          b => b.name.toLowerCase() === manualBrand.toLowerCase()
        );
        
        if (existingBrand) {
          setBrandError('品牌已存在');
          return;
        }
        
        if (!manualBrand.trim()) {
          setBrandError('请输入品牌名称');
          return;
        }
      }
      
      let selectedType = type;
      if (isManualType) {
        selectedType = manualType;
        
        // Check for duplicate type (case-insensitive)
        const existingType = types.find(
          t => t.name.toLowerCase() === manualType.toLowerCase()
        );
        
        if (existingType) {
          setTypeError('类型已存在');
          return;
        }
        
        if (!manualType.trim()) {
          setTypeError('请输入类型名称');
          return;
        }
      }
      
      setBrandError('');
      setTypeError('');
      const data = { name, sku, spec, brand: selectedBrand, type: selectedType };
      await createMaterial(data);
      setName('');
      setSku('');
      setSpec('');
      setBrand('');
      setType('');
      setManualBrand('');
      setIsManualBrand(false);
      setManualType('');
      setIsManualType(false);
      fetchMaterials();
      fetchBrands();
      fetchTypes();
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || '创建失败';
      
      // Convert Prisma errors to Chinese
      let displayError = errorMessage;
      if (errorMessage.includes('Unique constraint failed')) {
        displayError = 'SKU 已存在，请使用不同的 SKU 编码';
      } else if (errorMessage.includes('brand')) {
        displayError = '品牌相关错误';
      }
      
      setSubmitError(displayError);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除这个物料吗？')) {
      return;
    }
    
    try {
      await deleteMaterial(id);
      fetchMaterials();
      fetchBrands();
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || '删除失败';
      
      // Convert technical errors to user-friendly Chinese
      let displayError = errorMessage;
      if (errorMessage.includes('foreign key constraint') || errorMessage.includes('P2003')) {
        displayError = '无法删除：该物料在 BOM 或库存记录中被引用';
      } else if (errorMessage.includes('not found')) {
        displayError = '物料不存在';
      }
      
      alert(displayError);
    }
  };

  const handleEdit = (material: Material) => {
    setEditingId(material.id);
    setName(material.name);
    setSku(material.sku || '');
    setSpec(material.spec || '');
    setBrand(material.brand || '');
    setType(material.type || '');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setName('');
    setSku('');
    setSpec('');
    setBrand('');
    setType('');
    setManualBrand('');
    setIsManualBrand(false);
    setManualType('');
    setIsManualType(false);
    setBrandError('');
    setTypeError('');
    setSubmitError('');
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    
    try {
      let selectedBrand = brand;
      if (isManualBrand) {
        selectedBrand = manualBrand;
        
        const existingBrand = brands.find(
          b => b.name.toLowerCase() === manualBrand.toLowerCase()
        );
        
        if (existingBrand) {
          setBrandError('品牌已存在');
          return;
        }
        
        if (!manualBrand.trim()) {
          setBrandError('请输入品牌名称');
          return;
        }
      }
      
      let selectedType = type;
      if (isManualType) {
        selectedType = manualType;
        
        const existingType = types.find(
          t => t.name.toLowerCase() === manualType.toLowerCase()
        );
        
        if (existingType) {
          setTypeError('类型已存在');
          return;
        }
        
        if (!manualType.trim()) {
          setTypeError('请输入类型名称');
          return;
        }
      }
      
      setBrandError('');
      setTypeError('');
      await updateMaterial(editingId, { name, sku, spec, brand: selectedBrand, type: selectedType });
      handleCancelEdit();
      fetchMaterials();
      fetchBrands();
      fetchTypes();
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || '更新失败';
      let displayError = errorMessage;
      if (errorMessage.includes('Unique constraint failed')) {
        displayError = 'SKU 已存在，请使用不同的 SKU 编码';
      }
      setSubmitError(displayError);
    }
  };

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-6">物料管理</h1>
      
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>{editingId ? '编辑物料' : '新增物料'}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={editingId ? handleUpdate : handleCreate} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="name">物料名称</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="sku">SKU编码</Label>
                <Input
                  id="sku"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="spec">规格</Label>
                <Input
                  id="spec"
                  value={spec}
                  onChange={(e) => setSpec(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="type">类型</Label>
                <select
                  id="type"
                  className="w-full h-10 rounded-md border border-input bg-background px-3"
                  value={isManualType ? 'manual' : type}
                  onChange={(e) => {
                    if (e.target.value === 'manual') {
                      setIsManualType(true);
                      setType('');
                    } else {
                      setIsManualType(false);
                      setType(e.target.value);
                      setTypeError('');
                    }
                  }}
                >
                  <option value="">选择类型</option>
                  {types.map((type) => (
                    <option key={type.id} value={type.name}>{type.name}</option>
                  ))}
                  <option value="manual">手动输入</option>
                </select>
                {isManualType && (
                  <div className="mt-2">
                    <Input
                      value={manualType}
                      onChange={(e) => {
                        setManualType(e.target.value);
                        setTypeError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (!manualType.trim()) {
                            setTypeError('请输入类型名称');
                            return;
                          }
                          
                          const existingType = types.find(
                            t => t.name.toLowerCase() === manualType.toLowerCase()
                          );
                          
                          if (existingType) {
                            setTypeError('类型已存在');
                            return;
                          }
                          
                          const newType = { id: manualType, name: manualType };
                          setTypes([...types, newType]);
                          setType(manualType);
                          setManualType('');
                          setIsManualType(false);
                          setTypeError('');
                        }
                      }}
                      placeholder="输入新类型名称后按回车"
                      className={typeError ? 'border-red-500' : ''}
                    />
                    {typeError && (
                      <p className="text-red-500 text-sm mt-1">{typeError}</p>
                    )}
                  </div>
                )}
              </div>
              <div>
                <Label htmlFor="brand">品牌</Label>
                <select
                  id="brand"
                  className="w-full h-10 rounded-md border border-input bg-background px-3"
                  value={isManualBrand ? 'manual' : brand}
                  onChange={(e) => {
                    if (e.target.value === 'manual') {
                      setIsManualBrand(true);
                      setBrand('');
                    } else {
                      setIsManualBrand(false);
                      setBrand(e.target.value);
                      setBrandError('');
                    }
                  }}
                >
                  <option value="">选择品牌</option>
                  {brands.map((brand) => (
                    <option key={brand.id} value={brand.name}>{brand.name}</option>
                  ))}
                  <option value="manual">手动输入</option>
                </select>
                {isManualBrand && (
                  <div className="mt-2">
                    <Input
                      value={manualBrand}
                      onChange={(e) => {
                        setManualBrand(e.target.value);
                        setBrandError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (!manualBrand.trim()) {
                            setBrandError('请输入品牌名称');
                            return;
                          }
                          
                          const existingBrand = brands.find(
                            b => b.name.toLowerCase() === manualBrand.toLowerCase()
                          );
                          
                          if (existingBrand) {
                            setBrandError('品牌已存在');
                            return;
                          }
                          
                          const newBrand = { id: manualBrand, name: manualBrand };
                          setBrands([...brands, newBrand]);
                          setBrand(manualBrand);
                          setManualBrand('');
                          setIsManualBrand(false);
                          setBrandError('');
                        }
                      }}
                      placeholder="输入新品牌名称后按回车"
                      className={brandError ? 'border-red-500' : ''}
                    />
                    {brandError && (
                      <p className="text-red-500 text-sm mt-1">{brandError}</p>
                    )}
                  </div>
                )}
              </div>
            </div>
            {submitError && (
              <div className="text-red-500 text-sm mt-2">
                {submitError}
              </div>
            )}
            <div className="flex gap-2">
              <Button type="submit">{editingId ? '更新' : '创建'}</Button>
              {editingId && (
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
          <CardTitle>物料列表</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>名称</TableHead>
                <TableHead>SKU编码</TableHead>
                <TableHead>规格</TableHead>
                <TableHead>类型</TableHead>
                <TableHead>品牌</TableHead>
                <TableHead>库存数量</TableHead>
                <TableHead>已锁定</TableHead>
                <TableHead>操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {materials.map((material) => (
                <TableRow key={material.id}>
                  <TableCell>{material.name}</TableCell>
                  <TableCell>{material.sku}</TableCell>
                  <TableCell>{material.spec || '-'}</TableCell>
                  <TableCell>{material.type || '-'}</TableCell>
                  <TableCell>{material.brand || '-'}</TableCell>
                  <TableCell>{material.stockQty}</TableCell>
                  <TableCell>{material.reservedQty || 0}</TableCell>
                  <TableCell>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEdit(material)}
                    >
                      编辑
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDelete(material.id)}
                      className="ml-2"
                    >
                      删除
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
