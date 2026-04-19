const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  console.log('Starting seed...');

  // Create materials
  const cpu = await prisma.material.upsert({
    where: { name: 'CPU' },
    update: {},
    create: {
      name: 'CPU',
      stockQty: 5
    }
  });

  const motherboard = await prisma.material.upsert({
    where: { name: 'Motherboard' },
    update: {},
    create: {
      name: 'Motherboard',
      stockQty: 3
    }
  });

  const graphicsCard = await prisma.material.upsert({
    where: { name: 'Graphics Card' },
    update: {},
    create: {
      name: 'Graphics Card',
      stockQty: 2
    }
  });

  console.log('Materials created:', { cpu, motherboard, graphicsCard });

  // Create BOM for Computer
  const bom = await prisma.bOM.upsert({
    where: { productName: 'Computer' },
    update: {},
    create: {
      productName: 'Computer',
      bomItems: {
        create: [
          {
            materialId: cpu.id,
            quantity: 1
          },
          {
            materialId: motherboard.id,
            quantity: 1
          },
          {
            materialId: graphicsCard.id,
            quantity: 1
          }
        ]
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

  console.log('BOM created:', bom);

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
