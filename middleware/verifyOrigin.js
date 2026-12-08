const allowedOrigins = require("../config/allowedOrigins");

const verifyOrigin = (req, res, next) => {
  const origin = req.get("Origin");

  if (!origin || !allowedOrigins.includes(origin)) {
    return res.status(403).json({
      message: "Request origin not allowed.",
    });
  }

  next();
};

module.exports = verifyOrigin;
