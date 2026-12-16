import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { cacheUser, getCachedUser } from "../utils/userCache.js";

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Not authorized." });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Cached for 60 s; each request still gets its own document copy.
    let plain = getCachedUser(decoded.id);
    if (!plain) {
      plain = await User.findById(decoded.id).select("-password").lean();
      if (plain) cacheUser(plain);
    }

    if (!plain) {
      return res.status(401).json({ message: "User not found." });
    }

    // The projection tells Mongoose the password wasn't loaded, so
    // req.user.save() doesn't fail with "password is required".
    req.user = User.hydrate({ ...plain, focusAreas: [...(plain.focusAreas || [])] }, { password: 0 });
    next();
  } catch {
    res.status(401).json({ message: "Invalid token." });
  }
};

export default protect;
