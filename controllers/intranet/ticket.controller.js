const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");
const Ticket = require("../../models/intranet/Ticket");
const EmployeeProfile = require("../../models/intranet/EmployeeProfile");
const Department = require("../../models/intranet/Department");
const AuditLog = require("../../models/intranet/AuditLog");
const { buildAuditEntry } = require("../../util/auditContext");

const ATTACHMENT_ROOTS = {
  comment: {
    dir: path.join(__dirname, "..", "..", "..", "uploads", "ticket-comments"),
    publicPath: "/uploads/ticket-comments",
  },
  ticket: {
    dir: path.join(__dirname, "..", "..", "..", "uploads", "ticket-files"),
    publicPath: "/uploads/ticket-files",
  },
};

Object.values(ATTACHMENT_ROOTS).forEach((root) => {
  fs.mkdirSync(root.dir, { recursive: true });
});

const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_ATTACHMENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
]);
const DATA_URL_REGEX = /^data:([A-Za-z0-9+\/.-]+);base64,(.*)$/;

const generateRandomId = () =>
  typeof randomUUID === "function" ? randomUUID() : Math.random().toString(36).slice(2);

const resolveExtension = (originalName, mimeType) => {
  const fromName = path.extname(originalName || "").toLowerCase();
  if (fromName) {
    return fromName;
  }
  if (!mimeType || typeof mimeType !== "string") {
    return "";
  }
  const subtype = mimeType.split("/")[1] || "";
  if (!subtype) {
    return "";
  }
  return `.${subtype.toLowerCase()}`;
};

const saveAttachmentFromDataUrl = (attachment, root) => {
  const dataValue = attachment?.data;
  if (typeof dataValue !== "string") {
    throw new Error("Pièce jointe invalide");
  }

  const matches = dataValue.match(DATA_URL_REGEX);
  if (!matches) {
    throw new Error("Format de fichier non pris en charge");
  }

  const mimeType = matches[1];
  if (!ALLOWED_ATTACHMENT_TYPES.has(mimeType)) {
    throw new Error("Type de fichier non autorisé");
  }

  const base64Payload = matches[2];
  const buffer = Buffer.from(base64Payload, "base64");
  if (!buffer.length) {
    throw new Error("Fichier vide");
  }
  if (buffer.length > MAX_ATTACHMENT_SIZE) {
    throw new Error("Fichier trop volumineux (max 5 Mo)");
  }

  const storedName = `${Date.now()}-${generateRandomId()}${resolveExtension(
    attachment?.name,
    mimeType
  )}`;
  const storedPath = path.join(root.dir, storedName);
  fs.writeFileSync(storedPath, buffer);

  const displayName =
    typeof attachment?.name === "string" && attachment.name.trim()
      ? attachment.name.trim()
      : storedName;

  return {
    name: displayName,
    url: `${root.publicPath}/${storedName}`,
    mimeType,
    size: buffer.length,
  };
};

const prepareAttachments = (attachments = [], root) => {
  if (!Array.isArray(attachments) || attachments.length === 0) {
    return [];
  }

  const prepared = [];

  for (const attachment of attachments) {
    if (!attachment) continue;

    const hasUrl = typeof attachment.url === "string" && attachment.url.trim();
    const hasData = typeof attachment.data === "string" && attachment.data;

    if (hasUrl && !hasData) {
      prepared.push({
        name:
          typeof attachment.name === "string" && attachment.name.trim()
            ? attachment.name.trim()
            : path.basename(attachment.url),
        url: attachment.url,
        mimeType:
          typeof attachment.mimeType === "string" && attachment.mimeType.trim()
            ? attachment.mimeType.trim()
            : undefined,
        size:
          typeof attachment.size === "number" && !Number.isNaN(attachment.size)
            ? attachment.size
            : undefined,
      });
      continue;
    }

    if (hasData) {
      prepared.push(saveAttachmentFromDataUrl(attachment, root));
    }
  }

  return prepared;
};

const ticketPopulation = [
  { path: "requester", select: "userName email role" },
  { path: "assignee", select: "userName email role" },
  { path: "department" },
  { path: "watchers", select: "userName email role" },
  {
    path: "comments.author",
    select: "userName email role",
    populate: { path: "role", select: "titre name code" },
  },
];

const matchUser = (value, id) => String(value?._id || value) === id;
const includesWatcher = (watchers, id) =>
  Array.isArray(watchers) && watchers.some((watcher) => matchUser(watcher, id));

const normalizeId = (value) => {
  if (!value) return "";
  if (typeof value === "object" && value._id) {
    return String(value._id);
  }
  return String(value);
};

const resolveIdForWrite = (value) => {
  if (!value) return null;
  if (typeof value === "object" && value._id) {
    return value._id;
  }
  return value;
};

const addWatcher = (ticket, id) => {
  const normalized = normalizeId(id);
  if (!normalized) return;
  if (!Array.isArray(ticket.watchers)) {
    ticket.watchers = [];
  }
  const exists = ticket.watchers.some((watcher) => normalizeId(watcher) === normalized);
  if (!exists) {
    ticket.watchers.push(resolveIdForWrite(id) || normalized);
  }
};

const managerManagesUser = async (managerId, employeeId) => {
  if (!managerId || !employeeId) return false;

  const profile = await EmployeeProfile.findOne({ user: employeeId })
    .select("manager department")
    .lean();

  if (profile?.manager && normalizeId(profile.manager) === managerId) {
    return true;
  }

  if (profile?.department) {
    const managedDepartment = await Department.findOne({
      _id: profile.department,
      manager: managerId,
    })
      .select("_id")
      .lean();

    if (managedDepartment) {
      return true;
    }
  }

  const membership = await Department.findOne({
    manager: managerId,
    members: employeeId,
  })
    .select("_id")
    .lean();

  return Boolean(membership);
};

exports.createTicket = async (req, res) => {
  try {
    const requesterId = normalizeId(req.user?._id || req.user?.id || "");
    if (!requesterId) {
      return res.status(401).json({
        success: false,
        errors: [{ message: "Authenticated user not found" }],
      });
    }

    const body = req.body || {};
    const rawAttachments = Array.isArray(body.attachments) ? body.attachments : [];
    let preparedTicketAttachments = [];
    try {
      preparedTicketAttachments = prepareAttachments(rawAttachments, ATTACHMENT_ROOTS.ticket);
    } catch (attachmentError) {
      return res.status(400).json({
        success: false,
        errors: [
          {
            message:
              attachmentError?.message || "Impossible de traiter la pièce jointe",
          },
        ],
      });
    }

    const { attachments: _discarded, ...rest } = body;

    const payload = {
      ...rest,
      requester: resolveIdForWrite(requesterId),
      attachments: preparedTicketAttachments,
    };

    let profile = null;
    try {
      profile = await EmployeeProfile.findOne({ user: requesterId })
        .select("department manager")
        .lean();
    } catch (_err) {
      profile = null;
    }

    if (profile) {
      if (!payload.department && profile.department) {
        payload.department = profile.department;
      }

      if (!payload.assignee && profile.manager) {
        payload.assignee = profile.manager;
      }

      if (!payload.assignee && profile.department) {
        const departmentDoc = await Department.findById(profile.department)
          .select("manager")
          .lean();
        if (departmentDoc?.manager) {
          payload.assignee = departmentDoc.manager;
        }
      }
    }

    if (payload.assignee) {
      const watchers = new Set(
        Array.isArray(payload.watchers) ? payload.watchers.map(String) : []
      );
      watchers.add(String(payload.assignee));
      watchers.add(requesterId);
      payload.watchers = Array.from(watchers).map(resolveIdForWrite);
    }

    const ticket = await Ticket.create(payload);
    const populated = await ticket.populate(ticketPopulation);

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "ticket:create",
        entityType: "Ticket",
        entityId: String(ticket._id),
        metadata: {
          subject: ticket.subject,
          category: ticket.category,
          priority: ticket.priority,
        },
      })
    );

    res.status(201).json({ success: true, ticket: populated });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: error.message || "Failed to create ticket" }],
    });
  }
};

exports.listTickets = async (req, res) => {
  try {
    const { status, category, requester, department, assignee } = req.query;
    const filters = {};

    if (status) filters.status = status;
    if (category) filters.category = category;
    if (requester) filters.requester = requester;
    if (department) filters.department = department;
    if (assignee) filters.assignee = assignee;

    const userRole = req.user?.role;
    const userId = normalizeId(req.user?._id || req.user?.id || "");
    const elevatedRoles = ["ADMIN", "MANAGER"];

    if (!elevatedRoles.includes(userRole)) {
      if (requester && requester !== String(userId)) {
        return res.status(403).json({
          success: false,
          errors: [{ message: "Not authorized to view other users' tickets" }],
        });
      }
      filters.requester = userId;
    }

    const tickets = await Ticket.find(filters)
      .populate(ticketPopulation)
      .sort({ updatedAt: -1 });

    res.status(200).json({ success: true, tickets });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to list tickets" }],
    });
  }
};

exports.getTicket = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id).populate(
      ticketPopulation
    );

    if (!ticket) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "Ticket not found" }],
      });
    }

    const userRole = req.user?.role;
    const userId = normalizeId(req.user?._id || req.user?.id || "");
    const elevatedRoles = ["ADMIN", "MANAGER"];
    const canView =
      elevatedRoles.includes(userRole) ||
      matchUser(ticket.requester, userId) ||
      includesWatcher(ticket.watchers, userId) ||
      matchUser(ticket.assignee, userId);

    if (!canView) {
      return res.status(403).json({
        success: false,
        errors: [{ message: "Not authorized to view this ticket" }],
      });
    }

    res.status(200).json({ success: true, ticket });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to fetch ticket" }],
    });
  }
};

exports.updateTicket = async (req, res) => {
  try {
    const updates = { ...req.body };
    if (updates.status === "resolved") {
      updates.resolvedAt = new Date();
    }

    const ticket = await Ticket.findByIdAndUpdate(req.params.id, updates, {
      new: true,
    }).populate(ticketPopulation);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "Ticket not found" }],
      });
    }

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "ticket:update",
        entityType: "Ticket",
        entityId: String(ticket._id),
        metadata: updates,
      })
    );

    res.status(200).json({ success: true, ticket });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to update ticket" }],
    });
  }
};

exports.addTicketComment = async (req, res) => {
  try {
    const { message, attachments = [] } = req.body;
    const trimmedMessage = typeof message === "string" ? message.trim() : "";
    if (!trimmedMessage) {
      return res.status(400).json({
        success: false,
        errors: [{ message: "Le commentaire ne peut pas être vide" }],
      });
    }

    let preparedAttachments = [];
    try {
      preparedAttachments = prepareAttachments(attachments, ATTACHMENT_ROOTS.comment);
    } catch (attachmentError) {
      return res.status(400).json({
        success: false,
        errors: [
          {
            message:
              attachmentError?.message || "Impossible de traiter la pièce jointe",
          },
        ],
      });
    }

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "Ticket not found" }],
      });
    }

    const userRole = req.user?.role;
    const userId = normalizeId(req.user?._id || req.user?.id || "");
    const elevatedRoles = ["ADMIN"];
    let canInteract =
      elevatedRoles.includes(userRole) ||
      matchUser(ticket.requester, userId) ||
      matchUser(ticket.assignee, userId) ||
      includesWatcher(ticket.watchers, userId);

    if (!canInteract && userRole === "MANAGER") {
      const requesterId = normalizeId(ticket.requester);
      const assigneeId = normalizeId(ticket.assignee);
      const managesRequester = requesterId
        ? await managerManagesUser(userId, requesterId)
        : false;
      const managesAssignee = assigneeId
        ? await managerManagesUser(userId, assigneeId)
        : false;

      canInteract = managesRequester || managesAssignee;
    }

    if (!canInteract) {
      return res.status(403).json({
        success: false,
        errors: [{ message: "Not authorized to comment on this ticket" }],
      });
    }

    const authorId = resolveIdForWrite(req.user?._id || req.user?.id);

    ticket.comments.push({
      author: authorId,
      message: trimmedMessage,
      attachments: preparedAttachments,
    });
    addWatcher(ticket, authorId);
    await ticket.save();

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "ticket:comment",
        entityType: "Ticket",
        entityId: String(ticket._id),
        metadata: { message: trimmedMessage },
      })
    );

    const populated = await ticket.populate(ticketPopulation);

    res.status(200).json({ success: true, ticket: populated });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to add comment" }],
    });
  }
};

exports.assignTicket = async (req, res) => {
  try {
    const { assignee } = req.body;
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "Ticket not found" }],
      });
    }

    const actorRole = req.user?.role;
    const actorId = normalizeId(req.user?._id || req.user?.id || "");
    const requesterId = normalizeId(ticket.requester);

    if (actorRole === "MANAGER") {
      const managesRequester = requesterId
        ? await managerManagesUser(actorId, requesterId)
        : false;
      const isCurrentAssignee = matchUser(ticket.assignee, actorId);

      if (!managesRequester && !isCurrentAssignee) {
        return res.status(403).json({
          success: false,
          errors: [{ message: "Not authorized to manage this ticket" }],
        });
      }

      const targetAssigneeId = normalizeId(assignee);
      if (
        targetAssigneeId &&
        targetAssigneeId !== actorId &&
        targetAssigneeId !== requesterId
      ) {
        const managesTarget = await managerManagesUser(actorId, targetAssigneeId);
        if (!managesTarget) {
          return res.status(403).json({
            success: false,
            errors: [{ message: "Cannot assign outside your team" }],
          });
        }
      }
    }

    ticket.assignee = resolveIdForWrite(assignee) || undefined;

    const newAssigneeId = normalizeId(ticket.assignee);
    if (newAssigneeId && newAssigneeId === requesterId) {
      ticket.status = "waiting";
    } else if (ticket.status === "open") {
      ticket.status = "in_progress";
    }

    addWatcher(ticket, newAssigneeId);
    addWatcher(ticket, requesterId);
    addWatcher(ticket, actorId);

    await ticket.save();

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "ticket:assign",
        entityType: "Ticket",
        entityId: String(ticket._id),
        metadata: { assignee: newAssigneeId },
      })
    );

    const populated = await ticket.populate(ticketPopulation);

    res.status(200).json({ success: true, ticket: populated });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to assign ticket" }],
    });
  }
};

exports.watchTicket = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "Ticket not found" }],
      });
    }

    const watcherValue = resolveIdForWrite(req.user?._id || req.user?.id);
    const watcherId = normalizeId(watcherValue);
    if (!includesWatcher(ticket.watchers, watcherId)) {
      addWatcher(ticket, watcherValue);
      await ticket.save();

      await AuditLog.record(
        buildAuditEntry(req, {
          action: "ticket:watch",
          entityType: "Ticket",
          entityId: String(ticket._id),
        })
      );
    }

    const populated = await ticket.populate(ticketPopulation);

    res.status(200).json({ success: true, ticket: populated });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to watch ticket" }],
    });
  }
};

exports.unwatchTicket = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "Ticket not found" }],
      });
    }

    const watcherId = normalizeId(req.user?._id || req.user?.id || "");
    const beforeLength = ticket.watchers.length;
    ticket.watchers = ticket.watchers.filter(
      (watcher) => !matchUser(watcher, watcherId)
    );

    if (ticket.watchers.length !== beforeLength) {
      await ticket.save();
      await AuditLog.record(
        buildAuditEntry(req, {
          action: "ticket:unwatch",
          entityType: "Ticket",
          entityId: String(ticket._id),
        })
      );
    }

    const populated = await ticket.populate(ticketPopulation);

    res.status(200).json({ success: true, ticket: populated });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to unwatch ticket" }],
    });
  }
};
