const admin = require('../config/firebase')

const verifyFirebaseToken = async (req, res, next) => {
  const authHeader = req.headers?.authorization
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).send({ message: 'unauthorized access' })
  }

  const token = authHeader.split(' ')[1]
  try {
    const decoded = await admin.auth().verifyIdToken(token)
    req.decoded = decoded
    next()
  } catch (error) {
    res.status(401).send({ message: 'unauthorized access' })
  }
}

module.exports = verifyFirebaseToken
