const express = require("express");
const dotenv = require("dotenv");
const path = require("path");
const cookieParser = require("cookie-parser");
const cors = require("cors");

const connectDB = require("./config/connectDB");

dotenv.config();

const app = express();

/* =====================
   Middlewares
===================== */
app.use(express.json());
app.use(cookieParser());

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      return callback(null, true); // OK pour Netlify + Render
    },
    credentials: true,
  })
);

/* =====================
   Static files
===================== */
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

/* =====================
   Routes
===================== */
app.use("/api/auth", require("./routes/auth.route"));
app.use("/api/user", require("./routes/user.route"));
app.use("/api/role", require("./routes/role.route"));
app.use("/api/intranet", require("./routes/intranet"));

app.get("/", (req, res) => {
  res.json({ message: "API is running 🚀" });
});

/* =====================
   Start server
===================== */
const PORT = process.env.PORT || 10000;

const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`✅ Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("❌ Server failed to start:", error.message);
    process.exit(1);
  }
};

startServer();
