const mongoose = require("mongoose");

const versionSchema = new mongoose.Schema(
  {
    version: {
      type: Number,
      required: true,
    },
    fileUrl: {
      type: String,
      required: true,
      trim: true,
    },
    notes: {
      type: String,
      trim: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const documentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    category: {
      type: String,
      trim: true,
      default: "General",
    },
    tags: [
      {
        type: String,
        trim: true,
      },
    ],
    fileUrl: {
      type: String,
      required: true,
      trim: true,
    },
    visibility: {
      type: String,
      enum: ["company", "department", "private"],
      default: "company",
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
    versions: [versionSchema],
  },
  { timestamps: true, versionKey: false }
);

documentSchema.index({ category: 1 });
documentSchema.index({ tags: 1 });

documentSchema.pre("save", function handleVersion(next) {
  if (!this.isModified("fileUrl")) {
    return next();
  }

  const nextVersion = (this.versions?.at(-1)?.version || 0) + 1;
  this.versions.push({
    version: nextVersion,
    fileUrl: this.fileUrl,
    notes: this.$locals?.versionNotes || "Auto version from latest upload",
    updatedBy: this.uploadedBy,
  });
  next();
});

module.exports = mongoose.model("Document", documentSchema);
