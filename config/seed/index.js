const connectDB = require("../connectDB");
const seedRoles = require("./seedRoles");
const seedAdmin = require("./seedAdmin");
const seedDepartments = require("./seedDepartments");

const runSeeds = async () => {
  try {
    await connectDB(); // ✅ Connexion DB avant tout

    await seedRoles().catch(err => console.log("Erreur lors du seed Role", err.message));
    await seedAdmin().catch(err => console.log("Erreur lors du seed admin", err.message));
    await seedDepartments().catch(err => console.log("Erreur lors du seed Department", err.message));

    console.log("✅ All seeds executed successfully!");
    process.exit(0); // termine le script
  } catch (error) {
    console.error("Seed process failed:", error.message);
    process.exit(1);
  }
};

runSeeds();
