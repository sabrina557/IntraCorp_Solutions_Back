const hashRole = (...allowedRoles) => {
    const normalizedRoles = allowedRoles.map((role) =>
        typeof role === "string" ? role.trim().toUpperCase() : role
    );
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                errors:[{message:'Not authorized..'}]
            })
        }
        if (
          normalizedRoles.length &&
          !normalizedRoles.includes(req.user.role)
        ) {
            return res.status(403).json({
                success: false,
                errors:[{message:'Access denied!!'}]
           })
       }
    next()
    }
}

module.exports = hashRole