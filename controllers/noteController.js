const { ObjectId } = require('mongodb')
const foodsCollection = require('../models/foodModel')
const notesCollection = require('../models/noteModel')

exports.getNotes = async (req, res) => {
  const email = req.query.email
  if (email !== req.decoded.email) {
    return res.status(403).send({ message: 'forbidden access' })
  }
  const notes = await notesCollection.find({ applicant: email }).toArray()
  res.send(notes)
}
