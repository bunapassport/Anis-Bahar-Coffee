const { handleApiRequest } = require('../lib/api-handler');

module.exports = async function handler(req, res) {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  await handleApiRequest(req, res, parsedUrl.pathname);
};
