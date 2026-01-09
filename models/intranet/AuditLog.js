const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    entityType: {
      type: String,
      required: true,
      trim: true,
    },
    entityId: {
      type: String,
      required: true,
      trim: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      trim: true,
    },
    userAgent: {
      type: String,
      trim: true,
    },
  },
  { timestamps: true, versionKey: false }
);

// Définir les indexes **hors de la méthode**
auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ actor: 1, createdAt: -1 });

// Méthode statique pour enregistrer un audit log
auditLogSchema.statics.record = async function recordLog(entry = {}) {
  try {
    const payload = {
      metadata: {},
      ...entry,
    };
    await this.create(payload);
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("Audit log failure", error.message);
    }
  }
};

module.exports = mongoose.model("AuditLog", auditLogSchema);
