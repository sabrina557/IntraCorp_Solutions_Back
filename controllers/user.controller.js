const bcrypt = require("bcrypt");
const User = require("../models/User");
const Role = require("../models/Role");
const Department = require("../models/intranet/Department");
const EmployeeProfile = require("../models/intranet/EmployeeProfile");
const AuditLog = require("../models/intranet/AuditLog");
const { buildAuditEntry } = require("../util/auditContext");

const profilePopulation = [
  { path: "department", select: "name code" },
  { path: "manager", select: "userName email" },
];

const attachProfiles = async (users) => {
  const userIds = users.map((user) => String(user._id));
  const profiles = await EmployeeProfile.find({ user: { $in: userIds } })
    .populate(profilePopulation)
    .lean();
  const profileMap = new Map(
    profiles.map((profile) => [String(profile.user), profile])
  );

  return users.map((user) => ({
    ...user,
    profile: profileMap.get(String(user._id)) || null,
  }));
};

const normalizeId = (value) => {
  if (!value) return null;
  try {
    return String(value);
  } catch (_err) {
    return null;
  }
};

const resolveRoleTitle = (userOrRole) => {
  if (!userOrRole) return "";
  const role = userOrRole.role ? userOrRole.role : userOrRole;
  if (!role) return "";
  if (typeof role === "string") {
    return role.trim().toUpperCase();
  }
  if (typeof role.titre === "string" && role.titre.trim()) {
    return role.titre.trim().toUpperCase();
  }
  if (typeof role.name === "string" && role.name.trim()) {
    return role.name.trim().toUpperCase();
  }
  if (typeof role.code === "string" && role.code.trim()) {
    return role.code.trim().toUpperCase();
  }
  return "";
};

const resolveManagerTeam = async (managerId) => {
  const normalizedManagerId = normalizeId(managerId);
  if (!normalizedManagerId) {
    return {
      idSet: new Set(),
      memberIds: [],
      departments: [],
    };
  }

  const departments = await Department.find({ manager: normalizedManagerId })
    .select("name members")
    .lean();

  const idSet = new Set();

  departments.forEach((dept) => {
    if (!Array.isArray(dept?.members)) return;
    dept.members.forEach((member) => {
      const memberId = normalizeId(member);
      if (memberId && memberId !== normalizedManagerId) {
        idSet.add(memberId);
      }
    });
  });

  const directProfiles = await EmployeeProfile.find({ manager: normalizedManagerId })
    .select("user")
    .lean();

  directProfiles.forEach((profile) => {
    const userId = normalizeId(profile?.user);
    if (userId && userId !== normalizedManagerId) {
      idSet.add(userId);
    }
  });

  return {
    idSet,
    memberIds: Array.from(idSet),
    departments,
  };
};

exports.getAllUsers = async (req, res) => {
  try {
    const actorRole = resolveRoleTitle(req.user);
    const actorId = normalizeId(req.user?._id);

    if (actorRole === "ADMIN") {
      const listUser = await User.find().populate("role").lean();
      const enriched = await attachProfiles(listUser);

      return res.status(200).json({ success: true, users: enriched, scope: "all" });
    }

    if (actorRole === "MANAGER") {
      const { memberIds, departments } = await resolveManagerTeam(actorId);

      if (!memberIds.length) {
        return res.status(200).json({
          success: true,
          users: [],
          scope: "team",
          departments,
        });
      }

      const teamUsers = await User.find({ _id: { $in: memberIds } })
        .populate("role")
        .lean();
      const enriched = await attachProfiles(teamUsers);

      return res.status(200).json({
        success: true,
        users: enriched,
        scope: "team",
        departments,
      });
    }

    res.status(403).json({
      success: false,
      errors: [{ message: "Access denied" }],
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: error.message || "Server error" }],
    });
  }
};

exports.getOneUser = async (req, res) => {
  try {
    const userToFind = await User.findById(req.params.id)
      .populate("role")
      .lean();
    if (!userToFind) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "User not found" }],
      });
    }

    const [enriched] = await attachProfiles([userToFind]);

    res.status(200).json({ success: true, user: enriched });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: error.message || "Server error" }],
    });
  }
};
exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const actorRole = resolveRoleTitle(req.user);
    const actorId = normalizeId(req.user?._id);
    const targetId = normalizeId(id);
    const isAdmin = actorRole === "ADMIN";
    const isManager = actorRole === "MANAGER";
    const isSelf = actorId && targetId ? actorId === targetId : false;

    if (!targetId) {
      return res.status(400).json({
        success: false,
        errors: [{ message: "Invalid user identifier" }],
      });
    }

    let updatePayload = {};
    let profilePayload = null;
    let auditScope = isAdmin ? "admin" : "self-service";
    let targetUserSnapshot = null;

    if (isAdmin) {
      updatePayload = { ...req.body };
      profilePayload = updatePayload.profile;
      delete updatePayload.profile;

      if (updatePayload.roleTitre && typeof updatePayload.roleTitre === "string") {
        const normRoleTitre = updatePayload.roleTitre.trim().toUpperCase();
        const targetRole = await Role.findOne({ titre: normRoleTitre });
        if (!targetRole) {
          return res.status(400).json({
            success: false,
            errors: [{ message: "Role Invalid" }],
          });
        }
        updatePayload.role = targetRole._id;
        delete updatePayload.roleTitre;
      } else if (
        typeof updatePayload.role === "string" &&
        updatePayload.role.length &&
        !/^[a-f\d]{24}$/i.test(updatePayload.role)
      ) {
        const normRoleTitre = updatePayload.role.trim().toUpperCase();
        const targetRole = await Role.findOne({ titre: normRoleTitre });
        if (!targetRole) {
          return res.status(400).json({
            success: false,
            errors: [{ message: "Role Invalid" }],
          });
        }
        updatePayload.role = targetRole._id;
      }
    } else if (isManager) {
      const { idSet } = await resolveManagerTeam(actorId);
      if (!idSet.has(targetId)) {
        return res.status(403).json({
          success: false,
          errors: [{ message: "You can only manage members of your team" }],
        });
      }

      targetUserSnapshot = await User.findById(targetId).populate("role");
      if (!targetUserSnapshot) {
        return res.status(404).json({
          success: false,
          errors: [{ message: "User not found" }],
        });
      }

      const targetRole = resolveRoleTitle(targetUserSnapshot);
      if (targetRole === "ADMIN" || targetRole === "MANAGER") {
        return res.status(403).json({
          success: false,
          errors: [{ message: "You cannot update this user" }],
        });
      }

      const permittedFields = ["userName", "email", "phone", "isActive"];
      permittedFields.forEach((field) => {
        if (Object.prototype.hasOwnProperty.call(req.body, field)) {
          updatePayload[field] = req.body[field];
        }
      });

      delete updatePayload.role;
      delete updatePayload.roleTitre;
      delete updatePayload.password;

      if (!Object.keys(updatePayload).length) {
        return res.status(400).json({
          success: false,
          errors: [{ message: "No permitted fields provided for update" }],
        });
      }

      auditScope = "team-management";
    } else {
      if (!isSelf) {
        return res.status(403).json({
          success: false,
          errors: [{ message: "You can only update your own account" }],
        });
      }

      const allowedFields = ["email", "phone", "password"];
      allowedFields.forEach((field) => {
        if (req.body[field] !== undefined && req.body[field] !== null) {
          updatePayload[field] = req.body[field];
        }
      });

      if (!Object.keys(updatePayload).length) {
        return res.status(400).json({
          success: false,
          errors: [{ message: "No permitted fields provided for update" }],
        });
      }
    }

    if (updatePayload.email !== undefined) {
      if (typeof updatePayload.email !== "string" || !updatePayload.email.trim()) {
        return res.status(400).json({
          success: false,
          errors: [{ message: "Email is required" }],
        });
      }
      const normalizedEmail = updatePayload.email.trim().toLowerCase();
      const emailExists = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: id },
      });
      if (emailExists) {
        return res.status(400).json({
          success: false,
          errors: [{ message: "Email already exists" }],
        });
      }
      updatePayload.email = normalizedEmail;
    }

    if (updatePayload.phone !== undefined && typeof updatePayload.phone === "string") {
      updatePayload.phone = updatePayload.phone.trim();
    }

    if (updatePayload.userName !== undefined && typeof updatePayload.userName === "string") {
      updatePayload.userName = updatePayload.userName.trim();
      if (!updatePayload.userName) {
        return res.status(400).json({
          success: false,
          errors: [{ message: "Name must not be empty" }],
        });
      }
    }

    if (updatePayload.isActive !== undefined) {
      if (typeof updatePayload.isActive !== "boolean") {
        return res.status(400).json({
          success: false,
          errors: [{ message: "isActive must be a boolean" }],
        });
      }
    }

    if (updatePayload.password !== undefined) {
      if (
        typeof updatePayload.password !== "string" ||
        !updatePayload.password.trim()
      ) {
        return res.status(400).json({
          success: false,
          errors: [{ message: "Password must not be empty" }],
        });
      }
      updatePayload.password = await bcrypt.hash(updatePayload.password, 10);
    }

    const updateKeys = Object.keys(updatePayload);

    let userToEdit;
    if (updateKeys.length) {
      userToEdit = await User.findByIdAndUpdate(
        id,
        updatePayload,
        { new: true, runValidators: true }
      )
        .select("-password")
        .populate("role");
    } else {
      userToEdit = await User.findById(id).select("-password").populate("role");
    }

    if (!userToEdit) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "User not found" }],
      });
    }

    if (targetUserSnapshot && !resolveRoleTitle(userToEdit)) {
      userToEdit.role = targetUserSnapshot.role;
    }

    if (profilePayload && typeof profilePayload === "object") {
      const profileData = {
        ...profilePayload,
        user: id,
      };

      await EmployeeProfile.findOneAndUpdate(
        { user: id },
        profileData,
        { new: true, upsert: true }
      );
    }

    const profile = await EmployeeProfile.findOne({ user: id })
      .populate(profilePopulation)
      .lean();

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "user:update",
        entityType: "User",
        entityId: targetId,
        metadata: {
          fields: updateKeys,
          profileUpdated: Boolean(profilePayload),
          actorRole,
          actorId,
          scope: auditScope,
        },
      })
    );

    res.status(200).json({
      success: true,
      message: "User edited successfully!",
      user: userToEdit,
      profile,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: error.message || "Server error" }],
    });
  }
};
exports.deleteUser = async (req, res) => {
  try {
    const actorRole = resolveRoleTitle(req.user);
    const actorId = normalizeId(req.user?._id);
    const targetId = normalizeId(req.params.id);

    if (!targetId) {
      return res.status(400).json({
        success: false,
        errors: [{ message: "Invalid user identifier" }],
      });
    }

    const isAdmin = actorRole === "ADMIN";
    const isManager = actorRole === "MANAGER";

    const targetUser = await User.findById(targetId).populate("role");
    if (!targetUser) {
      return res.status(404).json({ success: false, errors: [{ message: "User not found" }] });
    }

    if (isManager) {
      const { idSet } = await resolveManagerTeam(actorId);
      if (!idSet.has(targetId)) {
        return res.status(403).json({
          success: false,
          errors: [{ message: "You can only manage members of your team" }],
        });
      }
      const targetRole = resolveRoleTitle(targetUser);
      if (targetRole === "ADMIN" || targetRole === "MANAGER") {
        return res.status(403).json({
          success: false,
          errors: [{ message: "You cannot delete this user" }],
        });
      }
    }

    const delUser = await User.findByIdAndDelete(targetId);
    if (!delUser) {
      return res.status(404).json({ success: false, errors: [{ message: "User not found" }] });
    }
    await EmployeeProfile.deleteOne({ user: targetId });

    const auditScope = isAdmin ? "admin" : "team-management";

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "user:delete",
        entityType: "User",
        entityId: String(targetId),
        metadata: {
          actorRole,
          actorId,
          scope: auditScope,
        },
      })
    );

    res.status(200).json({ success: true, message: "User deleted successfully!", user: delUser });
  } catch (error) {
      console.log(error.message)
    res.status(500).json({ success: false, errors: [{ message: error.message || "Server error" }] });
  }
};
