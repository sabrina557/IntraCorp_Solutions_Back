const express = require("express");
const router = express.Router();

const isAuth = require("../../middleware/isAuth");
const hashRole = require("../../middleware/hashRole");
const {
  getMyProfile,
  upsertMyProfile,
  listManagedTeam,
  listProfiles,
  getProfileById,
} = require("../../controllers/intranet/employeeProfile.controller");

// 🔒 Toutes les routes nécessitent l’authentification
router.use(isAuth);

// 🟢 Profil connecté
router.get("/me", getMyProfile);
router.put("/me", upsertMyProfile); // pour édition du profil personnel
router.get("/team", hashRole("MANAGER"), listManagedTeam);

// 🟢 Administration / Manager
router.get("/", hashRole("ADMIN", "MANAGER"), listProfiles);
router.get("/:id", hashRole("ADMIN", "MANAGER"), getProfileById);

module.exports = router;
