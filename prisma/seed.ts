for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {}
}

import { createPrismaClient } from "../lib/prisma-client-factory";

const prisma = createPrismaClient();

const GLOBAL_CATEGORIES = [
  // Expenses
  { id: "cat-general", name: "General", type: "expense", icon: "Tag", color: "#10b981" },
  { id: "cat-1", name: "Food", type: "expense", icon: "Utensils", color: "#f43f5e" },
  { id: "cat-2", name: "Housing", type: "expense", icon: "Home", color: "#6366f1" },
  { id: "cat-3", name: "Transport", type: "expense", icon: "Car", color: "#0ea5e9" },
  { id: "cat-4", name: "Shopping", type: "expense", icon: "ShoppingBag", color: "#ec4899" },
  { id: "cat-5", name: "Bills", type: "expense", icon: "Zap", color: "#eab308" },
  { id: "cat-6", name: "Events", type: "expense", icon: "Gift", color: "#a855f7" },
  { id: "cat-10", name: "Movies", type: "expense", icon: "Film", color: "#f97316" },
  { id: "cat-11", name: "Groceries", type: "expense", icon: "ShoppingCart", color: "#84cc16" },
  { id: "cat-12", name: "Travel", type: "expense", icon: "Plane", color: "#14b8a6" },
  { id: "cat-13", name: "Health", type: "expense", icon: "HeartPulse", color: "#ef4444" },
  { id: "cat-14", name: "Education", type: "expense", icon: "GraduationCap", color: "#8b5cf6" },
  { id: "cat-15", name: "Subscriptions", type: "expense", icon: "Tv", color: "#3b82f6" },
  { id: "cat-19", name: "Transfer", type: "expense", icon: "arrow-right-left", color: "#6366f1" },
  { id: "cat-self-transfer-expense", name: "Self Transfer", type: "expense", icon: "arrow-right-left", color: "#6366f1" },
  { id: "cat-16", name: "Other Expenses", type: "expense", icon: "MoreHorizontal", color: "#64748b" },

  // Income
  { id: "cat-7", name: "Salary", type: "income", icon: "Briefcase", color: "#10b981" },
  { id: "cat-8", name: "Freelance", type: "income", icon: "Laptop", color: "#3b82f6" },
  { id: "cat-9", name: "Investments", type: "income", icon: "TrendingUp", color: "#06b6d4" },
  { id: "cat-17", name: "Gifts", type: "income", icon: "Gift", color: "#f59e0b" },
  { id: "cat-18", name: "Other Income", type: "income", icon: "PlusCircle", color: "#10b981" },
  { id: "cat-20", name: "Transfer", type: "income", icon: "arrow-right-left", color: "#6366f1" },
  { id: "cat-self-transfer-income", name: "Self Transfer", type: "income", icon: "arrow-right-left", color: "#6366f1" },
];

async function main() {
  console.log("🌱 Starting site-wide global category seeding...");

  for (const cat of GLOBAL_CATEGORIES) {
    await prisma.category.upsert({
      where: { id: cat.id },
      create: {
        id: cat.id,
        name: cat.name,
        type: cat.type,
        icon: cat.icon,
        color: cat.color,
        is_default: true,
      },
      update: {
        name: cat.name,
        type: cat.type,
        icon: cat.icon,
        color: cat.color,
        is_default: true,
      },
    });
  }

  console.log(`✅ Successfully seeded ${GLOBAL_CATEGORIES.length} global site-wide categories!`);
}

main()
  .catch((e) => {
    console.error("❌ Seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
