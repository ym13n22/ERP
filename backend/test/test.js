const http = require('http');

const BASE_URL = 'http://localhost:3000';

function makeRequest(method, path, data = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    const req = http.request(url, options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runTest() {
  console.log('=== ERP MVP Test Script ===\n');

  try {
    // Step 1: Create materials
    console.log('Step 1: Creating materials...');
    const cpu = await makeRequest('POST', '/materials', { name: 'CPU', stockQty: 0 });
    console.log('CPU created:', cpu.data);

    const motherboard = await makeRequest('POST', '/materials', { name: 'Motherboard', stockQty: 0 });
    console.log('Motherboard created:', motherboard.data);

    const graphicsCard = await makeRequest('POST', '/materials', { name: 'Graphics Card', stockQty: 0 });
    console.log('Graphics Card created:', graphicsCard.data);

    await sleep(500);

    // Step 2: Create BOM
    console.log('\nStep 2: Creating BOM for Computer...');
    const bom = await makeRequest('POST', '/boms', {
      productName: 'Computer',
      items: [
        { materialId: cpu.data.id, quantity: 1 },
        { materialId: motherboard.data.id, quantity: 1 },
        { materialId: graphicsCard.data.id, quantity: 1 }
      ]
    });
    console.log('BOM created:', bom.data);

    await sleep(500);

    // Step 3: Create order
    console.log('\nStep 3: Creating order for 10 computers...');
    const order = await makeRequest('POST', '/orders', {
      productName: 'Computer',
      quantity: 10
    });
    console.log('Order created:', order.data);
    const orderId = order.data.id;

    await sleep(500);

    // Step 4: Run MRP - should detect shortage
    console.log('\nStep 4: Running MRP...');
    const mrp1 = await makeRequest('POST', '/mrp/run', { orderId });
    console.log('MRP Result (should show shortage):');
    console.log(JSON.stringify(mrp1.data, null, 2));

    if (mrp1.data.status !== 'SHORTAGE') {
      console.error('ERROR: Expected SHORTAGE status, got', mrp1.data.status);
    }

    await sleep(500);

    // Step 5: Add inventory
    console.log('\nStep 5: Adding inventory...');
    const in1 = await makeRequest('POST', '/inventory/in', { materialId: cpu.data.id, changeQty: 15 });
    console.log('CPU stock added:', in1.data.material.stockQty);

    const in2 = await makeRequest('POST', '/inventory/in', { materialId: motherboard.data.id, changeQty: 15 });
    console.log('Motherboard stock added:', in2.data.material.stockQty);

    const in3 = await makeRequest('POST', '/inventory/in', { materialId: graphicsCard.data.id, changeQty: 15 });
    console.log('Graphics Card stock added:', in3.data.material.stockQty);

    await sleep(500);

    // Step 6: Run MRP again - should be READY
    console.log('\nStep 6: Running MRP again...');
    const mrp2 = await makeRequest('POST', '/mrp/run', { orderId });
    console.log('MRP Result (should be READY):');
    console.log(JSON.stringify(mrp2.data, null, 2));

    if (mrp2.data.status !== 'READY') {
      console.error('ERROR: Expected READY status, got', mrp2.data.status);
    }

    await sleep(500);

    // Step 7: Fulfill order
    console.log('\nStep 7: Fulfilling order...');
    const fulfill = await makeRequest('POST', `/orders/${orderId}/fulfill`);
    console.log('Order fulfilled:', fulfill.data);

    if (fulfill.data.status !== 'COMPLETED') {
      console.error('ERROR: Expected COMPLETED status, got', fulfill.data.status);
    }

    await sleep(500);

    // Verify inventory
    console.log('\nStep 8: Verifying final inventory...');
    const materials = await makeRequest('GET', '/materials');
    console.log('Final inventory:');
    materials.data.forEach(m => {
      console.log(`  ${m.name}: ${m.stockQty}`);
    });

    console.log('\n=== Test completed successfully! ===');

  } catch (error) {
    console.error('Test failed:', error.message);
  }
}

// Wait a bit for server to start
setTimeout(runTest, 2000);
