const express = require("express");
const isAuth = require("../../middleware/isAuth");
const { getOverview } = require("../../controllers/intranet/dashboard.controller");

const router = express.Router();

router.use(isAuth);
router.get("/overview", getOverview);

module.exports = router;
