const Document = require("../../models/intranet/Document");
const AuditLog = require("../../models/intranet/AuditLog");
const { buildAuditEntry } = require("../../util/auditContext");

const documentPopulation = [
  { path: "uploadedBy", select: "userName email role" },
  { path: "department" },
];

exports.createDocument = async (req, res) => {
  try {
    const { versionNotes, ...rest } = req.body;
    const payload = {
      ...rest,
      uploadedBy: req.user.id,
    };

    const document = new Document(payload);
    document.$locals = { ...(document.$locals || {}), versionNotes };
    await document.save();

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "document:create",
        entityType: "Document",
        entityId: String(document._id),
        metadata: { title: document.title, category: document.category },
      })
    );

    const populated = await document.populate(documentPopulation);

    res.status(201).json({ success: true, document: populated });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: error.message || "Failed to create document" }],
    });
  }
};

exports.listDocuments = async (req, res) => {
  try {
    const { category, department, visibility, includeArchived } = req.query;
    const filters = {};

    if (category) filters.category = category;
    if (department) filters.department = department;
    if (visibility) filters.visibility = visibility;
    const includeArchivedFlag =
      includeArchived === true || includeArchived === "true";
    if (!includeArchivedFlag) filters.isArchived = false;

    const documents = await Document.find(filters)
      .populate(documentPopulation)
      .sort({ updatedAt: -1 });

    res.status(200).json({ success: true, documents });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to list documents" }],
    });
  }
};

exports.getDocument = async (req, res) => {
  try {
    const document = await Document.findById(req.params.id).populate(
      documentPopulation
    );

    if (!document) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "Document not found" }],
      });
    }

    res.status(200).json({ success: true, document });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to fetch document" }],
    });
  }
};

exports.updateDocument = async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "Document not found" }],
      });
    }

    const { versionNotes, ...rest } = req.body;

    const prevFileUrl = document.fileUrl;
    Object.assign(document, rest);
    if (rest.fileUrl && rest.fileUrl !== prevFileUrl) {
      document.uploadedBy = req.user.id;
    }
    document.$locals = { ...(document.$locals || {}), versionNotes };
    await document.save();

    const populated = await document.populate(documentPopulation);

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "document:update",
        entityType: "Document",
        entityId: String(document._id),
        metadata: req.body,
      })
    );

    res.status(200).json({ success: true, document: populated });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to update document" }],
    });
  }
};

exports.toggleArchive = async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "Document not found" }],
      });
    }

    document.isArchived = !document.isArchived;
    await document.save();

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "document:toggle-archive",
        entityType: "Document",
        entityId: String(document._id),
        metadata: { isArchived: document.isArchived },
      })
    );

    const populated = await document.populate(documentPopulation);

    res.status(200).json({ success: true, document: populated });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to update archive state" }],
    });
  }
};
