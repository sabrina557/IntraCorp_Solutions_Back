const express = require("express");
const isAuth = require("../../middleware/isAuth");
const hashRole = require("../../middleware/hashRole");
const {
  createDepartment,
  listDepartments,
  getDepartment,
  updateDepartment,
  addMember,
  toggleDepartmentStatus,
} = require("../../controllers/intranet/department.controller");

const router = express.Router();

router.use(isAuth);

router.post("/", hashRole("ADMIN"), createDepartment);
router.get("/", listDepartments);
router.get("/:id", getDepartment);
router.patch("/:id", hashRole("ADMIN", "MANAGER"), updateDepartment);
router.post("/:id/members", hashRole("ADMIN", "MANAGER"), addMember);
router.patch("/:id/toggle", hashRole("ADMIN"), toggleDepartmentStatus);

module.exports = router;
