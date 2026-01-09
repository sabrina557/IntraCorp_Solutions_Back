const express = require("express");
const {
  getAllUsers,
  getOneUser,
  updateUser,
  deleteUser,
} = require("../controllers/user.controller");
const isAuth = require("../middleware/isAuth");
const hashRole = require("../middleware/hashRole");

const router = express.Router();

router.get("/all", isAuth, hashRole("ADMIN", "MANAGER"), getAllUsers);
router.get("/:id", isAuth, hashRole("ADMIN", "MANAGER"), getOneUser);
router.put("/:id", isAuth, hashRole("ADMIN", "MANAGER", "EMPLOYEE"), updateUser);
router.delete("/:id", isAuth, hashRole("ADMIN", "MANAGER"), deleteUser);

module.exports = router;
