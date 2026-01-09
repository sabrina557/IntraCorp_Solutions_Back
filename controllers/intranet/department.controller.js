const Department = require("../../models/intranet/Department");
const User = require("../../models/User");
const AuditLog = require("../../models/intranet/AuditLog");
const { buildAuditEntry } = require("../../util/auditContext");

const departmentPopulation = [
  {
    path: "manager",
    select: "userName email",
    populate: { path: "role", select: "titre level" },
  },
  {
    path: "members",
    select: "userName email",
    populate: { path: "role", select: "titre level" },
  },
];

exports.createDepartment = async (req, res) => {
  try {
    const { name, code, description, manager, members = [] } = req.body;

    const department = await Department.create({
      name,
      code: code ? code.trim().toUpperCase() : undefined,
      description,
      manager,
      members,
    });

    const populated = await department.populate(departmentPopulation);

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "department:create",
        entityType: "Department",
        entityId: String(department._id),
        metadata: { name, code },
      })
    );

    res.status(201).json({ success: true, department: populated });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: error.message || "Failed to create department" }],
    });
  }
};

exports.listDepartments = async (req, res) => {
  try {
    const departments = await Department.find().populate(departmentPopulation);
    res.status(200).json({ success: true, departments });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to fetch departments" }],
    });
  }
};

exports.getDepartment = async (req, res) => {
  try {
    const department = await Department.findById(req.params.id).populate(
      departmentPopulation
    );
    if (!department) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "Department not found" }],
      });
    }

    res.status(200).json({ success: true, department });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to fetch department" }],
    });
  }
};

exports.updateDepartment = async (req, res) => {
  try {
    const updateFields = { ...req.body };
    if (updateFields.code) {
      updateFields.code = updateFields.code.trim().toUpperCase();
    }

    const updated = await Department.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true }
    ).populate(departmentPopulation);

    if (!updated) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "Department not found" }],
      });
    }

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "department:update",
        entityType: "Department",
        entityId: String(updated._id),
        metadata: req.body,
      })
    );

    res.status(200).json({ success: true, department: updated });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to update department" }],
    });
  }
};

exports.addMember = async (req, res) => {
  try {
    const { userId } = req.body;
    const department = await Department.findById(req.params.id);
    if (!department) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "Department not found" }],
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "User not found" }],
      });
    }

    const alreadyMember = department.members.some(
      (memberId) => String(memberId) === String(userId)
    );
    if (!alreadyMember) {
      department.members.push(userId);
    }
    await department.save();

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "department:add-member",
        entityType: "Department",
        entityId: String(department._id),
        metadata: { userId },
      })
    );

    const populated = await department.populate(departmentPopulation);

    res.status(200).json({ success: true, department: populated });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to add member" }],
    });
  }
};

exports.toggleDepartmentStatus = async (req, res) => {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "Department not found" }],
      });
    }

    department.isActive = !department.isActive;
    await department.save();

    const populated = await department.populate(departmentPopulation);

    await AuditLog.record(
      buildAuditEntry(req, {
        action: "department:toggle",
        entityType: "Department",
        entityId: String(department._id),
        metadata: { isActive: department.isActive },
      })
    );

    res.status(200).json({ success: true, department: populated });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Failed to update department status" }],
    });
  }
};
