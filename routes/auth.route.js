const express = require("express");
const { register, login, logout, current } = require("../controllers/auth.controller");
const upload = require("../util/multer");
const {registerValidation, loginValidation} = require("../middleware/validations/authValidation");
const validate = require("../middleware/validations/validator");
const isAuth = require("../middleware/isAuth");
const hashRole = require("../middleware/hashRole");
const router = express.Router();
//TEST
router.get('/test', (req, res) => {
  res.end('Bonjour')
})
// REGISTER
router.post(
  "/register",
  isAuth,
  hashRole("ADMIN"),
  upload.single("profilePic"),
  registerValidation,
  validate,
  register
);
//LOGIN
router.post("/login", loginValidation, validate, login)
//LOGOUT
router.post("/logout", isAuth,logout) //pour plus de sécurité
//CURRENT
router.get('/current', isAuth, current)
  
module.exports = router;
