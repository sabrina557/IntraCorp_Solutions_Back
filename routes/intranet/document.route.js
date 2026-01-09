const express = require("express");
const isAuth = require("../../middleware/isAuth");
const hashRole = require("../../middleware/hashRole");
const {
  createDocument,
  listDocuments,
  getDocument,
  updateDocument,
  toggleArchive,
} = require("../../controllers/intranet/document.controller");

const router = express.Router();

router.use(isAuth);

router.get("/", listDocuments);
router.get("/:id", getDocument);
router.post("/", hashRole("ADMIN", "MANAGER"), createDocument);
router.patch("/:id", hashRole("ADMIN", "MANAGER"), updateDocument);
router.patch("/:id/archive", hashRole("ADMIN", "MANAGER"), toggleArchive);

module.exports = router;
