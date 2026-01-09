const jwt = require("jsonwebtoken");
const User = require("../models/User");

const isAuth = async (req, res, next) => {
  try {
    // 1️⃣ Vérifier la config
    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        errors: [{ message: "JWT_SECRET is missing" }],
      });
    }

    // 2️⃣ Récupérer le token
    console.log("isAuth cookies:", req.cookies);
    const token = req.cookies?.token;
    if (!token) {
      return res.status(401).json({
        success: false,
        errors: [{ message: "Authentication required" }],
      });
    }

    // 3️⃣ Vérifier et décoder le token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 4️⃣ Vérifier l'utilisateur
    const foundUser = await User.findById(decoded.id)
      .populate("role")
      .select("-password");

    if (!foundUser) {
      return res.status(401).json({
        success: false,
        errors: [{ message: "User not found" }],
      });
    }

    // 5️⃣ Attacher l'utilisateur COMPLET à la requête
    req.user = {
      _id: foundUser._id,
      userName: foundUser.userName,
      email: foundUser.email,
      role: foundUser.role.titre,
      roleId: foundUser.role._id,
    };

    next();
  } catch (error) {
    console.error("Auth error:", error.message);

    return res.status(401).json({
      success: false,
      errors: [{ message: "Invalid or expired token" }],
    });
  }
};

module.exports = isAuth;
