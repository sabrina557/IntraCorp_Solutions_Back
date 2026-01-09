const fs = require("fs");
const path = require("path");
const NewsPost = require("../../models/intranet/NewsPost");
const AuditLog = require("../../models/intranet/AuditLog");
const { buildAuditEntry } = require("../../util/auditContext");
const removeUploadImg = require("../../util/removeUploadImg");

const UPLOAD_DIR = path.join(__dirname, "..", "..", "uploads");

const normalizeTags = (input) => {
  if (!input) return undefined;
  if (Array.isArray(input)) {
    return input
      .map((tag) => (typeof tag === "string" ? tag.trim() : ""))
      .filter(Boolean);
  }
  if (typeof input === "string") {
    try {
      const parsed = JSON.parse(input);
      if (Array.isArray(parsed)) {
        return normalizeTags(parsed);
      }
    } catch (_) {
      // fall through to comma separation
    }
    return input
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
  }
  return undefined;
};

const buildCoverImageUrl = (req, fileName) => {
  if (!fileName) return undefined;
  const baseUrl =
    process.env.APP_BASE_URL ||
    `${req.protocol}://${req.get("host")}`;
  return `${baseUrl.replace(/\/$/, "")}/uploads/${fileName}`;
};

const deleteCoverImage = (imagePath) => {
  if (!imagePath) return;
  try {
    const fileName = path.basename(imagePath);
    const absolutePath = path.join(UPLOAD_DIR, fileName);
    fs.unlink(absolutePath, (err) => {
      if (err && err.code !== "ENOENT") {
        console.error("Failed to remove cover image", err.message);
      }
    });
  } catch (error) {
    console.error("Failed to resolve cover image for deletion", error.message);
  }
};

exports.listNews = async (req, res) => {
  try {
    const { status = "published" } = req.query;
    const filters = {};
    if (status !== "all") {
      filters.status = status;
    }

    const posts = await NewsPost.find(filters)
      .populate("author", "userName email role")
      .sort({ isPinned: -1, publishedAt: -1, createdAt: -1 });

    res.status(200).json({ success: true, posts });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to fetch news" }],
    });
  }
};

exports.getNewsById = async (req, res) => {
  try {
    const post = await NewsPost.findById(req.params.id).populate(
      "author",
      "userName email role"
    );
    if (!post) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "News not found" }],
      });
    }
    res.status(200).json({ success: true, post });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to fetch news" }],
    });
  }
};

exports.createNews = async (req, res) => {
  try {
    const payload = {
      ...req.body,
      author: req.user._id,
      status: req.body.status || "draft",
    };

    const normalizedTags = normalizeTags(payload.tags);
    if (normalizedTags !== undefined) {
      payload.tags = normalizedTags;
    } else {
      delete payload.tags;
    }

    if (req.file) {
      payload.coverImage = buildCoverImageUrl(req, req.file.filename);
    }

    if (payload.status === "published" && !payload.publishedAt) {
      payload.publishedAt = new Date();
    }

    const post = await NewsPost.create(payload);
    const populated = await post.populate("author", "userName email role");

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "news:create",
        entityType: "NewsPost",
        entityId: String(post._id),
        metadata: { title: post.title, status: post.status },
      })
    );

    res.status(201).json({ success: true, post: populated });
  } catch (error) {
    if (req.file) {
      removeUploadImg(req.file);
    }
    res.status(500).json({
      success: false,
      errors: [{ message: error.message || "Failed to create news" }],
    });
  }
};

exports.updateNews = async (req, res) => {
  try {
    const post = await NewsPost.findById(req.params.id);

    if (!post) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "News not found" }],
      });
    }

    const updates = { ...req.body };

    if (updates.tags !== undefined) {
      const normalized = normalizeTags(updates.tags);
      if (normalized !== undefined) {
        updates.tags = normalized;
      } else {
        updates.tags = [];
      }
    }

    let previousCoverImage;
    if (req.file) {
      previousCoverImage = post.coverImage;
      updates.coverImage = buildCoverImageUrl(req, req.file.filename);
    }

    Object.assign(post, updates);

    if (post.status === "published" && !post.publishedAt) {
      post.publishedAt = new Date();
    }

    await post.save();

    if (req.file && previousCoverImage && previousCoverImage !== post.coverImage) {
      deleteCoverImage(previousCoverImage);
    }

    const populated = await post.populate("author", "userName email role");

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "news:update",
        entityType: "NewsPost",
        entityId: String(post._id),
        metadata: updates,
      })
    );

    res.status(200).json({ success: true, post: populated });
  } catch (error) {
    if (req.file) {
      removeUploadImg(req.file);
    }
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to update news" }],
    });
  }
};

exports.togglePin = async (req, res) => {
  try {
    const post = await NewsPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "News not found" }],
      });
    }

    post.isPinned = !post.isPinned;
    if (post.isPinned && !post.publishedAt) {
      post.publishedAt = new Date();
      post.status = "published";
    }
    await post.save();

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "news:toggle-pin",
        entityType: "NewsPost",
        entityId: String(post._id),
        metadata: { isPinned: post.isPinned },
      })
    );

    const populated = await post.populate("author", "userName email role");

    res.status(200).json({ success: true, post: populated });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to toggle pin" }],
    });
  }
};

exports.deleteNews = async (req, res) => {
  try {
    const post = await NewsPost.findById(req.params.id);

    if (!post) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "News not found" }],
      });
    }

    const coverToRemove = post.coverImage;

    await NewsPost.deleteOne({ _id: post._id });

    if (coverToRemove) {
      deleteCoverImage(coverToRemove);
    }

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "news:delete",
        entityType: "NewsPost",
        entityId: String(post._id),
        metadata: { title: post.title },
      })
    );

    res.status(200).json({ success: true, deletedId: String(post._id) });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to delete news" }],
    });
  }
};
