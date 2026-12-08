module.exports = [
  process.env.CLIENT_URL,
  process.env.ANDROID_CLIENT_ORIGIN,
].filter(Boolean);
