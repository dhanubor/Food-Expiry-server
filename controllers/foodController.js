const { ObjectId } = require('mongodb')
const foodsCollection = require('../models/foodModel')

exports.getAllFoods = async (req, res) => {
  try {
    const foods = await foodsCollection.find().toArray()
    res.send(foods)
  } catch (error) {
    res.status(500).send({ error: error.message })
  }
}
// controllers/foodController.js
exports.getSoonExpiring = async (req, res) => {
  try {
    const today = new Date()
    const nextWeek = new Date()
    nextWeek.setDate(today.getDate() + 7) // আজ থেকে ৭ দিনের মধ্যে যেগুলো expire হবে

    const soonExpiringFoods = await foodsCollection
      .find({
        expiryDate: {
          $gte: today.toISOString().split('T')[0],
          $lte: nextWeek.toISOString().split('T')[0],
        },
      })
      .toArray()

    res.send(soonExpiringFoods)
  } catch (error) {
    console.error('Error fetching soon expiring foods:', error)
    res.status(500).send({ error: 'Internal Server Error' })
  }
}

exports.getFoodExpiring = async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0] // আজকের তারিখ (YYYY-MM-DD)

    const expiredFoods = await foodsCollection
      .find({
        expiryDate: { $lt: today }, // আজকের আগে যেগুলোর expiryDate
      })
      .toArray()

    res.send(expiredFoods)
  } catch (error) {
    console.error('Error fetching expired foods:', error)
    res.status(500).send({ error: 'Internal Server Error' })
  }
}

exports.getFoodsByEmail = async (req, res) => {
  const email = req.query.email
  if (email !== req.decoded.email) {
    return res.status(403).send({ message: 'forbidden access' })
  }
  const foods = await foodsCollection.find({ userEmail: email }).toArray()
  res.send(foods)
}

exports.getFoodById = async (req, res) => {
  try {
    const id = req.params.id

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid food ID format' })
    }

    const food = await foodsCollection.findOne({ _id: new ObjectId(id) })

    if (!food) {
      return res.status(404).json({ error: 'Food not found' })
    }

    res.json(food)
  } catch (error) {
    console.error('Error fetching food by ID:', error)
    res.status(500).json({ error: 'Internal Server Error' })
  }
}

exports.createFood = async (req, res) => {
  const newFood = req.body
  const result = await foodsCollection.insertOne(newFood)
  res.send(result)
}

exports.updateFood = async (req, res) => {
  const id = req.params.id
  const updateDoc = req.body
  const result = await foodsCollection.updateOne(
    { _id: new ObjectId(id) },
    { $set: updateDoc },
    { upsert: true }
  )
  res.send(result)
}

exports.deleteFood = async (req, res) => {
  const id = req.params.id
  const result = await foodsCollection.deleteOne({ _id: new ObjectId(id) })
  res.send(result)
}
