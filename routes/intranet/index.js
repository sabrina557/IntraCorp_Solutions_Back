const express = require("express");

const departmentRoutes = require("./department.route");
const profileRoutes = require("./profile.route");
const newsRoutes = require("./news.route");
const ticketRoutes = require("./ticket.route");
const documentRoutes = require("./document.route");
const auditRoutes = require("./audit.route");
const dashboardRoutes = require("./dashboard.route");

const router = express.Router();

router.use("/departments", departmentRoutes);
router.use("/profiles", profileRoutes);
router.use("/news", newsRoutes);
router.use("/tickets", ticketRoutes);
router.use("/documents", documentRoutes);
router.use("/audits", auditRoutes);
router.use("/dashboard", dashboardRoutes);

module.exports = router;
