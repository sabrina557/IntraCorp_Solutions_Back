const express = require("express");
const isAuth = require("../../middleware/isAuth");
const hashRole = require("../../middleware/hashRole");
const { listAuditLogs } = require("../../controllers/intranet/audit.controller");

const router = express.Router();

router.use(isAuth);
router.get("/", hashRole("ADMIN"), listAuditLogs);

module.exports = router;
