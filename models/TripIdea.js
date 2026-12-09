const mongoose = require("mongoose");

const tripIdeaSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 150 },
    category: { type: String, required: true, trim: true },
    city: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
      index: true,
    },
    neighborhood: { type: String, trim: true, maxlength: 150 },
    state: { type: String, trim: true, maxlength: 150, default: "" },
    country: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 500 },
    tags: {
      type: [{ type: String, trim: true, maxlength: 50 }],
      default: undefined,
    },
    displayOrder: Number,
  },
  { id: false, versionKey: false },
);

tripIdeaSchema.statics.list = async function (filter = {}) {
  const ideas = await this.find(filter)
    .select("name category neighborhood city state country description tags")
    .sort({ displayOrder: 1, _id: 1 })
    .lean();

  return ideas.map(({ _id, displayOrder, ...idea }) => ({ id: _id, ...idea }));
};

module.exports = mongoose.model("TripIdea", tripIdeaSchema);
