const Ticket = require("../../models/intranet/Ticket");
const NewsPost = require("../../models/intranet/NewsPost");
const Document = require("../../models/intranet/Document");
const Department = require("../../models/intranet/Department");
const EmployeeProfile = require("../../models/intranet/EmployeeProfile");
const User = require("../../models/User");

const buildPublishedNewsQuery = () =>
  NewsPost.find({ status: "published" })
    .sort({ isPinned: -1, publishedAt: -1, createdAt: -1 })
    .limit(5)
    .select("title summary publishedAt isPinned")
    .populate("author", "userName email role");

exports.getOverview = async (req, res) => {
  try {
    const role = req.user?.role;
    const userId = req.user?.id;

    const [latestNews, myTickets] = await Promise.all([
      buildPublishedNewsQuery().lean(),
      Ticket.find({ requester: userId, status: { $in: ["open", "in_progress", "waiting"] } })
        .sort({ updatedAt: -1 })
        .limit(5)
        .populate({ path: "assignee", select: "userName email" })
        .populate({ path: "department", select: "name" })
        .lean(),
    ]);

    const payload = {
      role,
      latestNews,
      quickLinks: [
        { label: "Créer une demande", path: "/tickets/new" },
        { label: "Publier une actualité", path: "/news/new", roles: ["ADMIN", "MANAGER"] },
        { label: "Téléverser un document", path: "/documents/upload", roles: ["ADMIN", "MANAGER"] },
      ],
      metrics: {},
      tickets: {
        mine: myTickets,
      },
    };

    if (role === "ADMIN") {
      const [userCount, departmentCount, docCount, ticketsAgg] = await Promise.all([
        User.countDocuments(),
        Department.countDocuments(),
        Document.countDocuments({ isArchived: false }),
        Ticket.aggregate([
          {
            $group: {
              _id: "$status",
              count: { $sum: 1 },
            },
          },
        ]),
      ]);

      payload.metrics = {
        users: userCount,
        departments: departmentCount,
        documents: docCount,
        ticketsByStatus: ticketsAgg.reduce((acc, cur) => {
          acc[cur._id] = cur.count;
          return acc;
        }, {}),
      };

      payload.tickets.recent = await Ticket.find()
        .sort({ createdAt: -1 })
        .limit(10)
        .populate({ path: "requester", select: "userName email" })
        .populate({ path: "assignee", select: "userName email" })
        .populate({ path: "department", select: "name" })
        .lean();
    } else if (role === "MANAGER") {
      const managedDepartments = await Department.find({ manager: userId })
        .select("name members")
        .lean();

      const memberIds = managedDepartments.flatMap((dept) =>
        (dept.members || []).map((member) => String(member))
      );

      payload.metrics = {
        managedDepartments: managedDepartments.length,
        teamMembers: new Set(memberIds).size,
      };

      payload.tickets.team = await Ticket.find({
        $or: [{ department: { $in: managedDepartments.map((dept) => dept._id) } }, { assignee: userId }],
      })
        .sort({ updatedAt: -1 })
        .limit(10)
        .populate({ path: "requester", select: "userName email" })
        .populate({ path: "assignee", select: "userName email" })
        .populate({ path: "department", select: "name" })
        .lean();

      const managedDepartmentIds = managedDepartments.map((dept) => dept._id);
      const managerVisibilityFilters = [
        { visibility: "company" },
        { visibility: "private", uploadedBy: userId },
      ];
      if (managedDepartmentIds.length) {
        managerVisibilityFilters.push({
          visibility: "department",
          department: { $in: managedDepartmentIds },
        });
      }

      payload.documents = await Document.find({
        $or: managerVisibilityFilters,
        isArchived: false,
      })
        .sort({ updatedAt: -1 })
        .limit(5)
        .select("title category updatedAt")
        .lean();
    } else {
      const profile = await EmployeeProfile.findOne({ user: userId })
        .populate({ path: "department", select: "name" })
        .lean();

      payload.profile = profile;

      const employeeVisibilityFilters = [
        { visibility: "company" },
        { visibility: "private", uploadedBy: userId },
      ];
      if (profile?.department?._id) {
        employeeVisibilityFilters.push({
          visibility: "department",
          department: profile.department._id,
        });
      }

      payload.documents = await Document.find({
        $or: employeeVisibilityFilters,
        isArchived: false,
      })
        .sort({ updatedAt: -1 })
        .limit(5)
        .select("title category updatedAt")
        .lean();
    }

    res.status(200).json({ success: true, overview: payload });
  } catch (error) {
    res.status(500).json({
      success: false,
      errors: [{ message: error.message || "Failed to load dashboard" }],
    });
  }
};
