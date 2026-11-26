
const jwt = require("jsonwebtoken");

function authMiddleware(req, res, next) {
  const token = req.headers.authorization;

  if (!token || !token.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Connexion nécessaire."
    });
  }

  try {
    const tokenValue = token.split(" ")[1];

    const decoded = jwt.verify(
      tokenValue,
      process.env.JWT_SECRET
    );

    req.user = decoded;

    next();
  } catch (error) {
    return res.status(401).json({
      message: "Session invalide."
    });
  }
}

module.exports = authMiddleware;
