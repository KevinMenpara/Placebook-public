/**
 * Durable copies of uploaded images in MongoDB (GridFS).
 *
 * Uploads are still written to uploads/images/ by multer, but Render's free
 * plan wipes that disk on every restart. Each upload is therefore also saved
 * to GridFS, and an image missing from disk is streamed from there (and
 * written back to disk for the next request).
 */
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const DIR = path.join('uploads', 'images');
const TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

function bucket() {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'images' });
}

/** Copy a just-uploaded file (e.g. req.file.path) into GridFS. */
function storeImage(localPath) {
  const filename = path.basename(localPath);
  return new Promise((resolve, reject) => {
    fs.createReadStream(localPath)
      .pipe(bucket().openUploadStream(filename, { contentType: TYPES[path.extname(filename).toLowerCase()] }))
      .on('error', reject)
      .on('finish', resolve);
  });
}

/** Remove an image's GridFS copy (if any). Never throws. */
async function deleteImage(imagePath) {
  try {
    const files = await bucket().find({ filename: path.basename(imagePath) }).toArray();
    await Promise.all(files.map((f) => bucket().delete(f._id)));
  } catch (err) {
    console.log('Could not delete stored image:', err.message);
  }
}

/** Express handler for /uploads/images/:name when the file isn't on disk. */
async function serveImage(req, res, next) {
  const filename = path.basename(req.params.name);
  try {
    const [file] = await bucket().find({ filename }).limit(1).toArray();
    if (!file) return next();
    res.set('Content-Type', file.contentType || TYPES[path.extname(filename).toLowerCase()] || 'application/octet-stream');
    res.set('Cache-Control', 'public, max-age=86400');
    fs.mkdirSync(DIR, { recursive: true });
    const cacheFile = path.join(DIR, filename);
    const cache = fs.createWriteStream(`${cacheFile}.part`);
    cache.on('finish', () => fs.rename(`${cacheFile}.part`, cacheFile, () => {}));
    const download = bucket().openDownloadStream(file._id);
    download.on('error', next);
    download.pipe(cache);
    download.pipe(res);
  } catch (err) {
    next(err);
  }
}

module.exports = { storeImage, deleteImage, serveImage };
