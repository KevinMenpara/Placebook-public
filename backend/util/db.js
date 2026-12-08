/**
 * MongoDB connection string. Prefer a full MONGO_URI; otherwise build one
 * from DB_USER, DB_PASSWORD and DB_NAME for the original Atlas cluster.
 */
function mongoUrl() {
  if (process.env.MONGO_URI) return process.env.MONGO_URI;
  const user = encodeURIComponent(process.env.DB_USER || '');
  const password = encodeURIComponent(process.env.DB_PASSWORD || '');
  return `mongodb+srv://${user}:${password}@cluster0.8tduvtj.mongodb.net/${process.env.DB_NAME}?retryWrites=true&w=majority&appName=Cluster0`;
}

module.exports = { mongoUrl };
