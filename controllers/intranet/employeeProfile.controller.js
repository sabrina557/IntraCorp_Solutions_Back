const EmployeeProfile = require("../../models/intranet/EmployeeProfile");
const Department = require("../../models/intranet/Department");
const User = require("../../models/User");
const AuditLog = require("../../models/intranet/AuditLog");
const { buildAuditEntry } = require("../../util/auditContext");

const profilePopulation = [
  { path: "user", select: "userName email role" },
  { path: "department" },
  {
    path: "manager",
    select: "userName email",
    populate: { path: "role", select: "titre level" },
  },
];

exports.getMyProfile = async (req, res) => {
  try {
    const profile = await EmployeeProfile.findOne({ user: req.user._id }).populate(
      profilePopulation
    );

    res.status(200).json({ success: true, profile });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to fetch profile" }],
    });
  }
};

exports.upsertMyProfile = async (req, res) => {
  try {
    const update = { ...req.body, user: req.user._id };
    const profile = await EmployeeProfile.findOneAndUpdate(
      { user: req.user._id },
      update,
      { new: true, upsert: true }
    ).populate(profilePopulation);

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "profile:upsert",
        entityType: "EmployeeProfile",
        entityId: String(profile._id),
        metadata: update,
      })
    );

    res.status(200).json({ success: true, profile });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to update profile" }],
    });
  }
};

exports.listProfiles = async (req, res) => {
  try {
    const { department } = req.query;
    const filters = {};
    if (department) {
      filters.department = department;
    }

    const profiles = await EmployeeProfile.find(filters).populate(
      profilePopulation
    );

    res.status(200).json({ success: true, profiles });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to list profiles" }],
    });
  }
};

exports.getProfileById = async (req, res) => {
  try {
    const profile = await EmployeeProfile.findById(req.params.id).populate(
      profilePopulation
    );

    if (!profile) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "Profile not found" }],
      });
    }

    res.status(200).json({ success: true, profile });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to fetch profile" }],
    });
  }
};

exports.listManagedTeam = async (req, res) => {
  try {
    const managerId = String(req.user?._id || "");

    const managedDepartments = await Department.find({ manager: managerId })
      .select("name members")
      .lean();

    if (!managedDepartments.length) {
      return res.status(200).json({
        success: true,
        departments: [],
        members: [],
      });
    }

    const memberIdSet = new Set();
    managedDepartments.forEach((dept) => {
      (dept.members || []).forEach((member) => {
        const memberId = String(member);
        if (memberId && memberId !== managerId) {
          memberIdSet.add(memberId);
        }
      });
    });

    const directProfiles = await EmployeeProfile.find({ manager: managerId })
      .select("user")
      .lean();
    directProfiles.forEach((profile) => {
      const profileUserId = profile?.user ? String(profile.user) : null;
      if (profileUserId && profileUserId !== managerId) {
        memberIdSet.add(profileUserId);
      }
    });

    if (!memberIdSet.size) {
      return res.status(200).json({
        success: true,
        departments: managedDepartments.map((dept) => ({
          _id: dept._id,
          name: dept.name,
        })),
        members: [],
      });
    }

    const memberIds = Array.from(memberIdSet);

    const [memberUsers, memberProfiles] = await Promise.all([
      User.find({ _id: { $in: memberIds } })
        .populate("role")
        .lean(),
      EmployeeProfile.find({ user: { $in: memberIds } })
        .populate(profilePopulation)
        .lean(),
    ]);

    const profileMap = new Map();
    memberProfiles.forEach((profile) => {
      profileMap.set(String(profile.user?._id || profile.user), profile);
    });

    const departmentMap = managedDepartments.reduce((acc, dept) => {
      acc.set(String(dept._id), {
        _id: dept._id,
        name: dept.name,
      });
      return acc;
    }, new Map());

    const members = memberUsers.map((user) => {
      const userId = String(user._id);
      const departmentsForUser = managedDepartments
        .filter((dept) =>
          Array.isArray(dept.members) &&
          dept.members.some((member) => String(member) === userId)
        )
        .map((dept) => departmentMap.get(String(dept._id)));

      return {
        user,
        profile: profileMap.get(userId) || null,
        departments: departmentsForUser,
      };
    });

    res.status(200).json({
      success: true,
      departments: managedDepartments.map((dept) => ({
        _id: dept._id,
        name: dept.name,
      })),
      members,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to load team members" }],
    });
  }
};
