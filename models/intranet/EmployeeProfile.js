const mongoose = require("mongoose");

const employeeProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
    },
    manager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    jobTitle: {
      type: String,
      trim: true,
    },
    officeLocation: {
      type: String,
      trim: true,
    },
    phoneExtension: {
      type: String,
      trim: true,
    },
    skills: [
      {
        type: String,
        trim: true,
      },
    ],
    tags: [
      {
        type: String,
        trim: true,
      },
    ],
    bio: {
      type: String,
      trim: true,
    },
    startDate: {
      type: Date,
    },
    birthday: {
      type: Date,
    },
    socialLinks: {
      linkedIn: {
        type: String,
        trim: true,
      },
      github: {
        type: String,
        trim: true,
      },
      twitter: {
        type: String,
        trim: true,
      },
    },
    emergencyContact: {
      name: {
        type: String,
        trim: true,
      },
      phone: {
        type: String,
        trim: true,
      },
      relation: {
        type: String,
        trim: true,
      },
    },
  },
  { timestamps: true, versionKey: false }
);

employeeProfileSchema.index({ jobTitle: 1 });
employeeProfileSchema.index({ department: 1 });
employeeProfileSchema.index({ tags: 1 });

module.exports = mongoose.model("EmployeeProfile", employeeProfileSchema);
