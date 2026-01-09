const Role = require("../models/Role");
const User = require("../models/User");
const Department = require("../models/intranet/Department");
const EmployeeProfile = require("../models/intranet/EmployeeProfile");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const removeUploadImg = require("../util/removeUploadImg");

// -----------------------REGISTER---------------
exports.register = async (req, res) => {
  try {
    const {
      userName,
      email,
      password,
      phone,
      roleTitre,
      departmentId: rawDepartmentId,
      jobTitle: rawJobTitle,
    } = req.body;
    let profilePic = "../uploads/avatar.png";
    if (req.file) {
      profilePic = `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`;
    }

    const departmentId =
      typeof rawDepartmentId === "string" && rawDepartmentId.trim().length
        ? rawDepartmentId.trim()
        : null;
    const jobTitle =
      typeof rawJobTitle === "string" && rawJobTitle.trim().length
        ? rawJobTitle.trim()
        : null;

    const existUser = await User.findOne({ email });
    if (existUser) {
      removeUploadImg(req.file);
      return res.status(400).json({
        success: false,
        errors: [{ message: "Email already exists" }],
      });
    }

    const resolvedRoleTitre = typeof roleTitre === "string" && roleTitre.trim().length > 0
      ? roleTitre
      : "EMPLOYEE";
    const normRoleTitre = resolvedRoleTitre.trim().toUpperCase();
    const existRole = await Role.findOne({ titre: normRoleTitre });
    if (!existRole) {
      removeUploadImg(req.file);
      return res.status(400).json({
        success: false,
        errors: [{ message: "Role Invalid" }],
      });
    }

    let resolvedDepartment = null;
    if (departmentId) {
      resolvedDepartment = await Department.findById(departmentId);
      if (!resolvedDepartment) {
        removeUploadImg(req.file);
        return res.status(400).json({
          success: false,
          errors: [{ message: "Invalid department" }],
        });
      }
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({
      userName,
      email,
      password: hashedPassword,
      phone,
      profilePic,
      role: existRole._id,
    });

    await newUser.save();

    let profileManager = null;

    if (resolvedDepartment) {
      const departmentUpdate = {
        $addToSet: { members: newUser._id },
      };

      if (normRoleTitre === "MANAGER") {
        departmentUpdate.manager = newUser._id;
      }

      const updatedDepartment = await Department.findByIdAndUpdate(
        resolvedDepartment._id,
        departmentUpdate,
        { new: true }
      );

      if (normRoleTitre === "MANAGER" && updatedDepartment) {
        await EmployeeProfile.updateMany(
          {
            department: updatedDepartment._id,
            user: { $ne: newUser._id },
          },
          { manager: newUser._id }
        );
      }

      if (normRoleTitre === "EMPLOYEE" && updatedDepartment?.manager) {
        profileManager = updatedDepartment.manager;
      }
    }

    if (resolvedDepartment || jobTitle || profileManager) {
      const profilePayload = {
        user: newUser._id,
        ...(resolvedDepartment ? { department: resolvedDepartment._id } : {}),
        ...(jobTitle ? { jobTitle } : {}),
        ...(profileManager ? { manager: profileManager } : {}),
      };

      await EmployeeProfile.findOneAndUpdate(
        { user: newUser._id },
        profilePayload,
        { upsert: true, new: true }
      );
    }

    const populatedUser = await newUser.populate("role");

    res.status(201).json({
      success: true,
      message: ["User registered successfully"],
      user: populatedUser,
    });
  } catch (error) {
    removeUploadImg(req.file);
    if (error?.code === 11000 && error?.keyPattern?.email) {
      return res.status(400).json({
        success: false,
        errors: [{ message: "Email already exists" }],
      });
    }
    res.status(500).json({
      success: false,
      errors: [{ message: error?.message || "Fail to create user!!" }],
    });
  }
};

//-----------------LOGIN-----------------------
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const foundUser = await User.findOne({ email }).populate("role");
    if (!foundUser) {
      return res.status(400).json({
        success: false,
        errors: [{ message: "Bad Credentials 1" }],
      });
    }

    const isMatch = await bcrypt.compare(password, foundUser.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        errors: [{ message: "Bad Credentials 2" }],
      });
    }

    const token = jwt.sign(
      { id: foundUser._id, role: foundUser.role.titre },
      process.env.JWT_SECRET,
      { expiresIn: "2h" }
    );
    const isProduction = process.env.NODE_ENV === "production";

    res.cookie("token", token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: "lax",
      maxAge: 2 * 60 * 60 * 1000,
    });

    res.status(200).json({
      success: true,
      message: ["Login successfully!"],
      user: foundUser,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Fail to connect user!!" }],
    });
  }
};

// ---------------LOGOUT-----------------------
exports.logout = async (req, res) => {
  try {
    const isProduction = process.env.NODE_ENV === "production";
    res.clearCookie("token", {
      httpOnly: true,
      secure: isProduction,
      sameSite: "lax",
    });
    res.status(200).json({
      success: true,
      message: ["Logout Successfully"],
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: "Error during the logout" }],
    });
  }
};

// ---------------------CURRENT------------------
exports.current = async (req, res) => {
  try {
    const foundUser = await User.findById(req.user._id).populate("role"); // ✅ _id corrigé
    if (!foundUser) {
      return res.status(404).json({
        success: false,
        errors: [{ message: "User not found" }],
      });
    }
    return res.status(200).json({
      success: true,
      user: foundUser,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      errors: [{ message: "Server error" }],
    });
  }
};
