exports.updateMyProfile = async (req, res) => {
  try {
    const allowedFields = [
      "jobTitle",
      "officeLocation",
      "phoneExtension",
      "skills",
      "bio",
    ];

    const updates = {};
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    const profile = await Profile.findOneAndUpdate(
      { user: req.user._id },
      updates,
      { new: true, upsert: true }
    ).populate("user", "userName email role");

    res.json(profile);
  } catch (error) {
    res.status(500).json({ message: "Profile update failed" });
  }
};
