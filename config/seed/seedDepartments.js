const Department = require("../../models/intranet/Department");

async function seedDepartments() {
  try {
    const defaultDepartments = [
      {
        name: "Département Informatique (IT)",
        code: "IT",
        description:
          "Equipe en charge du développement logiciel, de l'infrastructure et du support technique interne.",
      },
      {
        name: "Département Service Client",
        code: "SERVICE_CLIENT",
        description:
          "Gestion de la relation client, du support utilisateur et de la satisfaction des partenaires d'IntraCorp.",
      },
      {
        name: "Département Ressources Humaines (RH)",
        code: "RH",
        description:
          "Administration des talents, développement des compétences et accompagnement des collaborateurs.",
      },
    ];

    await Promise.all(
      defaultDepartments.map((department) =>
        Department.updateOne(
          { code: department.code },
          { $set: department },
          { upsert: true }
        )
      )
    );

    const allowedCodes = defaultDepartments.map((department) => department.code);
    await Department.deleteMany({ code: { $nin: allowedCodes } });

    console.log("✅ Départements synchronisés");
  } catch (error) {
    console.error("Erreur lors du seed Department:", error.message);
  }
}

module.exports = seedDepartments;
