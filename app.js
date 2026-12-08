require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const methodOverride = require("method-override");
const session = require("express-session");
const MongoStore = require("connect-mongo");
const helmet = require("helmet");

// const airlineRoutes = require("./routes/airlines");
// const destinationRoutes = require("./routes/destinations");
const User = require("./models/User");
const airlineApiRoutes = require("./routes/airlineApi");
const authRoutes = require("./routes/authRoutes");
const favoriteRoutes = require("./routes/favoriteRoutes");
const collectionRoutes = require("./routes/collectionRoutes");
const tripsRouter = require("./routes/trips");
const TripIdea = require("./models/TripIdea");
const seedTripIdeas = require("./data/seedTripIdeas");
const verifyOrigin = require("./middleware/verifyOrigin");
const allowedOrigins = require("./config/allowedOrigins");
const destinationSearchRoutes = require("./routes/destinationSearch");
const feedbackRoutes = require("./routes/feedback");
const ideaSearchRoutes = require("./routes/ideaSearch");
const { databaseConnection, MONGODB_URL } = require("./databaseConnect");

const app = express();

const PORT = process.env.PORT || 8000;
const isProduction = process.env.NODE_ENV === "production";

// Helmet - Add HTTP security headers.
app.use(
  helmet({
    contentSecurityPolicy: false,
  }),
);

// DigitalOcean runs the app behind a proxy.
if (isProduction) {
  app.set("trust proxy", 1);
}

// Limit incoming request body sizes.
app.use(express.json({ limit: "50kb" }));
app.use(
  express.urlencoded({
    extended: true,
    limit: "50kb",
  }),
);

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.static("public"));
app.use(methodOverride("_method"));

// Allow requests from your React frontend.
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);

// Store login sessions in MongoDB.
app.use(
  session({
    name: "flightinrange.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,

    store: MongoStore.create({
      mongoUrl: MONGODB_URL,
      collectionName: "sessions",
    }),

    cookie: {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? "none" : "lax",
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  }),
);

// Protect state-changing API requests against CSRF.
app.use("/api", (req, res, next) => {
  const safeMethods = ["GET", "HEAD", "OPTIONS"];

  if (safeMethods.includes(req.method)) {
    return next();
  }

  return verifyOrigin(req, res, next);
});

app.use("/api", async (req, res, next) => {
  if (!req.session?.userId) {
    return next();
  }

  try {
    const user = await User.findById(req.session.userId)
      .select("sessionVersion")
      .lean();

    if (
      !user ||
      (req.session.sessionVersion ?? 0) !== (user.sessionVersion ?? 0)
    ) {
      return req.session.regenerate(next);
    }

    return next();
  } catch (error) {
    return next(error);
  }
});

// Authentication routes - Apply rate limiting.
app.use("/api/auth", authRoutes);

// Favorites, collections, and trips.
app.use("/api/favorites", favoriteRoutes);
app.use("/api/collections", collectionRoutes);
app.use("/api/trips", tripsRouter);
app.use("/api/ideas/search", ideaSearchRoutes);
app.get("/api/ideas", async (req, res) => {
  try {
    return res.json({ ideas: await TripIdea.list() });
  } catch (error) {
    console.error("Load idea catalog error:", error);
    return res.status(500).json({ message: "Unable to load ideas." });
  }
});
// Accept feedback from both signed-in users and guests.
app.use("/api/feedback", feedbackRoutes);

// Public airline API.
// app.use("/airlines", airlineRoutes);

// app.use("/airlines/:slug/destinations", destinationRoutes);
app.use("/api/airlines", airlineApiRoutes);

// Public destination search API
app.use("/api/destinations", destinationSearchRoutes);

// Start only after MongoDB connects.
databaseConnection
  .then(seedTripIdeas)
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch(err => {
    console.error("Unable to start server:", err);
    process.exit(1);
  });
