exports.buildAuditEntry = (req, details) => ({
  actor: req.user?.id,
  ipAddress: req.ip,
  userAgent: req.get("user-agent"),
  ...details,
});
