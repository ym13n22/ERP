'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="container mx-auto px-4 py-8">
        <header className="mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">ERP 系统</h1>
          <p className="text-gray-600">电子产品制造管理系统</p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Link href="/materials">
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader>
                <CardTitle>物料管理</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600">管理物料信息，查看库存数量</p>
              </CardContent>
            </Card>
          </Link>

          <Link href="/bom">
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader>
                <CardTitle>配置管理</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600">创建产品物料清单</p>
              </CardContent>
            </Card>
          </Link>

          <Link href="/orders">
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader>
                <CardTitle>订单管理</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600">创建和管理客户订单</p>
              </CardContent>
            </Card>
          </Link>

          <Link href="/inventory">
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader>
                <CardTitle>库存管理</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600">入库出库操作，查看库存流水</p>
              </CardContent>
            </Card>
          </Link>
        </div>
      </div>
    </div>
  );
}
