const express = require("express");
const isAuth = require("../../middleware/isAuth");
const hashRole = require("../../middleware/hashRole");
const {
  createTicket,
  listTickets,
  getTicket,
  updateTicket,
  addTicketComment,
  assignTicket,
  watchTicket,
  unwatchTicket,
} = require("../../controllers/intranet/ticket.controller");

const router = express.Router();

router.use(isAuth);

router.post("/", createTicket);
router.get("/", listTickets);
router.get("/:id", getTicket);
router.patch("/:id", hashRole("ADMIN", "MANAGER"), updateTicket);
router.post("/:id/comments", addTicketComment);
router.post("/:id/assign", hashRole("ADMIN", "MANAGER"), assignTicket);
router.post("/:id/watch", watchTicket);
router.delete("/:id/watch", unwatchTicket);

module.exports = router;
