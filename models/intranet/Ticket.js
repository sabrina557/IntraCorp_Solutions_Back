const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    attachments: [
      {
        name: {
          type: String,
          trim: true,
        },
        url: {
          type: String,
          trim: true,
        },
        mimeType: {
          type: String,
          trim: true,
        },
        size: {
          type: Number,
        },
      },
    ],
  },
  { timestamps: true, versionKey: false }
);

const ticketSchema = new mongoose.Schema(
  {
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: ["IT", "HR", "LOGISTICS", "FINANCE", "OTHER"],
      default: "OTHER",
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "urgent"],
      default: "medium",
    },
    status: {
      type: String,
      enum: ["open", "in_progress", "waiting", "resolved", "closed"],
      default: "open",
    },
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
    },
    watchers: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
      ],
      default: [],
    },
    dueDate: {
      type: Date,
    },
    resolvedAt: {
      type: Date,
    },
    attachments: [
      {
        name: {
          type: String,
          trim: true,
        },
        url: {
          type: String,
          trim: true,
        },
        mimeType: {
          type: String,
          trim: true,
        },
        size: {
          type: Number,
        },
      },
    ],
    comments: [commentSchema],
    activity: {
      type: [
        {
          type: {
            type: String,
            trim: true,
          },
          actor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
          },
          message: {
            type: String,
            trim: true,
          },
        },
      ],
      default: [],
    },
  },
  { timestamps: true, versionKey: false }
);

ticketSchema.index({ status: 1, priority: -1 });
ticketSchema.index({ requester: 1 });
ticketSchema.index({ department: 1 });

module.exports = mongoose.model("Ticket", ticketSchema);
