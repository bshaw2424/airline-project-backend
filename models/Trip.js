const mongoose = require("mongoose");
const tripStopMediaSchema = new mongoose.Schema({
  storageKey: {
    type: String,
    required: true,
  },
  thumbnailKey: { type: String, trim: true },
  durationSeconds: { type: Number, min: 0 },
  uploadedAt: {
    type: Date,
    default: Date.now,
  },
  caption: {
    type: String,
    trim: true,
    maxlength: 200,
    default: "",
  },
});

// Flight times are entered in the local time of the respective airport.
const flightDetailsSchema = new mongoose.Schema(
  {
    flightType: { type: String, enum: ["outbound", "connecting", "return", "additionalTraveler", "other"] },
    airline: { type: String, trim: true, maxlength: 100 },
    flightNumber: {
      type: String, trim: true, uppercase: true, maxlength: 7,
      match: /^(?:(?:[A-Z][A-Z0-9]|[0-9][A-Z]) ?)?[0-9]{1,4}$/,
    },
    departureAirportCode: { type: String, trim: true, uppercase: true, match: /^[A-Z0-9]{3}$/ },
    arrivalAirportCode: { type: String, trim: true, uppercase: true, match: /^[A-Z0-9]{3}$/ },
    departureTime: { type: String, maxlength: 16 },
    arrivalTime: { type: String, maxlength: 16 },
    travelers: { type: String, trim: true, maxlength: 150 },
  },
  { _id: false },
);

const gettingThereSchema = new mongoose.Schema(
  {
    mode: {
      type: String,
      enum: ["flight", "drive"],
      required: true,
    },
    arrivalAirportCode: {
      type: String,
      trim: true,
      uppercase: true,
      match: /^[A-Z0-9]{3}$/,
      required() {
        return this.mode === "flight";
      },
    },
    arrivalAirportName: {
      type: String,
      trim: true,
      maxlength: 200,
    },
    flights: {
      type: [flightDetailsSchema],
      default: undefined,
      validate: value => value.length <= 20,
    },
    departurePlace: {
      type: String,
      trim: true,
      maxlength: 150,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 300,
    },
  },
  { _id: false },
);

const tripStopSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150,
  },
  type: {
    type: String,
    enum: ["city", "airport", "attraction", "region", "custom"],
    required: true,
  },
  city: {
    type: String,
    trim: true,
    default: "",
  },
  state: {
    type: String,
    trim: true,
    default: "",
  },
  country: {
    type: String,
    trim: true,
    default: "",
  },
  airportCode: {
    type: String,
    uppercase: true,
    trim: true,
    default: "",
    match: /^[A-Z0-9]{3}$|^$/,
  },
  gettingThere: {
    type: gettingThereSchema,
    default: undefined,
  },
  destinationNote: {
    type: String,
    trim: true,
    default: "",
    maxlength: 300,
  },
  order: {
    type: Number,
    default: 0,
    min: 0,
  },
  photos: {
    type: [tripStopMediaSchema],
    default: [],
  },
  videos: {
    type: [tripStopMediaSchema],
    default: [],
  },
});

const tripSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    // Legacy field — keep for existing trips
    destinationCode: {
      type: String,
      uppercase: true,
      trim: true,
      default: "",
      match: /^[A-Z0-9]{3}$|^$/,
    },

    // Legacy destinations — preserve existing airport codes
    destinations: {
      type: [
        {
          type: String,
          uppercase: true,
          trim: true,
          match: /^[A-Z0-9]{3}$/,
        },
      ],
      default: [],
    },

    // Flexible trip destinations
    tripStops: {
      type: [tripStopSchema],
      default: [],
    },
    sourceCollectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Collection",
    },
    // IDs of curated places the traveler saved for this trip.
    savedIdeas: {
      type: [
        {
          type: String,
          trim: true,
          maxlength: 100,
        },
      ],
      default: [],
    },
    shareTokenHash: {
      type: String,
      select: false,
      index: { unique: true, sparse: true },
    },

    startDate: {
      type: Date,
      default: null,
    },

    endDate: {
      type: Date,
      default: null,
    },

    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    coverImage: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2048,
    },
  },
  { timestamps: true },
);

tripSchema.path("endDate").validate(function (endDate) {
  if (!endDate || !this.startDate) return true;

  return endDate >= this.startDate;
}, "End date cannot be before start date.");

module.exports = mongoose.model("Trip", tripSchema);
