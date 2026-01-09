const AuditLog = require("../../models/intranet/AuditLog");

exports.listAuditLogs = async (req, res) => {
  try {
    const { entityType, entityId, actor, limit = 50 } = req.query;
    const filters = {};
    if (entityType) filters.entityType = entityType;
    if (entityId) filters.entityId = entityId;
    if (actor) filters.actor = actor;

    const logs = await AuditLog.find(filters)
      .sort({ createdAt: -1 })
      .limit(Number(limit));

    res.status(200).json({ success: true, logs });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to fetch audit logs" }],
    });
  }
};
