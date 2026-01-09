const express = require("express");
const isAuth = require("../../middleware/isAuth");
const hashRole = require("../../middleware/hashRole");
const upload = require("../../util/multer");
const {
  listNews,
  getNewsById,
  createNews,
  updateNews,
  togglePin,
  deleteNews,
} = require("../../controllers/intranet/news.controller");

const router = express.Router();

router.use(isAuth);

router.get("/", listNews);
router.get("/:id", getNewsById);
router.post(
  "/",
  hashRole("ADMIN", "MANAGER"),
  upload.single("coverImage"),
  createNews
);
router.patch(
  "/:id",
  hashRole("ADMIN", "MANAGER"),
  upload.single("coverImage"),
  updateNews
);
router.patch("/:id/pin", hashRole("ADMIN", "MANAGER"), togglePin);
router.delete("/:id", hashRole("ADMIN", "MANAGER"), deleteNews);

module.exports = router;
