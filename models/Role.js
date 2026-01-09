const mongoose = require("mongoose");

const roleSchema = new mongoose.Schema(
  {
    titre: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    level: {
      type: Number,
      min: 1,
      max: 5,
      default: 3,
    },
    permissions: [
      {
        type: String,
      },
    ],
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const Role = mongoose.model("Role", roleSchema);
module.exports = Role;
