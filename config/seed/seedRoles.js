const Role = require("../../models/Role");

async function seedRoles() {
  try {
    const defaultRoles = [
      {
        titre: "ADMIN",
        description: "Accès complet à l'administration et aux paramètres de l'intranet",
        level: 1,
        permissions: [
          "users:manage",
          "roles:manage",
          "news:manage",
          "tickets:manage",
          "documents:manage",
          "departments:manage",
        ],
      },
      {
        titre: "MANAGER",
        description: "Supervise une équipe et valide les demandes internes",
        level: 2,
        permissions: [
          "team:view",
          "tickets:approve",
          "documents:view",
          "news:publish",
        ],
      },
      {
        titre: "EMPLOYEE",
        description: "Accès standard aux fonctionnalités de l'intranet",
        level: 3,
        permissions: [
          "profile:update",
          "tickets:create",
          "documents:view",
          "news:view",
        ],
      },
    ];

    await Promise.all(
      defaultRoles.map(async (role) =>
        Role.updateOne({ titre: role.titre }, { $set: role }, { upsert: true })
      )
    );

    console.log("✅ Rôles synchronisés");
  } catch (error) {
    console.log("Erreur lors du seed Role");
  }
}

module.exports = seedRoles;
